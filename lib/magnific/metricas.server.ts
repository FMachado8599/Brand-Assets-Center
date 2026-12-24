import type { SupabaseClient } from "@supabase/supabase-js";
import { conMagnific, type Llamar } from "./conexion.server";
import { leerTablero } from "./space.server";

/**
 * Las métricas de uso de Magnific, sacadas de lo que ya hay en la cuenta del estudio. Solo se leen cosas:
 * ninguna de estas herramientas gasta créditos.
 *
 * Lo que Magnific NO da: quién generó (la cuenta es una sola). Tampoco la creación dice de qué Space salió, pero
 * el camino inverso sí anda: cada nodo generador de un Space guarda su creación actual (`currentCreationIdentifier`).
 * Así se ata cada creación a su Space y, si el Space lo armó la app, a la marca de la presentación. Límites: solo
 * está la creación actual de cada nodo (las versiones que se regeneraron o borraron figuran como "fuera de un
 * Space"), y los Spaces armados a mano no tienen marca.
 */

export type Creacion = {
  id: string;
  /** La herramienta de Magnific: text-to-image, video-modify, enhance… */
  herramienta: string;
  tipo: "imagen" | "video";
  modelo: string;
  creditos: number;
  /** ISO. */
  fecha: string;
  proyecto: string;
  proyectoId: string | null;
  /** De dónde salió: un Space armado por la app, un Space a mano o ningún Space que se haya podido leer. */
  origen: "app" | "manual" | "fuera";
  space: string | null;
  /** La marca de la presentación, solo si el Space lo armó la app. */
  marca: string | null;
};

export type MetricasMagnific = {
  mes: string;
  creaciones: Creacion[];
  proyectos: { id: string; nombre: string; spaces: number }[];
  /** Cuántos Spaces hay en total (la lista no dice cuándo se creó cada uno). */
  spaces: number;
  creditos: { disponibles: number; plan: number; gastados: number } | null;
  /** Si hubo más creaciones de las que se leyeron. */
  cortado: boolean;
  /** Spaces que no alcanzó el tiempo de leer: sus creaciones figuran como "fuera de un Space". */
  spacesSinLeer: number;
};

/** Lo que no es una generación: lo que se sube a Magnific no gasta créditos ni cuenta como uso. */
const SUBIDAS = ["upload", "video-upload", "upload-reference", "v3-upload"];
const POR_PAGINA = 50;
const MAX_PAGINAS = 60;
const CACHE_MS = 5 * 60_000;

type Item = {
  identifier: string;
  tool?: string;
  kind?: string;
  createdAt?: string;
  projectReference?: string;
  model?: { slug?: string; name?: string };
  metadata?: {
    credits?: number;
    modelName?: string;
    mode?: string;
    slug?: string;
  };
};
type Pagina = { items?: Item[]; pagination?: { lastPage?: number } };

type NodoLeido = { id: string; type?: string };
type Datos = { elementId: string; key: string; value: string };

/** Qué creación tiene hoy cada nodo generador del Space (si ya generó algo). */
async function creacionesDelSpace(llamar: Llamar, spaceId: string): Promise<string[]> {
  const t = await leerTablero(llamar, spaceId);
  if (!t) return [];
  const ids = (t.nodos as NodoLeido[]).filter((n) => n.type !== "creation" && n.type !== "panel").map((n) => n.id);
  const salida: string[] = [];
  for (let i = 0; i < ids.length; i += 64) {
    const r = await llamar<{ nodeData?: Datos[] }>("spaces_get_nodes", {
      spaceId,
      nodeIds: ids.slice(i, i + 64),
    });
    for (const d of r.nodeData ?? []) if (d.key === "currentCreationIdentifier" && d.value) salida.push(String(d.value));
  }
  return salida;
}

/** Los Spaces del estudio de la app, con la marca de su presentación. */
async function spacesDeLaApp(db: SupabaseClient) {
  const { data } = await db.from("presentacion_magnific").select("space_id, presentaciones(brands(name))").not("space_id", "is", null);
  const m = new Map<string, string | null>();
  for (const f of (data ?? []) as unknown as {
    space_id: string;
    presentaciones: any;
  }[]) {
    const p = Array.isArray(f.presentaciones) ? f.presentaciones[0] : f.presentaciones;
    const b = Array.isArray(p?.brands) ? p.brands[0] : p?.brands;
    m.set(f.space_id, b?.name ?? null);
  }
  return m;
}

const PRESUPUESTO_MS = 40_000;

const cache = new Map<string, { hasta: number; datos: MetricasMagnific }>();

export function rangoDelMes(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  return {
    desde: new Date(Date.UTC(a, m - 1, 1)).toISOString(),
    hasta: new Date(Date.UTC(a, m, 1) - 1).toISOString(),
  };
}

export const MES = /^\d{4}-(0[1-9]|1[0-2])$/;

async function creaciones(llamar: Llamar, mes: string) {
  const { desde, hasta } = rangoDelMes(mes);
  const pedir = (page: number) =>
    llamar<Pagina>("creations_search", {
      dateStart: desde,
      dateEnd: hasta,
      excludeToolNames: SUBIDAS,
      full: true,
      perPage: POR_PAGINA,
      page,
    });
  const primera = await pedir(1);
  const ultima = Math.min(primera.pagination?.lastPage ?? 1, MAX_PAGINAS);
  const items = [...(primera.items ?? [])];
  for (let p = 2; p <= ultima; p += 4) {
    const tandas = await Promise.all(Array.from({ length: Math.min(4, ultima - p + 1) }, (_, i) => pedir(p + i)));
    for (const t of tandas) items.push(...(t.items ?? []));
  }
  return { items, cortado: (primera.pagination?.lastPage ?? 1) > MAX_PAGINAS };
}

export async function metricasMagnific(db: SupabaseClient, mes: string): Promise<MetricasMagnific | null> {
  const guardado = cache.get(mes);
  if (guardado && guardado.hasta > Date.now()) return guardado.datos;

  const datos = await conMagnific(db, async (llamar) => {
    const [{ items, cortado }, carpetas, spaces, saldo] = await Promise.all([
      creaciones(llamar, mes),
      llamar<{ items?: { reference: string; name: string }[] }>("folders_list", { onlyProjects: true }).catch(() => null),
      llamar<{ spaces?: { id: string; projectReference?: string }[] }>("spaces_list", { perPage: 100 }).catch(() => null),
      llamar<{
        credits?: { available: number; totalPlan: number; spent: number };
      }>("account_balance", {}).catch(() => null),
    ]);
    const nombres = new Map<string, string>((carpetas?.items ?? []).map((c): [string, string] => [c.reference, c.name]));
    const spacesPorProyecto = new Map<string, number>();
    for (const s of spaces?.spaces ?? [])
      if (s.projectReference) spacesPorProyecto.set(s.projectReference, (spacesPorProyecto.get(s.projectReference) ?? 0) + 1);

    // De qué Space salió cada creación: se leen los nodos de todos los Spaces (los de la app primero).
    const deLaApp = await spacesDeLaApp(db);
    const todos = [...new Set([...deLaApp.keys(), ...(spaces?.spaces ?? []).map((s) => s.id)])];
    const dueno = new Map<string, string>();
    const limite = Date.now() + PRESUPUESTO_MS;
    let leidos = 0;
    for (let i = 0; i < todos.length && Date.now() < limite; i += 4) {
      const tanda = todos.slice(i, i + 4);
      const res = await Promise.all(tanda.map((id) => creacionesDelSpace(llamar, id).catch(() => null)));
      res.forEach((cs, k) => {
        if (!cs) return;
        leidos += 1;
        for (const c of cs) dueno.set(c, tanda[k]);
      });
    }

    const lista: Creacion[] = items.map((i) => {
      const space = dueno.get(i.identifier) ?? null;
      return {
        id: i.identifier,
        herramienta: i.tool ?? "otra",
        tipo: i.kind === "video" || /video/.test(i.tool ?? "") ? "video" : "imagen",
        modelo: i.model?.name ?? i.metadata?.modelName ?? i.metadata?.mode ?? "Sin modelo",
        creditos: Number(i.metadata?.credits ?? 0),
        fecha: i.createdAt ?? "",
        proyecto: (i.projectReference && nombres.get(i.projectReference)) || "Sin proyecto",
        proyectoId: i.projectReference ?? null,
        origen: !space ? "fuera" : deLaApp.has(space) ? "app" : "manual",
        space,
        marca: space ? (deLaApp.get(space) ?? null) : null,
      };
    });
    const ids = new Set([...lista.map((c) => c.proyectoId), ...spacesPorProyecto.keys()].filter((x): x is string => Boolean(x)));
    const r: MetricasMagnific = {
      mes,
      creaciones: lista,
      proyectos: [...ids].map((id) => ({
        id,
        nombre: nombres.get(id) ?? "Sin proyecto",
        spaces: spacesPorProyecto.get(id) ?? 0,
      })),
      spaces: spaces?.spaces?.length ?? 0,
      creditos: saldo?.credits
        ? {
            disponibles: saldo.credits.available,
            plan: saldo.credits.totalPlan,
            gastados: saldo.credits.spent,
          }
        : null,
      cortado,
      spacesSinLeer: todos.length - leidos,
    };
    return r;
  });
  if (datos) cache.set(mes, { hasta: Date.now() + CACHE_MS, datos });
  return datos;
}

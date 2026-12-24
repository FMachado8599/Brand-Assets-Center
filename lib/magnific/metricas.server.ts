import type { SupabaseClient } from "@supabase/supabase-js";
import { conMagnific, type Llamar } from "./conexion.server";

/**
 * Las métricas de uso de Magnific, sacadas de lo que ya hay en la cuenta del estudio. Solo se leen cosas:
 * ninguna de estas herramientas gasta créditos.
 *
 * Lo que Magnific NO da: quién generó (la cuenta es una sola) ni si algo salió de un Space o del generador
 * directo (las creaciones no traen el Space). Por eso acá no hay "por persona" ni "Spaces vs generador".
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
  metadata?: { credits?: number; modelName?: string; mode?: string; slug?: string };
};
type Pagina = { items?: Item[]; pagination?: { lastPage?: number } };

const cache = new Map<string, { hasta: number; datos: MetricasMagnific }>();

export function rangoDelMes(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  return { desde: new Date(Date.UTC(a, m - 1, 1)).toISOString(), hasta: new Date(Date.UTC(a, m, 1) - 1).toISOString() };
}

export const MES = /^\d{4}-(0[1-9]|1[0-2])$/;

async function creaciones(llamar: Llamar, mes: string) {
  const { desde, hasta } = rangoDelMes(mes);
  const pedir = (page: number) =>
    llamar<Pagina>("creations_search", { dateStart: desde, dateEnd: hasta, excludeToolNames: SUBIDAS, full: true, perPage: POR_PAGINA, page });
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
      llamar<{ spaces?: { projectReference?: string }[] }>("spaces_list", { perPage: 100 }).catch(() => null),
      llamar<{ credits?: { available: number; totalPlan: number; spent: number } }>("account_balance", {}).catch(() => null),
    ]);
    const nombres = new Map<string, string>((carpetas?.items ?? []).map((c): [string, string] => [c.reference, c.name]));
    const spacesPorProyecto = new Map<string, number>();
    for (const s of spaces?.spaces ?? []) if (s.projectReference) spacesPorProyecto.set(s.projectReference, (spacesPorProyecto.get(s.projectReference) ?? 0) + 1);

    const lista: Creacion[] = items.map((i) => ({
      id: i.identifier,
      herramienta: i.tool ?? "otra",
      tipo: i.kind === "video" || /video/.test(i.tool ?? "") ? "video" : "imagen",
      modelo: i.model?.name ?? i.metadata?.modelName ?? i.metadata?.mode ?? "Sin modelo",
      creditos: Number(i.metadata?.credits ?? 0),
      fecha: i.createdAt ?? "",
      proyecto: (i.projectReference && nombres.get(i.projectReference)) || "Sin proyecto",
      proyectoId: i.projectReference ?? null,
    }));
    const ids = new Set([...lista.map((c) => c.proyectoId), ...spacesPorProyecto.keys()].filter((x): x is string => Boolean(x)));
    const r: MetricasMagnific = {
      mes,
      creaciones: lista,
      proyectos: [...ids].map((id) => ({ id, nombre: nombres.get(id) ?? "Sin proyecto", spaces: spacesPorProyecto.get(id) ?? 0 })),
      spaces: spaces?.spaces?.length ?? 0,
      creditos: saldo?.credits ? { disponibles: saldo.credits.available, plan: saldo.credits.totalPlan, gastados: saldo.credits.spent } : null,
      cortado,
    };
    return r;
  });
  if (datos) cache.set(mes, { hasta: Date.now() + CACHE_MS, datos });
  return datos;
}

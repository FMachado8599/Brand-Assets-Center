import { parseLink } from "@/lib/downloads/links";
import type { MediaFile, MediaInfo } from "@/lib/downloads/types";
import { FORMATOS, MESES, nombreFormato } from "./config";
import { copyTexto } from "./copy";
import { etiquetaDia } from "./fechas";
import type { Pieza, Plani } from "./types";

/**
 * Cómo se lleva una presentación a Magnific: un Space por trabajo, sea del tipo que sea ("Plani | Marca | Mes",
 * "Leads / Ads | Marca | Mes"), con un grupo por día ("Viernes 8"). Adentro del grupo, cada pieza es una fila. Qué
 * lleva la fila lo elige cada uno (NODOS): de entrada, el cuadro de texto con lo que pidió Redacción y, a la
 * derecha, sus referencias y assets como imágenes.
 *
 * Acá está solo lo que no depende de Magnific: qué piezas van, cómo se llaman y qué se le pide al Assistant.
 * Quien arma los nodos es lib/magnific/space.server.ts.
 */

/** Lo que se puede crear por pieza, en el orden en que quedan en la fila. */
export const NODOS = [
  { id: "texto", label: "Texto", detalle: "Lo que pidió Redacción" },
  { id: "imagenes", label: "Imágenes", detalle: "Las referencias y los assets, ya bajados" },
  { id: "asistente", label: "Asistente", detalle: "Escribe el prompt, con la BIBLIA como guía" },
  { id: "imagen", label: "Generador de imágenes", detalle: "Con su lista de resultados" },
  { id: "video", label: "Generador de video", detalle: "Arranca de la imagen generada o, si no hay generador, usa las referencias" },
] as const;

export type NodoId = (typeof NODOS)[number]["id"];

export const NODOS_DE_ENTRADA: NodoId[] = ["texto", "imagenes"];

/** El Assistant y los generadores trabajan a partir del texto: con ellos va siempre. */
export const necesitaTexto = (nodos: readonly NodoId[]) => nodos.some((n) => n === "asistente" || n === "imagen" || n === "video");

/** La elección, en orden y sin nada raro (viene de una preferencia guardada o de un pedido). */
export function limpiarNodos(v: unknown): NodoId[] {
  const pedidos = Array.isArray(v) ? NODOS.map((n) => n.id).filter((id) => v.includes(id)) : [];
  return necesitaTexto(pedidos) && !pedidos.includes("texto") ? ["texto", ...pedidos] : pedidos;
}

/** Los ajustes del Assistant y del generador, los mismos en todas las piezas. */
export const AJUSTES = {
  assistant: { model: "GPT56_TERRA" },
  generador: { mode: "imagen-nano-banana-3", resolution: "2k", numberOfGenerations: 3 },
} as const;

/**
 * Todo se genera en vertical 9:16 con lo importante en el 4:5 del centro: la misma imagen sirve para el feed y
 * para la historia. Solo lo apaisado (un banner ancho, un 16:9) va en 16:9.
 */
export function aspectoGenerador(p: Pick<Pieza, "proporcion" | "ancho" | "alto">): "9:16" | "16:9" {
  if (p.proporcion === "16:9") return "16:9";
  return p.proporcion === "libre" && (p.ancho ?? 0) > (p.alto ?? 0) ? "16:9" : "9:16";
}

/** "Plani" para la planificación (así se llaman desde siempre en Magnific); los demás, con el nombre de su tipo. */
export function nombreSpace(plani: Pick<Plani, "mes" | "tipo">, cliente: string, tipo: string) {
  return `${plani.tipo === "planificacion" ? "Plani" : tipo} | ${cliente} | ${MESES[plani.mes - 1]}`;
}

type PiezaMinima = Pick<Pieza, "id" | "fecha" | "orden" | "titulo" | "formato" | "adapta_de">;

export type Grupo<T> = { fecha: string; nombre: string; piezas: { nombre: string; pieza: T }[] };

/**
 * Las piezas en grupos, uno por día y en orden. Las adaptaciones a historia no van: tienen las mismas
 * indicaciones y referencias que su post.
 */
export function gruposDe<T extends PiezaMinima>(piezas: T[]): Grupo<T>[] {
  const ids = new Set(piezas.map((p) => p.id));
  const propias = piezas
    .filter((p) => !p.adapta_de || !ids.has(p.adapta_de))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.orden - b.orden);
  // "Viernes 8" alcanza mientras sea todo del mismo mes; si no, dice de cuál.
  const variosMeses = new Set(propias.map((p) => p.fecha.slice(0, 7))).size > 1;
  const grupos = new Map<string, Grupo<T>>();
  for (const pieza of propias) {
    const { fecha } = pieza;
    if (!grupos.has(fecha)) {
      const mes = variosMeses ? ` de ${MESES[Number(fecha.slice(5, 7)) - 1].toLowerCase()}` : "";
      grupos.set(fecha, { fecha, nombre: etiquetaDia(fecha) + mes, piezas: [] });
    }
    const delDia = grupos.get(fecha)!.piezas;
    // Sin los signos con los que Magnific escribe las menciones: el nombre también va adentro de una.
    const base = pieza.titulo.replace(/[:@[\]]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || FORMATOS[pieza.formato].label;
    let nombre = base;
    for (let n = 2; delDia.some((x) => x.nombre === nombre); n++) nombre = `${base} (${n})`;
    delDia.push({ nombre, pieza });
  }
  return [...grupos.values()];
}

/** El cuadro de texto de la pieza: qué es y lo que pidió Redacción. En un carrusel, slide por slide. */
export function textoDe(p: Pick<Pieza, "titulo" | "formato" | "proporcion" | "ancho" | "alto" | "instrucciones" | "slides">) {
  const medida = p.formato === "banner" && p.ancho && p.alto ? ` ${p.ancho}×${p.alto}` : "";
  const slides = p.formato === "carrusel" ? p.slides.map((s, i) => (s.instruccion.trim() ? `Slide ${i + 1}: ${s.instruccion.trim()}` : "")) : [];
  return [[p.titulo.trim(), nombreFormato(p.formato, p.proporcion) + medida].filter(Boolean).join(" · "), p.instrucciones.trim(), ...slides]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Lo que se le pide al Assistant. Va en inglés, como la BIBLIA. Cada parte es cómo se nombra ese nodo (la
 * mención de Magnific o, en el plan que se baja, "@Nombre"); lo que la pieza no tiene va en null o vacío.
 */
export function instruccionAssistant(n: {
  biblia: string | null;
  referencias: string[];
  producto: string[];
  indicaciones: string;
  aspecto: "9:16" | "16:9";
}) {
  const [principal, ...otras] = n.referencias;
  const producto = n.producto.length ? `the product in ${n.producto.join(" and ")}` : "the product";
  const partes = [n.biblia ? `Using ${n.biblia} as guide, write one image prompt:` : "Write one image prompt for Nano Banana 3:"];
  partes.push(
    principal
      ? `Recreate ${principal} but replacing its product with ${producto} and eliminating the text, the logos and any other brand of the reference.` +
          (otras.length ? `\nUse ${otras.join(", ")} as extra references for mood and composition.` : "")
      : `Create a photorealistic scene with ${producto} as the hero.`
  );
  partes.push(
    `Follow the art direction in ${n.indicaciones}. It is written in Spanish and may mention copy or design notes: take only what describes the image, never write it as text.`
  );
  partes.push(
    [
      "Make sure the product fits the composition in terms of tone, shadows, lights and reflections.",
      "Make sure the product keeps its proportions and its label design exactly.",
      n.aspecto === "9:16"
        ? "Vertical 9:16, with the main subject inside the central 4:5 area and a calm area at the top for a text overlay added later in design."
        : "Horizontal 16:9, with a calm area on one side for a text overlay added later in design.",
      "Do not write any overlay text.",
    ].join("\n")
  );
  return partes.join("\n\n");
}

/** Si es un link del que la app sabe sacar la imagen (Pinterest o Instagram). */
export function linkConImagen(url: string) {
  const link = parseLink(url);
  return link && (link.platform === "pinterest" || link.platform === "instagram") ? link : null;
}

/** Cuántas imágenes se toman, como mucho, de un mismo posteo. */
const MAX_POR_POSTEO = 4;

export type ImagenDeLink = { url: string; ext: string };

/**
 * Las imágenes de un posteo que sirven de referencia: las fotos tal cual y, de un video, su portada. Si el link
 * apunta a una foto del carrusel (?img_index=3), solo esa.
 */
export function imagenesDe(info: Pick<MediaInfo, "files">, url: string): ImagenDeLink[] {
  const imagen = (f: MediaFile): ImagenDeLink | null =>
    f.kind === "image" ? { url: f.url, ext: f.ext } : f.cover ? { url: f.cover.url, ext: f.cover.ext } : null;
  const elegida = Number(url.match(/[?&]img_index=(\d+)/)?.[1]);
  const archivos = elegida && info.files[elegida - 1] ? [info.files[elegida - 1]] : info.files;
  return archivos.flatMap((f) => imagen(f) ?? []).slice(0, MAX_POR_POSTEO);
}

/* ───────────── El plan en un archivo ───────────── */

export type ReferenciaPlan = { url: string; label: string; imagenes?: ImagenDeLink[]; error?: string };

/**
 * El plan de la presentación como datos (.json): lo mismo que arma la app, para dárselo a Claude (con la
 * conexión de Magnific) si la app no está conectada.
 */
export type PlanMagnific = {
  version: number;
  space: string;
  ajustes: typeof AJUSTES;
  grupos: {
    nombre: string;
    fecha: string;
    piezas: {
      nombre: string;
      formato: string;
      aspecto: "9:16" | "16:9";
      texto: string;
      copy: string;
      instruccionAssistant: string;
      referencias: ReferenciaPlan[];
      /** Las que Redacción subió al Drive: no tienen link público, se bajan desde la app. */
      referenciasEnDrive: string[];
      assets: { url: string; label: string }[];
    }[];
  }[];
};

export function armarPlanMagnific(plani: Plani, cliente: string, tipo: string, piezas: Pieza[]): PlanMagnific {
  return {
    version: 2,
    space: nombreSpace(plani, cliente, tipo),
    ajustes: AJUSTES,
    grupos: gruposDe(piezas).map((g) => ({
      nombre: g.nombre,
      fecha: g.fecha,
      piezas: g.piezas.map(({ nombre, pieza: p }) => {
        const enDrive = p.medios.filter((m) => m.rol === "referencia").map((m) => m.nombre);
        const aspecto = aspectoGenerador(p);
        return {
          nombre,
          formato: nombreFormato(p.formato, p.proporcion),
          aspecto,
          texto: textoDe(p),
          copy: copyTexto(p),
          instruccionAssistant: instruccionAssistant({
            biblia: "@BIBLIA",
            referencias: p.referencias.length || enDrive.length ? [`@Referencia — ${nombre}`] : [],
            producto: [`@Producto — ${nombre}`],
            indicaciones: `@${nombre}`,
            aspecto,
          }),
          referencias: p.referencias.map((l) => ({ url: l.url, label: l.label })),
          referenciasEnDrive: enDrive,
          assets: p.assets.map((l) => ({ url: l.url, label: l.label })),
        };
      }),
    })),
  };
}

export function nombrePlanMagnific(plani: Plani, cliente: string) {
  return `${cliente} - ${MESES[plani.mes - 1]} ${plani.anio} - plan para Magnific.json`.replace(/[<>:"/\\|?*]+/g, "-");
}

/**
 * Completa las referencias de Pinterest e Instagram con sus imágenes, usando lo mismo que Descargas (`leer`
 * pide /api/descargas/info). Un link que falla no frena a los demás: queda con su `error`. Los de otras webs
 * se dejan como están. De a pocos a la vez, para no saturar a Instagram.
 */
export async function resolverReferencias(plan: PlanMagnific, leer: (url: string) => Promise<MediaInfo>): Promise<PlanMagnific> {
  const cola = plan.grupos.flatMap((g) => g.piezas).flatMap((p) => p.referencias).filter((r) => linkConImagen(r.url));
  const trabajador = async () => {
    for (let ref = cola.shift(); ref; ref = cola.shift()) {
      try {
        const imagenes = imagenesDe(await leer(ref.url), ref.url);
        if (imagenes.length) ref.imagenes = imagenes;
        else ref.error = "El posteo no tiene imágenes para bajar";
      } catch (e) {
        ref.error = e instanceof Error ? e.message : "No se pudo leer el link";
      }
    }
  };
  await Promise.all([trabajador(), trabajador(), trabajador()]);
  return plan;
}

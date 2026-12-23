import { parseLink } from "@/lib/downloads/links";
import type { MediaInfo } from "@/lib/downloads/types";
import { nombreFormato } from "./config";
import { copyTexto } from "./copy";
import { etiquetaDia } from "./fechas";
import { MESES } from "./config";
import type { Pieza, Plani, Proporcion } from "./types";

/**
 * El plan de la presentación para armar su Space en Magnific ("Plani | Marca | Mes"), con el
 * esquema de siempre: un panel por día de publicación con las referencias, un Assistant que escribe
 * el prompt (guiado por la BIBLIA), un generador de imágenes y su lista de resultados.
 *
 * Es solo datos (JSON): no habla con Magnific. Lo lee quien arma el Space (hoy Claude con la conexión
 * de Magnific; después puede ser la propia app). Las referencias son links: los de Pinterest o
 * Instagram se bajan con Descargas antes de subirlos al Space.
 */

export const PLAN_MAGNIFIC_VERSION = 1;

/** Lo que va en la instrucción del Assistant: la base es la misma para todos los días. */
export const INSTRUCCION_ASSISTANT =
  "Using @BIBLIA as guide, write one Nano Banana 3 edit prompt. Recreate the attached reference in the requested aspect ratio, " +
  "replacing the product with the one in the attached product image and eliminating any added text, arrows, watermarks and third-party logos. " +
  "Match tone, shadows, lights and reflections. Keep the main subject inside the central 4:5 area, with clean space for a text overlay added later in design. " +
  "Do not write any overlay text. End the prompt with a keep clause: people, camera angle, lighting and setting stay unchanged.";

/**
 * Un link de inspiración. Si es de Pinterest o Instagram, `imagenes` trae lo que se baja de ahí
 * (links directos, públicos y por unos días); si no se pudo leer, `error` dice por qué.
 */
export type ReferenciaMagnific = {
  url: string;
  label: string;
  plataforma?: "pinterest" | "instagram";
  imagenes?: { url: string; ancho?: number; alto?: number; video?: boolean }[];
  error?: string;
};

export type PiezaMagnific = {
  id: string;
  titulo: string;
  formato: string;
  /** "9:16", "4:5"… o null si la medida es libre (banners). */
  aspectRatio: string | null;
  indicaciones: string;
  /** Una indicación por slide, solo en los carruseles. */
  slides: string[];
  copy: string;
  /** Links de inspiración (Pinterest, Instagram, webs): lo que va como Referencia en el panel. */
  referencias: ReferenciaMagnific[];
  /** Links de assets (producto, logos): lo que va como imagen del producto. */
  assets: { url: string; label: string }[];
  /** Nombres de las referencias subidas a Drive (no tienen link público: se bajan desde la app). */
  referenciasEnDrive: string[];
};

export type PanelMagnific = { nombre: string; fecha: string; piezas: PiezaMagnific[] };

export type PlanMagnific = {
  version: number;
  space: { nombre: string; marca: string; anio: number; mes: number };
  /** El texto de la guía de prompts, si la marca la tiene cargada (si no, va en null y se usa la del Space anterior). */
  biblia: string | null;
  assistant: { instrucciones: string; modelo: string };
  generador: { modelo: string; aspectRatio: string; resolucion: string; generaciones: number };
  paneles: PanelMagnific[];
};

const aspecto = (p: Proporcion) => (p === "libre" ? null : p);

export function nombreSpace(plani: Plani, cliente: string) {
  return `Plani | ${cliente} | ${MESES[plani.mes - 1]}`;
}

export function armarPlanMagnific(plani: Plani, cliente: string, piezas: Pieza[], opciones: { biblia?: string | null } = {}): PlanMagnific {
  const ordenadas = [...piezas].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.orden - b.orden);
  const porDia = new Map<string, PanelMagnific>();
  for (const p of ordenadas) {
    const panel = porDia.get(p.fecha) ?? { nombre: etiquetaDia(p.fecha), fecha: p.fecha, piezas: [] };
    panel.piezas.push({
      id: p.id,
      titulo: p.titulo,
      formato: nombreFormato(p.formato, p.proporcion),
      aspectRatio: aspecto(p.proporcion),
      indicaciones: p.instrucciones,
      slides: p.formato === "carrusel" ? p.slides.map((s) => s.instruccion) : [],
      copy: copyTexto(p),
      referencias: p.referencias.map((l) => ({ url: l.url, label: l.label })),
      assets: p.assets.map((l) => ({ url: l.url, label: l.label })),
      referenciasEnDrive: p.medios.filter((m) => m.rol === "referencia").map((m) => m.nombre),
    });
    porDia.set(p.fecha, panel);
  }
  return {
    version: PLAN_MAGNIFIC_VERSION,
    space: { nombre: nombreSpace(plani, cliente), marca: cliente, anio: plani.anio, mes: plani.mes },
    biblia: opciones.biblia ?? null,
    assistant: { instrucciones: INSTRUCCION_ASSISTANT, modelo: "GPT56_TERRA" },
    generador: { modelo: "imagen-nano-banana-3", aspectRatio: "9:16", resolucion: "2k", generaciones: 3 },
    paneles: [...porDia.values()],
  };
}

export function nombrePlanMagnific(plani: Plani, cliente: string) {
  return `${cliente} - ${MESES[plani.mes - 1]} ${plani.anio} - plan para Magnific.json`.replace(/[<>:"/\\|?*]+/g, "-");
}

/** De un posteo, las imágenes que sirven de referencia: las fotos tal cual y, de un video, su portada. */
export function imagenesDe(info: Pick<MediaInfo, "files">): NonNullable<ReferenciaMagnific["imagenes"]> {
  return info.files.flatMap((f) => {
    if (f.kind === "image") return [{ url: f.url, ancho: f.width, alto: f.height }];
    return f.cover ? [{ url: f.cover.url, ancho: f.cover.width, alto: f.cover.height, video: true }] : [];
  });
}

/**
 * Completa las referencias de Pinterest e Instagram con sus imágenes, usando lo mismo que Descargas
 * (`leer` pide /api/descargas/info). Un link que falla no frena a los demás: queda con su `error`.
 * Los de otras webs se dejan como están. De a pocos a la vez para no saturar a Instagram.
 */
export async function resolverReferencias(
  plan: PlanMagnific,
  leer: (url: string) => Promise<MediaInfo>,
  alAvanzar?: (hechas: number, total: number) => void
): Promise<PlanMagnific> {
  const pendientes: ReferenciaMagnific[] = [];
  for (const panel of plan.paneles)
    for (const pieza of panel.piezas)
      for (const ref of pieza.referencias) {
        const link = parseLink(ref.url);
        if (link && (link.platform === "pinterest" || link.platform === "instagram")) {
          ref.plataforma = link.platform;
          pendientes.push(ref);
        }
      }

  let hechas = 0;
  const cola = [...pendientes];
  const trabajador = async () => {
    for (let ref = cola.shift(); ref; ref = cola.shift()) {
      try {
        const imagenes = imagenesDe(await leer(ref.url));
        if (imagenes.length) ref.imagenes = imagenes;
        else ref.error = "El posteo no tiene imágenes para bajar";
      } catch (e) {
        ref.error = e instanceof Error ? e.message : "No se pudo leer el link";
      }
      alAvanzar?.(++hechas, pendientes.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, pendientes.length) }, trabajador));
  return plan;
}

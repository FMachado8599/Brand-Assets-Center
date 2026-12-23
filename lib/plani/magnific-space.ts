import { parseLink } from "@/lib/downloads/links";
import type { MediaFile, MediaInfo } from "@/lib/downloads/types";
import { FORMATOS, MESES, nombreFormato } from "./config";
import { copyTexto } from "./copy";
import { etiquetaDia } from "./fechas";
import type { Pieza, Plani } from "./types";

/**
 * Cómo se lleva una presentación a Magnific: un Space "Plani | Marca | Mes" con un nodo de texto BIBLIA (la
 * guía de prompts) y un panel por pieza, llamado como su día ("Viernes 8"). En cada panel, de izquierda a
 * derecha: las referencias, el producto, las indicaciones de Redacción, un Assistant que escribe el prompt, un
 * generador de imágenes y la lista de resultados.
 *
 * Acá está solo lo que no depende de Magnific: qué piezas van, cómo se llaman y qué se le pide al Assistant.
 * Quien arma los nodos es lib/magnific/space.server.ts.
 */

/** Los ajustes del Assistant y del generador, los mismos en todos los paneles. */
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

export function nombreSpace(plani: Pick<Plani, "mes">, cliente: string) {
  return `Plani | ${cliente} | ${MESES[plani.mes - 1]}`;
}

type PiezaMinima = Pick<Pieza, "id" | "fecha" | "orden" | "titulo" | "formato" | "adapta_de">;

/** Las piezas que llevan panel, en orden, con su nombre. Las adaptaciones a historia no: usan la imagen de su post. */
export function panelesDe<T extends PiezaMinima>(piezas: T[]): { nombre: string; pieza: T }[] {
  const ids = new Set(piezas.map((p) => p.id));
  const propias = piezas
    .filter((p) => !p.adapta_de || !ids.has(p.adapta_de))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.orden - b.orden);
  const porDia = new Map<string, number>();
  for (const p of propias) porDia.set(p.fecha, (porDia.get(p.fecha) ?? 0) + 1);
  const usados = new Map<string, number>();
  return propias.map((pieza) => {
    let nombre = etiquetaDia(pieza.fecha);
    // Con más de una pieza en el día, el nombre dice cuál es.
    if (porDia.get(pieza.fecha)! > 1) nombre += ` · ${pieza.titulo.trim().slice(0, 40) || FORMATOS[pieza.formato].label}`;
    const n = (usados.get(nombre) ?? 0) + 1;
    usados.set(nombre, n);
    return { nombre: n > 1 ? `${nombre} (${n})` : nombre, pieza };
  });
}

/** Lo que pidió Redacción, para el nodo de indicaciones. En un carrusel, slide por slide. */
export function indicacionesDe(p: Pick<Pieza, "titulo" | "formato" | "instrucciones" | "slides">) {
  const slides = p.formato === "carrusel" ? p.slides.map((s, i) => (s.instruccion.trim() ? `Slide ${i + 1}: ${s.instruccion.trim()}` : "")) : [];
  return [p.titulo.trim(), p.instrucciones.trim(), ...slides].filter(Boolean).join("\n\n");
}

/**
 * Lo que se le pide al Assistant. Va en inglés, como la BIBLIA. Cada parte es cómo se nombra ese nodo (la
 * mención de Magnific o, en el plan que se baja, "@Nombre"); lo que la pieza no tiene va en null o vacío.
 */
export function instruccionAssistant(n: {
  biblia: string | null;
  referencias: string[];
  producto: string[];
  indicaciones: string | null;
  aspecto: "9:16" | "16:9";
}) {
  const [principal, ...otras] = n.referencias;
  const producto = n.producto.join(" and ");
  const partes = [n.biblia ? `Using ${n.biblia} as guide, write one image prompt:` : "Write one image prompt for Nano Banana 3:"];
  partes.push(
    principal
      ? `Recreate ${principal} but replacing its product with the one in ${producto} and eliminating the text, the logos and any other brand of the reference.` +
          (otras.length ? `\nUse ${otras.join(", ")} as extra references for mood and composition.` : "")
      : `Create a photorealistic scene with the product in ${producto} as the hero.`
  );
  if (n.indicaciones)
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
  paneles: {
    nombre: string;
    fecha: string;
    formato: string;
    aspecto: "9:16" | "16:9";
    indicaciones: string;
    copy: string;
    instruccionAssistant: string;
    referencias: ReferenciaPlan[];
    /** Las que Redacción subió al Drive: no tienen link público, se bajan desde la app. */
    referenciasEnDrive: string[];
    assets: { url: string; label: string }[];
  }[];
};

export function armarPlanMagnific(plani: Plani, cliente: string, piezas: Pieza[]): PlanMagnific {
  return {
    version: 1,
    space: nombreSpace(plani, cliente),
    ajustes: AJUSTES,
    paneles: panelesDe(piezas).map(({ nombre, pieza: p }) => {
      const indicaciones = indicacionesDe(p);
      const enDrive = p.medios.filter((m) => m.rol === "referencia").map((m) => m.nombre);
      const aspecto = aspectoGenerador(p);
      return {
        nombre,
        fecha: p.fecha,
        formato: nombreFormato(p.formato, p.proporcion),
        aspecto,
        indicaciones,
        copy: copyTexto(p),
        instruccionAssistant: instruccionAssistant({
          biblia: "@BIBLIA",
          referencias: p.referencias.length || enDrive.length ? [`@Referencia — ${nombre}`] : [],
          producto: [`@Producto — ${nombre}`],
          indicaciones: indicaciones ? `@Indicaciones — ${nombre}` : null,
          aspecto,
        }),
        referencias: p.referencias.map((l) => ({ url: l.url, label: l.label })),
        referenciasEnDrive: enDrive,
        assets: p.assets.map((l) => ({ url: l.url, label: l.label })),
      };
    }),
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
  const cola = plan.paneles.flatMap((d) => d.referencias).filter((r) => linkConImagen(r.url));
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

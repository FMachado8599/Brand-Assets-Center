import { textoDe, type OptionalColor, type Page, type PageElement, type Presentation, type TextContent } from "./api";

/**
 * Cómo la app entiende la plantilla de Google Slides. La diseña el estudio, con su decoración, y
 * le pone unas marcas para que la app sepa qué es cada cosa:
 *
 *  - En las notas del orador de cada slide modelo: "app: post 4:5", "app: carrusel", "app: reel"…
 *    (ver MODELOS). Los modelos van al final, ocultos: la app los copia por cada pieza.
 *  - En las notas del slide del cierre ("¡Gracias!"): "app: cierre". Los slides de las piezas van
 *    justo antes.
 *  - En el texto: {{fecha}}, {{copy}}, {{hora}}, {{enlace}}, {{estado agencia}}… (ver MARCAS). La
 *    app los cambia por los datos de la pieza, con el mismo formato que tiene la marca. Los estados
 *    van resaltados solo cuando corresponde (la agencia, si está programada; el cliente, si la
 *    aprobó), con el color de resaltado que tenga alguno en el modelo (o verde).
 *  - En el texto alternativo de los lugares (imágenes o formas): "app: imagen 1", "app: imagen 2"…,
 *    "app: portada" (la tapa de un reel) y "app: redes" (los íconos de las redes, uno por ícono).
 *  - En las notas del calendario: "app: calendario" (ver calendario.ts). En las del feed: "app: feed"
 *    (ver feed.ts). Son slides fijos, pero la app los tiene al día con la plani.
 *
 * Google no deja copiar slides de una presentación a otra: por eso los modelos viajan adentro de
 * cada presentación (se copia la plantilla entera al crearla).
 */

export const MODELOS = [
  { clave: "post-1:1", label: "Post 1:1" },
  { clave: "post-4:5", label: "Post 4:5" },
  { clave: "carrusel", label: "Carrusel (portada)" },
  { clave: "carrusel-slides", label: "Carrusel (slides)" },
  { clave: "reel", label: "Reel" },
  { clave: "historia", label: "Historia" },
  { clave: "historias", label: "Historias" },
  { clave: "banner", label: "Banner" },
] as const;

export type ModeloClave = (typeof MODELOS)[number]["clave"];
const CLAVES = new Set<string>(MODELOS.map((m) => m.clave));

/** Las marcas de texto que entiende la app (las de la presentación entera y las de cada pieza). */
export const MARCAS = [
  "fecha",
  "titulo",
  "copy",
  "hora",
  "enlace",
  "estado agencia",
  "estado cliente",
  "formato",
  "redes",
  "cta",
  "titulo anuncio",
  "tipo",
  "mes",
  "año",
  "marca",
] as const;
export type Marca = (typeof MARCAS)[number];

/** Lo que dice el link de {{enlace}}. */
export const TEXTO_ENLACE = "Ver en Drive";

/** "Post 4:5", "carrusel  Slides" → "post-4:5", "carrusel-slides" (sin tildes ni mayúsculas). */
export function normalizarMarca(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[\s_-]+/g, "-");
}

/** La marca de texto que corresponde a lo escrito entre llaves ("Estado  Agencia" → "estado agencia"). */
export function marcaDe(dentro: string): Marca | null {
  const n = normalizarMarca(dentro).replace(/-/g, " ");
  if (n === "ano" || n === "anio") return "año";
  const marca = MARCAS.find((m) => normalizarMarca(m).replace(/-/g, " ") === n);
  return marca ?? null;
}

const LLAVES = /\{\{([^{}]{1,40})\}\}/g;

/** Las marcas que aparecen en un texto, tal cual están escritas ("{{ Fecha }}") → cuál es. */
function marcasEn(texto: string, out: Map<string, Marca>) {
  for (const m of texto.matchAll(LLAVES)) {
    const marca = marcaDe(m[1]);
    if (marca) out.set(m[0], marca);
  }
}

/** "app: post 4:5" en un texto (notas o texto alternativo) → "post-4:5". */
export function etiquetaApp(texto: string | undefined) {
  const m = texto?.match(/app\s*:\s*([^\n\r]+)/i);
  return m ? normalizarMarca(m[1]) : null;
}

export type Lugar = {
  /** imagen (con su número, desde 1), portada o redes. */
  tipo: "imagen" | "portada" | "redes";
  n: number;
  /** El índice del elemento entre los del slide modelo (los de arriba de todo, no los de adentro de un grupo). */
  indice: number;
  el: PageElement;
};

/** Un texto con {{enlace}}: en un shape o en una celda de una tabla. */
export type TextoEnlace = { indice: number; celda: { fila: number; columna: number } | null; texto: string };

/** Un texto con un estado: se resalta o no según la pieza. `literal` es la marca como está escrita. */
export type TextoEstado = TextoEnlace & { marca: "estado agencia" | "estado cliente"; literal: string };

/** El resaltado si ningún estado del modelo tiene uno: verde, como con resaltador. */
export const RESALTADO_VERDE: OptionalColor = { opaqueColor: { rgbColor: { red: 0, green: 1, blue: 0 } } };

/** El color de resaltado del texto en ese índice, si tiene. */
function resaltadoEn(t: TextContent | undefined, indice: number): OptionalColor | null {
  for (const e of t?.textElements ?? []) {
    // Google no manda los índices que valen 0.
    if (e.textRun && (e.startIndex ?? 0) <= indice && indice < (e.endIndex ?? 0)) {
      const c = e.textRun.style?.backgroundColor;
      return c?.opaqueColor ? c : null;
    }
  }
  return null;
}

export type Modelo = {
  clave: ModeloClave;
  id: string;
  oculto: boolean;
  elementos: PageElement[];
  lugares: Lugar[];
  /** Cuántas imágenes lleva (el número más alto de "app: imagen N"). */
  imagenes: number;
  /** Las marcas de texto que tiene, como están escritas → cuál es. */
  marcas: Map<string, Marca>;
  enlaces: TextoEnlace[];
  estados: TextoEstado[];
  /** Con qué se resaltan los estados (el que tenga alguno en el modelo, o verde). */
  resaltado: OptionalColor;
};

/** Un slide que armó la app: "app_<pieza>_<versión>_<página>" (ver lib/plani/slides/sync.server.ts). */
export type Generada = { id: string; clave: string; version: string; pagina: number };
export const ID_GENERADA = /^app_([0-9a-f]{8})_([0-9a-f]{6})_(\d{1,2})$/;

export type Plantilla = {
  modelos: Map<ModeloClave, Modelo>;
  /** El slide del cierre: los de las piezas van antes. */
  cierre: string | null;
  generadas: Generada[];
  /** Todos los slides, en orden. */
  orden: string[];
  /** Los que no son modelos ni de piezas (portada, calendario, cierre…). */
  fijas: string[];
  /** Las marcas de texto de los fijos (ej: {{mes}} en la portada). */
  marcasFijas: Map<string, Marca>;
  /** El slide del calendario ("app: calendario"), si tiene. */
  calendario: Page | null;
  /** El slide del feed ("app: feed"), si tiene. */
  feed: Page | null;
  /** Modelos repetidos o marcas que no se entienden, para avisar. */
  avisos: string[];
};

const notasDe = (s: Page) =>
  (s.slideProperties?.notesPage?.pageElements ?? []).map((e) => textoDe(e.shape?.text)).join("\n");

/** Todo el texto de un elemento (shape, tabla o grupo), para buscar marcas. */
function textosDe(el: PageElement): string[] {
  if (el.shape?.text) return [textoDe(el.shape.text)];
  if (el.table) return (el.table.tableRows ?? []).flatMap((r) => (r.tableCells ?? []).map((c) => textoDe(c.text)));
  if (el.elementGroup) return (el.elementGroup.children ?? []).flatMap(textosDe);
  return [];
}

function lugarDe(el: PageElement, indice: number): Lugar | null {
  const e = etiquetaApp(el.description) ?? etiquetaApp(el.title);
  if (!e) return null;
  if (e === "portada") return { tipo: "portada", n: 1, indice, el };
  if (e === "redes" || e === "red") return { tipo: "redes", n: 1, indice, el };
  const m = e.match(/^(?:imagen|foto|slide|historia)?-?(\d{1,2})$/);
  if (m && Number(m[1]) >= 1) return { tipo: "imagen", n: Number(m[1]), indice, el };
  return null;
}

function leerModelo(clave: ModeloClave, s: Page): Modelo {
  const elementos = s.pageElements ?? [];
  const lugares: Lugar[] = [];
  const marcas = new Map<string, Marca>();
  const enlaces: TextoEnlace[] = [];
  const estados: TextoEstado[] = [];
  let resaltado: OptionalColor | null = null;
  const estadosEn = (indice: number, celda: TextoEnlace["celda"], t: TextContent | undefined) => {
    const texto = textoDe(t);
    const vistos = new Set<string>();
    for (const m of texto.matchAll(LLAVES)) {
      const marca = marcaDe(m[1]);
      if (marca !== "estado agencia" && marca !== "estado cliente") continue;
      resaltado ??= resaltadoEn(t, m.index!);
      if (vistos.has(m[0].toLowerCase())) continue;
      vistos.add(m[0].toLowerCase());
      estados.push({ indice, celda, texto, marca, literal: m[0] });
    }
  };
  elementos.forEach((el, indice) => {
    const lugar = lugarDe(el, indice);
    if (lugar) lugares.push(lugar);
    textosDe(el).forEach((t) => marcasEn(t, marcas));
    // El link de {{enlace}} solo se puede poner en shapes y tablas de arriba de todo (los de adentro
    // de un grupo cambian de id al copiarse).
    if (el.shape?.text) {
      const texto = textoDe(el.shape.text);
      if (/\{\{\s*enlace\s*\}\}/i.test(texto)) enlaces.push({ indice, celda: null, texto });
      estadosEn(indice, null, el.shape.text);
    }
    el.table?.tableRows?.forEach((r, fila) =>
      r.tableCells?.forEach((c, columna) => {
        const texto = textoDe(c.text);
        if (/\{\{\s*enlace\s*\}\}/i.test(texto)) enlaces.push({ indice, celda: { fila, columna }, texto });
        estadosEn(indice, { fila, columna }, c.text);
      })
    );
  });
  const imagenes = Math.max(0, ...lugares.filter((l) => l.tipo === "imagen").map((l) => l.n));
  return {
    clave,
    id: s.objectId,
    oculto: s.slideProperties?.isSkipped === true,
    elementos,
    lugares,
    imagenes,
    marcas,
    enlaces,
    estados,
    resaltado: resaltado ?? RESALTADO_VERDE,
  };
}

export function leerPlantilla(p: Presentation): Plantilla {
  const modelos = new Map<ModeloClave, Modelo>();
  const generadas: Generada[] = [];
  const fijas: string[] = [];
  const marcasFijas = new Map<string, Marca>();
  const avisos: string[] = [];
  let cierre: string | null = null;
  let calendario: Page | null = null;
  let feed: Page | null = null;

  for (const s of p.slides ?? []) {
    const gen = s.objectId.match(ID_GENERADA);
    if (gen) {
      generadas.push({ id: s.objectId, clave: gen[1], version: gen[2], pagina: Number(gen[3]) });
      continue;
    }
    const etiqueta = etiquetaApp(notasDe(s));
    if (etiqueta && CLAVES.has(etiqueta)) {
      const clave = etiqueta as ModeloClave;
      if (modelos.has(clave)) avisos.push(`Hay más de un modelo "${clave}": se usa el primero.`);
      else modelos.set(clave, leerModelo(clave, s));
      continue;
    }
    if (etiqueta === "cierre") cierre ??= s.objectId;
    else if (etiqueta === "calendario") calendario ??= s;
    else if (etiqueta === "feed") feed ??= s;
    else if (etiqueta) avisos.push(`No entiendo la marca "app: ${etiqueta}" de un slide: lo dejo como está.`);
    fijas.push(s.objectId);
    (s.pageElements ?? []).forEach((el) => textosDe(el).forEach((t) => marcasEn(t, marcasFijas)));
  }

  return { modelos, cierre, generadas, orden: (p.slides ?? []).map((s) => s.objectId), fijas, marcasFijas, calendario, feed, avisos };
}

/**
 * Por qué una presentación no sirve de plantilla, cuando no tiene ningún modelo. Dice qué archivo leyó
 * y cuántos slides tiene: lo más común es haber pegado otra (la original, sin marcar).
 */
export function sinModelos(p: ReturnType<typeof leerPlantilla>, nombre?: string) {
  const n = p.orden.length;
  const raras = p.avisos.filter((a) => a.startsWith("No entiendo"));
  return (
    `Leí ${nombre ? `"${nombre}"` : "la presentación"} (${n === 1 ? "1 slide" : `${n} slides`}) y ningún slide es un modelo: ` +
    'cada modelo lleva en las notas del orador "app: post 4:5", "app: carrusel", "app: historia"…' +
    (raras.length ? ` ${raras.join(" ")}` : "")
  );
}

/** Para mostrar qué modelos tiene una plantilla ("Post 4:5, Carrusel (portada)…"). */
export const nombresModelos = (claves: Iterable<ModeloClave>) => {
  const set = new Set(claves);
  return MODELOS.filter((m) => set.has(m.clave)).map((m) => m.label);
};

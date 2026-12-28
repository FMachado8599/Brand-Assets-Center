import type { Plataforma } from "../types";

/**
 * Lee una presentación en PowerPoint (.pptx), en el navegador. Las de Google Slides llegan así: bajadas a mano
 * (Archivo → Descargar → PowerPoint) o por su link (app/api/plani/slides). En ese formato vienen también los
 * comentarios abiertos, cada uno con su slide (los resueltos se piden aparte: app/api/plani/slides/comentarios).
 *
 * Acá solo se saca lo que dice cada slide. Qué significa (el día, el copy…) lo decide lib/plani/importar/piezas.ts.
 */

export type Texto = { texto: string; links: string[] };

export type SlideLeida = {
  /** El número de slide, desde 1. */
  n: number;
  oculta: boolean;
  /** Los cuadros de texto, en orden (sin el número de página). */
  textos: Texto[];
  /** Las celdas de las tablas, en orden. */
  celdas: Texto[];
  /** Las notas del orador. */
  notas: string;
  /** Los comentarios, del más viejo al más nuevo, con sus respuestas. */
  comentarios: string[];
  /** Las redes, si usa los íconos de la plantilla del estudio. */
  redes: Plataforma[];
  /** La pieza de la app de la que salió el slide (los primeros 8 caracteres de su id), si lo armó la app. */
  pieza: string | null;
};

const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

type Rel = { tipo: string; destino: string };

const xml = (s: string) => new DOMParser().parseFromString(s, "application/xml");
const todos = (el: Element | Document, ns: string, nombre: string) => Array.from(el.getElementsByTagNameNS(ns, nombre));
const hijos = (el: Element, nombre: string) => Array.from(el.children).filter((c) => c.localName === nombre);

/** Google llena los textos de espacios duros. */
const limpiar = (s: string) => s.replace(/\u00a0/g, " ").replace(/[ \t]+\n/g, "\n").trim();

/** "../comments/comment1.xml" desde "ppt/slides/slide6.xml" → "ppt/comments/comment1.xml". */
function ruta(base: string, destino: string) {
  if (destino.startsWith("/")) return destino.slice(1);
  const partes = base.split("/").slice(0, -1);
  for (const p of destino.split("/")) {
    if (p === "..") partes.pop();
    else if (p !== ".") partes.push(p);
  }
  return partes.join("/");
}

/** El texto de un cuadro, una celda o un comentario: un párrafo por línea. El número de página no cuenta. */
function textoDe(el: Element) {
  const parrafos = todos(el, A, "p").map((p) =>
    Array.from(p.children)
      .map((c) => {
        if (c.localName === "br") return "\n";
        if (c.localName === "fld" && c.getAttribute("type") === "slidenum") return "";
        return hijos(c, "t").map((t) => t.textContent ?? "").join("");
      })
      .join("")
  );
  return limpiar(parrafos.join("\n"));
}

function conLinks(el: Element, rels: Map<string, Rel>): Texto {
  const links = todos(el, A, "hlinkClick")
    .map((h) => rels.get(h.getAttributeNS(R, "id") ?? "")?.destino ?? "")
    .filter((u) => /^https?:/i.test(u));
  return { texto: textoDe(el), links: [...new Set(links)] };
}

/** La imagen con los íconos de las redes de la plantilla: seis en fila, y cada slide la recorta para mostrar uno. */
const ICONOS: Plataforma[] = ["facebook", "instagram", "x", "linkedin", "youtube", "tiktok"];

type Imagen = { destino: string; nombre: string; izquierda: number; derecha: number; arriba: number; abajo: number };

function imagenesDe(slide: Document, rels: Map<string, Rel>): Imagen[] {
  return Array.from(slide.getElementsByTagName("*"))
    .filter((e) => e.localName === "pic")
    .map((pic) => {
      const blip = todos(pic, A, "blip")[0];
      const recorte = todos(pic, A, "srcRect")[0];
      const datos = Array.from(pic.getElementsByTagName("*")).find((e) => e.localName === "cNvPr");
      const lado = (l: string) => Number(recorte?.getAttribute(l) ?? 0) / 100_000;
      return {
        destino: rels.get(blip?.getAttributeNS(R, "embed") ?? "")?.destino ?? "",
        nombre: `${datos?.getAttribute("title") ?? ""} ${datos?.getAttribute("descr") ?? ""}`,
        izquierda: lado("l"),
        derecha: 1 - lado("r"),
        arriba: lado("t"),
        abajo: 1 - lado("b"),
      };
    });
}

function redesDe(imagenes: Imagen[], iconos: Set<string>) {
  const redes = imagenes.flatMap((i) => {
    const ancho = i.derecha - i.izquierda;
    const centro = (i.derecha + i.izquierda) / 2;
    const medio = (i.abajo + i.arriba) / 2;
    // Un recorte afuera de la imagen (a los costados, arriba o abajo) es un ícono que escondieron: no se ve.
    if (!iconos.has(i.destino) || ancho < 0.05 || ancho > 0.25 || centro <= 0 || centro >= 1 || medio <= 0 || medio >= 1) return [];
    return ICONOS[Math.floor(centro * ICONOS.length)];
  });
  return [...new Set(redes)];
}

/** Los comentarios de un slide: los de Google y PowerPoint de siempre, y los de PowerPoint nuevo (con respuestas). */
function comentariosDe(doc: Document) {
  const lista = Array.from(doc.getElementsByTagName("*")).filter((e) => e.localName === "cm");
  const texto = (el: Element) => {
    const viejo = hijos(el, "text")[0];
    if (viejo) return limpiar(viejo.textContent ?? "");
    const cuerpo = hijos(el, "txBody")[0];
    return cuerpo ? textoDe(cuerpo) : "";
  };
  return lista
    .map((el) => ({
      cuando: el.getAttribute("dt") ?? el.getAttribute("created") ?? "",
      texto: [texto(el), ...hijos(el, "replyLst").flatMap((r) => hijos(r, "reply")).map(texto)].filter(Boolean).join("\n"),
    }))
    .sort((a, b) => a.cuando.localeCompare(b.cuando))
    .map((c) => c.texto)
    .filter(Boolean);
}

/** Los slides de un .pptx, en el orden de la presentación. */
export async function leerPptx(archivo: ArrayBuffer): Promise<SlideLeida[]> {
  const { default: JSZip } = await import("jszip");
  const NO_ES = "No pude leer el archivo: tiene que ser una presentación de PowerPoint (.pptx).";
  const zip = await JSZip.loadAsync(archivo).catch(() => {
    throw new Error(NO_ES);
  });
  const abrir = async (r: string) => {
    const f = zip.file(r);
    return f ? xml(await f.async("string")) : null;
  };
  const relsDe = async (r: string) => {
    const doc = await abrir(r.replace(/([^/]+)$/, "_rels/$1.rels"));
    const rels = new Map<string, Rel>();
    for (const el of Array.from(doc?.documentElement.children ?? [])) {
      const destino = el.getAttribute("Target") ?? "";
      rels.set(el.getAttribute("Id") ?? "", {
        tipo: (el.getAttribute("Type") ?? "").split("/").pop() ?? "",
        destino: el.getAttribute("TargetMode") === "External" ? destino : ruta(r, destino),
      });
    }
    return rels;
  };

  const RAIZ = "ppt/presentation.xml";
  const presentacion = await abrir(RAIZ);
  if (!presentacion) throw new Error(NO_ES);
  const relsRaiz = await relsDe(RAIZ);
  const orden = Array.from(presentacion.getElementsByTagName("*"))
    .filter((e) => e.localName === "sldId")
    .map((e) => relsRaiz.get(e.getAttributeNS(R, "id") ?? "")?.destino)
    .filter((r): r is string => !!r);

  const leidas = await Promise.all(
    orden.map(async (r, i) => {
      const [doc, rels] = await Promise.all([abrir(r), relsDe(r)]);
      if (!doc) return null;
      const de = (tipo: string) => [...rels.values()].filter((x) => x.tipo === tipo).map((x) => x.destino);
      const nodos = Array.from(doc.getElementsByTagName("*"));
      const notas = await Promise.all(de("notesSlide").map(abrir));
      const comentarios = await Promise.all(de("comments").map(abrir));
      const nombres = nodos.filter((e) => e.localName === "cNvPr").map((e) => e.getAttribute("name") ?? "");
      return {
        imagenes: imagenesDe(doc, rels),
        slide: {
          n: i + 1,
          oculta: ["0", "false"].includes(doc.documentElement.getAttribute("show") ?? ""),
          textos: nodos.filter((e) => e.localName === "sp").map((e) => conLinks(e, rels)).filter((t) => t.texto),
          celdas: todos(doc, A, "tc").map((e) => conLinks(e, rels)).filter((t) => t.texto),
          notas: notas.map((d) => (d ? textoDe(d.documentElement) : "")).join("\n").trim(),
          comentarios: comentarios.flatMap((d) => (d ? comentariosDe(d) : [])),
          redes: [] as Plataforma[],
          // Google nombra los elementos "Google Shape;12;<id>": en los slides que armó la app, app_<pieza>_<versión>_<página>.
          pieza: nombres.map((x) => x.match(/app_([0-9a-f]{8})_[0-9a-f]{6}_\d/)?.[1]).find(Boolean) ?? null,
        },
      };
    })
  );
  const slides = leidas.filter((s): s is NonNullable<typeof s> => !!s);
  if (!slides.length) throw new Error("La presentación no tiene slides.");

  // La imagen de los íconos se reconoce por el nombre, que a veces está en un solo slide.
  const iconos = new Set(slides.flatMap((s) => s.imagenes.filter((i) => /[ií]conos? redes/i.test(i.nombre)).map((i) => i.destino)));
  return slides.map((s) => ({ ...s.slide, redes: redesDe(s.imagenes, iconos) }));
}

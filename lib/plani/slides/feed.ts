import type { Medio, Pieza } from "../types";
import { transformDe, type Page, type PageElement, type Pedido, type Transform } from "./api";
import { cajaDe } from "./calendario";
import { etiquetaApp } from "./plantilla";

/**
 * El feed del mes, en su slide ("app: feed" en las notas del orador): la grilla del perfil de
 * Instagram, solo con los posteos (las historias no van). Cada lugar es una imagen de la plantilla
 * con "app: feed" en el texto alternativo; con "app: feed 1", "app: feed 2"… se fija el orden, y si
 * no, van de arriba abajo y de izquierda a derecha.
 *
 * Como en el perfil, el posteo más nuevo va primero (arriba a la izquierda). Si hay más posteos que
 * lugares, van los más nuevos. Un posteo todavía sin material deja su lugar con la imagen gris.
 *
 * Cada lugar anota qué tiene en el título del texto alternativo ("app-feed: <archivo>"): si no
 * cambió, no se toca.
 */

const FORMATOS_FEED = new Set(["post", "carrusel", "reel"]);
const ESTADO = /^app-feed:\s*(\S+)/;
const VACIO = "vacio";

export type LugarFeed = {
  el: PageElement;
  /** El número de "app: feed N", si tiene. */
  n: number | null;
  /** El texto alternativo con la marca (se vuelve a poner al cambiar la imagen). */
  marca: string;
  /** El centro y el alto, para ordenarlos (los de un grupo, llevados a la página). */
  cx: number;
  cy: number;
  h: number;
};

/** Lo de un grupo, llevado a la página (para ordenar: sin giros). */
function aPagina(g: Transform | undefined, x: number, y: number) {
  if (!g) return { x, y };
  const t = transformDe(g);
  return { x: t.scaleX * x + t.translateX, y: t.scaleY * y + t.translateY };
}

export function leerFeed(s: Page): { lugares: LugarFeed[]; avisos: string[] } {
  const lugares: LugarFeed[] = [];
  let noImagenes = 0;
  const visitar = (el: PageElement, grupo?: Transform) => {
    if (el.elementGroup) {
      for (const hijo of el.elementGroup.children ?? []) visitar(hijo, el.transform);
      return;
    }
    const desc = etiquetaApp(el.description);
    const m = (desc ?? etiquetaApp(el.title))?.match(/^feed(?:-(\d{1,2}))?$/);
    if (!m) return;
    if (!el.image) {
      noImagenes++;
      return;
    }
    const c = cajaDe(el);
    const centro = aPagina(grupo, c.x + c.w / 2, c.y + c.h / 2);
    const n = m[1] ? Number(m[1]) : null;
    lugares.push({ el, n, marca: desc ? el.description! : `app: feed${n ? ` ${n}` : ""}`, cx: centro.x, cy: centro.y, h: c.h * transformDe(grupo).scaleY });
  };
  (s.pageElements ?? []).forEach((el) => visitar(el));

  const avisos: string[] = [];
  if (noImagenes) avisos.push(`Feed: ${noImagenes === 1 ? "un lugar no es" : `${noImagenes} lugares no son`} una imagen. Tienen que ser imágenes (como la gris de la plantilla) para poder cambiarlas.`);
  if (!lugares.length) avisos.push('Feed: el slide no tiene lugares (imágenes con "app: feed" en el texto alternativo).');
  return { lugares: ordenar(lugares), avisos };
}

/** Por número si todos tienen; si no, por filas (de arriba abajo) y en cada fila de izquierda a derecha. */
function ordenar(lugares: LugarFeed[]) {
  if (lugares.every((l) => l.n !== null)) return [...lugares].sort((a, b) => a.n! - b.n!);
  const porAltura = [...lugares].sort((a, b) => a.cy - b.cy);
  const filas: LugarFeed[][] = [];
  for (const l of porAltura) {
    const fila = filas[filas.length - 1];
    if (fila && Math.abs(l.cy - fila[0].cy) < fila[0].h / 2) fila.push(l);
    else filas.push([l]);
  }
  return filas.flatMap((f) => f.sort((a, b) => a.cx - b.cx));
}

/** Los posteos del feed (sin historias ni banners), del más nuevo al más viejo. */
export function posteosFeed(piezas: Pieza[]) {
  const clave = (p: Pieza) => [p.fecha, p.hora ?? "", String(p.orden).padStart(6, "0"), p.created_at ?? ""].join("|");
  return piezas.filter((p) => FORMATOS_FEED.has(p.formato)).sort((a, b) => clave(b).localeCompare(clave(a)));
}

/** Lo que se ve de un posteo en el feed: la primera imagen (en un reel, su portada; si no, el video). */
export function imagenFeed(p: Pieza): Medio | null {
  const finales = (p.medios ?? []).filter((m) => m.rol === "final");
  if (p.formato === "reel") return (p.medios ?? []).find((m) => m.rol === "portada") ?? finales[0] ?? null;
  return finales[0] ?? null;
}

/**
 * Los pedidos para cada lugar que cambia (por separado: si Google no puede bajar una imagen, los
 * demás siguen). `rehacer` cambia todos.
 */
export function pedidosFeed(
  lugares: LugarFeed[],
  posteos: Pieza[],
  ctx: { urlImagen: (m: Medio) => string; urlVacio: string },
  rehacer = false
): { cambios: { lugar: number; pedidos: Pedido[] }[]; avisos: string[] } {
  const avisos: string[] = [];
  if (lugares.length && posteos.length > lugares.length) {
    avisos.push(`Feed: hay ${posteos.length} posteos y ${lugares.length} lugares, así que van los ${lugares.length} más nuevos.`);
  }
  const cambios = lugares.flatMap((l, i) => {
    const medio = posteos[i] ? imagenFeed(posteos[i]) : null;
    const quiere = medio?.drive_id ?? VACIO;
    const tiene = l.el.title?.match(ESTADO)?.[1] ?? VACIO;
    if (tiene === quiere && !rehacer) return [];
    return [
      {
        lugar: i + 1,
        pedidos: [
          { replaceImage: { imageObjectId: l.el.objectId, url: medio ? ctx.urlImagen(medio) : ctx.urlVacio, imageReplaceMethod: "CENTER_CROP" } },
          { updatePageElementAltText: { objectId: l.el.objectId, title: `app-feed: ${quiere}`, description: l.marca } },
        ] as Pedido[],
      },
    ];
  });
  return { cambios, avisos };
}

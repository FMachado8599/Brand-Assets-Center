import { createHash } from "crypto";
import type { Pieza } from "../types";
import { textoDe, type Page, type PageElement, type Pedido } from "./api";
import { etiquetaApp, normalizarMarca } from "./plantilla";

/**
 * El calendario del mes, en su slide ("app: calendario" en las notas del orador). La plantilla trae:
 *  - la grilla dibujada con líneas, con los días de la semana arriba;
 *  - una caja de texto por número de día ("01"…"31");
 *  - en la leyenda, un punto por tipo, con "app: punto post" y "app: punto historia" en el texto
 *    alternativo.
 *
 * Cada mes empieza otro día y ocupa 4, 5 o 6 semanas: la app pone cada número bajo su día de la
 * semana, vuelve a dibujar la grilla en el mismo alto (con las semanas que hagan falta; la última
 * fila, solo hasta el último día, como en la plantilla) y en cada día pone un punto si hay posteos y
 * otro si hay historias, copiando los de la leyenda.
 *
 * Lo que dibuja la app se llama "cal<firma>_…", y la firma sale del mes y de los puntos: si no
 * cambió nada, no se toca. Sin hablar con Google: se prueba con una plantilla de mentira.
 */

/** Si cambia cómo se dibuja el calendario, sube y se vuelve a dibujar. */
const VERSION = "1";
const sha1 = (s: string) => createHash("sha1").update(s).digest("hex");

const GENERADO = /^cal([0-9a-f]{6})_/;
const NUMERO = /^\s*0?([1-9]|[12]\d|3[01])\s*$/;
/** Medio milímetro, en EMU: lo que se perdona al comparar posiciones. */
const TOL = 18_000;
/** De centro a centro, entre los puntos de un día (en anchos de punto, como en la plantilla). */
const PASO_PUNTOS = 1.7;
/** A qué altura de la fila van los puntos (debajo del número). */
const ALTURA_PUNTOS = 0.58;

export type Caja = { x: number; y: number; w: number; h: number };

/** Dónde está un elemento de arriba de todo en la página (EMU). */
export function cajaDe(el: PageElement): Caja {
  const t = el.transform ?? {};
  const w = (el.size?.width?.magnitude ?? 0) * (t.scaleX ?? 1);
  const h = (el.size?.height?.magnitude ?? 0) * (t.scaleY ?? 1);
  const tx = t.translateX ?? 0;
  const ty = t.translateY ?? 0;
  return { x: Math.min(tx, tx + w), y: Math.min(ty, ty + h), w: Math.abs(w), h: Math.abs(h) };
}

type Linea = { el: PageElement; c: Caja; horizontal: boolean };

export type Calendario = {
  slide: string;
  /** El borde izquierdo de la grilla y el ancho de cada columna. */
  x0: number;
  ancho: number;
  /** Dónde empiezan las líneas verticales (arriba de los días de la semana). */
  arriba: number;
  /** La línea de abajo de los días de la semana (donde empieza la primera semana) y la de abajo de todo. */
  inicio: number;
  fondo: number;
  /** Dónde va cada número dentro de su celda (lo que está corrido el del día 1). */
  dx: number;
  dy: number;
  dias: Map<number, PageElement>;
  /** Las líneas que se copian para dibujar (con su grosor y color). */
  lineaH: PageElement;
  lineaV: PageElement | null;
  /** Las líneas de la plantilla que se vuelven a dibujar (las de las semanas y las verticales). */
  viejas: string[];
  /** Lo que dibujó la app la vez anterior, y con qué firma. */
  generados: string[];
  firma: string | null;
  puntos: { post: PageElement | null; historia: PageElement | null };
  /** La semana empieza el domingo (si en la plantilla "Domingo" va antes que "Lunes"). */
  domingo: boolean;
};

const cruza = (a: Caja, b: Caja) => a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;

export function leerCalendario(s: Page): Calendario | { error: string } {
  const els = s.pageElements ?? [];
  const generados = els.filter((e) => GENERADO.test(e.objectId));
  const propios = els.filter((e) => !GENERADO.test(e.objectId));

  const dias = new Map<number, PageElement>();
  for (const el of propios) {
    const m = el.shape?.text ? textoDe(el.shape.text).match(NUMERO) : null;
    if (m && !dias.has(Number(m[1]))) dias.set(Number(m[1]), el);
  }
  const uno = dias.get(1);
  if (!uno) return { error: 'Calendario: no encuentro el número del día 1 ("01"), y sin él no sé dónde empiezan las semanas.' };

  // Las líneas cerca de los números: un poco más arriba (los días de la semana) y bastante más abajo
  // (la última fila, en un mes de 4 semanas, queda lejos del último número).
  const cajas = [...dias.values()].map(cajaDe);
  const c1 = cajaDe(uno);
  const zona = (() => {
    const x = Math.min(...cajas.map((c) => c.x));
    const y = Math.min(...cajas.map((c) => c.y));
    const alto = Math.max(...cajas.map((c) => c.y + c.h)) - y;
    return { x, y: y - c1.h * 1.5, w: Math.max(...cajas.map((c) => c.x + c.w)) - x, h: alto * 1.5 + c1.h * 1.5 };
  })();
  const cerca: Linea[] = [];
  for (const el of els) {
    if (!el.line) continue;
    const c = cajaDe(el);
    if (!cruza(c, zona)) continue;
    if (c.h <= Math.max(TOL / 10, c.w * 0.02)) cerca.push({ el, c, horizontal: true });
    else if (c.w <= Math.max(TOL / 10, c.h * 0.02)) cerca.push({ el, c, horizontal: false });
  }

  // La línea de abajo de los días de la semana (la última horizontal antes del día 1) marca la
  // grilla: dónde empieza la primera semana, el borde izquierdo y el ancho de las 7 columnas.
  const sobre = cerca.filter((l) => l.horizontal && l.c.y < c1.y + c1.h / 2);
  if (!sobre.length) return { error: "Calendario: le falta la línea de abajo de los días de la semana (la grilla tiene que estar dibujada con líneas)." };
  const inicio = Math.max(...sobre.map((l) => l.c.y));
  const base = sobre.filter((l) => Math.abs(l.c.y - inicio) <= TOL).sort((a, b) => b.c.w - a.c.w)[0];
  const x0 = base.c.x;
  const ancho = base.c.w / 7;
  if (ancho < c1.w / 4) return { error: "Calendario: la línea de abajo de los días de la semana tiene que ir de punta a punta de la grilla." };

  // Solo las líneas de la grilla: las horizontales que arrancan donde ella y las verticales de adentro.
  const lineas = cerca.filter((l) => (l.horizontal ? Math.abs(l.c.x - x0) < ancho / 2 : l.c.x > x0 - ancho / 2 && l.c.x < x0 + 7.5 * ancho));
  const hs = lineas.filter((l) => l.horizontal);
  const vs = lineas.filter((l) => !l.horizontal);
  const fondo = Math.max(...hs.map((l) => l.c.y));
  if (fondo - inicio < c1.h) return { error: "Calendario: no encuentro las líneas de las semanas (la grilla tiene que estar dibujada con líneas)." };
  const col1 = Math.min(6, Math.max(0, Math.floor((c1.x + c1.w / 2 - x0) / ancho)));

  const lineaH = base.el;
  const queda = (l: Linea) => l.horizontal && l.c.y <= inicio + TOL;

  const punto = (tipo: string) => propios.find((e) => [etiquetaApp(e.description), etiquetaApp(e.title)].some((x) => x && tipo.split("|").includes(x))) ?? null;
  const xDe = (re: RegExp) => propios.find((e) => e.shape?.text && re.test(normalizarMarca(textoDe(e.shape.text))))?.transform?.translateX;
  const xLunes = xDe(/^(lun|mon)/);
  const xDomingo = xDe(/^(dom|sun)/);

  return {
    slide: s.objectId,
    x0,
    ancho,
    arriba: vs.length ? Math.min(...vs.map((l) => l.c.y)) : inicio,
    inicio,
    fondo,
    dx: (uno.transform?.translateX ?? 0) - (x0 + col1 * ancho),
    dy: (uno.transform?.translateY ?? 0) - inicio,
    dias,
    lineaH,
    lineaV: vs[0]?.el ?? null,
    viejas: lineas.filter((l) => !GENERADO.test(l.el.objectId) && !queda(l)).map((l) => l.el.objectId),
    generados: generados.map((e) => e.objectId),
    firma: generados[0]?.objectId.match(GENERADO)?.[1] ?? null,
    puntos: { post: punto("punto-post|punto-posteo|punto-feed"), historia: punto("punto-historia|punto-story|punto-historias") },
    domingo: xLunes !== undefined && xDomingo !== undefined && xDomingo < xLunes,
  };
}

export type DiaCalendario = { post: boolean; historia: boolean };

/** Qué hay cada día del mes: posteos (todo lo que no es historia) e historias. */
export function diasConPiezas(piezas: Pieza[], anio: number, mes: number) {
  const prefijo = `${anio}-${String(mes).padStart(2, "0")}-`;
  const dias = new Map<number, DiaCalendario>();
  for (const p of piezas) {
    if (!p.fecha?.startsWith(prefijo)) continue;
    const d = Number(p.fecha.slice(8, 10));
    const x = dias.get(d) ?? { post: false, historia: false };
    if (p.formato === "historia") x.historia = true;
    else x.post = true;
    dias.set(d, x);
  }
  return dias;
}

/** Cuántas semanas ocupa el mes y en qué columna cae el día 1. */
export function semanasDelMes(anio: number, mes: number, domingo = false) {
  const largo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const dia1 = new Date(Date.UTC(anio, mes - 1, 1)).getUTCDay();
  const corrimiento = domingo ? dia1 : (dia1 + 6) % 7;
  return { largo, corrimiento, semanas: Math.ceil((corrimiento + largo) / 7), ultimaColumna: (corrimiento + largo - 1) % 7 };
}

const transformDe = (el: PageElement) => ({ scaleX: 1, scaleY: 1, shearX: 0, shearY: 0, translateX: 0, translateY: 0, unit: "EMU", ...el.transform });

/**
 * Los pedidos para dejar el calendario como el mes y sus piezas (nada, si ya está). `rehacer` lo
 * vuelve a dibujar aunque esté al día.
 */
export function pedidosCalendario(
  cal: Calendario,
  anio: number,
  mes: number,
  dias: Map<number, DiaCalendario>,
  rehacer = false
): { pedidos: Pedido[]; avisos: string[] } {
  const avisos: string[] = [];
  const { largo, corrimiento, semanas, ultimaColumna } = semanasDelMes(anio, mes, cal.domingo);
  const alto = (cal.fondo - cal.inicio) / semanas;

  const conPuntos = [...dias]
    .filter(([d]) => d <= largo)
    .sort(([a], [b]) => a - b)
    .map(([d, x]) => [d, x.post && cal.puntos.post ? 1 : 0, x.historia && cal.puntos.historia ? 1 : 0] as const);
  if ([...dias.values()].some((x) => x.post) && !cal.puntos.post) avisos.push('Calendario: falta el punto de los posteos en la leyenda (texto alternativo "app: punto post").');
  if ([...dias.values()].some((x) => x.historia) && !cal.puntos.historia) avisos.push('Calendario: falta el punto de las historias en la leyenda (texto alternativo "app: punto historia").');
  const faltan = Array.from({ length: largo }, (_, i) => i + 1).filter((d) => !cal.dias.has(d));
  if (faltan.length) avisos.push(`Calendario: en la plantilla faltan los números ${faltan.join(", ")}.`);

  const firma = sha1(VERSION + JSON.stringify({ anio, mes, domingo: cal.domingo, conPuntos, otra: rehacer ? Date.now() : 0 })).slice(0, 6);
  if (cal.firma === firma && !rehacer) return { pedidos: [], avisos };

  const id = (nombre: string) => `cal${firma}_${nombre}`;
  const celda = (dia: number) => {
    const i = corrimiento + dia - 1;
    return { x: cal.x0 + (i % 7) * cal.ancho, y: cal.inicio + Math.floor(i / 7) * alto };
  };
  const copiar = (el: PageElement, nombre: string, transform: Record<string, unknown>): Pedido[] => [
    { duplicateObject: { objectId: el.objectId, objectIds: { [el.objectId]: id(nombre) } } },
    { updatePageElementTransform: { objectId: id(nombre), applyMode: "ABSOLUTE", transform } },
  ];
  /** Una línea de `largo`, copiando una de la plantilla (horizontal o vertical). */
  const linea = (src: PageElement, nombre: string, x: number, y: number, largo: number, horizontal: boolean) => {
    const t = transformDe(src);
    const w = src.size?.width?.magnitude ?? 0;
    const h = src.size?.height?.magnitude ?? 0;
    return copiar(src, nombre, {
      ...t,
      scaleX: horizontal ? largo / (w || largo) : Math.abs(t.scaleX) || 1,
      scaleY: horizontal ? Math.abs(t.scaleY) || 1 : largo / (h || largo),
      shearX: 0,
      shearY: 0,
      translateX: x,
      translateY: y,
    });
  };

  const pedidos: Pedido[] = [];
  // La grilla: las semanas completas a lo ancho; la última, hasta el último día.
  for (let i = 1; i < semanas; i++) pedidos.push(...linea(cal.lineaH, `fila${i}`, cal.x0, cal.inicio + i * alto, 7 * cal.ancho, true));
  pedidos.push(...linea(cal.lineaH, `fila${semanas}`, cal.x0, cal.fondo, (ultimaColumna + 1) * cal.ancho, true));
  if (cal.lineaV) {
    for (let k = 0; k <= 7; k++) {
      const hasta = k <= ultimaColumna + 1 ? cal.fondo : cal.inicio + (semanas - 1) * alto;
      pedidos.push(...linea(cal.lineaV, `col${k}`, cal.x0 + k * cal.ancho, cal.arriba, hasta - cal.arriba, false));
    }
  }

  // Los números, cada uno bajo su día de la semana.
  const sobran: string[] = [];
  for (const [d, el] of cal.dias) {
    if (d > largo) {
      sobran.push(el.objectId);
      continue;
    }
    const c = celda(d);
    pedidos.push({
      updatePageElementTransform: { objectId: el.objectId, applyMode: "ABSOLUTE", transform: { ...transformDe(el), translateX: c.x + cal.dx, translateY: c.y + cal.dy } },
    });
  }

  // Los puntos: centrados en la celda, debajo del número; primero el de los posteos.
  for (const [d, post, historia] of conPuntos) {
    const fuentes = [post ? (["post", cal.puntos.post!] as const) : null, historia ? (["historia", cal.puntos.historia!] as const) : null].filter((x) => !!x);
    if (!fuentes.length) continue;
    const c = celda(d);
    const paso = cajaDe(fuentes[0][1]).w * PASO_PUNTOS;
    const cx0 = c.x + cal.ancho / 2 - ((fuentes.length - 1) * paso) / 2;
    const cy = c.y + alto * ALTURA_PUNTOS;
    fuentes.forEach(([tipo, src], j) => {
      const cs = cajaDe(src);
      const t = transformDe(src);
      pedidos.push(
        ...copiar(src, `${tipo}${d}`, { ...t, translateX: cx0 + j * paso - cs.w / 2 + (t.translateX - cs.x), translateY: cy - cs.h / 2 + (t.translateY - cs.y) })
      );
    });
  }

  // Lo de antes, al final (las copias salen de líneas que pueden estar acá).
  for (const objectId of [...cal.viejas, ...cal.generados, ...sobran]) pedidos.push({ deleteObject: { objectId } });
  return { pedidos, avisos };
}

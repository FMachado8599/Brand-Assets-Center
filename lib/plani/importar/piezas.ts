import { fold } from "@/lib/redaccion/text";
import { mesDelTitulo } from "../basecamp";
import { DIAS, FORMATOS, MESES } from "../config";
import { copyTexto } from "../copy";
import { aDate, diasDelMes, etiquetaDia, isoDe } from "../fechas";
import { piezaNueva } from "../repo";
import type { Formato, Link, Pieza, PiezaPatch, Plataforma, Proporcion } from "../types";
import type { SlideLeida, Texto } from "./pptx";

/**
 * De los slides de una plani (lib/plani/importar/pptx.ts) a piezas de la app, según cómo arma las planis el estudio:
 *
 *  - El día está escrito en el slide ("Jueves 8"); el mes, en la portada.
 *  - El formato también ("Feed 4:5", "Carrusel", "Feed reel + portada", "Historia"…).
 *  - El copy es el texto que empieza con "Copy:" o, si ninguno, el más largo.
 *  - La hora y el enlace, en la tabla. En los estados se anota lo que ya está cargado en la red ("programado 23:59").
 *  - Los comentarios: los links van a referencias (o a assets, si son de Drive y parecidos) y el resto a indicaciones.
 *    "Adaptar a historia" une la historia con la pieza de ese día.
 *  - Una historia sin tabla usa la de la pieza de ese día: también es su adaptación.
 *
 * Lo que no se entiende no se inventa: queda en los avisos, para que lo vea quien importa.
 */

export type Periodo = { anio: number; mes: number };

export type PiezaLeida = {
  /** "slide-6": la reconoce mientras se revisa. */
  clave: string;
  slides: number[];
  /** La pieza de la app de la que salió el slide (los primeros 8 caracteres de su id). */
  origen: string | null;
  /** null: no se sabe el día, hay que elegirlo. */
  fecha: string | null;
  formato: Formato;
  proporcion: Proporcion;
  plataformas: Plataforma[];
  copy: string;
  hora: string | null;
  /** Lo que dice de la hora, si no es solo la hora ("Subir después de las 18"). */
  notaHora: string;
  /** Ya está cargada en la red. */
  programada: boolean;
  indicaciones: string;
  /** Las indicaciones de cada slide de un carrusel, si los comentarios las numeran. */
  porSlide: string[];
  referencias: string[];
  assets: string[];
  /** La clave de la pieza que adapta (una historia). */
  adaptaDe: string | null;
  avisos: string[];
};

export type Lectura = {
  /** Lo que dice la portada. */
  periodo: Periodo | null;
  piezas: PiezaLeida[];
  /** Los slides que no son piezas: la portada, el calendario, los separadores… */
  otros: { n: number; que: string }[];
};

const plano = (s: string) => fold(s).replace(/\s+/g, " ").trim();
const unicos = (l: string[]) => [...new Set(l)];

/* ───────── El día ───────── */

const SEMANA = ["dom(?:ingo)?", "lun(?:es)?", "mar(?:tes)?", "mie(?:rcoles)?", "jue(?:ves)?", "vie(?:rnes)?", "sab(?:ado)?"];
const CON_NOMBRE = new RegExp(`^(${SEMANA.join("|")})\\.?,?\\s+(\\d{1,2})(?:\\s*(?:de\\s+|/|-)\\s*([a-z]+|\\d{1,2}))?(?![\\w:])`);
const SIN_NOMBRE = /^(\d{1,2})\s*(?:de\s+|\/)\s*([a-z]+|\d{1,2})$/;

/** `resto`: lo que sigue en el mismo cuadro ("Jueves 8 · Feed", "Viernes 8 y sábado 9"). */
type Dia = { dia: number; semana: number | null; mes: number | null; resto: string };

const mesDe = (s: string | undefined) => {
  if (!s) return null;
  if (/^\d+$/.test(s)) return Number(s) >= 1 && Number(s) <= 12 ? Number(s) : null;
  return mesDelTitulo(s);
};

function leerDia(texto: string): Dia | null {
  const t = plano(texto);
  if (t.length > 40) return null;
  const a = t.match(CON_NOMBRE);
  if (a) {
    const mes = mesDe(a[3]);
    const resto = `${a[3] && !mes ? a[3] : ""}${t.slice(a[0].length)}`.replace(/^[\s·|,.:/-]+/, "");
    return { dia: Number(a[2]), semana: SEMANA.findIndex((s) => new RegExp(`^${s}$`).test(a[1])), mes, resto };
  }
  const b = t.match(SIN_NOMBRE);
  const mes = b && mesDe(b[2]);
  return b && mes ? { dia: Number(b[1]), semana: null, mes, resto: "" } : null;
}

function fechaDe(d: Dia, periodo: Periodo): { fecha: string | null; aviso?: string } {
  const mes = d.mes ?? periodo.mes;
  // En una plani de diciembre, "2 de enero" es del año que viene (y al revés).
  const anio = periodo.anio + (mes - periodo.mes < -6 ? 1 : mes - periodo.mes > 6 ? -1 : 0);
  if (d.dia < 1 || d.dia > diasDelMes(anio, mes)) return { fecha: null, aviso: `${MESES[mes - 1]} no tiene día ${d.dia}: elegí la fecha.` };
  const fecha = isoDe(anio, mes, d.dia);
  const real = aDate(fecha).getDay();
  if (d.semana === null || d.semana === real) return { fecha };
  return { fecha, aviso: `El slide dice ${DIAS[d.semana].toLowerCase()} ${d.dia}, pero ese día cae ${DIAS[real].toLowerCase()}.` };
}

/* ───────── El formato ───────── */

const FORMATO = /^(?:app: ?)?(feed|post(?:eo)?|carrusel|carousel|reels?|historias?|stor(?:y|ies)|banner)\b[\w :+/x.()-]{0,30}$/;

function leerFormato(texto: string): { formato: Formato; proporcion: Proporcion } | null {
  const t = plano(texto);
  if (!FORMATO.test(t)) return null;
  const formato: Formato = /carrusel|carousel/.test(t) ? "carrusel" : /\breels?\b/.test(t) ? "reel" : /histori|stor(y|ies)/.test(t) ? "historia" : /banner/.test(t) ? "banner" : "post";
  const dice = t.match(/\b(4:5|1:1)\b/)?.[1] as Proporcion | undefined;
  const { proporciones } = FORMATOS[formato];
  return { formato, proporcion: dice && proporciones.includes(dice) ? dice : proporciones[0] };
}

/* ───────── La hora ───────── */

function leerHora(texto: string): string | null {
  const t = plano(texto);
  const m = t.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\s*(am|pm)?\b/) ?? t.match(/\b([01]?\d|2[0-3])()\s*(am|pm|hs?|horas)\b/) ?? t.match(/\ba? ?las ([01]?\d|2[0-3])()()\b/);
  if (!m) return null;
  const h = (Number(m[1]) % (m[3] === "am" || m[3] === "pm" ? 12 : 24)) + (m[3] === "pm" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${m[2] || "00"}`;
}

/* ───────── Los estados ───────── */

const PROGRAMADA = /^(?:ya )?(?:esta )?(?:programad|publicad)[oa]s?\b/;

/** "Programado", "PROGRAMADO 18/12", "programado 23:59"… Si nombra otro día que el del slide, se avisa. */
function leerEstado(texto: string, fecha: string | null) {
  const t = plano(texto);
  if (!PROGRAMADA.test(t)) return null;
  const dia = t.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  const otroDia = !!dia && !!fecha && (Number(dia[1]) !== Number(fecha.slice(8)) || Number(dia[2]) !== Number(fecha.slice(5, 7)));
  return { hora: leerHora(t), otroDia };
}

/* ───────── Los comentarios ───────── */

const LINK = /(?:https?:\/\/|www\.|pin\.it\/|(?:instagram|pinterest|behance|tiktok)\.(?:com|net)\/|drive\.google\.com\/)[^\s<>"]+/gi;
/** Donde se guarda material, no inspiración. */
const DE_MATERIAL = /(^|\.)(drive\.google\.com|docs\.google\.com|dropbox\.com|wetransfer\.com|we\.tl|figma\.com|sharepoint\.com|onedrive\.live\.com|1drv\.ms)$/;
/** "Adaptar a historia", con los errores de tipeo de siempre ("Adpatar a historias"). */
const ADAPTAR = /\bad[apt]{3,6}(?:r|cion)\s+(?:a|para)\s+(?:la\s+)?(?:historias?|stor(?:y|ies))\b[ .!]*/;

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

function separarLinks(texto: string) {
  const links: string[] = [];
  const resto = texto.replace(LINK, (m) => {
    const limpio = m.replace(/[.,;:!?)\]}'»”]+$/, "");
    links.push(/^https?:/i.test(limpio) ? limpio : `https://${limpio}`);
    return m.slice(limpio.length);
  });
  return { links, resto };
}

function leerComentarios(comentarios: string[]) {
  const links: string[] = [];
  const textos: string[] = [];
  let adapta = false;
  for (const c of comentarios) {
    const { links: suyos, resto } = separarLinks(c);
    links.push(...suyos);
    const lineas = resto.split("\n").flatMap((l) => {
      const t = plano(l);
      if (ADAPTAR.test(t)) {
        adapta = true;
        // Lo que siga en la misma línea ("Adaptar a historia, con encuesta") sí es una indicación.
        const queda = t.replace(ADAPTAR, "").replace(/^[\s,:;.-]+/, "");
        return queda ? [l.trim()] : [];
      }
      // Lo que anunciaba el link ("Referencia:") sin el link no dice nada.
      return /^(ref(erencia)?s?|inspo|links?)\s*:?$/.test(t) ? [] : [l.trim()];
    });
    const t = lineas.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    if (t) textos.push(t);
  }
  return {
    referencias: unicos(links.filter((l) => !DE_MATERIAL.test(host(l)))),
    assets: unicos(links.filter((l) => DE_MATERIAL.test(host(l)))),
    indicaciones: textos.join("\n\n"),
    adapta,
  };
}

/** "Slide 1: … / Slide 2: …" → una indicación por slide, y lo de antes como idea general. */
function porSlideDe(texto: string) {
  const general: string[] = [];
  const slides: string[] = [];
  for (const l of texto.split("\n")) {
    const m = l.match(/^\s*(?:slide|placa|l[áa]mina|imagen)\s*(\d{1,2})\s*[:.)-]\s*(.*)$/i) ?? l.match(/^\s*(\d{1,2})\s*[.)-]\s+(.*)$/);
    if (m && Number(m[1]) === slides.length + 1) slides.push(m[2].trim());
    else if (slides.length) slides[slides.length - 1] = `${slides[slides.length - 1]}\n${l}`.trim();
    else general.push(l);
  }
  return slides.length >= 2 ? { general: general.join("\n").trim(), slides } : { general: texto, slides: [] };
}

/* ───────── La presentación entera ───────── */

const COPY = /^\s*copy[ \t]*(?::|\n|$)\s*/i;
const CELDA = /^\s*(enlace|hora|estado agencia|estado cliente)\s*:?\s*/i;
/** Una marca de la plantilla sin completar ("{{copy}}"). */
const MARCA = /\{\{[^{}]+\}\}/;

/** El mes de la portada: lo dice alguno de los primeros slides. */
function periodoDe(slides: SlideLeida[]): Periodo | null {
  for (const s of slides.slice(0, 3)) {
    const t = s.textos.map((x) => x.texto).join(" ");
    const mes = t.length < 200 ? mesDelTitulo(t) : null;
    const anio = t.match(/\b(20\d{2})\b/);
    if (mes && anio) return { anio: Number(anio[1]), mes };
  }
  return null;
}

function queEs(s: SlideLeida) {
  if (s.oculta) return "oculto";
  const t = s.textos.map((x) => x.texto.replace(/\s+/g, " ")).join(" ").trim();
  return t ? (t.length > 40 ? `${t.slice(0, 38).trim()}…` : t) : "sin texto";
}

export function leerPlani(slides: SlideLeida[], pedido?: Periodo): Lectura {
  const periodo = periodoDe(slides);
  const mes = pedido ?? periodo ?? { anio: new Date().getFullYear(), mes: new Date().getMonth() + 1 };
  const piezas: PiezaLeida[] = [];
  const otros: Lectura["otros"] = [];
  /** Las piezas con su tabla de enlace, hora y estados. */
  const conTabla = new Set<PiezaLeida>();

  for (const s of slides) {
    const dias = s.textos.map((t) => ({ t, dia: leerDia(t.texto) })).filter((x): x is { t: Texto; dia: Dia } => !!x.dia);
    const formatos = s.textos.map((t) => ({ t, formato: leerFormato(t.texto) })).filter((x) => x.formato);
    const enNotas = s.notas.match(/app\s*:\s*([^\n]+)/i)?.[1] ?? "";
    const formato = leerFormato(enNotas) ?? formatos[0]?.formato ?? leerFormato(dias[0]?.dia.resto ?? "") ?? null;
    const celdas = s.celdas.map((c) => ({ ...c, que: c.texto.match(CELDA)?.[1].toLowerCase(), valor: c.texto.replace(CELDA, "").trim() }));
    const conCopy = s.textos.find((t) => COPY.test(t.texto));
    const dicePieza = celdas.some((c) => c.que) || !!conCopy || !!leerFormato(enNotas);
    // Con más de un día es el calendario; con solo el día (o solo "Feed"), un separador.
    const esCalendario = new Set(dias.map((d) => d.dia.dia)).size > 1 || /^(calendario|feed|cierre)$/.test(plano(enNotas));
    if (s.oculta || esCalendario || !(dicePieza || (dias.length && (formato || s.comentarios.length)))) {
      otros.push({ n: s.n, que: queEs(s) });
      continue;
    }

    const avisos: string[] = [];
    const usados = new Set<Texto>([...dias.map((d) => d.t), ...formatos.map((f) => f.t)]);
    const libres = s.textos.filter((t) => !usados.has(t) && !MARCA.test(t.texto));
    const delCopy = conCopy ?? libres.reduce<Texto | null>((a, b) => (b.texto.length > (a?.texto.length ?? 0) ? b : a), null);
    const copy = delCopy && !MARCA.test(delCopy.texto) ? delCopy.texto.replace(conCopy ? COPY : "", "").trim() : "";
    const sueltos = libres.filter((t) => t !== delCopy).map((t) => t.texto.replace(/\s+/g, " "));
    if (sueltos.length) avisos.push(`En el slide también dice: ${sueltos.map((t) => `“${t.length > 80 ? `${t.slice(0, 78).trim()}…` : t}”`).join(", ")}.`);

    const dichoEnHora = celdas.find((c) => c.que === "hora" && !MARCA.test(c.valor))?.valor ?? "";
    const hora = leerHora(dichoEnHora);
    const notaHora = plano(dichoEnHora).replace(/[\d:.\s]|hs?\b|am\b|pm\b/g, "") ? dichoEnHora.replace(/\s+/g, " ") : "";
    // En los slides que armó la app, el enlace es el material final de la misma pieza.
    const enlaces = s.pieza ? [] : celdas.filter((c) => c.que === "enlace").flatMap((c) => [...c.links, ...separarLinks(c.valor).links]);

    const c = leerComentarios(s.comentarios);
    const partido = formato?.formato === "carrusel" ? porSlideDe(c.indicaciones) : { general: c.indicaciones, slides: [] };
    const indicaciones = partido.general;

    const anterior = piezas[piezas.length - 1];
    let fecha: string | null = null;
    if (dias.length) {
      const f = fechaDe(dias[0].dia, mes);
      fecha = f.fecha;
      if (f.aviso) avisos.push(f.aviso);
      if (dias[0].dia.resto && !leerFormato(dias[0].dia.resto)) avisos.push(`El slide dice “${dias[0].t.texto.replace(/\s+/g, " ")}”: tomé el primer día.`);
    }

    // El resto de un carrusel (o de un juego de historias que armó la app) sigue en los slides de al lado.
    const sigue =
      anterior &&
      ((s.pieza && s.pieza === anterior.origen) || (formato?.formato === "carrusel" && anterior.formato === "carrusel" && !copy && (!fecha || fecha === anterior.fecha)));
    if (sigue) {
      anterior.slides.push(s.n);
      anterior.referencias = unicos([...anterior.referencias, ...c.referencias]);
      anterior.assets = unicos([...anterior.assets, ...enlaces, ...c.assets]);
      anterior.indicaciones = [anterior.indicaciones, indicaciones].filter((t, i, l) => t && l.indexOf(t) === i).join("\n\n");
      anterior.porSlide.push(...partido.slides);
      continue;
    }

    if (!dias.length) {
      fecha = anterior?.fecha ?? null;
      avisos.push(fecha ? `El slide no dice el día: lo puse el ${etiquetaDia(fecha).toLowerCase()}, como el anterior.` : "El slide no dice el día: elegí la fecha.");
    }

    const estados = celdas.filter((x) => x.que?.startsWith("estado") && x.valor && !MARCA.test(x.valor));
    const programado = estados.map((x) => leerEstado(x.valor, fecha)).find((x) => !!x) ?? null;
    for (const x of estados) {
      const e = leerEstado(x.valor, fecha);
      const dice = `“${x.valor.replace(/\s+/g, " ")}”`;
      if (e?.otroDia) avisos.push(`Dice ${dice}, pero el slide es del ${etiquetaDia(fecha!).toLowerCase()}.`);
      // En los que armó la app, el estado salió de la pieza.
      else if (!e && !s.pieza && plano(x.valor) !== "pendiente") avisos.push(`En ${x.que} dice ${dice}: marcalo en la pieza.`);
    }

    let final = formato ?? { formato: "post" as Formato, proporcion: FORMATOS.post.proporciones[0] };
    if (!formato) avisos.push("El slide no dice el formato: lo puse como post.");
    else if (formato.formato === "post" && /^reel\b/.test(plano(c.indicaciones))) {
      final = { formato: "reel", proporcion: FORMATOS.reel.proporciones[0] };
      avisos.push("El slide dice Feed, pero el comentario habla de un reel: lo puse como reel.");
    }

    // Una historia que adapta: la última pieza de ese día que no sea historia.
    const tieneTabla = celdas.some((x) => x.que);
    const delDia = final.formato === "historia" ? [...piezas].reverse().find((p) => p.fecha === fecha && p.formato !== "historia") : undefined;
    const base = delDia && (c.adapta || (!tieneTabla && !copy && !s.pieza && conTabla.has(delDia))) ? delDia : undefined;
    if (c.adapta && !base) {
      avisos.push(final.formato === "historia" ? "Dice que adapta otra pieza, pero ese día no hay ninguna: quedó como historia aparte." : "Pide adaptarla a historia: se hace con “Adaptar a historia”, en la pieza.");
    }

    const pieza: PiezaLeida = {
      clave: `slide-${s.n}`,
      slides: [s.n],
      origen: s.pieza,
      fecha,
      ...final,
      plataformas: final.formato === "banner" ? [] : s.redes.length ? s.redes : ["instagram"],
      copy,
      hora: hora ?? programado?.hora ?? null,
      notaHora,
      programada: !!programado,
      indicaciones,
      porSlide: partido.slides,
      referencias: c.referencias,
      assets: unicos([...enlaces, ...c.assets]),
      adaptaDe: base?.clave ?? null,
      avisos,
    };
    piezas.push(pieza);
    if (tieneTabla) conTabla.add(pieza);
  }
  return { periodo, piezas, otros };
}

/* ───────── Contra lo que ya hay en la presentación ───────── */

/** Sin las negritas en Unicode ni las diferencias de espacios. */
const igualar = (s: string) => plano(s.normalize("NFKC"));

/** Las que ya están en la app: la pieza de la que salió el slide; si no, la de ese día con el mismo copy; si no, con el mismo formato. */
export function emparejar(leidas: PiezaLeida[], piezas: Pieza[]) {
  const pares = new Map<string, Pieza>();
  const libres = new Set(piezas);
  const tomar = (l: PiezaLeida, es: (p: Pieza) => boolean) => {
    if (pares.has(l.clave)) return;
    const p = [...libres].find(es);
    if (!p) return;
    pares.set(l.clave, p);
    libres.delete(p);
  };
  leidas.forEach((l) => l.origen && tomar(l, (p) => p.id.startsWith(l.origen!)));
  // Con el mismo copy es la misma, aunque en la app le hayan cambiado el formato.
  leidas.forEach((l) => l.copy && tomar(l, (p) => p.fecha === l.fecha && igualar(copyTexto(p)) === igualar(l.copy)));
  leidas.forEach((l) => tomar(l, (p) => p.fecha === l.fecha && p.formato === l.formato));
  return pares;
}

const mismoLink = (u: string) => u.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/+$/, "");
const nuevosLinks = (tiene: Link[], trae: string[]) => {
  const ya = new Set(tiene.map((l) => mismoLink(l.url)));
  return trae.filter((u) => !ya.has(mismoLink(u)));
};
const aLinks = (urls: string[]): Link[] => urls.map((url) => ({ id: crypto.randomUUID(), url, label: host(url) || url }));

const cuantas = (n: number, una: string, varias: string) => (n === 1 ? `1 ${una}` : `${n} ${varias}`);

/** Todo lo que va a indicaciones, en un solo texto. */
export const textoDe = (l: PiezaLeida) =>
  [l.indicaciones, ...l.porSlide.map((t, i) => `Slide ${i + 1}: ${t}`), l.notaHora && `Hora: ${l.notaHora}`].filter(Boolean).join("\n");

/**
 * Lo que un slide le suma a una pieza que ya está: links e indicaciones que no tenía, si ya está programada, y el copy
 * y la hora si estaban vacíos. Nunca pisa lo que hay en la app.
 */
export function loQueSuma(l: PiezaLeida, p: Pieza): { patch: PiezaPatch; que: string[]; copyDistinto: boolean } {
  const patch: PiezaPatch = {};
  const que: string[] = [];
  const referencias = nuevosLinks(p.referencias, l.referencias);
  // Un link a su propio material final no es un asset.
  const assets = nuevosLinks(p.assets, l.assets).filter((u) => !p.medios.some((m) => u.includes(m.drive_id)));
  const texto = textoDe(l);
  const yaDice = igualar([p.instrucciones, ...p.slides.map((s) => s.instruccion)].join("\n"));
  const suyo = copyTexto(p);
  if (l.copy && !suyo.trim()) {
    patch.copys = { todas: l.copy };
    que.push("el copy");
  }
  if (l.hora && !p.hora) {
    patch.hora = l.hora;
    que.push("la hora");
  }
  if (l.programada && !p.programada) {
    patch.programada = true;
    que.push("que ya está programada");
  }
  if (referencias.length) {
    patch.referencias = [...p.referencias, ...aLinks(referencias)];
    que.push(cuantas(referencias.length, "referencia", "referencias"));
  }
  if (assets.length) {
    patch.assets = [...p.assets, ...aLinks(assets)];
    que.push(cuantas(assets.length, "asset", "assets"));
  }
  if (texto && !texto.split("\n").every((t) => yaDice.includes(igualar(t.replace(/^(Slide \d+|Hora): /, ""))))) {
    patch.instrucciones = [p.instrucciones.trim(), texto].filter(Boolean).join("\n\n");
    que.push("las indicaciones");
  }
  return { patch, que, copyDistinto: !!l.copy && !!suyo.trim() && igualar(l.copy) !== igualar(suyo) };
}

/** Lo que se guarda: las piezas nuevas, con su id ya puesto (las historias apuntan a la que adaptan), y los cambios a las que ya estaban. */
export function armarImportacion({
  presentacionId,
  leidas,
  elegidas,
  pares,
  piezas,
}: {
  presentacionId: string;
  leidas: PiezaLeida[];
  /** Las claves de las que van. */
  elegidas: Set<string>;
  /** Las que se suman a una que ya está (las demás se crean). */
  pares: Map<string, Pieza>;
  piezas: Pieza[];
}) {
  const van = leidas.filter((l) => elegidas.has(l.clave) && l.fecha);
  const porClave = new Map(leidas.map((l) => [l.clave, l]));
  const ids = new Map<string, string>();
  for (const l of leidas) {
    const par = pares.get(l.clave);
    if (par) ids.set(l.clave, par.id);
    else if (van.includes(l)) ids.set(l.clave, crypto.randomUUID());
  }
  const orden = new Map<string, number>();
  for (const p of piezas) orden.set(p.fecha, Math.max(orden.get(p.fecha) ?? 0, p.orden + 1));

  const nuevas = van
    .filter((l) => !pares.has(l.clave))
    .map((l) => {
      const fecha = l.fecha!;
      const lugar = orden.get(fecha) ?? 0;
      orden.set(fecha, lugar + 1);
      // Como el botón "Adaptar a historia": lleva las indicaciones y los links de la pieza que adapta.
      const base = l.adaptaDe && l.formato === "historia" ? porClave.get(l.adaptaDe) : undefined;
      const mismoDia = base?.fecha === l.fecha;
      const deBase = base && mismoDia ? (base.formato === "reel" ? "Compartir el reel en historia (o adaptarlo: mismo video con stickers)." : `Adaptación a historia.\n${base.porSlide[0] ?? base.indicaciones}`.trim()) : "";
      return piezaNueva(presentacionId, fecha, l.formato, {
        id: ids.get(l.clave)!,
        orden: lugar,
        proporcion: l.proporcion,
        plataformas: l.plataformas,
        copys: l.copy ? { todas: l.copy } : {},
        hora: l.hora,
        programada: l.programada,
        instrucciones: [deBase, l.indicaciones, l.notaHora && `Hora: ${l.notaHora}`].filter(Boolean).join("\n\n"),
        referencias: aLinks(unicos([...(deBase ? base!.referencias : []), ...l.referencias])),
        assets: aLinks(unicos([...(deBase ? base!.assets : []), ...l.assets])),
        adapta_de: (deBase && ids.get(base!.clave)) || null,
        ...(l.formato === "carrusel" && l.porSlide.length ? { slides: l.porSlide.map((instruccion) => ({ instruccion })) } : {}),
      });
    });
  const cambios = van.flatMap((l) => {
    const par = pares.get(l.clave);
    if (!par) return [];
    const { patch, que } = loQueSuma(l, par);
    return que.length ? [{ id: par.id, patch }] : [];
  });
  return { nuevas, cambios };
}

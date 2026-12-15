import { APROBACION, nombreFormato, plataformaInfo } from "../config";
import { copyTexto } from "../copy";
import { etiquetaDia, horaCorta } from "../fechas";
import type { Medio, Pieza, Plataforma } from "../types";
import type { Marca, ModeloClave } from "./plantilla";

/**
 * Qué slides lleva cada pieza, sin hablar con Google: de acá salen los pedidos (pedidos.ts).
 *
 * Un bloque es lo que se arma junto y se rehace junto cuando algo cambia:
 *  - un post: un slide (Post 4:5 o 1:1, según la proporción);
 *  - un carrusel: la portada (el carrusel simulado) y los slides de a tantos como lugares tenga el
 *    modelo (3 en la plantilla de hoy: uno de 7 lleva 3 páginas);
 *  - un reel: el video y su portada;
 *  - la adaptación a historia de un post: un slide de Historia, justo después del post;
 *  - las demás historias de un mismo día, juntas: una sola va en Historia, varias en Historias (de
 *    a tantas como lugares tenga).
 */

/**
 * Lo que va en un lugar: el archivo; null si todavía no hay material (queda el lugar vacío de la
 * plantilla); undefined si no va (la pieza tiene menos imágenes que lugares: se saca).
 */
export type Hueco = Medio | null | undefined;

export type Pagina = {
  modelo: ModeloClave;
  marcas: Partial<Record<Marca, string>>;
  /** Adónde lleva {{enlace}}: el archivo, o la carpeta del día si hay varios. */
  enlace: string | null;
  /** imagenes[0] va en "app: imagen 1". */
  imagenes: Hueco[];
  portada: Hueco;
  redes: Plataforma[];
  /** Los estados que van resaltados: el de la agencia si está programada, el del cliente si la aprobó. */
  resaltar: Record<"estado agencia" | "estado cliente", boolean>;
};

export type Bloque = {
  /** Lo que lo identifica aunque cambie (la pieza, o el día para las historias juntas). */
  clave: string;
  /** Para los avisos ("Lunes 3 · Carrusel"). */
  nombre: string;
  paginas: Pagina[];
};

export type ContextoBloques = {
  /** Los modelos que tiene la plantilla y cuántas imágenes lleva cada uno. */
  modelos: Map<ModeloClave, { imagenes: number }>;
  /** La carpeta de cada día en el Drive (fecha → id), para el link cuando hay varios archivos. */
  carpetasDia: Map<string, string>;
};

const finales = (p: Pieza) => (p.medios ?? []).filter((m) => m.rol === "final");
const portadaDe = (p: Pieza) => (p.medios ?? []).find((m) => m.rol === "portada") ?? null;

const linkArchivo = (m: Medio) => `https://drive.google.com/file/d/${m.drive_id}/view`;
const linkCarpeta = (id: string) => `https://drive.google.com/drive/folders/${id}`;

const unicos = (xs: string[]) => [...new Set(xs.filter(Boolean))];

function enlaceDe(piezas: Pieza[], ctx: ContextoBloques) {
  const medios = piezas.flatMap(finales);
  if (!medios.length) return null;
  if (medios.length === 1) return linkArchivo(medios[0]);
  const carpeta = ctx.carpetasDia.get(piezas[0].fecha);
  return carpeta ? linkCarpeta(carpeta) : linkArchivo(medios[0]);
}

/** Las marcas de una o varias piezas (las historias de un día van juntas: hora y estados de todas). */
function marcasDe(piezas: Pieza[], padre: Pieza | null, formato: string): Partial<Record<Marca, string>> {
  const p = piezas[0];
  const anuncio = p.anuncio ?? {};
  return {
    fecha: etiquetaDia(p.fecha),
    titulo: unicos(piezas.map((x) => x.titulo.trim()))[0] ?? padre?.titulo.trim() ?? "",
    copy: copyTexto(p) || (padre ? copyTexto(padre) : ""),
    hora: unicos(piezas.map((x) => horaCorta(x.hora))).join(" · "),
    "estado agencia": unicos(piezas.map((x) => APROBACION[x.estado_agencia]?.label ?? "")).join(" · "),
    "estado cliente": unicos(piezas.map((x) => APROBACION[x.estado_cliente]?.label ?? "")).join(" · "),
    formato,
    redes: redesDe(piezas)
      .map((r) => plataformaInfo(r).label)
      .join(" · "),
    cta: anuncio.cta ?? "",
    "titulo anuncio": anuncio.titulo ?? "",
  };
}

/** Resaltado (como con resaltador): la agencia, si ya está programada; el cliente, si la aprobó. Si van varias, todas. */
function resaltarDe(piezas: Pieza[]): Pagina["resaltar"] {
  return {
    "estado agencia": piezas.every((x) => x.programada),
    "estado cliente": piezas.every((x) => x.estado_cliente === "aprobada"),
  };
}

function redesDe(piezas: Pieza[]) {
  return [...new Set(piezas.flatMap((p) => p.plataformas ?? []))];
}

/**
 * Las imágenes de una página: `lugares` lugares a partir de `desde`. Hasta `esperadas` lugares
 * quedan (con el archivo o vacíos); los de más se sacan, salvo que `mantener` (el carrusel
 * simulado, que se ve como una pila aunque tenga menos).
 */
function huecos(medios: (Medio | null)[], desde: number, lugares: number, esperadas: number, mantener = false): Hueco[] {
  return Array.from({ length: lugares }, (_, i) => {
    const g = desde + i;
    if (g < medios.length && medios[g]) return medios[g];
    if (g < esperadas || mantener) return null;
    return undefined;
  });
}

/** El primer modelo que tenga la plantilla, de los que sirven (en orden de preferencia). */
function elegir(ctx: ContextoBloques, ...claves: ModeloClave[]) {
  return claves.find((c) => ctx.modelos.has(c)) ?? null;
}

function bloquePieza(p: Pieza, padre: Pieza | null, ctx: ContextoBloques): Bloque | null {
  const nombre = `${etiquetaDia(p.fecha)} · ${nombreFormato(p.formato, p.proporcion)}`;
  const base = { enlace: enlaceDe([p], ctx), redes: redesDe([p]), resaltar: resaltarDe([p]) };
  const fs = finales(p);

  if (p.formato === "post" || p.formato === "banner") {
    const modelo =
      p.formato === "banner"
        ? elegir(ctx, "banner")
        : p.proporcion === "1:1"
          ? elegir(ctx, "post-1:1", "post-4:5")
          : elegir(ctx, "post-4:5", "post-1:1");
    if (!modelo) return null;
    const n = ctx.modelos.get(modelo)!.imagenes;
    return {
      clave: `p:${p.id}`,
      nombre,
      paginas: [{ modelo, marcas: marcasDe([p], padre, nombreFormato(p.formato, p.proporcion)), imagenes: huecos(fs, 0, n, 1), portada: undefined, ...base }],
    };
  }

  if (p.formato === "carrusel") {
    const esperadas = Math.max(fs.length, p.slides?.length ?? 0, 1);
    const marcas = marcasDe([p], padre, "Carrusel");
    const paginas: Pagina[] = [];
    if (ctx.modelos.has("carrusel")) {
      const n = ctx.modelos.get("carrusel")!.imagenes;
      paginas.push({ modelo: "carrusel", marcas, imagenes: huecos(fs, 0, n, esperadas, true), portada: undefined, ...base });
    }
    const slides = ctx.modelos.get("carrusel-slides");
    if (slides && slides.imagenes > 0) {
      for (let desde = 0; desde < esperadas; desde += slides.imagenes) {
        paginas.push({ modelo: "carrusel-slides", marcas, imagenes: huecos(fs, desde, slides.imagenes, esperadas), portada: undefined, ...base });
      }
    }
    return paginas.length ? { clave: `p:${p.id}`, nombre, paginas } : null;
  }

  if (p.formato === "reel") {
    const modelo = elegir(ctx, "reel", "historia");
    if (!modelo) return null;
    const n = ctx.modelos.get(modelo)!.imagenes;
    return {
      clave: `p:${p.id}`,
      nombre,
      paginas: [{ modelo, marcas: marcasDe([p], padre, "Reel"), imagenes: huecos(fs, 0, n, 1), portada: portadaDe(p), ...base }],
    };
  }

  // Una historia sola (o la adaptación de un post).
  const modelo = elegir(ctx, "historia", "historias");
  if (!modelo) return null;
  const n = ctx.modelos.get(modelo)!.imagenes;
  return {
    clave: `p:${p.id}`,
    nombre,
    paginas: [{ modelo, marcas: marcasDe([p], padre, "Historia"), imagenes: huecos(fs, 0, n, 1), portada: undefined, ...base }],
  };
}

/** Las historias de un día que no son adaptación de nada: una sola en Historia; varias juntas en Historias. */
function bloqueHistorias(fecha: string, hs: Pieza[], ctx: ContextoBloques): Bloque[] {
  const modelo = ctx.modelos.get("historias");
  if (hs.length === 1 || !modelo || modelo.imagenes < 2) {
    return hs.map((h) => bloquePieza(h, null, ctx)).filter((b): b is Bloque => !!b);
  }
  // La primera imagen de cada historia (una historia es un archivo; si hay más, se ve la primera).
  const medios = hs.map((h) => finales(h)[0] ?? null);
  const marcas = marcasDe(hs, null, "Historias");
  const base = { enlace: enlaceDe(hs, ctx), redes: redesDe(hs), resaltar: resaltarDe(hs) };
  const paginas: Pagina[] = [];
  for (let desde = 0; desde < hs.length; desde += modelo.imagenes) {
    paginas.push({ modelo: "historias", marcas, imagenes: huecos(medios, desde, modelo.imagenes, hs.length), portada: undefined, ...base });
  }
  return [{ clave: `h:${fecha}`, nombre: `${etiquetaDia(fecha)} · Historias`, paginas }];
}

const ordenar = (a: Pieza, b: Pieza) =>
  a.fecha.localeCompare(b.fecha) || a.orden - b.orden || (a.created_at ?? "").localeCompare(b.created_at ?? "");

/**
 * Los bloques de la presentación, en el orden en que van: día por día; en cada día, las piezas en
 * su orden, cada post seguido de su adaptación a historia, y las historias juntas donde aparece la
 * primera. Las piezas sin modelo en la plantilla (ej: un banner) quedan en `sinModelo`.
 */
export function armarBloques(todas: Pieza[], ctx: ContextoBloques): { bloques: Bloque[]; sinModelo: Pieza[] } {
  const piezas = [...todas].sort(ordenar);
  const porId = new Map(piezas.map((p) => [p.id, p]));
  const esAdaptacion = (p: Pieza) => p.formato === "historia" && !!p.adapta_de && porId.has(p.adapta_de) && porId.get(p.adapta_de)!.formato !== "historia";

  const adaptaciones = new Map<string, Pieza[]>();
  for (const p of piezas) if (esAdaptacion(p)) adaptaciones.set(p.adapta_de!, [...(adaptaciones.get(p.adapta_de!) ?? []), p]);

  const bloques: Bloque[] = [];
  const sinModelo: Pieza[] = [];
  const historiasHechas = new Set<string>();
  const agregar = (b: Bloque | null, p: Pieza) => (b ? bloques.push(b) : sinModelo.push(p));

  for (const p of piezas) {
    if (esAdaptacion(p)) continue;
    if (p.formato === "historia") {
      if (historiasHechas.has(p.fecha)) continue;
      historiasHechas.add(p.fecha);
      const delDia = piezas.filter((h) => h.fecha === p.fecha && h.formato === "historia" && !esAdaptacion(h));
      const hechos = bloqueHistorias(p.fecha, delDia, ctx);
      if (!hechos.length) sinModelo.push(...delDia);
      bloques.push(...hechos);
      continue;
    }
    agregar(bloquePieza(p, null, ctx), p);
    for (const a of adaptaciones.get(p.id) ?? []) agregar(bloquePieza(a, p, ctx), a);
  }
  return { bloques, sinModelo };
}

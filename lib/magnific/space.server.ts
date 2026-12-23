import type { SupabaseClient } from "@supabase/supabase-js";
import { BROWSER_HEADERS, DownloadError } from "@/lib/downloads/http.server";
import { cuentaInstagram } from "@/lib/downloads/instagram-cuenta.server";
import { getInstagramInfo } from "@/lib/downloads/instagram.server";
import { isInstagramMedia, isPinterestMedia } from "@/lib/downloads/links";
import { getPinterestInfo } from "@/lib/downloads/pinterest.server";
import { Drive } from "@/lib/integraciones/google";
import { AJUSTES, aspectoGenerador, imagenesDe, instruccionAssistant, linkConImagen, necesitaTexto, textoDe, type NodoId } from "@/lib/plani/magnific-space";
import type { Link, Pieza } from "@/lib/plani/types";
import { rutas, type CarpetaMagnific } from "./carpetas";
import type { Llamar } from "./conexion.server";

/**
 * Arma el Space de una presentación con las herramientas de Magnific. Solo crea y conecta nodos: nunca corre
 * un generador (eso gasta créditos y lo decide quien diseña, en Magnific).
 */

/* ───────────── Carpetas y Space ───────────── */

type Carpetas = { items?: { reference: string; name: string; parent?: { id?: string | null } | null }[]; nextCursor?: string | null };

export async function carpetas(llamar: Llamar): Promise<CarpetaMagnific[]> {
  const proyectos = (await llamar<Carpetas>("folders_list", { onlyProjects: true })).items ?? [];
  const listas = await Promise.all(
    proyectos.map(async (p) => {
      const items: NonNullable<Carpetas["items"]> = [];
      let cursor: string | null | undefined;
      do {
        const r = await llamar<Carpetas>("folders_list", { parentReference: p.reference, includeSubfolders: true, ...(cursor ? { cursor } : {}) });
        items.push(...(r.items ?? []));
        cursor = r.nextCursor;
      } while (cursor && items.length < 2000);
      return rutas(p, items);
    })
  );
  return listas.flat();
}

const esBiblia = (nombre: unknown) => String(nombre ?? "").trim().toUpperCase() === "BIBLIA";

type Nodos = { nodes?: { id: string; type: string; name: string | null }[]; nodeData?: { elementId: string; key: string; value: unknown }[] };

/** La BIBLIA (la guía de prompts) sale del último Space de una plani que la tenga: así siempre va la más nueva. */
async function buscarBiblia(llamar: Llamar): Promise<{ texto: string; de: string } | null> {
  const { spaces = [] } = await llamar<{ spaces?: { id: string; name: string }[] }>("spaces_list", { query: "plani", perPage: 25 });
  for (const s of spaces.slice(0, 6)) {
    const r = await llamar<Nodos>("spaces_get_nodes", { spaceId: s.id, query: "BIBLIA", limit: 1 }).catch(() => null);
    const nodo = r?.nodes?.find((n) => n.type === "text" && esBiblia(n.name));
    const texto = nodo && r?.nodeData?.find((d) => d.elementId === nodo.id && d.key === "text")?.value;
    if (typeof texto === "string" && texto.trim()) return { texto, de: s.name };
  }
  return null;
}

type Resultado = { ok: boolean; nodeId?: string; x?: number; y?: number; w?: number; h?: number; errors?: { code?: string; message?: string }[] };
type Resultados = { results?: Resultado[] };

/** Crea nodos y devuelve lo que contestó Magnific de cada uno, en orden (con su lugar y su tamaño en el tablero). */
async function crearNodos(llamar: Llamar, spaceId: string, pageId: string | undefined, nodes: { name: string; [k: string]: unknown }[]) {
  const { results = [] } = await llamar<Resultados>("spaces_create_node", { spaceId, ...(pageId ? { pageId } : {}), nodes });
  return nodes.map((n, i) => {
    const r = results[i];
    if (!r?.ok || !r.nodeId) throw new Error(`Magnific no creó "${n.name}"${r?.errors?.[0]?.message ? `: ${r.errors[0].message}` : ""}`);
    return { ...r, nodeId: r.nodeId };
  });
}

const GRIS = "#1C1C1C";

export async function crearSpace(llamar: Llamar, nombre: string, carpeta: string) {
  const { space } = await llamar<{ space?: { id: string; webUrl: string } }>("spaces_create", { name: nombre, folderReference: carpeta });
  if (!space?.id) throw new Error("Magnific no creó el Space");
  // El link de Magnific trae de dónde salió (utm_source=mcp…): no hace falta.
  return { id: space.id, url: space.webUrl.split("?")[0] };
}

/* ───────────── Lo que ya hay en el Space ───────────── */

type NodoTablero = { id: string; type: string; name: string | null; x: number; y: number; width: number; height: number; pageId?: string; groupId: string | null };
/** `carpeta`: en cuál está el Space ahora (la pueden haber cambiado en Magnific). */
export type Tablero = { pagina: string | undefined; carpeta: string | null; nodos: NodoTablero[] };

/** Lo que hay en el Space ahora, o null si ya no se puede abrir (lo borraron, o se conectó otra cuenta). */
export async function leerTablero(llamar: Llamar, spaceId: string): Promise<Tablero | null> {
  try {
    const r = await llamar<{ board?: { currentPageId?: string; projectReference?: string | null }; nodes?: NodoTablero[] }>("spaces_state", { spaceId });
    return { pagina: r.board?.currentPageId, carpeta: r.board?.projectReference ?? null, nodos: r.nodes ?? [] };
  } catch (e) {
    if (/^space not found/i.test((e as Error).message)) return null;
    throw e;
  }
}

/** El aire entre una fila y la siguiente, y entre el borde del grupo y lo de adentro. */
const ENTRE_FILAS = 80;
const BORDE = 40;

const abajo = (n: NodoTablero) => n.y + n.height;

/**
 * Dónde va la próxima pieza de un día: abajo de todo en su grupo o, si el día todavía no tiene, en uno nuevo abajo
 * de lo último. Se mira el tablero cada vez, porque en el medio cada uno mueve sus cosas. El grupo se busca por el
 * nombre y, si se lo cambiaron, por las piezas de ese día que ya se pasaron (`pasadas`).
 */
function lugarDelDia(t: Tablero, dia: string, pasadas: string[]) {
  const paneles = t.nodos.filter((n) => n.type === "panel");
  const conPiezas = new Set(t.nodos.filter((n) => pasadas.includes(n.id)).map((n) => n.groupId));
  const panel = paneles.find((n) => String(n.name ?? "").trim() === dia) ?? paneles.find((n) => conPiezas.has(n.id));
  if (panel) {
    const adentro = t.nodos.filter((n) => n.groupId === panel.id);
    const fila = adentro.length
      ? { x: Math.min(...adentro.map((n) => n.x)), y: Math.max(...adentro.map(abajo)) + ENTRE_FILAS }
      : { x: panel.x + BORDE, y: panel.y + BORDE };
    return { pagina: panel.pageId, grupo: panel.id, fila };
  }
  const sueltos = t.nodos.filter((n) => !n.groupId && n.pageId === t.pagina);
  const ultimo = sueltos.reduce<NodoTablero | null>((a, n) => (a && abajo(a) >= abajo(n) ? a : n), null);
  return { pagina: t.pagina, grupo: null, debajoDe: ultimo?.id ?? null };
}

/** El nodo de la BIBLIA en esa página del Space. Si no está, la trae de otra plani, la pone arriba de todo y la suma al tablero. */
async function ponerBiblia(llamar: Llamar, spaceId: string, t: Tablero, pagina: string | undefined): Promise<string | null> {
  const deLaPagina = t.nodos.filter((n) => n.pageId === pagina);
  const esta = deLaPagina.find((n) => n.type === "text" && esBiblia(n.name));
  if (esta) return esta.id;
  const biblia = await buscarBiblia(llamar);
  if (!biblia) return null;
  const primero = deLaPagina.filter((n) => !n.groupId).reduce<NodoTablero | null>((a, n) => (a && a.y <= n.y ? a : n), null);
  const [nodo] = await crearNodos(llamar, spaceId, pagina, [
    {
      nodeType: "text",
      name: "BIBLIA",
      data: { text: biblia.texto, color: GRIS },
      ...(primero ? { layout: { relativeToNodeId: primero.id, direction: "above", alignment: "start", inheritPanel: false } } : {}),
    },
  ]);
  t.nodos.push({ id: nodo.nodeId, type: "text", name: "BIBLIA", x: nodo.x ?? 0, y: nodo.y ?? 0, width: nodo.w ?? 0, height: nodo.h ?? 0, pageId: pagina, groupId: null });
  return nodo.nodeId;
}

/* ───────────── Las imágenes de una pieza ───────────── */

type Archivo = { nombre: string; mime: string; bytes: ArrayBuffer };

/** Lo que Magnific acepta como imagen (hasta 25 MB). */
const MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif"]);
const MAX_BYTES = 25 * 1024 * 1024;
/** Cuántas referencias van por pieza: más que esto confunde al generador. */
const MAX_REFERENCIAS = 6;

async function leerImagen(r: Response, nombre: string): Promise<Archivo> {
  const mime = r.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
  const pesada = () => new Error("la imagen pesa más de 25 MB");
  if (!r.ok || !MIMES.has(mime) || Number(r.headers.get("content-length")) > MAX_BYTES) {
    await r.body?.cancel().catch(() => undefined);
    if (!r.ok) throw new Error(`no se pudo bajar (respondió ${r.status})`);
    throw MIMES.has(mime) ? pesada() : new Error("no es una imagen que Magnific acepte");
  }
  const bytes = await r.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES) throw pesada();
  return { nombre, mime, bytes };
}

async function deLink(db: SupabaseClient, url: string, nombre: string): Promise<Archivo[]> {
  const link = linkConImagen(url)!;
  const info = link.platform === "pinterest" ? await getPinterestInfo(link) : await getInstagramInfo(link, () => cuentaInstagram(db));
  const imagenes = imagenesDe(info, url);
  if (!imagenes.length) throw new Error("no tiene imágenes");
  return Promise.all(
    imagenes.map(async (img, i) => {
      // Solo de los CDN de Pinterest e Instagram, igual que Descargas.
      if (!isPinterestMedia(img.url) && !isInstagramMedia(img.url)) throw new Error("la imagen está en un sitio que no se reconoce");
      const headers = { ...BROWSER_HEADERS, Accept: "image/*", ...(link.platform === "pinterest" ? { Referer: "https://www.pinterest.com/" } : {}) };
      const r = await fetch(img.url, { headers, cache: "no-store", signal: AbortSignal.timeout(20_000) });
      return leerImagen(r, `${nombre}${i ? ` ${i + 1}` : ""}.${img.ext}`);
    })
  );
}

/** El id de un archivo suelto en un link de Drive (una carpeta no: no se sabe qué imagen va). */
function archivoDeDrive(url: string) {
  if (!/^https:\/\/drive\.google\.com\//.test(url)) return null;
  return url.match(/\/file\/d\/([\w-]{10,200})/)?.[1] ?? url.match(/\/(?:open|uc)\?(?:[^#]*&)?id=([\w-]{10,200})/)?.[1] ?? null;
}

async function deDrive(drive: Drive | null, id: string, nombre: string): Promise<Archivo> {
  if (!drive) throw new Error("el Drive del estudio no está conectado");
  return leerImagen(await drive.contenido(id), nombre);
}

/**
 * Baja las imágenes de la pieza: las referencias (links de Pinterest e Instagram, y las que Redacción subió) y
 * el producto (los assets que sean una imagen). Lo que no se puede bajar no frena: queda en `links`, para
 * abrirlo a mano, y en `avisos`, para saber por qué.
 */
async function imagenesDePieza(db: SupabaseClient, p: Pieza) {
  const avisos: string[] = [];
  const links: Link[] = [];
  const drive = await Drive.desde(db).catch(() => null);

  const intentar = async (l: Link, nombre: string): Promise<Archivo[]> => {
    const id = archivoDeDrive(l.url);
    try {
      if (linkConImagen(l.url)) return await deLink(db, l.url, nombre);
      if (id) return [await deDrive(drive, id, nombre)];
      avisos.push(`${l.label || l.url}: no es una imagen suelta, quedó el link`);
    } catch (e) {
      const motivo = e instanceof DownloadError || e instanceof Error ? e.message : "no se pudo leer";
      avisos.push(`${l.label || l.url}: ${motivo}`);
    }
    links.push(l);
    return [];
  };

  const [deRedaccion, deReferencias, deAssets] = await Promise.all([
    Promise.all(
      p.medios
        .filter((m) => m.rol === "referencia" && m.mime.startsWith("image/"))
        .map((m) =>
          deDrive(drive, m.drive_id, m.nombre).catch((e: Error) => {
            avisos.push(`${m.nombre}: ${e.message}`);
            return null;
          })
        )
    ),
    Promise.all(p.referencias.map((l) => intentar(l, l.label || "Referencia"))),
    Promise.all(p.assets.map((l) => intentar(l, l.label || "Producto"))),
  ]);

  const referencias = [...deReferencias.flat(), ...deRedaccion.filter((a): a is Archivo => a !== null)];
  if (referencias.length > MAX_REFERENCIAS) avisos.push(`Tiene ${referencias.length} referencias: van las primeras ${MAX_REFERENCIAS}`);
  return { referencias: referencias.slice(0, MAX_REFERENCIAS), producto: deAssets.flat().slice(0, 3), links, avisos };
}

/** Sube una imagen a Magnific y devuelve su identificador. */
async function subir(llamar: Llamar, a: Archivo, nombre: string, carpeta: string | null) {
  const destino = await llamar<{ proxyUploadUrl?: string; path?: string }>("creations_request_upload", { mimeType: a.mime });
  if (!destino.proxyUploadUrl || !destino.path) throw new Error("Magnific no abrió la subida de la imagen");
  const r = await fetch(destino.proxyUploadUrl, { method: "PUT", headers: { "Content-Type": a.mime }, body: a.bytes, signal: AbortSignal.timeout(40_000) });
  if (!r.ok) throw new Error(`Magnific no recibió la imagen (${r.status})`);
  const ext = a.mime.split("/")[1].replace("jpeg", "jpg");
  const { identifier } = await llamar<{ identifier?: string }>("creations_finalize_upload", {
    path: destino.path,
    fileName: `${nombre}.${ext}`,
    ...(carpeta ? { folderReference: carpeta } : {}),
  });
  if (!identifier) throw new Error("Magnific no guardó la imagen");
  return identifier;
}

/* ───────────── Una pieza, adentro del grupo de su día ───────────── */

/**
 * Suma una pieza al Space, en el grupo de su día: una fila con lo que se haya elegido (`nodos`), ya conectado.
 * Devuelve su primer nodo (null si no había nada para crear) y lo que no salió como se esperaba.
 */
export async function agregarPieza(
  llamar: Llamar,
  db: SupabaseClient,
  o: { spaceId: string; tablero: Tablero; dia: string; pasadas: string[]; nombre: string; pieza: Pieza; nodos: NodoId[] }
): Promise<{ nodo: string | null; avisos: string[] }> {
  const { nombre, pieza: p, spaceId } = o;
  const lleva = (n: NodoId) => o.nodos.includes(n);
  const imagenes = lleva("imagenes") ? await imagenesDePieza(db, p) : { referencias: [], producto: [], links: [], avisos: [] };
  const { avisos, links } = imagenes;
  const conNombre = (que: string, i: number) => `${que}${i ? ` ${i + 1}` : ""} — ${nombre}`;

  // Primero las imágenes, que es lo que más puede fallar: si algo sale mal, no queda una pieza a medias.
  const subirTodas = (archivos: Archivo[], que: string) =>
    Promise.all(archivos.map(async (a, i) => ({ nombre: conNombre(que, i), id: await subir(llamar, a, conNombre(que, i), o.tablero.carpeta) })));
  const [referencias, producto] = await Promise.all([subirTodas(imagenes.referencias, "Referencia"), subirTodas(imagenes.producto, "Producto")]);

  const fila: { ref: string; nodeType: string; name: string; data: Record<string, unknown> }[] = [];
  const sumar = (ref: string, nodeType: string, name: string, data: Record<string, unknown>) => fila.push({ ref, nodeType, name, data });
  if (lleva("texto")) sumar("texto", "text", nombre, { text: textoDe(p), color: GRIS });
  referencias.forEach((r, i) => sumar(`ref${i}`, "creation", r.nombre, { creationIdentifier: r.id }));
  producto.forEach((r, i) => sumar(`prod${i}`, "creation", r.nombre, { creationIdentifier: r.id }));
  // Los links que no son una imagen (una carpeta, un video…) quedan a mano.
  if (links.length) sumar("links", "text", `Links — ${nombre}`, { text: links.map((l) => (l.label ? `${l.label}: ${l.url}` : l.url)).join("\n"), color: GRIS });
  if (lleva("imagenes") && necesitaTexto(o.nodos) && !producto.length) {
    // Sin foto del producto queda el lugar vacío, ya conectado: se le suelta la imagen encima en Magnific.
    sumar("prod0", "creation", conNombre("Producto", 0), {});
    avisos.push("Falta la imagen del producto: quedó el lugar para soltarla");
  }
  const aspectRatio = aspectoGenerador(p);
  if (lleva("asistente")) sumar("asistente", "prompt-generator", `Assistant — ${nombre}`, { ...AJUSTES.assistant, instructions: "" });
  if (lleva("imagen")) {
    sumar("imagen", "image-generator", `Image Generator — ${nombre}`, { ...AJUSTES.generador, aspectRatio });
    sumar("resultados", "list", `Resultados — ${nombre}`, { itemType: "image", mode: "accumulate" });
  }
  if (lleva("video")) sumar("video", "video-generator", `Video Generator — ${nombre}`, { aspectRatio });
  if (!fila.length) return { nodo: null, avisos: [...avisos, "No tiene referencias ni assets para pasar"] };

  let bibliaId: string | null = null;
  if (lleva("asistente")) {
    bibliaId = await ponerBiblia(llamar, spaceId, o.tablero, lugarDelDia(o.tablero, o.dia, o.pasadas).pagina);
    if (!bibliaId) avisos.push("Va sin la BIBLIA: no apareció en ningún Space de planificaciones");
  }
  const lugar = lugarDelDia(o.tablero, o.dia, o.pasadas);
  const grupo = lugar.grupo ?? "grupo";
  const nuevos: { name: string; [k: string]: unknown }[] = fila.map((n, i) => ({
    ...n,
    // Cada nodo a la derecha del anterior. Si el lugar está ocupado, Magnific lo corre: nada queda pisado.
    layout: { groupId: grupo, ...(i ? { relativeToNodeId: fila[i - 1].ref, direction: "right", alignment: "start" } : lugar.fila) },
  }));
  if (!lugar.grupo)
    nuevos.unshift({
      nodeType: "panel",
      ref: "grupo",
      name: o.dia,
      data: { name: o.dia },
      ...(lugar.debajoDe ? { layout: { relativeToNodeId: lugar.debajoDe, direction: "below", alignment: "start", inheritPanel: false } } : {}),
    });
  const creados = (await crearNodos(llamar, spaceId, lugar.pagina, nuevos)).slice(lugar.grupo ? 0 : 1);

  if (necesitaTexto(o.nodos)) {
    // La pieza ya está: si falla esto, se avisa en vez de repetirla entera.
    try {
      await conectar(llamar, spaceId, bibliaId, aspectRatio, fila.map((n, i) => ({ ref: n.ref, name: n.name, id: creados[i].nodeId })));
    } catch (e) {
      avisos.push(`Quedó sin terminar de conectar: ${(e as Error).message}`);
    }
  }
  return { nodo: creados[0].nodeId, avisos };
}

/**
 * Conecta la fila. El prompt de los generadores sale del Assistant (que recibe el texto, las imágenes y la BIBLIA) o,
 * si no se eligió, directo del texto. El video arranca de la imagen generada; sin generador de imágenes, usa las
 * referencias (Magnific no acepta las dos cosas a la vez).
 */
async function conectar(llamar: Llamar, spaceId: string, bibliaId: string | null, aspecto: "9:16" | "16:9", fila: { ref: string; name: string; id: string }[]) {
  const nodo = (ref: string) => fila.find((n) => n.ref === ref);
  const texto = nodo("texto")!;
  const asistente = nodo("asistente");
  const imagen = nodo("imagen");
  const video = nodo("video");
  const imagenes = (prefijo: "ref" | "prod") => fila.filter((n) => new RegExp(`^${prefijo}\\d$`).test(n.ref));
  const todas = [...imagenes("ref"), ...imagenes("prod")];

  if (asistente) {
    const mencion = (n: { id: string; name: string }, puerto: string) => `@[${n.id}:${n.name}:${puerto}]`;
    const instructions = instruccionAssistant({
      biblia: bibliaId ? mencion({ id: bibliaId, name: "BIBLIA" }, "text") : null,
      referencias: imagenes("ref").map((n) => mencion(n, "output")),
      producto: imagenes("prod").map((n) => mencion(n, "output")),
      indicaciones: mencion(texto, "text"),
      aspecto,
    });
    const { results = [] } = await llamar<Resultados>("spaces_patch_node", { spaceId, patches: [{ nodeId: asistente.id, patch: { data: { instructions } } }] });
    if (!results[0]?.ok) throw new Error("Magnific no guardó la instrucción del Assistant");
  }

  const cable = (sourceElementId: string, sourcePort: string, targetElementId: string, targetPort: string, dataType: "text" | "image") => ({
    sourceElementId,
    sourcePort,
    targetElementId,
    targetPort,
    dataType,
  });
  const prompt = (destino: { id: string }) =>
    asistente ? cable(asistente.id, "generated_prompt", destino.id, "prompt", "text") : cable(texto.id, "text", destino.id, "prompt", "text");
  const cables = [
    // Las del Assistant ya están por las menciones, pero se piden igual: la que existe contesta "duplicada" y listo.
    ...(asistente && bibliaId ? [cable(bibliaId, "text", asistente.id, "prompt", "text")] : []),
    ...(asistente ? [cable(texto.id, "text", asistente.id, "prompt", "text"), ...todas.map((n) => cable(n.id, "output", asistente.id, "attachments", "image"))] : []),
    ...(imagen ? [prompt(imagen), ...todas.map((n) => cable(n.id, "output", imagen.id, "reference", "image")), cable(imagen.id, "output", nodo("resultados")!.id, "images", "image")] : []),
    ...(video ? [prompt(video), ...(imagen ? [cable(imagen.id, "output", video.id, "first-frame", "image")] : todas.map((n) => cable(n.id, "output", video.id, "references", "image")))] : []),
  ];
  // Hasta 20 por pedido.
  for (let i = 0; i < cables.length; i += 20) {
    const tanda = cables.slice(i, i + 20);
    const r = await llamar<Resultados>("spaces_add_connection", { spaceId, connections: tanda });
    const falla = tanda.map((_, j) => r.results?.[j]).find((x) => !x?.ok && x?.errors?.[0]?.code !== "duplicate_connection");
    if (falla || !r.results) throw new Error(falla?.errors?.[0]?.message ?? "faltó una conexión");
  }
}

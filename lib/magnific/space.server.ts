import type { SupabaseClient } from "@supabase/supabase-js";
import { BROWSER_HEADERS, DownloadError } from "@/lib/downloads/http.server";
import { cuentaInstagram } from "@/lib/downloads/instagram-cuenta.server";
import { getInstagramInfo } from "@/lib/downloads/instagram.server";
import { isInstagramMedia, isPinterestMedia } from "@/lib/downloads/links";
import { getPinterestInfo } from "@/lib/downloads/pinterest.server";
import { Drive } from "@/lib/integraciones/google";
import { AJUSTES, aspectoGenerador, imagenesDe, indicacionesDe, instruccionAssistant, linkConImagen } from "@/lib/plani/magnific-space";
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

type Nodos = { nodes?: { id: string; type: string; name: string | null }[]; nodeData?: { elementId: string; key: string; value: unknown }[] };

/** La BIBLIA (la guía de prompts) sale del último Space de una plani que la tenga: así siempre va la más nueva. */
async function buscarBiblia(llamar: Llamar): Promise<{ texto: string; de: string } | null> {
  const { spaces = [] } = await llamar<{ spaces?: { id: string; name: string }[] }>("spaces_list", { query: "plani", perPage: 25 });
  for (const s of spaces.slice(0, 6)) {
    const r = await llamar<Nodos>("spaces_get_nodes", { spaceId: s.id, query: "BIBLIA", limit: 1 }).catch(() => null);
    const nodo = r?.nodes?.find((n) => n.type === "text" && n.name?.trim().toUpperCase() === "BIBLIA");
    const texto = nodo && r?.nodeData?.find((d) => d.elementId === nodo.id && d.key === "text")?.value;
    if (typeof texto === "string" && texto.trim()) return { texto, de: s.name };
  }
  return null;
}

type Resultados = { results?: { ok: boolean; nodeId?: string; errors?: { code?: string; message?: string }[] }[] };

/** Crea nodos y devuelve sus ids, en orden. Si Magnific no aceptó alguno, falla diciendo cuál. */
async function crearNodos(llamar: Llamar, spaceId: string, nodes: { name: string; [k: string]: unknown }[]) {
  const { results = [] } = await llamar<Resultados>("spaces_create_node", { spaceId, nodes });
  return nodes.map((n, i) => {
    const r = results[i];
    if (!r?.ok || !r.nodeId) throw new Error(`Magnific no creó "${n.name}"${r?.errors?.[0]?.message ? `: ${r.errors[0].message}` : ""}`);
    return r.nodeId;
  });
}

const GRIS = "#1C1C1C";

export async function crearSpace(llamar: Llamar, nombre: string, carpeta: string | null) {
  const biblia = await buscarBiblia(llamar);
  const { space } = await llamar<{ space?: { id: string; webUrl: string } }>("spaces_create", { name: nombre, ...(carpeta ? { folderReference: carpeta } : {}) });
  if (!space?.id) throw new Error("Magnific no creó el Space");
  let bibliaId: string | null = null;
  if (biblia) [bibliaId] = await crearNodos(llamar, space.id, [{ nodeType: "text", name: "BIBLIA", data: { text: biblia.texto, color: GRIS } }]);
  // El link de Magnific trae de dónde salió (utm_source=mcp…): no hace falta.
  return { id: space.id, url: space.webUrl.split("?")[0], bibliaId, bibliaDe: biblia?.de ?? null };
}

/* ───────────── Las imágenes de una pieza ───────────── */

type Archivo = { nombre: string; mime: string; bytes: ArrayBuffer };

/** Lo que Magnific acepta como imagen (hasta 25 MB). */
const MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif"]);
const MAX_BYTES = 25 * 1024 * 1024;
/** Cuántas referencias entran en un panel: más que esto confunde al generador. */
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
      avisos.push(`${l.label || l.url}: no es una imagen suelta, el link quedó en el panel`);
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

/* ───────────── El panel de una pieza ───────────── */

export async function agregarPanel(
  llamar: Llamar,
  db: SupabaseClient,
  o: { spaceId: string; bibliaId: string | null; anteriorId: string | null; carpeta: string | null; nombre: string; pieza: Pieza }
) {
  const { nombre, pieza: p, spaceId } = o;
  const imagenes = await imagenesDePieza(db, p);
  const { avisos, links } = imagenes;
  const conNombre = (que: string, i: number) => `${que}${i ? ` ${i + 1}` : ""} — ${nombre}`;

  // Primero las imágenes, que es lo que más puede fallar: si algo sale mal, no queda un panel a medias.
  const subirTodas = (archivos: Archivo[], que: string) =>
    Promise.all(archivos.map(async (a, i) => ({ nombre: conNombre(que, i), id: await subir(llamar, a, conNombre(que, i), o.carpeta) })));
  const [referencias, producto] = await Promise.all([subirTodas(imagenes.referencias, "Referencia"), subirTodas(imagenes.producto, "Producto")]);

  const indicaciones = indicacionesDe(p);
  const aspecto = aspectoGenerador(p);
  const sinProducto = !producto.length;

  // Cada nodo a la derecha del anterior, adentro del panel; los paneles, uno abajo del otro.
  const nodos: { ref: string; name: string; [k: string]: unknown }[] = [
    {
      nodeType: "panel",
      ref: "panel",
      name: nombre,
      data: { name: nombre },
      ...(o.anteriorId ? { layout: { relativeToNodeId: o.anteriorId, direction: "below", alignment: "start", inheritPanel: false } } : {}),
    },
  ];
  const sumar = (ref: string, nodeType: string, name: string, data: Record<string, unknown>) => {
    const previo = nodos.length > 1 ? nodos[nodos.length - 1].ref : null;
    nodos.push({ nodeType, ref, name, data, layout: { groupId: "panel", ...(previo ? { relativeToNodeId: previo, direction: "right", alignment: "start" } : {}) } });
  };
  referencias.forEach((r, i) => sumar(`ref${i}`, "creation", r.nombre, { creationIdentifier: r.id }));
  // Sin foto del producto queda el lugar vacío, ya conectado: se le suelta la imagen encima en Magnific.
  if (sinProducto) sumar("prod0", "creation", conNombre("Producto", 0), {});
  producto.forEach((r, i) => sumar(`prod${i}`, "creation", r.nombre, { creationIdentifier: r.id }));
  if (indicaciones) sumar("indicaciones", "text", `Indicaciones — ${nombre}`, { text: indicaciones, color: GRIS });
  sumar("assistant", "prompt-generator", `Assistant — ${nombre}`, { ...AJUSTES.assistant, instructions: "" });
  sumar("generador", "image-generator", `Image Generator — ${nombre}`, { ...AJUSTES.generador, aspectRatio: aspecto });
  sumar("resultados", "list", `Resultados — ${nombre}`, { itemType: "image", mode: "accumulate" });
  // Los links que no son una imagen (una carpeta, un video…) quedan a mano, sin conectar a nada.
  if (links.length) sumar("links", "text", `Links — ${nombre}`, { text: links.map((l) => (l.label ? `${l.label}: ${l.url}` : l.url)).join("\n"), color: GRIS });

  const ids = await crearNodos(llamar, spaceId, nodos);
  const id = new Map(nodos.map((n, i) => [n.ref, ids[i]]));
  const mencion = (nodeId: string, name: string, puerto: string) => `@[${nodeId}:${name}:${puerto}]`;
  const deImagen = (prefijo: string) =>
    nodos.filter((n) => n.ref.startsWith(prefijo) && /\d$/.test(n.ref)).map((n) => mencion(id.get(n.ref)!, n.name, "output"));

  // Al nombrar un nodo en la instrucción, Magnific lo conecta solo al Assistant.
  const { results = [] } = await llamar<Resultados>("spaces_patch_node", {
    spaceId,
    patches: [
      {
        nodeId: id.get("assistant"),
        patch: {
          data: {
            instructions: instruccionAssistant({
              biblia: o.bibliaId ? mencion(o.bibliaId, "BIBLIA", "text") : null,
              referencias: deImagen("ref"),
              producto: deImagen("prod"),
              indicaciones: indicaciones ? mencion(id.get("indicaciones")!, `Indicaciones — ${nombre}`, "text") : null,
              aspecto,
            }),
          },
        },
      },
    ],
  });
  if (!results[0]?.ok) throw new Error("Magnific no guardó la instrucción del Assistant");

  // Las del Assistant ya están por las menciones, pero se piden igual: la que existe contesta "duplicada" y listo.
  const imagenesIds = nodos.filter((n) => /^(ref|prod)\d$/.test(n.ref)).map((n) => id.get(n.ref)!);
  const assistant = id.get("assistant")!;
  const generador = id.get("generador")!;
  const conexion = (de: string, sourcePort: string, a: string, targetPort: string, dataType: string) => ({
    sourceElementId: de,
    sourcePort,
    targetElementId: a,
    targetPort,
    dataType,
  });
  const conexiones = [
    ...(o.bibliaId ? [conexion(o.bibliaId, "text", assistant, "prompt", "text")] : []),
    ...(indicaciones ? [conexion(id.get("indicaciones")!, "text", assistant, "prompt", "text")] : []),
    ...imagenesIds.map((i) => conexion(i, "output", assistant, "attachments", "image")),
    ...imagenesIds.map((i) => conexion(i, "output", generador, "reference", "image")),
    conexion(assistant, "generated_prompt", generador, "prompt", "text"),
    conexion(generador, "output", id.get("resultados")!, "images", "image"),
  ];
  // Hasta 20 por pedido (con 6 referencias y 3 productos son 22).
  for (let i = 0; i < conexiones.length; i += 20) {
    const tanda = conexiones.slice(i, i + 20);
    const r = await llamar<Resultados>("spaces_add_connection", { spaceId, connections: tanda });
    const falla = tanda.map((_, j) => r.results?.[j]).find((x) => !x?.ok && x?.errors?.[0]?.code !== "duplicate_connection");
    if (falla || !r.results) throw new Error(`Faltó una conexión en "${nombre}"${falla?.errors?.[0]?.message ? `: ${falla.errors[0].message}` : ""}`);
  }

  if (sinProducto) avisos.push("Falta la imagen del producto: quedó el lugar para soltarla");
  return { panelId: id.get("panel")!, avisos };
}

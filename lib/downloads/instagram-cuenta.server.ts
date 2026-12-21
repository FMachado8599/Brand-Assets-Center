import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hasSecret } from "@/lib/integraciones/crypto";
import { ReconectarError } from "@/lib/integraciones/reconectar";
import { guardarDatos, leerConexion } from "@/lib/integraciones/store";
import { BROWSER_UA, DownloadError } from "./http.server";
import type { InstagramCuenta } from "./types";
import { servicioPc } from "./youtube.server";

/**
 * La cuenta de Instagram del estudio, para lo que Instagram no muestra sin iniciar sesión: los posteos de
 * marcas de bebidas con alcohol (piden una cuenta mayor de edad) y los de cuentas privadas que la cuenta sigue.
 *
 * Desde acá no se entra con usuario y contraseña: Instagram frena (o bloquea) los ingresos que llegan de un
 * servidor. Un admin entra a la cuenta en su navegador y pega la cookie `sessionid`, que queda cifrada en
 * integraciones como los tokens de Basecamp o Influencity. Se usa solo cuando el embed no alcanza
 * (ver instagram.server.ts): cuantos menos pedidos haga la cuenta, menos chances de que Instagram la frene.
 *
 * Los pedidos con la cuenta salen desde la PC de la oficina (el mismo servicio que baja YouTube,
 * worker/youtube): desde Vercel, Instagram no los acepta (www.instagram.com contesta 429 con la página
 * vacía e i.instagram.com, "Se produjo un error"). Acá se arma el pedido y la PC solo lo hace. Si la PC
 * está apagada, solo fallan estos posteos: los públicos no pasan por ella.
 */

export type SesionInstagram = { sessionid: string; userId: string };

/** Por qué la cuenta dejó de servir: se cerró la sesión, o Instagram pide confirmar que es quien entró. */
type EstadoCuenta = NonNullable<InstagramCuenta["estado"]>;

/** Un posteo como lo devuelve la API de la web (/api/v1/media/<id>/info/). */
export type ApiMedia = {
  code?: string;
  /** 1 foto, 2 video, 8 carrusel. */
  media_type?: number;
  product_type?: string;
  video_versions?: ApiCandidate[];
  image_versions2?: { candidates?: ApiCandidate[] };
  carousel_media?: ApiMedia[];
  video_duration?: number;
  caption?: { text?: string } | null;
  user?: { username?: string };
};

export type ApiCandidate = { url: string; width?: number; height?: number };

class CuentaError extends DownloadError {
  constructor(
    message: string,
    public estado: EstadoCuenta | null,
    status = 502
  ) {
    super(message, status);
  }
}

/**
 * Lo que se pegó: el valor de la cookie, `sessionid=…` o todas las cookies juntas. El valor empieza con el
 * número de la cuenta (`<id>%3A<…>%3A<…>`). DevTools lo muestra codificado; si llegó con ":", se codifica.
 */
export function leerSessionid(raw: string): SesionInstagram | null {
  let text = raw.trim().replace(/^["']+|["']+$/g, "");
  const enCookies = text.match(/(?:^|[;\s])sessionid=([^;\s]+)/i);
  if (enCookies) text = enCookies[1];
  const sessionid = text.replace(/:/g, "%3A").replace(/%3a/g, "%3A");
  // Solo lo que puede ir en una cookie: nada de espacios, ";" ni saltos de línea.
  if (!/^[\w%.-]{20,400}$/.test(sessionid)) return null;
  const userId = sessionid.match(/^(\d{3,})%3A[\w-]{4,}%3A\d+/)?.[1];
  return userId ? { sessionid, userId } : null;
}

/** El número del posteo a partir del código del link (los de cuentas privadas traen 28 caracteres de más). */
export function mediaPk(code: string) {
  const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const corto = code.length > 28 ? code.slice(0, -28) : code;
  let n = BigInt(0);
  for (const ch of corto) {
    const i = ALFABETO.indexOf(ch);
    if (i < 0) throw new DownloadError("Ese link de Instagram no es válido.", 400);
    n = n * BigInt(64) + BigInt(i);
  }
  return n.toString();
}

/**
 * La API se puede pedir en dos direcciones: la de las apps (la que usa yt-dlp) y la de la web (gallery-dl).
 * Si Instagram no deja hacer el pedido en una, se prueba una vez en la otra.
 */
const HOSTS = ["i.instagram.com", "www.instagram.com"];

async function pedir(path: string, s: SesionInstagram) {
  let frenado: CuentaError | undefined;
  for (const host of HOSTS) {
    try {
      return await pedirEn(host, path, s);
    } catch (err) {
      if (!(err instanceof CuentaError) || !esFrenado(err)) throw err;
      frenado = err;
    }
  }
  throw frenado!;
}

/** Instagram no dejó hacer el pedido, sin decir que la sesión no sirve. */
const esFrenado = (err: CuentaError) => !err.estado && (err.status === 429 || err.status === 403);

/**
 * Un pedido a la API que usa instagram.com, con la sesión de la cuenta y los encabezados de la web (los
 * mismos que usan yt-dlp y gallery-dl). La cookie csrftoken va inventada: en los GET no se revisa, pero la
 * web siempre la manda. Lo hace la PC de la oficina.
 */
async function pedirEn(host: string, path: string, s: SesionInstagram) {
  const csrf = randomBytes(24).toString("base64url").slice(0, 32);
  const res = await porLaPc(`https://${host}/api/v1/${path}`, {
        "User-Agent": BROWSER_UA,
        Accept: "*/*",
        "Accept-Language": "es-AR,es;q=0.9,en;q=0.8",
        "X-IG-App-ID": "936619743392459",
        "X-ASBD-ID": "129477",
        "X-IG-WWW-Claim": "0",
        "X-Requested-With": "XMLHttpRequest",
        "X-CSRFToken": csrf,
        Referer: "https://www.instagram.com/",
        "Sec-Fetch-Dest": "empty",
        "Sec-Fetch-Site": "same-origin",
    Cookie: `sessionid=${s.sessionid}; ds_user_id=${s.userId}; csrftoken=${csrf}`,
  });
  let data: Record<string, unknown> | null = null;
  try {
    data = JSON.parse(res.body);
  } catch {}
  if (res.status >= 200 && res.status < 300 && data && data.status !== "fail") return data;
  // Lo que contestó, para entender qué pasó en los logs de Vercel (sin la cookie: solo la respuesta).
  console.warn(
    `[descargas/instagram] ${host} ${path.split("/")[0]} → ${res.status}`,
    JSON.stringify({ location: res.location, tipo: res.type, respuesta: res.body.slice(0, 400) })
  );
  throw problema(res.status, data);
}

/** La PC de la oficina no está: apagada, sin el servicio abierto o sin configurar. */
class PcApagada extends DownloadError {}

type RespuestaPc = { status: number; location: string | null; type: string | null; body: string };

/**
 * Le pide a la PC de la oficina que haga el pedido a Instagram (POST /instagram del servicio, con la clave
 * compartida). Devuelve lo que contestó Instagram, tal cual.
 */
async function porLaPc(url: string, headers: Record<string, string>): Promise<RespuestaPc> {
  let pc: { worker: string; secret: string };
  try {
    pc = await servicioPc();
  } catch (err) {
    if (!(err instanceof DownloadError)) throw err;
    throw err.status === 501
      ? new PcApagada("Este posteo necesita la cuenta, que se usa desde la PC de la oficina, y el servicio no está configurado.", 501)
      : pcNoResponde();
  }
  let res: Response;
  try {
    res = await fetch(`${pc.worker}/instagram`, {
      method: "POST",
      headers: { Authorization: `Bearer ${pc.secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({ url, headers }),
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });
  } catch {
    throw pcNoResponde();
  }
  const data = (await res.json().catch(() => null)) as (RespuestaPc & { error?: string }) | null;
  if (res.status === 401) throw new DownloadError("La clave del servicio de la PC no coincide con la de la app.", 502);
  // Un servicio de antes de que existiera /instagram.
  if (res.status === 404) {
    throw new DownloadError("El servicio de la PC de la oficina está desactualizado: hay que reemplazar server.mjs por el nuevo y tocar Reiniciar.", 502);
  }
  if (!res.ok || !data || typeof data.status !== "number") {
    throw new DownloadError(data?.error ?? `El servicio de la PC respondió ${res.status}.`, res.status === 504 ? 504 : 502);
  }
  return { status: data.status, location: data.location ?? null, type: data.type ?? null, body: String(data.body ?? "") };
}

function pcNoResponde() {
  return new PcApagada("Este posteo necesita la cuenta, que se usa desde la PC de la oficina: no responde. ¿Está prendida?", 503);
}

/** Lo que contestó Instagram cuando no dio el dato, en algo que se pueda decir (y anotar en la conexión). */
function problema(status: number, data: Record<string, unknown> | null) {
  const message = typeof data?.message === "string" ? data.message : "";
  if (data?.checkpoint_url || data?.challenge || /checkpoint|challenge/i.test(message)) {
    return new CuentaError("Instagram pidió confirmar que es la cuenta.", "verificar");
  }
  if ((status >= 300 && status < 400) || status === 401 || data?.require_login || /login_required/i.test(message)) {
    return new CuentaError("Instagram cerró la sesión de la cuenta.", "vencida");
  }
  if (status === 429 || data?.spam || /wait a few minutes|feedback_required|rate.?limit/i.test(message)) {
    return new CuentaError("Instagram está frenando los pedidos de la cuenta conectada. Probá de nuevo en un rato.", null, 429);
  }
  if (status === 404 || /not found|unavailable|does not exist|not authorized/i.test(message)) {
    return new CuentaError("No está disponible: puede estar borrado o ser de una cuenta privada que la cuenta no sigue.", null, 404);
  }
  // Un 403, o un 200 con "Se produjo un error": Instagram no dejó hacer el pedido, sin decir por qué.
  if (status === 403 || (status === 200 && data?.status === "fail")) {
    return new CuentaError("Instagram no dejó hacer el pedido. Probá de nuevo en un rato.", null, 403);
  }
  return new CuentaError(`Instagram respondió ${status}. Probá de nuevo en un rato.`, null);
}

/**
 * Prueba lo que pegó un admin antes de guardarlo: si Instagram no lo acepta, no se guarda. Devuelve la
 * cuenta, para mostrar cuál quedó conectada. Si no se pudo saber (Instagram frenó el pedido sin decir que
 * la sesión no sirve, o la PC de la oficina no responde), se guarda igual sin saber cuál es (usuario null,
 * con el motivo en `aviso`): se prueba con el primer posteo.
 */
export async function probarSesion(raw: string): Promise<{ sesion: SesionInstagram; usuario: string | null; aviso?: string }> {
  const sesion = leerSessionid(raw);
  if (!sesion) {
    throw new DownloadError("Eso no parece la cookie sessionid de Instagram: es un texto largo que empieza con números y un %3A.", 400);
  }
  try {
    const data = await pedir(`users/${sesion.userId}/info/`, sesion);
    const usuario = (data.user as { username?: string } | undefined)?.username;
    if (!usuario) throw new DownloadError("Instagram no devolvió la cuenta. Probá de nuevo en un rato.");
    return { sesion, usuario };
  } catch (err) {
    if (err instanceof CuentaError && err.estado === "vencida") {
      throw new DownloadError(
        "Instagram no aceptó esa sesión. Entrá de nuevo a la cuenta en el navegador y copiá la cookie sessionid otra vez.",
        400
      );
    }
    if (err instanceof CuentaError && err.estado === "verificar") throw new DownloadError(mensajeVerificar(null), 400);
    if (err instanceof CuentaError && esFrenado(err)) {
      return { sesion, usuario: null, aviso: "Cuenta guardada. Instagram no dejó confirmar cuál es: se prueba con el primer posteo." };
    }
    if (err instanceof PcApagada) {
      return { sesion, usuario: null, aviso: "Cuenta guardada. La PC de la oficina no responde: se confirma con el primer posteo que la necesite." };
    }
    throw err;
  }
}

// Cortos: la fila muestra dos líneas (el resto, al pasar el mouse).
function mensajeVerificar(usuario: string | null) {
  return `Instagram pidió confirmar la cuenta${usuario ? ` @${usuario}` : ""}: entrá desde la app de Instagram, confirmá y probá de nuevo.`;
}

function mensajeVencida(usuario: string | null) {
  return `Se cerró la sesión de la cuenta de Instagram${usuario ? ` @${usuario}` : ""}: un admin la tiene que volver a conectar.`;
}

/** Lo que se muestra de la conexión, sin la cookie. */
export function cuentaPublica(c: {
  cuenta_nombre: string | null;
  conectada: string;
  conectada_por: string | null;
  datos: Record<string, unknown> | null;
}): InstagramCuenta {
  const datos = c.datos ?? {};
  const estado = datos.estado === "vencida" || datos.estado === "verificar" ? datos.estado : null;
  return {
    usuario: c.cuenta_nombre,
    conectada: c.conectada,
    conectada_por: c.conectada_por,
    estado,
    estado_desde: estado && typeof datos.estado_desde === "string" ? datos.estado_desde : null,
    sin_confirmar: datos.sin_confirmar === true,
  };
}

/**
 * La cuenta conectada, lista para pedir un posteo. null si no hay ninguna (o el servidor no tiene la clave
 * para descifrarla). Si Instagram la rechaza, queda anotado en la conexión para que lo vea un admin.
 */
export async function cuentaInstagram(db: SupabaseClient) {
  if (!hasSecret()) return null;
  let c;
  try {
    c = await leerConexion(db, "instagram");
  } catch (err) {
    if (err instanceof ReconectarError) throw new DownloadError(err.message);
    throw err;
  }
  if (!c) return null;
  const conexion = c;
  const usuario = conexion.cuenta_nombre;
  const sesion: SesionInstagram = { sessionid: conexion.accessToken, userId: conexion.cuenta_id ?? leerSessionid(conexion.accessToken)?.userId ?? "" };

  const anotar = (estado: EstadoCuenta | null) =>
    guardarDatos(db, "instagram", {
      ...conexion.datos,
      estado,
      estado_desde: estado ? new Date().toISOString() : null,
      // Un posteo que salió confirma que la sesión anda, aunque al conectarla Instagram no dejó ver cuál era.
      sin_confirmar: estado ? conexion.datos.sin_confirmar : false,
    }).catch((e) => console.error("[descargas/instagram] No pude anotar el estado de la cuenta", e));

  return {
    usuario,
    /**
     * La foto de perfil de una cuenta al tamaño original (1080 px), sin el círculo: la que Instagram muestra
     * al entrar con sesión. Sin sesión solo se ve a 100 px. null si la cuenta no existe o no tiene foto.
     */
    async fotoDePerfil(handle: string): Promise<string | null> {
      try {
        const perfil = await pedir(`users/web_profile_info/?username=${encodeURIComponent(handle)}`, sesion);
        const user = (perfil.data as { user?: { id?: string; profile_pic_url_hd?: string; profile_pic_url?: string } } | undefined)?.user;
        if (!user) return null;
        let src: string | undefined;
        if (user.id && /^\d+$/.test(user.id)) {
          const info = await pedir(`users/${user.id}/info/`, sesion).catch(() => null);
          const u = info?.user as { hd_profile_pic_url_info?: { url?: string }; profile_pic_url?: string } | undefined;
          src = u?.hd_profile_pic_url_info?.url;
        }
        return src ?? user.profile_pic_url_hd ?? user.profile_pic_url ?? null;
      } catch (err) {
        if (!(err instanceof CuentaError) || !err.estado) throw err;
        if (conexion.datos.estado !== err.estado) await anotar(err.estado);
        throw new DownloadError(err.estado === "verificar" ? mensajeVerificar(usuario) : mensajeVencida(usuario), 502);
      }
    },
    async media(code: string): Promise<ApiMedia | null> {
      try {
        const data = await pedir(`media/${mediaPk(code)}/info/`, sesion);
        // Volvió a andar (ej: después de confirmar en la app): se borra el aviso.
        if (conexion.datos.estado || conexion.datos.sin_confirmar) await anotar(null);
        const items = data.items as ApiMedia[] | undefined;
        return items?.[0] ?? null;
      } catch (err) {
        if (!(err instanceof CuentaError) || !err.estado) throw err;
        if (conexion.datos.estado !== err.estado) await anotar(err.estado);
        throw new DownloadError(err.estado === "verificar" ? mensajeVerificar(usuario) : mensajeVencida(usuario), 502);
      }
    },
  };
}

export type CuentaInstagram = NonNullable<Awaited<ReturnType<typeof cuentaInstagram>>>;

import type { SupabaseClient } from "@supabase/supabase-js";
import { guardarDatos, leerConexion, renovarTokens, type Conexion } from "./store";

/**
 * El Drive del estudio: el material final de las presentaciones vive ahí, en carpetas por cliente,
 * presentación y día. Una sola cuenta conectada para todos (la conecta un admin desde la app). El permiso es
 * drive.file: la app solo ve las carpetas y archivos que creó ella, nada más del Drive.
 *
 * Los archivos se suben directo del navegador a Google (sesión de subida "resumable" que abre el
 * servidor): así los videos no pasan por Vercel, que corta los pedidos de más de 4,5 MB.
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";
const GOOGLE_DOC = "application/vnd.google-apps.document";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const GOOGLE_SLIDES = "application/vnd.google-apps.presentation";
const PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

/**
 * Drive completo, no solo drive.file: la app trabaja sobre las carpetas que ya tiene el estudio
 * (PAUTAS DIGITAL / 2026 / MARCA / 10_OCTUBRE / Plani), que no creó ella. Con drive.file no las ve.
 * La conexión nunca sale del servidor y solo se navega adentro de la carpeta raíz que elige un admin.
 */
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";
/**
 * El calendario de la misma cuenta (la del estudio): el Calendario de la app muestra sus reuniones y
 * los feriados, y agenda desde ahí con invitados y Meet. Es opcional: sin este permiso el Drive anda
 * igual y el Calendario muestra lo demás (lib/integraciones/calendario.ts).
 */
export const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar";
export const DRIVE_SCOPES = ["openid", "email", DRIVE_SCOPE, CALENDAR_SCOPE];
export const ROOT_NAME = "Herramientas · Presentaciones";

function env(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Falta ${name} en las variables del servidor`);
  return v;
}

export const hasGoogleEnv = () => Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET);

export function googleRedirectUri(origin: string) {
  return process.env.GOOGLE_OAUTH_REDIRECT_URI || `${origin}/api/auth/google/callback`;
}

export function googleAuthorizeUrl(origin: string, state: string, loginHint?: string) {
  const params = new URLSearchParams({
    client_id: env("GOOGLE_OAUTH_CLIENT_ID"),
    redirect_uri: googleRedirectUri(origin),
    response_type: "code",
    scope: DRIVE_SCOPES.join(" "),
    access_type: "offline",
    // consent: así Google siempre devuelve un refresh token (sin él, la conexión dura una hora).
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  if (loginHint) params.set("login_hint", loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

type TokenResponse = { access_token: string; refresh_token?: string; expires_in?: number; id_token?: string; scope?: string };

async function token(params: Record<string, string>): Promise<TokenResponse> {
  const r = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env("GOOGLE_OAUTH_CLIENT_ID"),
      client_secret: env("GOOGLE_OAUTH_CLIENT_SECRET"),
      ...params,
    }),
    cache: "no-store",
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Google respondió ${r.status}: ${body.error_description || body.error || "sin detalle"}`);
  return body;
}

export const googleExchangeCode = (origin: string, code: string) =>
  token({ grant_type: "authorization_code", code, redirect_uri: googleRedirectUri(origin) });

/** El mail de la cuenta conectada, del id_token (viene firmado por Google en la misma respuesta). */
export function emailDeIdToken(idToken?: string) {
  if (!idToken) return null;
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.email === "string" ? payload.email.toLowerCase() : null;
  } catch {
    return null;
  }
}

export const expiraEn = (seconds?: number) => new Date(Date.now() + (seconds ?? 3600) * 1000);

export type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  thumbnailLink?: string;
  webViewLink?: string;
  imageMediaMetadata?: { width?: number; height?: number };
  videoMediaMetadata?: { width?: number; height?: number; durationMillis?: string };
};

export const FILE_FIELDS = "id,name,mimeType,size,thumbnailLink,webViewLink,imageMediaMetadata(width,height),videoMediaMetadata(width,height,durationMillis)";

export class Drive {
  constructor(
    private db: SupabaseClient,
    private conexion: Conexion
  ) {}

  static async desde(db: SupabaseClient) {
    const conexion = await leerConexion(db, "google");
    if (!conexion) return null;
    return new Drive(db, conexion);
  }

  get email() {
    return this.conexion.cuenta_id;
  }

  get datos() {
    return this.conexion.datos;
  }

  /** Si la conexión tiene el permiso para ver las carpetas que no creó la app (ver DRIVE_SCOPE). */
  get completo() {
    return this.conexion.datos.completo === true;
  }

  /** Si un admin eligió la carpeta raíz del estudio (ej: PAUTAS DIGITAL). Si no, la app usa una propia. */
  get raizElegida() {
    return this.conexion.datos.raiz_propia === true && typeof this.conexion.datos.raiz === "string";
  }

  /** Guarda la carpeta raíz que eligió un admin. */
  async elegirRaiz(carpeta: { id: string; name: string; webViewLink?: string }) {
    const datos = { ...this.conexion.datos, raiz: carpeta.id, raiz_url: carpeta.webViewLink ?? null, raiz_nombre: carpeta.name, raiz_propia: true };
    this.conexion = { ...this.conexion, datos };
    await guardarDatos(this.db, "google", datos);
  }

  /** Las carpetas que hay adentro de una (sin las de la papelera), por nombre. */
  async carpetasEn(padre: string) {
    const q = `'${padre.replace(/'/g, "\\'")}' in parents and mimeType = '${FOLDER}' and trashed = false`;
    const out: { id: string; name: string }[] = [];
    let page: string | undefined;
    do {
      const url =
        `${API}/files?q=${encodeURIComponent(q)}&fields=nextPageToken,files(id,name)&orderBy=name&pageSize=1000` +
        `&supportsAllDrives=true&includeItemsFromAllDrives=true${page ? `&pageToken=${page}` : ""}`;
      const r = await this.json<{ files: { id: string; name: string }[]; nextPageToken?: string }>(url);
      out.push(...r.files);
      page = r.nextPageToken;
    } while (page && out.length < 5000);
    return out;
  }

  /** Si una carpeta no tiene nada adentro (ni archivos ni carpetas, sin contar la papelera). */
  async vacia(id: string) {
    const q = `'${id}' in parents and trashed = false`;
    const r = await this.json<{ files: unknown[] }>(
      `${API}/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true`
    );
    return r.files.length === 0;
  }

  /** Lo pasa a otra carpeta (sale de las que tenía). En Drive es instantáneo: no se vuelve a subir nada. */
  async mover(id: string, a: string) {
    const f = await this.json<{ parents?: string[] }>(`${API}/files/${encodeURIComponent(id)}?fields=parents&supportsAllDrives=true`);
    const sacar = (f.parents ?? []).filter((p) => p !== a);
    if (!sacar.length && f.parents?.includes(a)) return;
    await this.json(
      `${API}/files/${encodeURIComponent(id)}?addParents=${encodeURIComponent(a)}${sacar.length ? `&removeParents=${encodeURIComponent(sacar.join(","))}` : ""}&fields=id&supportsAllDrives=true`,
      { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" }
    );
  }

  /**
   * El camino desde la raíz hasta una carpeta (la raíz incluida), o null si la carpeta no está
   * adentro de la raíz. Sirve para mostrarla ("PAUTAS DIGITAL / 2026 / AVATR / …") y para no
   * dejar navegar fuera de la raíz.
   */
  async ruta(id: string, raiz: string): Promise<{ id: string; name: string }[] | null> {
    const camino: { id: string; name: string }[] = [];
    let actual: string | undefined = id;
    for (let i = 0; actual && i < 12; i++) {
      const f: { id: string; name: string; parents?: string[]; trashed?: boolean } = await this.json(
        `${API}/files/${encodeURIComponent(actual)}?fields=id,name,parents,trashed&supportsAllDrives=true`
      );
      if (f.trashed) return null;
      camino.unshift({ id: f.id, name: f.name });
      if (f.id === raiz) return camino;
      actual = f.parents?.[0];
    }
    return null;
  }

  /** Un access token vigente (dura una hora; se renueva con el refresh token). */
  async accessToken() {
    if (this.conexion.expira && this.conexion.expira.getTime() - Date.now() > 60_000) return this.conexion.accessToken;
    if (!this.conexion.refreshToken) throw new Error("La conexión con Google Drive venció. Hay que volver a conectarla.");
    const t = await token({ grant_type: "refresh_token", refresh_token: this.conexion.refreshToken });
    const expira = expiraEn(t.expires_in);
    this.conexion = { ...this.conexion, accessToken: t.access_token, expira };
    // Desde la página del cliente no hay sesión del estudio para guardarlo: se renueva igual y listo.
    await renovarTokens(this.db, "google", { accessToken: t.access_token, refreshToken: t.refresh_token, expira }).catch(() => undefined);
    return t.access_token;
  }

  async fetch(url: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${await this.accessToken()}`);
    return fetch(url, { ...init, headers, cache: "no-store" });
  }

  private async json<T>(url: string, init?: RequestInit): Promise<T> {
    const r = await this.fetch(url, init);
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      throw new Error(`Drive respondió ${r.status}: ${body?.error?.message ?? "sin detalle"}`);
    }
    return r.json();
  }

  async file(id: string, fields = FILE_FIELDS) {
    return this.json<DriveFile>(`${API}/files/${encodeURIComponent(id)}?fields=${fields}&supportsAllDrives=true`);
  }

  /** Si está (y no en la papelera). */
  async existe(id: string) {
    return this.json<{ trashed?: boolean }>(`${API}/files/${encodeURIComponent(id)}?fields=trashed&supportsAllDrives=true`).then(
      (f) => !f.trashed,
      () => false
    );
  }

  /** La carpeta en la que está un archivo, o null si lo borraron. */
  async carpetaDe(id: string) {
    const f = await this.json<{ parents?: string[]; trashed?: boolean }>(`${API}/files/${encodeURIComponent(id)}?fields=parents,trashed&supportsAllDrives=true`).catch(() => null);
    return f && !f.trashed ? (f.parents?.[0] ?? null) : null;
  }

  async crearCarpeta(nombre: string, padre?: string) {
    return this.json<DriveFile>(`${API}/files?fields=id,name,webViewLink&supportsAllDrives=true`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: limpiarNombre(nombre), mimeType: FOLDER, ...(padre ? { parents: [padre] } : {}) }),
    });
  }

  /** La carpeta raíz de la app. Si alguien la borró (o se fue a la papelera), se crea otra. */
  async raiz() {
    const guardada = typeof this.conexion.datos.raiz === "string" ? this.conexion.datos.raiz : null;
    if (guardada) {
      if (await this.existe(guardada)) return guardada;
    }
    const carpeta = await this.crearCarpeta(ROOT_NAME);
    const datos = { ...this.conexion.datos, raiz: carpeta.id, raiz_url: carpeta.webViewLink ?? null };
    this.conexion = { ...this.conexion, datos };
    await guardarDatos(this.db, "google", datos);
    // Las carpetas recordadas eran de la raíz anterior.
    await this.db.from("drive_carpetas").delete().neq("clave", "");
    return carpeta.id;
  }

  /**
   * Una carpeta por clave (ej: "cliente:<id>"), creada una sola vez y recordada en drive_carpetas.
   * Si se borró en Drive, se vuelve a crear.
   */
  async carpeta(clave: string, nombre: string, padre: string) {
    const { data } = await this.db.from("drive_carpetas").select("drive_id").eq("clave", clave).maybeSingle();
    if (data?.drive_id && (await this.existe(data.drive_id))) return data.drive_id as string;
    const nueva = await this.crearCarpeta(nombre, padre);
    await this.db.from("drive_carpetas").upsert({ clave, drive_id: nueva.id });
    return nueva.id;
  }

  /**
   * Abre una subida "resumable" y devuelve la URL a la que el navegador manda el archivo. El Origin
   * hace que Google acepte el PUT desde esa página (CORS).
   */
  async sesionDeSubida(input: { nombre: string; mime: string; tamano: number; carpeta: string; origin: string }) {
    const r = await this.fetch(`${UPLOAD}/files?uploadType=resumable&supportsAllDrives=true&fields=${FILE_FIELDS}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": input.mime || "application/octet-stream",
        "X-Upload-Content-Length": String(input.tamano),
        Origin: input.origin,
      },
      body: JSON.stringify({ name: limpiarNombre(input.nombre), parents: [input.carpeta] }),
    });
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      throw new Error(`Drive no abrió la subida (${r.status}): ${body?.error?.message ?? "sin detalle"}`);
    }
    const url = r.headers.get("Location");
    if (!url) throw new Error("Drive no devolvió la URL de subida");
    return url;
  }

  /** Una copia del archivo, con ese nombre, en esa carpeta (ej: la plantilla de Slides de una presentación). */
  async copiar(id: string, nombre: string, carpeta: string) {
    return this.json<DriveFile>(`${API}/files/${encodeURIComponent(id)}/copy?fields=id,name,mimeType,webViewLink&supportsAllDrives=true`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: limpiarNombre(nombre), parents: [carpeta] }),
    });
  }

  async borrar(id: string) {
    // A la papelera, no borrado definitivo: se puede recuperar desde Drive.
    const r = await this.fetch(`${API}/files/${encodeURIComponent(id)}?supportsAllDrives=true`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trashed: true }),
    });
    if (!r.ok && r.status !== 404) throw new Error(`Drive no pudo mover el archivo a la papelera (${r.status})`);
  }

  /**
   * Sube un .docx y Drive lo convierte en Google Doc (editable, con el formato). Va en una sola
   * pedida "multipart": son textos, no hace falta la subida resumable de los videos.
   */
  async subirComoDoc(input: { nombre: string; docx: ArrayBuffer; carpeta: string }) {
    const limite = `herramientas${Date.now().toString(36)}`;
    const meta = JSON.stringify({ name: limpiarNombre(input.nombre), mimeType: GOOGLE_DOC, parents: [input.carpeta] });
    const enc = new TextEncoder();
    const cuerpo = new Blob([
      enc.encode(`--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n`),
      enc.encode(`--${limite}\r\nContent-Type: ${DOCX}\r\n\r\n`),
      input.docx,
      enc.encode(`\r\n--${limite}--`),
    ]);
    return this.json<DriveFile>(`${UPLOAD}/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink`, {
      method: "POST",
      headers: { "Content-Type": `multipart/related; boundary=${limite}` },
      body: cuerpo,
    });
  }

  /** Un Google Doc (o un .docx que ya está en Drive) como bytes de .docx, con su nombre. */
  async leerComoDocx(id: string) {
    const f = await this.file(id, "id,name,mimeType");
    const esDoc = f.mimeType === GOOGLE_DOC;
    if (!esDoc && f.mimeType !== DOCX) throw new Error("Ese link no es un Google Doc ni un archivo de Word.");
    const url = esDoc
      ? `${API}/files/${encodeURIComponent(id)}/export?mimeType=${encodeURIComponent(DOCX)}`
      : `${API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`;
    const r = await this.fetch(url);
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      throw new Error(`Drive no pudo leer el documento (${r.status}): ${body?.error?.message ?? "sin detalle"}`);
    }
    return { nombre: f.name, docx: await r.arrayBuffer() };
  }

  /**
   * Una presentación de Google Slides (o un .pptx que ya está en Drive) como .pptx, con su nombre. En PowerPoint vienen
   * los comentarios de cada slide, que la API de Google Slides no da.
   */
  async leerComoPptx(id: string) {
    const f = (await this.file(id, "id,name,mimeType,exportLinks")) as DriveFile & { exportLinks?: Record<string, string> };
    const esSlides = f.mimeType === GOOGLE_SLIDES;
    if (!esSlides && f.mimeType !== PPTX) throw new Error("Ese link no es una presentación de Google Slides ni un PowerPoint.");
    let r = await this.fetch(
      esSlides
        ? `${API}/files/${encodeURIComponent(id)}/export?mimeType=${encodeURIComponent(PPTX)}`
        : `${API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`
    );
    // La API exporta hasta 10 MB: con muchas imágenes se baja como desde el menú Archivo → Descargar.
    const directo = f.exportLinks?.[PPTX];
    if (r.status === 403 && directo?.startsWith("https://docs.google.com/")) r = await this.fetch(directo);
    if (!r.ok || !r.body) {
      const body = await r.json().catch(() => ({}));
      throw new Error(`Drive no pudo leer la presentación (${r.status}): ${body?.error?.message ?? "sin detalle"}`);
    }
    return { nombre: f.name, pptx: r.body };
  }

  /** El contenido del archivo, tal cual (con Range, para que los videos se puedan adelantar). */
  async contenido(id: string, range?: string | null) {
    return this.fetch(`${API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`, {
      headers: range ? { Range: range } : {},
    });
  }
}

/** Drive acepta casi cualquier nombre, pero en Windows y al bajar un zip molestan estos caracteres. */
export function limpiarNombre(nombre: string) {
  return nombre.replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 180) || "archivo";
}

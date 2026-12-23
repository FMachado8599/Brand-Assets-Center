import { auth, UnauthorizedError, type OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { OAuthClientInformationMixed, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import { OAuthError, ServerError, TemporarilyUnavailableError, TooManyRequestsError } from "@modelcontextprotocol/sdk/server/auth/errors.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decrypt, encrypt } from "@/lib/integraciones/crypto";
import { ReconectarError } from "@/lib/integraciones/reconectar";
import { guardarConexion, leerConexion, renovarTokens, type Conexion } from "@/lib/integraciones/store";
import { leerRespuesta, mensajeDeError, type ResultadoMcp } from "./respuesta";

/**
 * La conexión del estudio con Magnific para armar Spaces. La API con key (lib/magnific/api.ts) no los
 * maneja: la única puerta es su servidor MCP, que entra con la cuenta (OAuth con PKCE) y no con una key.
 * La app se registra sola en Magnific cada vez que un admin conecta, y ese registro se guarda cifrado junto
 * con los tokens (en `integraciones`): el refresh token solo vale con el registro que lo pidió.
 *
 * Desde acá nunca se genera nada: ninguna de las herramientas que se llaman gasta créditos.
 */

/** Se puede cambiar para probar contra un servidor de mentira. */
export const mcpUrl = () => new URL(process.env.MAGNIFIC_MCP_URL?.trim() || "https://mcp.magnific.com/mcp");

export const magnificRedirectUri = (origin: string) => `${origin}/api/auth/magnific/callback`;

const VENCIDA = "La conexión con Magnific venció. Volvé a conectar Magnific (lo hace un admin, en Presentaciones → Conexiones).";

/** El registro de la app en Magnific, con la dirección de vuelta con la que se hizo. */
export type Registro = { cliente: OAuthClientInformationMixed; vuelta: string };

/** Lo que hay que recordar entre que se manda a Magnific y se vuelve (va cifrado en una cookie). */
export type Pendiente = Registro & { verifier: string };

/** Del registro, solo lo que hace falta para pedir y renovar tokens (la respuesta entera no entra en una cookie). */
function recortar(c: OAuthClientInformationMixed): OAuthClientInformationMixed {
  const { client_id, client_secret, client_secret_expires_at, issuer } = c;
  const metodo = "token_endpoint_auth_method" in c ? { token_endpoint_auth_method: c.token_endpoint_auth_method } : {};
  return JSON.parse(JSON.stringify({ client_id, client_secret, client_secret_expires_at, issuer, ...metodo }));
}

class Proveedor implements OAuthClientProvider {
  cliente?: OAuthClientInformationMixed;
  guardados?: OAuthTokens;
  verifier?: string;
  autorizar?: URL;

  constructor(
    private o: {
      vuelta: string;
      state?: string;
      cliente?: OAuthClientInformationMixed;
      tokens?: OAuthTokens;
      verifier?: string;
      alGuardar?: (t: OAuthTokens) => Promise<void>;
    }
  ) {
    this.cliente = o.cliente;
    this.guardados = o.tokens;
    this.verifier = o.verifier;
  }

  get redirectUrl() {
    return this.o.vuelta;
  }

  get clientMetadata() {
    return {
      client_name: "Herramientas",
      redirect_uris: [this.o.vuelta],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    };
  }

  state() {
    return this.o.state ?? "";
  }
  clientInformation() {
    return this.cliente;
  }
  saveClientInformation(c: OAuthClientInformationMixed) {
    this.cliente = recortar(c);
  }
  tokens() {
    return this.guardados;
  }
  async saveTokens(t: OAuthTokens) {
    this.guardados = { ...t, refresh_token: t.refresh_token ?? this.guardados?.refresh_token };
    await this.o.alGuardar?.(this.guardados);
  }
  redirectToAuthorization(url: URL) {
    this.autorizar = url;
  }
  saveCodeVerifier(v: string) {
    this.verifier = v;
  }
  codeVerifier() {
    if (!this.verifier) throw new Error("El pedido venció. Probá de nuevo.");
    return this.verifier;
  }
}

const vencimiento = (t: OAuthTokens) => (t.expires_in ? new Date(Date.now() + t.expires_in * 1000) : null);

/** Primer paso: a dónde mandar al admin para que autorice, y lo que hay que recordar para la vuelta. */
export async function empezarConexion(origin: string, state: string) {
  const vuelta = magnificRedirectUri(origin);
  const p = new Proveedor({ vuelta, state });
  await auth(p, { serverUrl: mcpUrl() });
  if (!p.autorizar || !p.cliente || !p.verifier) throw new Error("Magnific no abrió la pantalla para autorizar");
  const pendiente: Pendiente = { cliente: p.cliente, vuelta, verifier: p.verifier };
  return { url: p.autorizar.toString(), pendiente };
}

/** La vuelta: cambia el código por los tokens, averigua de qué cuenta son y los guarda. */
export async function terminarConexion(db: SupabaseClient, code: string, pendiente: Pendiente, conectadaPor: string | null) {
  const p = new Proveedor({ vuelta: pendiente.vuelta, cliente: pendiente.cliente, verifier: pendiente.verifier });
  await auth(p, { serverUrl: mcpUrl(), authorizationCode: code });
  const t = p.guardados;
  if (!t || !p.cliente) throw new Error("Magnific no devolvió el permiso");

  const mcp = await abrir(p);
  let cuenta: { email?: string; displayName?: string; name?: string } | null = null;
  try {
    cuenta = await llamarCon(mcp, "account_profile", {});
  } catch {
    // Solo sirve para mostrar qué cuenta es: sin esto, la conexión anda igual.
  } finally {
    await mcp.close().catch(() => undefined);
  }

  await guardarConexion(db, {
    proveedor: "magnific",
    cuenta_id: cuenta?.email ?? null,
    cuenta_nombre: cuenta?.displayName ?? cuenta?.name ?? null,
    conectada_por: conectadaPor,
    accessToken: p.guardados!.access_token,
    refreshToken: p.guardados!.refresh_token ?? null,
    expira: vencimiento(p.guardados!),
    // Cifrado: la fila la lee todo el estudio, y el registro puede traer una clave.
    datos: { registro: encrypt(JSON.stringify({ cliente: p.cliente, vuelta: pendiente.vuelta } satisfies Registro)), issuer: p.guardados!.issuer ?? null },
  });
}

function registroDe(c: Conexion): Registro | null {
  try {
    return typeof c.datos.registro === "string" ? (JSON.parse(decrypt(c.datos.registro)) as Registro) : null;
  } catch {
    return null;
  }
}

async function abrir(p: Proveedor) {
  const cliente = new Client({ name: "herramientas", version: "1.0.0" });
  await cliente.connect(new StreamableHTTPClientTransport(mcpUrl(), { authProvider: p }));
  return cliente;
}

export type Llamar = <T>(herramienta: string, argumentos: Record<string, unknown>) => Promise<T>;

async function llamarCon<T>(cliente: Client, herramienta: string, argumentos: Record<string, unknown>): Promise<T> {
  const r = (await cliente.callTool({ name: herramienta, arguments: argumentos }, undefined, { timeout: 45_000 })) as ResultadoMcp;
  if (r.isError) throw new Error(mensajeDeError(r));
  const datos = leerRespuesta<T>(r);
  if (!datos) throw new Error("Magnific contestó algo que no se entiende");
  return datos;
}

function proveedorDe(db: SupabaseClient, c: Conexion) {
  const registro = registroDe(c);
  if (!registro) throw new ReconectarError(VENCIDA);
  return new Proveedor({
    vuelta: registro.vuelta,
    cliente: registro.cliente,
    tokens: {
      access_token: c.accessToken,
      token_type: "Bearer",
      ...(c.refreshToken ? { refresh_token: c.refreshToken } : {}),
      ...(typeof c.datos.issuer === "string" ? { issuer: c.datos.issuer } : {}),
    },
    alGuardar: (t) => renovarTokens(db, "magnific", { accessToken: t.access_token, refreshToken: t.refresh_token, expira: vencimiento(t) }),
  });
}

/**
 * Hace algo con Magnific con la conexión del estudio (null si todavía no se conectó). El token se renueva
 * solo cuando venció. Si dos pedidos lo renuevan a la vez, el que llega segundo pierde: vuelve a leer lo
 * que guardó el otro y sigue con eso.
 */
export async function conMagnific<T>(db: SupabaseClient, hacer: (llamar: Llamar) => Promise<T>): Promise<T | null> {
  const conexion = await leerConexion(db, "magnific");
  if (!conexion) return null;
  let cliente: Client;
  try {
    cliente = await abrir(proveedorDe(db, conexion));
  } catch (e) {
    const actual = await leerConexion(db, "magnific");
    if (!actual || actual.accessToken === conexion.accessToken) throw traducir(e);
    cliente = await abrir(proveedorDe(db, actual)).catch((otro) => {
      throw traducir(otro);
    });
  }
  try {
    return await hacer((herramienta, argumentos) => llamarCon(cliente, herramienta, argumentos));
  } catch (e) {
    throw traducir(e);
  } finally {
    await cliente.close().catch(() => undefined);
  }
}

/** Los errores de permiso del SDK, en criollo: la salida es siempre volver a conectar. */
function traducir(e: unknown): Error {
  if (e instanceof ReconectarError) return e;
  const pasajero = e instanceof ServerError || e instanceof TemporarilyUnavailableError || e instanceof TooManyRequestsError;
  if (e instanceof UnauthorizedError || (e instanceof OAuthError && !pasajero)) return new ReconectarError(VENCIDA);
  if (e instanceof TypeError && /fetch failed/i.test(e.message)) return new Error("No se pudo hablar con Magnific: reintentá en un rato");
  return e instanceof Error ? e : new Error(String(e));
}

import { isMagnificHost, magnificKey } from "@/lib/magnific/api";
import { verifyFile } from "@/lib/magnific/firma";

/**
 * Baja un archivo de Magnific (un PNG sin fondo de Retoque, un ícono) a través de este servidor (edge, así un
 * archivo grande pasa sin el límite de 4,5 MB de las funciones). Solo URLs que firmó una ruta nuestra
 * (lib/magnific/firma.ts), así no es un proxy abierto.
 *
 *   /api/magnific/archivo?u=<url de Magnific>&e=<vence>&s=<firma>
 */
export const runtime = "edge";

const TYPES = new Set(["image/png", "image/webp", "image/jpeg", "image/svg+xml"]);

/**
 * Baja el archivo siguiendo las redirecciones a mano: la key va solo a los dominios de Magnific, nunca al
 * CDN al que redirigen (con fetch común, la key viajaba también al CDN, que puede rechazar el pedido).
 * Si Magnific no lo da con la key, se prueba una vez sin ella: algunos links de descarga ya vienen firmados.
 */
async function bajar(target: URL, key: string): Promise<{ res: Response; desde: URL }> {
  const pedir = async (inicio: URL, conKey: boolean) => {
    let url = inicio;
    for (let saltos = 0; ; saltos++) {
      const headers: Record<string, string> = { Accept: "image/*" };
      if (conKey && isMagnificHost(url.hostname)) headers["x-magnific-api-key"] = key;
      const res = await fetch(url, { headers, cache: "no-store", redirect: "manual" });
      const location = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && location && saltos < 4) {
        url = new URL(location, url);
        continue;
      }
      return { res, desde: url };
    }
  };
  const primero = await pedir(target, true);
  if (primero.res.ok || ![401, 403].includes(primero.res.status)) return primero;
  const sinKey = await pedir(target, false);
  return sinKey.res.ok ? sinKey : primero;
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const url = params.get("u") ?? "";
  const exp = Number(params.get("e"));
  const sig = params.get("s") ?? "";
  if (!url || !sig || !Number.isFinite(exp)) return new Response("Faltan datos", { status: 400 });

  const key = magnificKey();
  if (!key) return new Response("Falta configurar MAGNIFIC_API_KEY", { status: 503 });

  const verdict = await verifyFile(url, exp, sig, key);
  if (verdict === "invalid") return new Response("Link inválido", { status: 403 });
  if (verdict === "expired") return new Response("El link venció", { status: 410 });

  const target = new URL(url);
  let bajada: { res: Response; desde: URL };
  try {
    bajada = await bajar(target, key);
  } catch {
    return new Response("No se pudo bajar el archivo de Magnific", { status: 502 });
  }
  const upstream = bajada.res;
  if (!upstream.ok || !upstream.body) {
    // Queda en los logs de Vercel qué contestó Magnific (sin la key ni la firma), para saber si venció o si cambió algo.
    const detalle = (await upstream.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
    console.error("[magnific/archivo]", upstream.status, bajada.desde.host + bajada.desde.pathname, detalle);
    // Un 404 es que venció (Magnific los deja 5 minutos); lo demás, que Magnific no lo dio.
    return new Response(upstream.status === 404 ? "El archivo venció" : `Magnific no dio el archivo (${upstream.status})`, {
      status: upstream.status === 404 ? 410 : 502,
    });
  }

  // Si el CDN no dice el tipo (o dice uno genérico), se deduce de la extensión: un .svg es SVG, lo demás PNG.
  const sent = upstream.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
  const type = TYPES.has(sent) ? sent : /\.svg$/i.test(target.pathname) ? "image/svg+xml" : "image/png";
  const headers = new Headers({
    "Content-Type": type,
    "Cache-Control": "private, no-store",
    // Un SVG puede traer scripts: si alguien abre este link directo, no corre nada en nuestro dominio.
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  });
  const length = upstream.headers.get("content-length");
  if (length) headers.set("Content-Length", length);
  return new Response(upstream.body, { headers });
}

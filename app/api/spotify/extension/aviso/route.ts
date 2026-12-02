import { NextResponse, type NextRequest } from "next/server";
import { avisoDeExtension, linkValido } from "@/lib/spotify/jam";
import { respuestaDeError } from "@/lib/spotify/respuesta";
import { createSupabaseAnon, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/**
 * Lo que manda la extensión del Spotify de escritorio del DJ (lib/spotify/extension.ts): el link del
 * Jam que suena en su Spotify, o null si no hay Jam. Sin sesión (la extensión no tiene una): la llave
 * viaja en Authorization y la valida la base. La pide la app de Spotify desde otro origen, por eso CORS.
 */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "86400",
};

function conCors(res: NextResponse) {
  Object.entries(CORS).forEach(([k, v]) => res.headers.set(k, v));
  return res;
}

const error = (mensaje: string, status: number) => conCors(NextResponse.json({ error: mensaje }, { status }));

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(request: NextRequest) {
  if (!hasSupabaseEnv) return conCors(faltaSupabase());
  const llave = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!llave) return error("Falta la llave de la extensión", 401);

  // Sin "link" no se toca nada: un pedido roto no puede borrar el link del Jam.
  const body = (await request.json().catch(() => null)) as { link?: unknown; spotify?: unknown } | null;
  if (!body || typeof body !== "object" || !("link" in body)) return error("Falta el link del Jam", 400);
  const link = typeof body.link === "string" && body.link.trim() ? body.link.trim() : null;
  if (link && !linkValido(link)) return error("Ese no es un link de Spotify", 400);
  const spotify = typeof body.spotify === "string" && body.spotify.trim() ? body.spotify.trim().slice(0, 200) : null;

  try {
    const resultado = await avisoDeExtension(createSupabaseAnon(), { llave, spotify, link });
    return conCors(NextResponse.json({ ok: true, resultado }));
  } catch (e) {
    return conCors(respuestaDeError(e, "No se pudo guardar el link del Jam"));
  }
}

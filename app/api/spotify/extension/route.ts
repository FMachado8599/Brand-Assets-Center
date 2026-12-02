import { NextResponse, type NextRequest } from "next/server";
import { origenDe } from "@/lib/spotify/auth";
import { ARCHIVO_EXTENSION, extensionSpicetify } from "@/lib/spotify/extension";
import { nuevaLlaveDeExtension } from "@/lib/spotify/jam";
import { respuestaDeError } from "@/lib/spotify/respuesta";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/**
 * El DJ descarga la extensión de su Spotify de escritorio (lib/spotify/extension.ts), con una llave
 * nueva adentro. Es POST porque cada descarga cambia la llave: la extensión anterior deja de andar.
 */
export async function POST(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  try {
    const llave = await nuevaLlaveDeExtension(createSupabaseServer());
    return new NextResponse(extensionSpicetify({ web: origenDe(request), llave }), {
      headers: {
        "Content-Type": "text/javascript; charset=utf-8",
        "Content-Disposition": `attachment; filename="${ARCHIVO_EXTENSION}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return respuestaDeError(e, "No se pudo armar la extensión");
  }
}

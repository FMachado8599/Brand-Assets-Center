import { NextResponse, type NextRequest } from "next/server";
import { esAdminApp } from "@/lib/integraciones/store";
import { hasSpotifyEnv, spotifyAuthorizeUrl, spotifyRedirectUri } from "@/lib/spotify/auth";
import { SOLO_ADMINS } from "@/lib/spotify/jam";
import { empezarOAuth, volverCon } from "@/lib/spotify/oauth";
import { createSupabaseServer, safeNext } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/** Manda a Spotify a autorizar la cuenta de quien la conecta (solo un admin: queda de DJ). */
export async function GET(request: NextRequest) {
  if (!hasSpotifyEnv()) {
    return NextResponse.json(
      { error: "Faltan SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET o INTEGRACIONES_SECRET en el servidor" },
      { status: 503 }
    );
  }
  const redirectUri = spotifyRedirectUri(request);
  const vuelta = new URL(redirectUri);
  if (vuelta.hostname === "localhost") {
    const volver = safeNext(request.nextUrl.searchParams.get("volver"));
    vuelta.hostname = "127.0.0.1";
    return volverCon(request, volver, "error", `Spotify no acepta localhost: abrí la app en ${vuelta.origin}`);
  }
  if (!(await esAdminApp(createSupabaseServer()))) {
    return volverCon(request, safeNext(request.nextUrl.searchParams.get("volver")), "error", SOLO_ADMINS);
  }
  return empezarOAuth(request, (state) => spotifyAuthorizeUrl(redirectUri, state));
}

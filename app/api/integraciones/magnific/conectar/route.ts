import { NextResponse, type NextRequest } from "next/server";
import { encrypt, hasSecret, randomState } from "@/lib/integraciones/crypto";
import { empezarOAuth, volverCon } from "@/lib/integraciones/oauth-state";
import { appOrigin, esAdminApp } from "@/lib/integraciones/store";
import { empezarConexion } from "@/lib/magnific/conexion.server";
import { COOKIE_PENDIENTE } from "@/lib/magnific/cookie";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv, safeNext } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Manda a Magnific a autorizar la cuenta del estudio (para armar los Spaces de las presentaciones). Solo admins. */
export async function GET(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  if (!(await esAdminApp(createSupabaseServer()))) {
    return NextResponse.json({ error: "Solo un admin de la app puede conectar Magnific" }, { status: 403 });
  }
  if (!hasSecret()) return NextResponse.json({ error: "Falta INTEGRACIONES_SECRET en el servidor" }, { status: 503 });
  const volver = safeNext(request.nextUrl.searchParams.get("volver"));
  try {
    const state = randomState();
    const { url, pendiente } = await empezarConexion(appOrigin(request.url), state);
    const response = empezarOAuth(request, "magnific", () => url, { volver, state });
    response.cookies.set(COOKIE_PENDIENTE, encrypt(JSON.stringify(pendiente)), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });
    return response;
  } catch (e) {
    console.error("[magnific/conectar]", e);
    return volverCon(request, "magnific", volver, "error", `No se pudo abrir Magnific: ${(e as Error).message}`);
  }
}

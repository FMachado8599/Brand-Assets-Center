import type { NextRequest } from "next/server";
import { studioSession } from "@/lib/access";
import { decrypt } from "@/lib/integraciones/crypto";
import { terminarOAuth, volverCon } from "@/lib/integraciones/oauth-state";
import { esAdminApp } from "@/lib/integraciones/store";
import { terminarConexion, type Pendiente } from "@/lib/magnific/conexion.server";
import { COOKIE_PENDIENTE } from "@/lib/magnific/cookie";
import { createSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Vuelta de Magnific: se guardan los tokens cifrados y de qué cuenta son. */
export async function GET(request: NextRequest) {
  const volver = terminarOAuth(request, "magnific");
  const terminar = (resultado: string, motivo?: string) => {
    const response = volverCon(request, "magnific", volver ?? "/presentaciones", resultado, motivo);
    response.cookies.delete(COOKIE_PENDIENTE);
    return response;
  };
  if (!volver) return terminar("error", "El pedido venció o no coincide. Probá de nuevo.");

  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  if (!code) return terminar("error", params.get("error_description") ?? params.get("error") ?? "Magnific no autorizó la conexión");

  try {
    const guardado = request.cookies.get(COOKIE_PENDIENTE)?.value;
    if (!guardado) return terminar("error", "El pedido venció. Probá de nuevo.");
    const db = createSupabaseServer();
    if (!(await esAdminApp(db))) return terminar("error", "Solo un admin de la app puede conectar Magnific.");
    const session = await studioSession(db);
    await terminarConexion(db, code, JSON.parse(decrypt(guardado)) as Pendiente, session?.email ?? null);
    return terminar("conectado");
  } catch (e) {
    console.error("[magnific/callback]", e);
    const mensaje = (e as Error).message;
    return terminar("error", /integraciones_proveedor/.test(mensaje) ? "Falta correr supabase/migracion-magnific.sql en Supabase" : mensaje);
  }
}

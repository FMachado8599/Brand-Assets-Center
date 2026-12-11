import { NextResponse } from "next/server";
import { avisarAdmins, ingresoConContrasenaListo, leerConfirmar, mailPermitido, origenDe, supabaseAdmin } from "@/lib/auth/servidor.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * El link del mail "Confirmá tu mail" (registrarse/route.ts): marca el pedido como confirmado, les avisa a
 * los admins y manda a /ingresar con el resultado. No inicia sesión ni crea la cuenta: eso sigue siendo
 * aprobarlo en Ajustes → Accesos. Abrirlo dos veces no avisa dos veces.
 */
export async function GET(req: Request) {
  const origen = origenDe(req);
  const volver = (mail: "confirmado" | "vencido") =>
    NextResponse.redirect(`${origen}/ingresar?modo=crear&mail=${mail}`, { headers: { "Cache-Control": "no-store" } });
  if (!ingresoConContrasenaListo()) return volver("vencido");
  const pedidoId = leerConfirmar(new URL(req.url).searchParams.get("c"));
  if (!pedidoId) return volver("vencido");
  try {
    const db = supabaseAdmin();
    const { data: pedido } = await db
      .from("credencial_solicitudes")
      .select("id, email, nombre, confirmada")
      .eq("id", pedidoId)
      .eq("estado", "pendiente")
      .maybeSingle();
    // Ya no está pendiente (lo reemplazó otro pedido, o ya lo resolvieron).
    if (!pedido) return volver("vencido");
    if (pedido.confirmada) return volver("confirmado");
    const { data: marcado } = await db
      .from("credencial_solicitudes")
      .update({ confirmada: new Date().toISOString() })
      .eq("id", pedido.id)
      .is("confirmada", null)
      .select("id");
    if (marcado?.length) {
      const email = String(pedido.email);
      await avisarAdmins(origen, { email, nombre: String(pedido.nombre), permitido: await mailPermitido(email) });
    }
    return volver("confirmado");
  } catch (e) {
    console.error("[acceso] no se pudo confirmar el mail", e);
    return volver("vencido");
  }
}

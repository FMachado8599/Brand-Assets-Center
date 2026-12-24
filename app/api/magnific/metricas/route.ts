import { NextResponse, type NextRequest } from "next/server";
import { downloadsAdmin } from "@/lib/downloads/admin.server";
import { MES, metricasMagnific } from "@/lib/magnific/metricas.server";
import { errorDeSpace, SIN_CONEXION } from "@/lib/magnific/rutas.server";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** ?mes=2026-12 → las creaciones de ese mes en Magnific, con modelo, créditos y proyecto. Solo para admins de métricas. */
export async function GET(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  if ((await downloadsAdmin()) !== "si") return NextResponse.json({ error: "No tenés acceso" }, { status: 403 });
  const mes = request.nextUrl.searchParams.get("mes") ?? "";
  if (!MES.test(mes)) return NextResponse.json({ error: "Falta el mes (AAAA-MM)" }, { status: 400 });
  try {
    const datos = await metricasMagnific(createSupabaseServer(), mes);
    return datos ? NextResponse.json(datos) : SIN_CONEXION();
  } catch (e) {
    return errorDeSpace("metricas", e);
  }
}

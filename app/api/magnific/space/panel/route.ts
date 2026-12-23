import { NextResponse, type NextRequest } from "next/server";
import { conMagnific } from "@/lib/magnific/conexion.server";
import { UUID, errorDeSpace, SIN_CONEXION } from "@/lib/magnific/rutas.server";
import { agregarPanel } from "@/lib/magnific/space.server";
import { panelesDe } from "@/lib/plani/magnific-space";
import type { Pieza } from "@/lib/plani/types";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * { space, biblia, anterior, carpeta, pieza } → suma al Space el panel de una pieza: baja sus imágenes, las sube
 * a Magnific y arma los nodos. De a una por pedido, para que ninguno pase el límite de tiempo de Vercel.
 */
export async function POST(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  try {
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const id = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v : null);
    const spaceId = id(b.space);
    const piezaId = id(b.pieza);
    if (!spaceId || !piezaId) return NextResponse.json({ error: "Faltan datos del Space o de la pieza" }, { status: 400 });

    const db = createSupabaseServer();
    const { data: pieza } = await db.from("presentacion_piezas").select("*").eq("id", piezaId).maybeSingle<Pieza>();
    if (!pieza) return NextResponse.json({ error: "Esa pieza ya no está en la presentación" }, { status: 404 });
    const { data: todas } = await db
      .from("presentacion_piezas")
      .select("id, fecha, orden, titulo, formato, adapta_de")
      .eq("presentacion_id", pieza.presentacion_id);
    const nombre = panelesDe(todas ?? []).find((x) => x.pieza.id === piezaId)?.nombre ?? panelesDe([pieza])[0].nombre;

    const panel = await conMagnific(db, (llamar) =>
      agregarPanel(llamar, db, { spaceId, bibliaId: id(b.biblia), anteriorId: id(b.anterior), carpeta: id(b.carpeta), nombre, pieza })
    );
    return panel ? NextResponse.json(panel) : SIN_CONEXION();
  } catch (e) {
    return errorDeSpace("panel", e);
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { conMagnific } from "@/lib/magnific/conexion.server";
import { UUID, dePresentacion, errorDeSpace, piezasPasadas, SIN_CONEXION } from "@/lib/magnific/rutas.server";
import { agregarPieza, leerTablero } from "@/lib/magnific/space.server";
import { gruposDe, limpiarNodos } from "@/lib/plani/magnific-space";
import type { Pieza } from "@/lib/plani/types";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * { pieza, nodos } → suma una pieza al Space de su presentación: baja sus imágenes, las sube a Magnific y arma lo que
 * se haya elegido (`nodos`) en el grupo de su día. De a una por pedido, para que ninguno pase el límite de tiempo de
 * Vercel. El Space tiene que existir: lo crea POST /api/magnific/space.
 */
export async function POST(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  try {
    const b = (await request.json().catch(() => ({}))) as { pieza?: unknown; nodos?: unknown };
    const nodos = limpiarNodos(b.nodos);
    if (typeof b.pieza !== "string" || !UUID.test(b.pieza)) return NextResponse.json({ error: "Falta la pieza" }, { status: 400 });
    if (!nodos.length) return NextResponse.json({ error: "Elegí al menos una cosa para crear" }, { status: 400 });

    const db = createSupabaseServer();
    const { data: pieza } = await db.from("presentacion_piezas").select("*").eq("id", b.pieza).maybeSingle<Pieza>();
    if (!pieza) return NextResponse.json({ error: "Esa pieza ya no está en la presentación" }, { status: 404 });
    const { data: todas } = await db
      .from("presentacion_piezas")
      .select("id, fecha, orden, titulo, formato, adapta_de")
      .eq("presentacion_id", pieza.presentacion_id);
    const dia = gruposDe(todas?.length ? todas : [pieza]).find((g) => g.piezas.some((x) => x.pieza.id === pieza.id));
    const nombre = dia?.piezas.find((x) => x.pieza.id === pieza.id)?.nombre;
    if (!dia || !nombre) return NextResponse.json({ error: "Esa pieza ahora es la adaptación de otra" }, { status: 409 });

    const spaceId = (await dePresentacion(db, pieza.presentacion_id))?.space_id;
    if (!spaceId) return NextResponse.json({ error: "La presentación todavía no tiene su Space" }, { status: 409 });
    const delDia = (await piezasPasadas(db, spaceId)).filter((x) => x.fecha === pieza.fecha).map((x) => x.nodo_id);

    const r = await conMagnific(db, async (llamar) => {
      const tablero = await leerTablero(llamar, spaceId);
      if (!tablero) throw new Error("El Space ya no se puede abrir: cerrá esta ventana y volvé a pasarlo");
      return agregarPieza(llamar, db, { spaceId, tablero, dia: dia.nombre, pasadas: delDia, nombre, pieza, nodos });
    });
    if (!r) return SIN_CONEXION();
    if (r.nodo) {
      const { error } = await db
        .from("presentacion_magnific_piezas")
        .upsert({ pieza_id: pieza.id, space_id: spaceId, nodo_id: r.nodo, fecha: pieza.fecha, pasada_en: new Date().toISOString() });
      if (error) r.avisos.push(`Está en el Space, pero la app no pudo anotarla: ${error.message}`);
    }
    return NextResponse.json({ avisos: r.avisos, hecha: r.nodo !== null });
  } catch (e) {
    return errorDeSpace("pieza", e);
  }
}

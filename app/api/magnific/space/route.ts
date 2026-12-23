import { NextResponse, type NextRequest } from "next/server";
import { sugerirCarpeta } from "@/lib/magnific/carpetas";
import { conMagnific } from "@/lib/magnific/conexion.server";
import { UUID, errorDeSpace, SIN_CONEXION } from "@/lib/magnific/rutas.server";
import { carpetas, crearSpace } from "@/lib/magnific/space.server";
import { nombreSpace, panelesDe } from "@/lib/plani/magnific-space";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Presentacion = { id: string; anio: number; mes: number; brands: { name: string } | null };

async function presentacion(id: string | null) {
  if (!id || !UUID.test(id)) return null;
  const { data } = await createSupabaseServer()
    .from("presentaciones")
    .select("id, anio, mes, brands(name)")
    .eq("id", id)
    .maybeSingle<Presentacion>();
  return data;
}

/** ?plani=<id> → las carpetas de Magnific donde se puede crear el Space y la que parece ser la de esa marca y mes. */
export async function GET(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  try {
    const p = await presentacion(request.nextUrl.searchParams.get("plani"));
    if (!p) return NextResponse.json({ error: "No existe esa presentación" }, { status: 404 });
    const lista = await conMagnific(createSupabaseServer(), carpetas);
    if (!lista) return SIN_CONEXION();
    return NextResponse.json({ carpetas: lista, sugerida: sugerirCarpeta(lista, p.brands?.name ?? "", p.anio, p.mes) });
  } catch (e) {
    return errorDeSpace("carpetas", e);
  }
}

/** { plani, carpeta } → crea el Space con la BIBLIA y dice qué paneles hay que sumarle (de a uno, en /panel). */
export async function POST(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  try {
    const body = (await request.json().catch(() => ({}))) as { plani?: string; carpeta?: string | null };
    if (body.carpeta && !UUID.test(body.carpeta)) return NextResponse.json({ error: "Esa carpeta no es válida" }, { status: 400 });
    const p = await presentacion(body.plani ?? null);
    if (!p) return NextResponse.json({ error: "No existe esa presentación" }, { status: 404 });
    const db = createSupabaseServer();
    const { data: piezas, error } = await db
      .from("presentacion_piezas")
      .select("id, fecha, orden, titulo, formato, adapta_de")
      .eq("presentacion_id", p.id);
    if (error) throw new Error(error.message);
    if (!piezas?.length) return NextResponse.json({ error: "La presentación todavía no tiene piezas" }, { status: 400 });

    const space = await conMagnific(db, (llamar) => crearSpace(llamar, nombreSpace(p, p.brands?.name ?? "Marca"), body.carpeta ?? null));
    if (!space) return SIN_CONEXION();
    return NextResponse.json({ space, paneles: panelesDe(piezas).map(({ nombre, pieza }) => ({ nombre, pieza: pieza.id })) });
  } catch (e) {
    return errorDeSpace("crear", e);
  }
}

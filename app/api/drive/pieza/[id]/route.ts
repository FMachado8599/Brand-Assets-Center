import { NextResponse, type NextRequest } from "next/server";
import { Drive } from "@/lib/integraciones/google";
import type { Medio } from "@/lib/plani/types";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

type PiezaConPlani = { id: string; fecha: string; medios: Medio[]; presentaciones: { id: string; drive_carpeta_id: string | null } | null };

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/**
 * Lleva a la carpeta de Drive de una pieza: donde está su material o, si todavía no tiene, la de su día. Si ese día
 * no tiene carpeta (se crea al subir lo primero), a la de la presentación.
 */
export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  if (!hasSupabaseEnv) return faltaSupabase();
  if (!UUID.test(params.id)) return NextResponse.json({ error: "Pieza inválida" }, { status: 400 });
  const db = createSupabaseServer();
  try {
    const { data, error } = await db
      .from("presentacion_piezas")
      .select("id, fecha, medios, presentaciones(id, drive_carpeta_id)")
      .eq("id", params.id)
      .maybeSingle<PiezaConPlani>();
    if (error) throw new Error(error.message);
    if (!data?.presentaciones) return NextResponse.json({ error: "No existe esa pieza" }, { status: 404 });
    const drive = await Drive.desde(db);
    if (!drive) return NextResponse.json({ error: "El Drive del estudio no está conectado" }, { status: 503 });

    // La del archivo, y no la del día: si la pieza cambió de fecha, su material sigue donde se subió.
    const medio = data.medios.find((m) => m.rol === "final") ?? data.medios.find((m) => m.rol === "portada");
    let carpeta = medio ? await drive.carpetaDe(medio.drive_id) : null;
    if (!carpeta) {
      const { data: dia } = await db.from("drive_carpetas").select("drive_id").eq("clave", `dia:${data.presentaciones.id}:${data.fecha}`).maybeSingle<{ drive_id: string }>();
      if (dia && (await drive.existe(dia.drive_id))) carpeta = dia.drive_id;
    }
    carpeta ??= data.presentaciones.drive_carpeta_id;
    if (!carpeta) return NextResponse.json({ error: "Esta pieza todavía no tiene carpeta en el Drive" }, { status: 404 });
    return NextResponse.redirect(`https://drive.google.com/drive/folders/${encodeURIComponent(carpeta)}`);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

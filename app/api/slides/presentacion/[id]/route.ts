import { NextResponse, type NextRequest } from "next/server";
import { studioSession } from "@/lib/access";
import { Drive } from "@/lib/integraciones/google";
import { idDeLinkSlides, linkSlides, Slides, SLIDES_MIME } from "@/lib/integraciones/slides";
import { MESES } from "@/lib/plani/config";
import { idDeLink } from "@/lib/plani/drive-carpeta";
import { leerPlantilla, sinModelos } from "@/lib/plani/slides/plantilla";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FOLDER = "application/vnd.google-apps.folder";

type Fila = {
  id: string;
  anio: number;
  mes: number;
  drive_carpeta_id: string | null;
  slides_id: string | null;
  brands: { name: string } | null;
  presentacion_tipos: { nombre: string; slides_plantilla: string | null } | null;
};

/** El nombre que se sugiere: "Avatr - Planificación Noviembre 2026". */
function nombreSugerido(p: Pick<Fila, "anio" | "mes" | "brands" | "presentacion_tipos">) {
  return `${p.brands?.name ?? "Cliente"} - ${p.presentacion_tipos?.nombre ?? "Presentación"} ${MESES[p.mes - 1]} ${p.anio}`;
}

/**
 * La presentación de Google Slides de una plani. Siempre es una copia nueva: la app solo cambia la
 * copia, nunca la plantilla ni la presentación de la que se parte.
 *  { carpeta?, nombre? }        → copia la plantilla del tipo a esa carpeta (o a la de la
 *                                 presentación), con ese nombre (o "Marca - Tipo Mes Año");
 *  { desde, carpeta?, nombre? } → lo mismo, pero copia otra presentación (con los slides modelo).
 * Después hay que actualizarla (…/actualizar) para que se armen los slides de las piezas.
 */
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  if (!hasSupabaseEnv) return faltaSupabase();
  const body = (await request.json().catch(() => ({}))) as { carpeta?: string; nombre?: string; desde?: string };
  const db = createSupabaseServer();
  try {
    if (!(await studioSession(db))) return NextResponse.json({ error: "Solo el estudio" }, { status: 401 });
    const { data: p, error } = await db
      .from("presentaciones")
      .select("id, anio, mes, drive_carpeta_id, slides_id, brands(name), presentacion_tipos(nombre, slides_plantilla)")
      .eq("id", params.id)
      .maybeSingle<Fila>();
    if (error) throw new Error(/slides_/.test(error.message) ? "Falta correr supabase/migracion-presentaciones-slides.sql en Supabase" : error.message);
    if (!p) return NextResponse.json({ error: "No existe esa presentación" }, { status: 404 });
    const drive = await Drive.desde(db);
    if (!drive) return NextResponse.json({ error: "El Drive del estudio no está conectado", sinDrive: true }, { status: 400 });

    // De qué se parte: la plantilla del tipo u otra presentación (que tenga los slides modelo).
    let origen: string;
    if (body.desde?.trim()) {
      const vid = idDeLinkSlides(body.desde);
      if (!vid) return NextResponse.json({ error: "Ese link no es de una presentación de Google Slides" }, { status: 400 });
      const f = await drive.file(vid, "id,name,mimeType").catch(() => null);
      if (!f || f.mimeType !== SLIDES_MIME) return NextResponse.json({ error: "No es una presentación de Google Slides, o la cuenta del estudio no la ve" }, { status: 400 });
      const leida = leerPlantilla(await new Slides(drive).leer(vid));
      if (!leida.modelos.size) return NextResponse.json({ error: sinModelos(leida, f.name) }, { status: 400 });
      origen = vid;
    } else {
      const plantilla = p.presentacion_tipos?.slides_plantilla;
      if (!plantilla) return NextResponse.json({ error: `Falta la plantilla de Google Slides de ${p.presentacion_tipos?.nombre ?? "este tipo"}` }, { status: 400 });
      origen = plantilla;
    }

    const carpeta = body.carpeta?.trim() ? idDeLink(body.carpeta) : p.drive_carpeta_id;
    if (!carpeta) return NextResponse.json({ error: "Elegí la carpeta de Drive donde va (o la de la presentación)" }, { status: 400 });
    const f = await drive.file(carpeta, "id,name,mimeType").catch(() => null);
    if (!f || f.mimeType !== FOLDER) return NextResponse.json({ error: "No es una carpeta, o la cuenta del estudio no la puede ver" }, { status: 400 });
    if (drive.raizElegida && !(await drive.ruta(carpeta, await drive.raiz()))) {
      return NextResponse.json({ error: `Esa carpeta no está adentro de ${drive.datos.raiz_nombre ?? "la carpeta raíz"}` }, { status: 400 });
    }
    const copia = await drive.copiar(origen, body.nombre?.trim() || nombreSugerido(p), carpeta);
    const id = copia.id;

    const { error: e2 } = await db.from("presentaciones").update({ slides_id: id, slides_actualizada: null }).eq("id", p.id);
    if (e2) throw new Error(e2.message);
    return NextResponse.json({ id, url: linkSlides(id) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

/** Desvincula la presentación de Google Slides. El archivo queda en el Drive. */
export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  if (!hasSupabaseEnv) return faltaSupabase();
  const db = createSupabaseServer();
  if (!(await studioSession(db))) return NextResponse.json({ error: "Solo el estudio" }, { status: 401 });
  const { error } = await db.from("presentaciones").update({ slides_id: null, slides_actualizada: null }).eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

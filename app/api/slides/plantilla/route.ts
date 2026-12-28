import { NextResponse, type NextRequest } from "next/server";
import { studioSession } from "@/lib/access";
import { Drive } from "@/lib/integraciones/google";
import { idDeLinkSlides, linkSlides, Slides, SLIDES_MIME } from "@/lib/integraciones/slides";
import { leerCalendario } from "@/lib/plani/slides/calendario";
import { leerFeed } from "@/lib/plani/slides/feed";
import { leerLogos } from "@/lib/plani/slides/logo";
import { leerPlantilla, nombresModelos, sinModelos } from "@/lib/plani/slides/plantilla";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/** Revisa que el link sea una presentación que la cuenta del estudio ve, y qué modelos tiene. */
async function revisar(drive: Drive, link: string) {
  const id = idDeLinkSlides(link);
  if (!id) return { error: "Ese link no es de una presentación de Google Slides" };
  const f = await drive.file(id, "id,name,mimeType").catch(() => null);
  if (!f) return { error: "La cuenta del estudio no ve esa presentación: compartila con ella (o movela a su Drive)" };
  if (f.mimeType !== SLIDES_MIME) return { error: "Ese archivo no es una presentación de Google Slides (si es un .pptx, abrilo con Google Slides y guardalo como Slides)" };
  const deck = await new Slides(drive).leer(id);
  const plantilla = leerPlantilla(deck);
  if (!plantilla.modelos.size) return { error: sinModelos(plantilla, f.name) };
  // El calendario y el feed se revisan ya, para avisar al elegir la plantilla y no al armar.
  const avisos = [...plantilla.avisos];
  const cal = plantilla.calendario ? leerCalendario(plantilla.calendario) : null;
  if (cal && "error" in cal) avisos.push(cal.error);
  if (cal && !("error" in cal) && (!cal.puntos.post || !cal.puntos.historia)) {
    avisos.push('Calendario: en la leyenda, el punto de los posteos lleva "app: punto post" y el de las historias "app: punto historia" en el texto alternativo.');
  }
  if (plantilla.feed) avisos.push(...leerFeed(plantilla.feed).avisos);
  return {
    plantilla: {
      id,
      nombre: f.name,
      url: linkSlides(id),
      modelos: nombresModelos(plantilla.modelos.keys()),
      cierre: Boolean(plantilla.cierre),
      calendario: Boolean(cal && !("error" in cal)),
      feed: Boolean(plantilla.feed),
      logo: leerLogos((deck.slides ?? []).filter((s) => plantilla.fijas.includes(s.objectId))).length > 0,
      avisos,
    },
  };
}

/** GET ?link=… o ?tipo=…: qué tiene una plantilla (la de un link o la de un tipo). */
export async function GET(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  const db = createSupabaseServer();
  try {
    if (!(await studioSession(db))) return NextResponse.json({ error: "Solo el estudio" }, { status: 401 });
    const drive = await Drive.desde(db);
    if (!drive) return NextResponse.json({ sinDrive: true });
    let link = request.nextUrl.searchParams.get("link");
    const tipo = request.nextUrl.searchParams.get("tipo");
    if (!link && tipo) {
      const { data } = await db.from("presentacion_tipos").select("slides_plantilla").eq("id", tipo).maybeSingle();
      link = (data?.slides_plantilla as string | null) ?? null;
      if (!link) return NextResponse.json({ plantilla: null });
    }
    if (!link) return NextResponse.json({ error: "Falta el link" }, { status: 400 });
    const r = await revisar(drive, link);
    return NextResponse.json(r, { status: r.error ? 400 : 200 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

/** { tipo, link }: la plantilla de un tipo (link vacío: se saca). La cambia quien creó el tipo o un admin. */
export async function POST(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  const body = (await request.json().catch(() => ({}))) as { tipo?: string; link?: string };
  if (!body.tipo) return NextResponse.json({ error: "Falta el tipo" }, { status: 400 });
  const db = createSupabaseServer();
  try {
    if (!(await studioSession(db))) return NextResponse.json({ error: "Solo el estudio" }, { status: 401 });
    let valor: string | null = null;
    let info = null;
    if (body.link?.trim()) {
      const drive = await Drive.desde(db);
      if (!drive) return NextResponse.json({ error: "El Drive del estudio no está conectado" }, { status: 400 });
      const r = await revisar(drive, body.link);
      if (r.error) return NextResponse.json(r, { status: 400 });
      valor = r.plantilla!.id;
      info = r.plantilla;
    }
    const { data, error } = await db.from("presentacion_tipos").update({ slides_plantilla: valor }).eq("id", body.tipo).select("id");
    if (error) throw new Error(/slides_plantilla/.test(error.message) ? "Falta correr supabase/migracion-presentaciones-slides.sql en Supabase" : error.message);
    if (!data?.length) return NextResponse.json({ error: "La plantilla de un tipo la cambia quien lo creó o un admin" }, { status: 403 });
    return NextResponse.json({ plantilla: info });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { studioSession } from "@/lib/access";
import { Drive } from "@/lib/integraciones/google";
import { appOrigin } from "@/lib/integraciones/store";
import { SlidesError } from "@/lib/integraciones/slides";
import { actualizarSlides } from "@/lib/plani/slides/sync.server";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Deja la presentación de Google Slides al día con la plani. { rehacer: true } borra los slides de
 * las piezas y los arma de nuevo (ej: después de cambiar los modelos). Si no termina en el tiempo de
 * la ruta, devuelve cuántos faltan: la app vuelve a pedir.
 */
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  if (!hasSupabaseEnv) return faltaSupabase();
  const empezo = Date.now();
  const body = (await request.json().catch(() => ({}))) as { rehacer?: boolean };
  const db = createSupabaseServer();
  try {
    if (!(await studioSession(db))) return NextResponse.json({ error: "Solo el estudio" }, { status: 401 });
    const drive = await Drive.desde(db);
    if (!drive) return NextResponse.json({ error: "El Drive del estudio no está conectado", sinDrive: true }, { status: 400 });
    const r = await actualizarSlides({
      db,
      drive,
      presentacionId: params.id,
      origin: appOrigin(request.url),
      rehacer: body.rehacer === true,
      hasta: empezo + 40_000,
    });
    return NextResponse.json(r);
  } catch (e) {
    const status = e instanceof SlidesError ? (e.status === 429 ? 429 : 502) : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}

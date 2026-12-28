import { NextResponse, type NextRequest } from "next/server";
import { Drive } from "@/lib/integraciones/google";
import { idDeLinkSlides, Slides } from "@/lib/integraciones/slides";
import { createSupabaseServer } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/**
 * GET /api/plani/slides/comentarios?link=<link o id de la presentación>
 * → los comentarios de cada slide, con los resueltos (el .pptx de /api/plani/slides trae solo los abiertos).
 * Solo lee: no toca nada en Google. Es solo para gente del estudio: la sesión la exige el middleware.
 */
export async function GET(request: NextRequest) {
  const id = idDeLinkSlides(request.nextUrl.searchParams.get("link") ?? "");
  if (!id) return NextResponse.json({ error: "Ese no parece un link de Google Slides." }, { status: 400 });
  try {
    const drive = await Drive.desde(createSupabaseServer());
    if (!drive) return NextResponse.json({ error: "El Drive del estudio no está conectado." }, { status: 400 });
    return NextResponse.json(await new Slides(drive).comentarios(id), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}

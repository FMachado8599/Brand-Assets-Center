import { NextResponse, type NextRequest } from "next/server";
import { Drive } from "@/lib/integraciones/google";
import { createSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Una plani con todo el material adentro tarda en exportarse. */
export const maxDuration = 60;

/** El id de una presentación a partir del link (docs.google.com/presentation/d/<id>/edit, drive.google.com/file/d/<id>, ?id=<id>) o del id pelado. */
function idDelLink(link: string) {
  const t = link.trim();
  const m = /\/d\/([\w-]{20,})/.exec(t) ?? /[?&]id=([\w-]{20,})/.exec(t);
  if (m) return m[1];
  return /^[\w-]{20,}$/.test(t) ? t : null;
}

/**
 * GET /api/plani/slides?link=<link o id de la presentación>
 * → la presentación como .pptx (el navegador la lee igual que un archivo subido), con el título en X-Titulo.
 * Solo lee: no toca nada en Google. Es solo para gente del estudio: la sesión la exige el middleware.
 */
export async function GET(request: NextRequest) {
  const id = idDelLink(request.nextUrl.searchParams.get("link") ?? "");
  if (!id) return NextResponse.json({ error: "Ese no parece un link de Google Slides." }, { status: 400 });
  try {
    const drive = await Drive.desde(createSupabaseServer());
    if (!drive) return NextResponse.json({ error: "El Drive del estudio no está conectado. Un admin lo conecta desde Presentaciones." }, { status: 400 });
    const { nombre, pptx } = await drive.leerComoPptx(id);
    return new NextResponse(pptx, {
      headers: {
        "Content-Type": "application/octet-stream",
        "X-Titulo": encodeURIComponent(nombre),
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    const msg = (e as Error).message;
    // Una presentación que la cuenta del estudio no puede ver: Drive responde 404 aunque exista.
    const noVisible = /Drive respondió (404|403)/.test(msg);
    return NextResponse.json(
      { error: noVisible ? "La cuenta del estudio no puede abrir esa presentación. Compartila con ella o subí el PowerPoint." : msg },
      { status: noVisible ? 404 : 500 }
    );
  }
}

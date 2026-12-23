import { NextRequest, NextResponse } from "next/server";
import { driveDelServidor } from "@/lib/integraciones/drive-servidor";
import { servirArchivo, VALID_DRIVE_ID } from "@/lib/integraciones/servir";
import { firmaValida } from "@/lib/plani/slides/imagen.server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Una imagen del material, para que Google Slides la baje al armar un slide (ver
 * lib/plani/slides/imagen.server.ts). La pide Google, sin sesión: vale solo con la firma de la app y
 * por un rato. Va la miniatura grande de Google (liviana; Slides no acepta más de 25 megapíxeles).
 */
export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const q = request.nextUrl.searchParams;
  if (!VALID_DRIVE_ID.test(params.id) || !firmaValida(params.id, q.get("v"), q.get("f"))) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }
  try {
    const drive = await driveDelServidor();
    if (!drive) return NextResponse.json({ error: "El Drive del estudio no está listo" }, { status: 503 });
    // servirArchivo lee ?w= de la URL: la miniatura de 2000 px de ancho (o el original, si Google todavía no la tiene).
    const url = request.nextUrl.clone();
    url.search = "?w=2000";
    const res = await servirArchivo(drive, params.id, new NextRequest(url, { headers: request.headers }));
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

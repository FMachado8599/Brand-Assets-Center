import { NextResponse, type NextRequest } from "next/server";
import { Drive } from "@/lib/integraciones/google";
import { createSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Un texto con formato pesa kilobytes: 10 MB es el tope de Google para exportar un Doc y de sobra para esto. */
const MAX_BYTES = 10 * 1024 ** 2;

const SIN_DRIVE = "El Drive del estudio no está conectado. Un admin lo conecta desde Presentaciones.";

/** El id de un Doc a partir del link (docs.google.com/document/d/<id>/edit, drive.google.com/file/d/<id>, ?id=<id>) o del id pelado. */
function idDelLink(link: string) {
  const t = link.trim();
  const m = /\/d\/([\w-]{20,})/.exec(t) ?? /[?&]id=([\w-]{20,})/.exec(t);
  if (m) return m[1];
  return /^[\w-]{20,}$/.test(t) ? t : null;
}

/**
 * GET /api/redaccion/google?link=<link o id del Doc>
 * → el Doc como .docx (el navegador lo lee igual que un Word subido), con el título en X-Titulo.
 * Solo para gente del estudio: la sesión la exige el middleware.
 */
export async function GET(request: NextRequest) {
  const id = idDelLink(request.nextUrl.searchParams.get("link") ?? "");
  if (!id) return NextResponse.json({ error: "Ese no parece un link de Google Docs." }, { status: 400 });
  try {
    const drive = await Drive.desde(createSupabaseServer());
    if (!drive) return NextResponse.json({ error: SIN_DRIVE, sinDrive: true }, { status: 400 });
    const { nombre, docx } = await drive.leerComoDocx(id);
    if (docx.byteLength > MAX_BYTES) return NextResponse.json({ error: "El documento es demasiado grande." }, { status: 413 });
    return new NextResponse(docx, {
      headers: {
        "Content-Type": "application/octet-stream",
        "X-Titulo": encodeURIComponent(nombre),
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    const msg = (e as Error).message;
    // Un Doc que la cuenta del estudio no puede ver: Drive responde 404 aunque exista.
    const noVisible = /Drive respondió (404|403)/.test(msg);
    return NextResponse.json(
      { error: noVisible ? "La cuenta del estudio no puede abrir ese documento. Compartilo con ella o pegá otro link." : msg },
      { status: noVisible ? 404 : 500 }
    );
  }
}

/**
 * POST (multipart) { archivo: .docx, titulo, brandId? } → { id, url, carpeta }
 * Lo sube a Drive convertido en Google Doc, en "Redacción / <cliente>" dentro de la carpeta del estudio
 * (o directo en "Redacción" si el texto no tiene cliente).
 */
export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const archivo = form?.get("archivo");
  if (!(archivo instanceof Blob) || archivo.size === 0) return NextResponse.json({ error: "Falta el documento." }, { status: 400 });
  if (archivo.size > MAX_BYTES) return NextResponse.json({ error: "El texto es demasiado grande." }, { status: 413 });
  const titulo = String(form?.get("titulo") ?? "").trim() || "Redacción";
  const brandId = String(form?.get("brandId") ?? "").trim();

  const db = createSupabaseServer();
  try {
    const drive = await Drive.desde(db);
    if (!drive) return NextResponse.json({ error: SIN_DRIVE, sinDrive: true }, { status: 400 });

    const raiz = await drive.raiz();
    let carpeta = await drive.carpeta("redaccion", "Redacción", raiz);
    let nombreCarpeta = "Redacción";
    if (brandId) {
      const { data } = await db.from("brands").select("name").eq("id", brandId).maybeSingle();
      if (data?.name) {
        carpeta = await drive.carpeta(`redaccion:${brandId}`, String(data.name), carpeta);
        nombreCarpeta = `Redacción / ${data.name}`;
      }
    }
    const doc = await drive.subirComoDoc({ nombre: titulo, docx: await archivo.arrayBuffer(), carpeta });
    return NextResponse.json({ id: doc.id, url: doc.webViewLink ?? `https://docs.google.com/document/d/${doc.id}/edit`, carpeta: nombreCarpeta });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

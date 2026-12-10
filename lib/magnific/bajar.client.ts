/**
 * Baja un archivo que devolvió Magnific (el PNG sin fondo de Retoque, un ícono). Primero directo desde el
 * navegador: el link es temporal, no lleva la key y Magnific lo deja bajar desde cualquier página (CORS
 * abierto). Desde diciembre de 2026 su firewall rechaza esas descargas cuando salen de los servidores de
 * Vercel (403 con una página de bloqueo), así que pasar por /api/magnific/archivo queda solo de respaldo:
 * por si el navegador no llega (una red que bloquea a Magnific, por ejemplo).
 *
 *   directo: la URL de Magnific · respaldo: la ruta firmada a /api/magnific/archivo
 */
export async function bajarDeMagnific(directo: string | null | undefined, respaldo: string): Promise<Blob> {
  if (directo && directo.startsWith("https://")) {
    try {
      // Sin cookies ni referer: es otro dominio y no le hace falta saber de dónde venimos.
      const res = await fetch(directo, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" });
      if (res.ok) return await res.blob();
    } catch {
      /* el navegador no llegó (red, extensión): se prueba por el servidor */
    }
  }
  const res = await fetch(respaldo);
  if (!res.ok) {
    if (res.status === 410) throw new ErrorDescarga("venció", 410);
    const motivo = (await res.text().catch(() => "")).trim().slice(0, 120);
    throw new ErrorDescarga(motivo || "No se pudo bajar el archivo de Magnific", res.status);
  }
  return res.blob();
}

export class ErrorDescarga extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

/**
 * Dejar legibles el asunto y el nombre de quien manda. Sin dependencias: lo usan el servidor y la página.
 */

const CODIFICADA = /=\?([\w-]+)(?:\*[\w-]+)?\?([qb])\?([^?]*)\?=/gi;

function decodificar(charset: string, tipo: string, texto: string): string {
  try {
    let bytes: Uint8Array;
    if (tipo.toLowerCase() === "b") {
      bytes = Uint8Array.from(Buffer.from(texto, "base64"));
    } else {
      const crudo = texto.replace(/_/g, " ");
      const lista: number[] = [];
      for (let i = 0; i < crudo.length; i++) {
        if (crudo[i] === "=" && /^[0-9a-f]{2}$/i.test(crudo.slice(i + 1, i + 3))) {
          lista.push(parseInt(crudo.slice(i + 1, i + 3), 16));
          i += 2;
        } else lista.push(crudo.charCodeAt(i) & 0xff);
      }
      bytes = Uint8Array.from(lista);
    }
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return texto;
  }
}

/** "=?utf-8?q?c=c3=a1mara?=" → "cámara": las palabras codificadas que quedaron sin decodificar en un texto. */
export function decodificarPalabras(texto: string): string {
  if (!texto.includes("=?")) return texto;
  // Entre dos palabras codificadas seguidas el espacio no cuenta (RFC 2047).
  return texto.replace(/(\?=)\s+(=\?)/g, "$1$2").replace(CODIFICADA, (_t, cs: string, tipo: string, t: string) => decodificar(cs, tipo, t));
}

/** Un nombre tal cual lo muestra la gente: decodificado, sin comillas ni barras de más. */
export function limpiarNombre(n?: string | null): string | null {
  if (!n) return null;
  const limpio = decodificarPalabras(n)
    .trim()
    .replace(/^(['"])(.*)\1$/, "$2")
    .replace(/\\\\/g, "\\")
    .trim();
  return limpio || null;
}

/** Los avisos de comentarios de Google Docs, Hojas y Presentaciones. */
const COMENTARIOS_GOOGLE = "comments-noreply@docs.google.com";

const RESUELTO = /marcado una tarea como completada|resolvi[óo]|marked .* as resolved|resolved (a|the) comment/i;

/**
 * Google arma el asunto de sus avisos como "Nombre del documento - @fulano texto del comentario": el
 * comentario entero y con las menciones queda en el título. Acá queda solo qué pasó y en qué documento
 * (el comentario se lee adentro del mail). `texto` es el cuerpo, si se tiene, para saber si lo resolvieron.
 */
export function titularAsunto(asunto: string, de?: string | null, texto?: string | null): string {
  if (de?.toLowerCase() !== COMENTARIOS_GOOGLE) return asunto;
  const corte = asunto.lastIndexOf(" - ");
  const documento = (corte > 0 ? asunto.slice(0, corte) : asunto).trim();
  if (!documento) return asunto;
  return `${texto && RESUELTO.test(texto) ? "Comentario resuelto" : "Comentario"} en ${documento}`;
}

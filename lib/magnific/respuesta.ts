import { decode } from "@toon-format/toon";

/** Lo que devuelve una herramienta del servidor MCP: el contenido va en `structuredContent` o como texto. */
export type ResultadoMcp = {
  structuredContent?: unknown;
  content?: unknown;
  isError?: boolean;
};

function textoDe(r: ResultadoMcp) {
  if (!Array.isArray(r.content)) return "";
  return r.content
    .map((c: { type?: string; text?: unknown }) => (c?.type === "text" && typeof c.text === "string" ? c.text : ""))
    .filter(Boolean)
    .join("\n");
}

/**
 * Los datos de la respuesta. Magnific contesta algunas herramientas en JSON y otras en TOON (un formato
 * compacto pensado para modelos de IA): se aceptan los dos. Si no es ninguno, null.
 */
export function leerRespuesta<T>(r: ResultadoMcp): T | null {
  if (r.structuredContent && typeof r.structuredContent === "object") return r.structuredContent as T;
  const texto = textoDe(r).trim();
  if (!texto) return null;
  try {
    return JSON.parse(texto) as T;
  } catch {
    // No es JSON: se prueba como TOON.
  }
  try {
    const datos = decode(texto);
    return datos && typeof datos === "object" ? (datos as T) : null;
  } catch {
    return null;
  }
}

/** El mensaje de un error de Magnific, sin los datos internos que agrega para los modelos de IA. */
export function mensajeDeError(r: ResultadoMcp) {
  return (textoDe(r).split("\n")[0] || "Magnific no pudo hacerlo").replace(/\s*\(request_id:[^)]*\)/g, "").slice(0, 300);
}

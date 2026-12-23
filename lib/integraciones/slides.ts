import type { Drive } from "./google";
import { CAMPOS_PRESENTACION, type Pedido, type Presentation } from "@/lib/plani/slides/api";

/**
 * Google Slides con la misma conexión del Drive del estudio: el permiso de Drive completo alcanza
 * para leer y editar presentaciones (no hay que volver a conectar). Sí tiene que estar activada la
 * API de Google Slides en el proyecto de Google Cloud de la app.
 */

const API = "https://slides.googleapis.com/v1/presentations";
export const SLIDES_MIME = "application/vnd.google-apps.presentation";

export class SlidesError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
  /** Google pide esperar (demasiados pedidos por minuto). */
  get esperar() {
    return this.status === 429;
  }
}

/** El mensaje de Google, en palabras de la app cuando se puede. */
function explicar(status: number, mensaje: string) {
  if (/has not been used|is disabled|SERVICE_DISABLED/i.test(mensaje)) {
    // Google dice en qué proyecto (el número): así no hay duda de cuál es, si hay varios.
    const proyecto = mensaje.match(/project (\d+)/)?.[1];
    return `Falta activar la API de Google Slides en el proyecto de Google Cloud de la app${proyecto ? ` (el n.º ${proyecto})` : ""}: APIs y servicios → Biblioteca → Google Slides API → Habilitar. Después, esperá unos minutos y probá de nuevo.`;
  }
  if (/problem retrieving the image/i.test(mensaje)) {
    return "Google no pudo bajar una imagen (tiene que poder bajarla de una dirección pública de la app, de menos de 50 MB y en PNG, JPG o GIF).";
  }
  if (status === 404) return "No encuentro la presentación de Google Slides: puede que la hayan borrado o que la cuenta del estudio no la pueda ver.";
  if (status === 403) return "La cuenta del estudio no puede editar esa presentación de Google Slides.";
  if (status === 429) return "Google pidió esperar un poco (demasiados cambios seguidos). Sigue en un minuto.";
  return `Google Slides respondió ${status}: ${mensaje}`;
}

export class Slides {
  constructor(private drive: Drive) {}

  private async pedir<T>(url: string, init?: RequestInit): Promise<T> {
    const r = await this.drive.fetch(url, init);
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      throw new SlidesError(explicar(r.status, body?.error?.message ?? "sin detalle"), r.status);
    }
    return r.json();
  }

  leer(id: string, campos = CAMPOS_PRESENTACION) {
    return this.pedir<Presentation>(`${API}/${encodeURIComponent(id)}?fields=${encodeURIComponent(campos)}`);
  }

  /** Solo los ids de los slides, en orden. */
  async orden(id: string) {
    const p = await this.leer(id, "slides(objectId)");
    return (p.slides ?? []).map((s) => s.objectId);
  }

  /** Todos los pedidos juntos: si uno falla, no se aplica ninguno. */
  async cambiar(id: string, pedidos: Pedido[]) {
    if (!pedidos.length) return;
    await this.pedir(`${API}/${encodeURIComponent(id)}:batchUpdate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requests: pedidos }),
    });
  }
}

/** El id de una presentación en un link ("…/presentation/d/<id>/edit") o el id pelado. */
export function idDeLinkSlides(link: string) {
  const t = link.trim();
  const m = t.match(/\/presentation\/d\/([\w-]{20,})/) ?? t.match(/\/file\/d\/([\w-]{20,})/) ?? t.match(/[?&]id=([\w-]{20,})/);
  if (m) return m[1];
  return /^[\w-]{20,}$/.test(t) ? t : null;
}

export const linkSlides = (id: string) => `https://docs.google.com/presentation/d/${id}/edit`;

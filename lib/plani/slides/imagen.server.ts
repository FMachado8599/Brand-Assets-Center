import { createHmac, timingSafeEqual } from "crypto";
import { hasSecret } from "@/lib/integraciones/crypto";

/**
 * Google Slides solo pone una imagen si la puede bajar de una URL pública, y el material del Drive
 * es privado. La app le da una URL suya, firmada y por un rato (/api/slides/imagen/<id>): Google la
 * baja una vez al armar el slide y después la imagen queda guardada en la presentación. Sin la firma
 * (o vencida), la ruta no sirve nada.
 */

const VIGENCIA = 60 * 60; // segundos

const BYPASS = () => process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim() || null;
/** Las direcciones *.vercel.app tienen la protección de Vercel (todas, salvo los dominios propios). */
const protegida = (origin: string) => new URL(origin).hostname.endsWith(".vercel.app");

/**
 * Una dirección de la app que Google pueda bajar. En un *.vercel.app (los previews, testing) la
 * protección de Vercel le pide login a Google: entra con la llave de "Protection Bypass for
 * Automation", como los avisos de Basecamp. En el dominio propio no hace falta.
 */
export function urlParaGoogle(origin: string, ruta: string) {
  const url = new URL(ruta, origin);
  const bypass = BYPASS();
  if (bypass && protegida(origin)) url.searchParams.set("x-vercel-protection-bypass", bypass);
  return url.toString();
}

/** Por qué Google no puede bajar las imágenes de esta dirección, si se sabe. */
export function avisoImagenes(origin: string) {
  if (!protegida(origin) || BYPASS()) return null;
  return (
    `Google no puede bajar las imágenes desde ${new URL(origin).hostname}: tiene el login de Vercel. ` +
    "Activá Protection Bypass for Automation (Vercel → Settings → Deployment Protection) y volvé a hacer el deploy, o usá la app desde su dominio propio."
  );
}

function firma(driveId: string, vence: number) {
  const secret = process.env.INTEGRACIONES_SECRET;
  if (!secret || !hasSecret()) throw new Error("Falta INTEGRACIONES_SECRET (al menos 32 caracteres) en las variables del servidor");
  return createHmac("sha256", secret).update(`slides-imagen-v1:${driveId}:${vence}`).digest("base64url").slice(0, 32);
}

export function urlImagenFirmada(origin: string, driveId: string) {
  const vence = Math.floor(Date.now() / 1000) + VIGENCIA;
  return urlParaGoogle(origin, `/api/slides/imagen/${encodeURIComponent(driveId)}?v=${vence}&f=${firma(driveId, vence)}`);
}

export function firmaValida(driveId: string, vence: string | null, f: string | null) {
  const v = Number(vence);
  if (!f || !Number.isInteger(v) || v < Date.now() / 1000) return false;
  const esperada = Buffer.from(firma(driveId, v));
  const dada = Buffer.from(f);
  return esperada.length === dada.length && timingSafeEqual(esperada, dada);
}

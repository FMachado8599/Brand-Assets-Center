import "server-only";
import webpush from "web-push";
import { supabaseAdmin } from "@/lib/auth/servidor.server";

/**
 * Avisos al celular (Web Push) de la app instalada. Cada celu que los activa queda en
 * push_suscripciones (supabase/migracion-avisos-celu.sql); acá se les manda el aviso, cifrado con las
 * claves VAPID del servidor (VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY, en las variables de Vercel).
 * En iPhone llegan solo a la app agregada a la pantalla de inicio (iOS 16.4 o más nuevo).
 */

export type Aviso = {
  titulo: string;
  cuerpo: string;
  /** A dónde lleva al tocarlo (una ruta de la app, ej: "/celu/acceso"). */
  url: string;
  /** Avisos con la misma etiqueta se reemplazan en lugar de apilarse. */
  etiqueta?: string;
};

const publica = process.env.VAPID_PUBLIC_KEY ?? "";
const privada = process.env.VAPID_PRIVATE_KEY ?? "";
// Apple pide un contacto (https: o mailto:) para la clave: se usa el sitio de la app.
const contacto = process.env.VAPID_SUBJECT || process.env.APP_URL || "https://www.fliphub.studio";

export const avisosListos = () => Boolean(publica && privada && process.env.SUPABASE_SERVICE_ROLE_KEY);
export const clavePublica = () => publica;

let configurado = false;
function configurar() {
  if (!configurado) {
    webpush.setVapidDetails(contacto, publica, privada);
    configurado = true;
  }
}

type Fila = { endpoint: string; p256dh: string; auth: string };

/** Manda el aviso a cada suscripción; las que Apple o Google dan por vencidas (404/410) se borran. */
async function mandar(filas: Fila[], aviso: Aviso) {
  if (!filas.length) return 0;
  configurar();
  const db = supabaseAdmin();
  const cuerpo = JSON.stringify(aviso);
  let llegaron = 0;
  await Promise.all(
    filas.map(async (f) => {
      try {
        await webpush.sendNotification({ endpoint: f.endpoint, keys: { p256dh: f.p256dh, auth: f.auth } }, cuerpo, {
          TTL: 60 * 60 * 24,
          urgency: "high",
          topic: aviso.etiqueta?.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined,
        });
        llegaron++;
        await db.from("push_suscripciones").update({ usada: new Date().toISOString() }).eq("endpoint", f.endpoint);
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.from("push_suscripciones").delete().eq("endpoint", f.endpoint);
      }
    })
  );
  return llegaron;
}

/** A todos los celus de estos mails. */
export async function avisarA(emails: string[], aviso: Aviso) {
  if (!avisosListos() || !emails.length) return 0;
  const { data } = await supabaseAdmin()
    .from("push_suscripciones")
    .select("endpoint, p256dh, auth, email")
    .in("email", emails.map((e) => e.toLowerCase()));
  return mandar((data ?? []) as Fila[], aviso);
}

/** A los admins de la app (equipo.rol = 'admin', activos): los que aprueban los accesos. */
export async function avisarAdmins(aviso: Aviso) {
  if (!avisosListos()) return 0;
  const { data } = await supabaseAdmin().from("equipo").select("email").eq("rol", "admin").eq("activo", true);
  return avisarA((data ?? []).map((a) => String(a.email)), aviso);
}

/** Lo mismo, pero sin demorar más de `ms` la respuesta de quien lo dispara (y sin fallarle nunca). */
export async function avisarSinDemorar(fn: () => Promise<unknown>, ms = 4000) {
  try {
    await Promise.race([fn(), new Promise((r) => setTimeout(r, ms))]);
  } catch {
    /* un aviso que no sale no frena lo demás */
  }
}

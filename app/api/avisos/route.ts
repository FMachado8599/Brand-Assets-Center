import { leerJson, mismoOrigen, responder, supabaseAdmin } from "@/lib/auth/servidor.server";
import { avisosListos, clavePublica } from "@/lib/avisos/push.server";
import { createSupabaseServer } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Avisos al celu (ver lib/avisos/push.server.ts). GET: la clave pública para suscribirse. POST: este
 * celu activa los avisos de quien tiene la sesión. DELETE: los apaga. Las suscripciones las guarda el
 * servidor (push_suscripciones no se toca desde la app).
 */

async function usuario() {
  const { data } = await createSupabaseServer().auth.getUser();
  return data.user?.email ? data.user : null;
}

const texto = (v: unknown, max: number) => (typeof v === "string" && v.length > 0 && v.length <= max ? v : null);

export async function GET() {
  return responder({ listo: avisosListos(), clave: clavePublica() || null });
}

export async function POST(req: Request) {
  if (!avisosListos()) return responder({ error: "Los avisos todavía no están configurados en el servidor" }, 503);
  if (!mismoOrigen(req)) return responder({ error: "Pedido no válido" }, 403);
  const yo = await usuario();
  if (!yo) return responder({ error: "Iniciá sesión" }, 401);
  const body = await leerJson(req);
  const s = body?.suscripcion as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | undefined;
  const endpoint = texto(s?.endpoint, 1000);
  const p256dh = texto(s?.keys?.p256dh, 200);
  const auth = texto(s?.keys?.auth, 100);
  if (!endpoint || !endpoint.startsWith("https://") || !p256dh || !auth) return responder({ error: "Suscripción no válida" }, 400);
  const { error } = await supabaseAdmin()
    .from("push_suscripciones")
    .upsert({ endpoint, p256dh, auth, user_id: yo.id, email: yo.email!.toLowerCase(), aparato: texto(body?.aparato, 300), creada: new Date().toISOString() });
  if (error) {
    const falta = /push_suscripciones|does not exist/i.test(error.message);
    return responder({ error: falta ? "Falta correr supabase/migracion-avisos-celu.sql" : "No se pudo guardar" }, 500);
  }
  return responder({ ok: true });
}

export async function DELETE(req: Request) {
  if (!mismoOrigen(req)) return responder({ error: "Pedido no válido" }, 403);
  const yo = await usuario();
  if (!yo) return responder({ error: "Iniciá sesión" }, 401);
  const endpoint = texto((await leerJson(req))?.endpoint, 1000);
  if (!endpoint) return responder({ error: "Falta el celu" }, 400);
  await supabaseAdmin().from("push_suscripciones").delete().eq("endpoint", endpoint).eq("user_id", yo.id);
  return responder({ ok: true });
}

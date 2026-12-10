import { NextResponse, type NextRequest } from "next/server";
import { Slack, SlackError } from "@/lib/integraciones/slack";
import type { MensajeSlack, RespuestaSlack } from "@/lib/notificaciones/fuentes";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Cuántos canales (los de tus marcas) y cuántos mensajes de cada uno. */
const MAX_CANALES = 8;
const POR_CANAL = 6;

/**
 * GET /api/notificaciones/slack → lo último que se habló en los canales de Slack de tus marcas (las que
 * tenés designadas), para la campanita. Con ?marcas=id,id (hasta 8), las de esas marcas: el Inicio de un
 * equipo de cliente pide las del equipo. Lo lee el bot del estudio: necesita el permiso channels:history
 * (si la conexión es de antes, un admin la vuelve a conectar en Ajustes → Slack). No escribe nada.
 */
export async function GET(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  const db = createSupabaseServer();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Iniciá sesión con tu cuenta del estudio" }, { status: 401 });

  const slack: Slack | null = await Slack.desde(db).catch(() => null);
  if (!slack) return NextResponse.json({ conectado: false } satisfies RespuestaSlack);

  const pedidas = (request.nextUrl.searchParams.get("marcas") ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter((x) => /^[0-9a-f-]{36}$/i.test(x))
    .slice(0, MAX_CANALES);

  const { data: yo } = await db.rpc("board_yo");
  const equipoId = (yo as { equipo_id: string | null } | null)?.equipo_id ?? null;
  if (!equipoId && !pedidas.length) return NextResponse.json({ conectado: true, vinculado: false, mensajes: [] } satisfies RespuestaSlack);

  const [{ data: designaciones }, { data: personas }] = await Promise.all([
    pedidas.length || !equipoId ? Promise.resolve({ data: [] as { brand_id: string }[] }) : db.from("marca_equipo").select("brand_id").eq("persona_id", equipoId),
    db.from("slack_personas").select("persona_id, slack_id, slack_nombre"),
  ]);
  const marcas = pedidas.length ? pedidas : [...new Set((designaciones ?? []).map((d: { brand_id: string }) => d.brand_id))];
  const gente = (personas ?? []) as { persona_id: string; slack_id: string; slack_nombre: string | null }[];
  const miSlack = gente.find((p) => p.persona_id === equipoId)?.slack_id ?? null;
  if (!marcas.length) return NextResponse.json({ conectado: true, vinculado: Boolean(miSlack), mensajes: [] } satisfies RespuestaSlack);

  const { data: canales } = await db.from("slack_canales").select("brand_id, canal_id, canal_nombre").in("brand_id", marcas).limit(MAX_CANALES);
  const nombres = new Map(gente.map((p) => [p.slack_id, p.slack_nombre ?? "Alguien"]));
  const dominio = slack.datos.dominio;

  type Crudo = { ts: string; user?: string; bot_id?: string; username?: string; subtype?: string; text?: string; bot_profile?: { name?: string } };
  // Los <@U123> y <#C123|canal> de Slack, en texto que se lee.
  const legible = (t: string) =>
    t
      .replace(/<@([UW][A-Z0-9]+)>/g, (_, id: string) => `@${nombres.get(id) ?? "alguien"}`)
      .replace(/<#[CG][A-Z0-9]+\|([^>]+)>/g, "#$1")
      .replace(/<(https?:[^|>]+)\|([^>]+)>/g, "$2")
      .replace(/<(https?:[^>]+)>/g, "$1")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");

  const mensajes: MensajeSlack[] = [];
  try {
    const porCanal = await Promise.all(
      (canales ?? []).map(async (c: { brand_id: string; canal_id: string; canal_nombre: string }) => {
        try {
          const r = await slack.api<{ messages: Crudo[] }>("conversations.history", { channel: c.canal_id, limit: POR_CANAL * 2 });
          return r.messages
            .filter((m) => !m.subtype || m.subtype === "bot_message" || m.subtype === "thread_broadcast")
            .slice(0, POR_CANAL)
            .map<MensajeSlack>((m) => ({
              canal_id: c.canal_id,
              canal: c.canal_nombre,
              brand_id: c.brand_id,
              ts: m.ts,
              autor: (m.user && nombres.get(m.user)) || m.bot_profile?.name || m.username || "Alguien",
              texto: legible(m.text ?? "").slice(0, 400),
              mencion: Boolean(miSlack && (m.text ?? "").includes(`<@${miSlack}>`)),
              link: dominio ? `https://${dominio}.slack.com/archives/${c.canal_id}/p${m.ts.replace(".", "")}` : null,
            }));
        } catch (e) {
          // Sin permiso para leer: lo arregla un admin reconectando. Un canal donde no está el bot, se saltea.
          if (e instanceof SlackError && e.codigo === "missing_scope") throw e;
          return [];
        }
      })
    );
    for (const lista of porCanal) mensajes.push(...lista);
  } catch (e) {
    if (e instanceof SlackError && e.codigo === "missing_scope") return NextResponse.json({ conectado: true, sinPermiso: true } satisfies RespuestaSlack);
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }

  mensajes.sort((a, b) => Number(b.ts) - Number(a.ts));
  return NextResponse.json({ conectado: true, vinculado: Boolean(miSlack), mensajes: mensajes.slice(0, 30) } satisfies RespuestaSlack);
}

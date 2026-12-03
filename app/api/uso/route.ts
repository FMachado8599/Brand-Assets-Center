import { NextResponse } from "next/server";
import { desdeOficina } from "@/lib/downloads/oficina.server";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";
import { limpiarEvento, silencioso, type FilaUso } from "@/lib/uso/uso.server";

export const dynamic = "force-dynamic";

/**
 * Anota lo que alguien copió o bajó en una herramienta (Ajustes → Uso). Lo manda lib/uso/registrar.ts,
 * de a tandas: { eventos: [...] }. Quién es lo pone la base con la sesión; si fue desde la oficina, lo
 * decide acá comparando la IP en el momento (no se guarda). Si algo falla no se avisa: lo que se copió
 * ya se copió y el registro no puede molestar.
 */
const MAX_EVENTOS = 50;

export async function POST(req: Request) {
  if (!hasSupabaseEnv) return faltaSupabase();
  const body = (await req.json().catch(() => null)) as { eventos?: unknown } | null;
  const crudos = Array.isArray(body?.eventos) ? body.eventos.slice(0, MAX_EVENTOS) : [];
  if (!crudos.length) return NextResponse.json({ error: "Nada para anotar" }, { status: 400 });

  const oficina = await desdeOficina(req).catch(() => null);
  const filas = crudos.map((e) => limpiarEvento(e, oficina)).filter((f): f is FilaUso => f !== null);
  if (!filas.length) return NextResponse.json({ error: "Nada para anotar" }, { status: 400 });

  const { error } = await createSupabaseServer().from("uso_eventos").insert(filas);
  if (error && !silencioso(error.code)) console.error("[uso]", error.message);
  return new NextResponse(null, { status: 204 });
}

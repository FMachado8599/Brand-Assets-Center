"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { hasSupabase, supabase } from "@/lib/supabase";

/**
 * Los avisos al instante de la base (supabase/migracion-tiempo-real.sql). La base avisa por un canal
 * privado que pasó algo y la app vuelve a leer con sus permisos de siempre: el aviso no trae datos.
 *
 *   board            → cambió alguna tarea del Board (un aviso por cambio, aunque toque muchas cards).
 *   notif:<persona>  → te llegó una notificación ("nueva") o se marcó leída en otra pestaña ("leida").
 *
 * Varias partes de la app pueden escuchar el mismo canal: se abre uno solo y se cierra con el último.
 * `alVolver` corre cuando el canal se reconecta (se cortó la conexión, la compu se durmió): lo que
 * pasó mientras tanto no llegó, así que conviene volver a leer.
 */
type Oyente = { eventos: string[] | null; cb: (evento: string, payload: Record<string, unknown>) => void; alVolver?: () => void };
type Canal = { canal: RealtimeChannel | null; oyentes: Set<Oyente>; conectado: boolean; yaConecto: boolean; cerrado: boolean };

const canales = new Map<string, Canal>();

async function abrir(topic: string, c: Canal) {
  // El canal es privado: Realtime tiene que tener la sesión antes de entrar (si no, entra como anónimo
  // y la política lo rechaza). supabase-js la pasa sola al iniciar, pero puede llegar después de esto.
  const { data } = await supabase.auth.getSession();
  if (c.cerrado) return;
  if (!data.session) return;
  await supabase.realtime.setAuth(data.session.access_token);
  if (c.cerrado) return;

  c.canal = supabase
    .channel(topic, { config: { private: true } })
    .on("broadcast", { event: "*" }, (msg) => {
      const evento = String(msg.event ?? "");
      const payload = (msg.payload ?? {}) as Record<string, unknown>;
      c.oyentes.forEach((o) => {
        if (!o.eventos || o.eventos.includes(evento)) o.cb(evento, payload);
      });
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        if (c.yaConecto && !c.conectado) c.oyentes.forEach((o) => o.alVolver?.());
        c.conectado = true;
        c.yaConecto = true;
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        // supabase-js reintenta solo; al volver se avisa con alVolver.
        c.conectado = false;
      }
    });
}

export function escuchar(topic: string, oyente: Oyente): () => void {
  if (!hasSupabase || typeof window === "undefined") return () => {};
  let c = canales.get(topic);
  if (!c) {
    c = { canal: null, oyentes: new Set(), conectado: false, yaConecto: false, cerrado: false };
    canales.set(topic, c);
    abrir(topic, c).catch((e) => console.warn(`Tiempo real (${topic}):`, e));
  }
  c.oyentes.add(oyente);
  const actual = c;
  return () => {
    actual.oyentes.delete(oyente);
    if (actual.oyentes.size) return;
    actual.cerrado = true;
    canales.delete(topic);
    if (actual.canal) supabase.removeChannel(actual.canal);
  };
}

/** Junta una ráfaga de avisos en una sola llamada (ej: la sincronización mueve 200 cards). */
export function juntar(fn: () => void, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const llamar = () => {
    clearTimeout(timer);
    timer = setTimeout(fn, ms);
  };
  llamar.cancelar = () => clearTimeout(timer);
  return llamar;
}

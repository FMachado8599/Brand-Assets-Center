import { useEffect, useSyncExternalStore } from "react";
import type { MensajeResumen } from "@/lib/correo/types";

/**
 * Lo que la campanita muestra además de los avisos (Basecamp y la app): los mails de tu casilla y lo
 * último de los canales de Slack de tus marcas. Se pide al abrir la campanita, como mucho una vez por
 * minuto, y solo se muestra si la herramienta está conectada.
 */

export type MensajeSlack = {
  canal_id: string;
  canal: string;
  brand_id: string;
  ts: string;
  autor: string;
  texto: string;
  /** Te nombran (<@tu-id>). */
  mencion: boolean;
  link: string | null;
};

export type RespuestaSlack =
  | { conectado: false }
  | { conectado: true; sinPermiso: true }
  | { conectado: true; sinPermiso?: false; vinculado: boolean; mensajes: MensajeSlack[] };

/** nada: no se pidió · sin: la herramienta no está conectada (no se muestra) · error: está, pero no contestó. */
export type Fuente<T> = { estado: "nada" | "cargando" | "listo" | "sin" | "error"; datos: T | null; cuando: number; error?: string };

type Estado = {
  de: string | null;
  correo: Fuente<MensajeResumen[]>;
  slack: Fuente<Exclude<RespuestaSlack, { conectado: false }>>;
};

const NADA = { estado: "nada" as const, datos: null, cuando: 0 };
const VACIO: Estado = { de: null, correo: NADA, slack: NADA };
let estado: Estado = VACIO;
const oyentes = new Set<() => void>();
const FRESCO = 60_000;
/** Cuántos mails de Recibidos se ven en la campanita. */
export const MAILS_EN_CAMPANITA = 15;

function cambiar(e: Partial<Estado>) {
  estado = { ...estado, ...e };
  oyentes.forEach((f) => f());
}

const viejo = (f: Fuente<unknown>) => f.estado !== "cargando" && f.estado !== "sin" && Date.now() - f.cuando > FRESCO;

async function pedirCorreo(de: string) {
  cambiar({ correo: { ...estado.correo, estado: estado.correo.datos ? "listo" : "cargando" } });
  try {
    const r = await fetch("/api/correo/mensajes?carpeta=INBOX&pagina=0", { cache: "no-store" });
    if (estado.de !== de) return;
    if (r.status === 401 || r.status === 403 || r.status === 409 || r.status === 503) {
      cambiar({ correo: { estado: "sin", datos: null, cuando: Date.now() } });
      return;
    }
    const j = (await r.json().catch(() => ({}))) as { mensajes?: MensajeResumen[]; error?: string };
    if (!r.ok || !j.mensajes) throw new Error(j.error ?? "No se pudo leer el correo");
    cambiar({ correo: { estado: "listo", datos: j.mensajes.slice(0, MAILS_EN_CAMPANITA), cuando: Date.now() } });
  } catch (e) {
    if (estado.de === de) cambiar({ correo: { ...estado.correo, estado: "error", cuando: Date.now(), error: (e as Error).message } });
  }
}

async function pedirSlack(de: string) {
  cambiar({ slack: { ...estado.slack, estado: estado.slack.datos ? "listo" : "cargando" } });
  try {
    const r = await fetch("/api/notificaciones/slack", { cache: "no-store" });
    if (estado.de !== de) return;
    const j = (await r.json().catch(() => ({}))) as RespuestaSlack & { error?: string };
    if (r.status === 401 || r.status === 503 || ("conectado" in j && !j.conectado)) {
      cambiar({ slack: { estado: "sin", datos: null, cuando: Date.now() } });
      return;
    }
    if (!r.ok || !("conectado" in j)) throw new Error(j.error ?? "No se pudo leer Slack");
    cambiar({ slack: { estado: "listo", datos: j as Exclude<RespuestaSlack, { conectado: false }>, cuando: Date.now() } });
  } catch (e) {
    if (estado.de === de) cambiar({ slack: { ...estado.slack, estado: "error", cuando: Date.now(), error: (e as Error).message } });
  }
}

/** Pide lo que haga falta (lo que no se sabe o tiene más de un minuto). */
export function refrescarFuentes(de: string | null | undefined, forzar = false) {
  if (!de) return;
  if (estado.de !== de) cambiar({ ...VACIO, de });
  if (forzar || viejo(estado.correo)) void pedirCorreo(de);
  if (forzar || viejo(estado.slack)) void pedirSlack(de);
}

const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};

/** El correo y Slack para la campanita. `activo`: la campanita está abierta (ahí se piden). */
export function useFuentes(de: string | null | undefined, activo: boolean) {
  const e = useSyncExternalStore(suscribir, () => estado, () => VACIO);
  useEffect(() => {
    if (activo) refrescarFuentes(de);
  }, [activo, de]);
  return e.de === de ? e : VACIO;
}

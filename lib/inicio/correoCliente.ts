"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { MailDeCliente, MensajeResumen } from "@/lib/correo/types";

/**
 * Los mails del Inicio de un equipo de cliente, de tu casilla: los del cliente (buscados con las
 * direcciones y dominios de su ficha, como en la ficha misma) o toda la bandeja. Se piden una vez por
 * minuto como mucho y los comparten el resumen del día y "Con el cliente".
 */

export type MailInicio = MensajeResumen & { carpeta: string; enviado: boolean };

/** sin: no hay casilla conectada · sinDirecciones: la ficha no tiene a quién buscar. */
export type EstadoMails = { estado: "nada" | "cargando" | "listo" | "sin" | "sinDirecciones" | "error"; mails: MailInicio[]; error?: string; cuando: number };

const NADA: EstadoMails = { estado: "nada", mails: [], cuando: 0 };
const FRESCO = 60_000;
const MAX_MARCAS = 4;
const estados = new Map<string, EstadoMails>();
const oyentes = new Set<() => void>();

const poner = (clave: string, e: EstadoMails) => {
  estados.set(clave, e);
  oyentes.forEach((f) => f());
};

const sinCasilla = (status: number) => status === 401 || status === 403 || status === 409 || status === 503;

async function pedir(clave: string, brandIds: string[] | null) {
  const antes = estados.get(clave) ?? NADA;
  poner(clave, { ...antes, estado: antes.mails.length ? antes.estado : "cargando" });
  try {
    if (!brandIds) {
      const r = await fetch("/api/correo/mensajes?carpeta=INBOX&pagina=0", { cache: "no-store" });
      if (sinCasilla(r.status)) return poner(clave, { estado: "sin", mails: [], cuando: Date.now() });
      const j = (await r.json().catch(() => ({}))) as { mensajes?: MensajeResumen[]; error?: string };
      if (!r.ok || !j.mensajes) throw new Error(j.error ?? "No se pudo leer el correo");
      return poner(clave, { estado: "listo", mails: j.mensajes.map((m) => ({ ...m, carpeta: "INBOX", enviado: false })), cuando: Date.now() });
    }
    const respuestas = await Promise.all(
      brandIds.slice(0, MAX_MARCAS).map(async (id) => {
        const r = await fetch(`/api/correo/cliente?brand=${encodeURIComponent(id)}`, { cache: "no-store" });
        const j = (await r.json().catch(() => ({}))) as { mails?: MailDeCliente[]; sinDirecciones?: boolean; error?: string };
        return { status: r.status, ok: r.ok, ...j };
      })
    );
    if (respuestas.some((r) => sinCasilla(r.status))) return poner(clave, { estado: "sin", mails: [], cuando: Date.now() });
    const fallo = respuestas.find((r) => !r.ok);
    if (fallo) throw new Error(fallo.error ?? "No se pudo leer el correo");
    if (respuestas.every((r) => r.sinDirecciones)) return poner(clave, { estado: "sinDirecciones", mails: [], cuando: Date.now() });
    const vistos = new Set<string>();
    const mails = respuestas
      .flatMap((r) => r.mails ?? [])
      .filter((m) => {
        const k = `${m.carpeta}:${m.uid}`;
        if (vistos.has(k)) return false;
        vistos.add(k);
        return true;
      })
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
    poner(clave, { estado: "listo", mails, cuando: Date.now() });
  } catch (e) {
    poner(clave, { ...(estados.get(clave) ?? NADA), estado: "error", error: (e as Error).message, cuando: Date.now() });
  }
}

const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};

/** Los mails del cliente (brandIds) o, con null, los de toda la bandeja. `activo`: si no, no se piden. */
export function useMailsInicio(brandIds: string[] | null, activo = true): EstadoMails {
  const clave = brandIds ? [...brandIds].sort().join(",") : "bandeja";
  const e = useSyncExternalStore(
    suscribir,
    () => estados.get(clave) ?? NADA,
    () => NADA
  );
  useEffect(() => {
    if (!activo || (brandIds && !brandIds.length)) return;
    const actual = estados.get(clave) ?? NADA;
    if (actual.estado === "cargando" || actual.estado === "sin") return;
    if (Date.now() - actual.cuando < FRESCO && actual.estado !== "nada") return;
    pedir(clave, brandIds);
    // brandIds entra por la clave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, activo]);
  return e;
}

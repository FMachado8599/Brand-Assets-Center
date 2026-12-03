import type { SupabaseClient } from "@supabase/supabase-js";
import { herramientaDe } from "@/lib/modules";
import { esTipoUso, type EventoUso } from "./catalogo";

/** Una fila de uso_eventos (supabase/migracion-uso.sql), sin quién (lo pone la base) ni cuándo. */
export type FilaUso = {
  herramienta: string;
  accion: "visita" | "copia" | "descarga";
  tipo: string | null;
  formato: string | null;
  cantidad: number;
  item: string | null;
  ruta: string;
  desde: string | null;
  desde_oficina: boolean | null;
};

const FORMATO = /^[a-z0-9]{1,12}$/;

/** Una ruta de la app ("/clientes/123"), sin la query; null si no es una. */
export function rutaDe(v: unknown) {
  if (typeof v !== "string" || !v.startsWith("/") || v.startsWith("//")) return null;
  return v.split(/[?#]/)[0].slice(0, 200);
}

/** Lo que llega del navegador (lib/uso/registrar.ts), limpio; null si no sirve. */
export function limpiarEvento(raw: unknown, desdeOficina: boolean | null): FilaUso | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown> & Partial<EventoUso>;
  const ruta = rutaDe(r.ruta);
  const herramienta = ruta && herramientaDe(ruta);
  if (!herramienta || (r.accion !== "copia" && r.accion !== "descarga") || !esTipoUso(r.tipo)) return null;
  const cantidad = typeof r.cantidad === "number" && Number.isInteger(r.cantidad) ? Math.min(Math.max(r.cantidad, 1), 10000) : 1;
  const formato = typeof r.formato === "string" && FORMATO.test(r.formato) ? r.formato : null;
  const item = typeof r.item === "string" && r.item.trim() ? r.item.trim().slice(0, 200) : null;
  return { herramienta, accion: r.accion, tipo: r.tipo, formato, cantidad, item, ruta: ruta!, desde: null, desde_oficina: desdeOficina };
}

/**
 * La visita a una página, si cuenta: con sesión, de una herramienta y sin ser una recarga. `desde` es
 * la página de la que venía (null: de afuera). Si algo falla no se avisa: la página ya se abrió.
 */
export async function anotarVisita(
  supabase: SupabaseClient,
  { ruta, desde, desdeOficina }: { ruta: string; desde: string | null; desdeOficina: () => Promise<boolean | null> }
) {
  const herramienta = herramientaDe(ruta);
  if (!herramienta) return;
  const fila: FilaUso = {
    herramienta,
    accion: "visita",
    tipo: null,
    formato: null,
    cantidad: 1,
    item: null,
    ruta,
    desde: desde ? (herramientaDe(desde) ?? "otra") : "afuera",
    desde_oficina: await desdeOficina().catch(() => null),
  };
  const { error } = await supabase.from("uso_eventos").insert(fila);
  if (error && !silencioso(error.code)) console.error("[uso] no se pudo anotar la visita:", error.message);
}

/**
 * Errores que no hace falta loguear: falta correr la migración (42P01, PGRST205) o la cuenta no tiene
 * acceso a las herramientas (42501: la base no la deja anotar).
 */
export const silencioso = (code: string | undefined) => code === "42P01" || code === "PGRST205" || code === "42501";

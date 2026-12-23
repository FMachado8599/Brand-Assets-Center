import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { ReconectarError } from "@/lib/integraciones/reconectar";

/** Lo compartido por las rutas de /api/magnific/space. */

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const SIN_CONEXION = () =>
  NextResponse.json({ error: "Magnific todavía no está conectado", sinConexion: true }, { status: 409 });

export function errorDeSpace(paso: string, e: unknown) {
  console.error(`[magnific/space] ${paso}:`, e);
  const reconectar = e instanceof ReconectarError;
  return NextResponse.json({ error: (e as Error).message || "Algo falló", ...(reconectar ? { sinConexion: true } : {}) }, { status: reconectar ? 409 : 502 });
}

/* Las tablas de supabase/migracion-magnific.sql. */

export type ConfigMagnific = { carpeta_id: string | null; nodos: string[] };
export type PresentacionMagnific = ConfigMagnific & { space_id: string | null; url: string | null };
type PiezaPasada = { pieza_id: string; nodo_id: string; fecha: string };

export function explicar(error: PostgrestError): Error {
  const falta = error.code === "PGRST205" || error.code === "42P01";
  return new Error(falta ? "Falta correr supabase/migracion-magnific.sql en Supabase" : error.message);
}

/** La carpeta y la plantilla que se eligieron para la marca. */
export async function deMarca(db: SupabaseClient, marca: string): Promise<ConfigMagnific | null> {
  const { data, error } = await db.from("marca_magnific").select("carpeta_id, nodos").eq("brand_id", marca).maybeSingle<ConfigMagnific>();
  if (error) throw explicar(error);
  return data;
}

/** Lo propio de la presentación: su Space, si ya se creó, y su carpeta y plantilla. */
export async function dePresentacion(db: SupabaseClient, plani: string): Promise<PresentacionMagnific | null> {
  const { data, error } = await db
    .from("presentacion_magnific")
    .select("carpeta_id, nodos, space_id, url")
    .eq("presentacion_id", plani)
    .maybeSingle<PresentacionMagnific>();
  if (error) throw explicar(error);
  return data;
}

/** Las piezas que se pasaron a ese Space, con el primer nodo de cada una y el día con el que se pasaron. */
export async function piezasPasadas(db: SupabaseClient, space: string): Promise<PiezaPasada[]> {
  const { data, error } = await db.from("presentacion_magnific_piezas").select("pieza_id, nodo_id, fecha").eq("space_id", space);
  if (error) throw explicar(error);
  return data;
}

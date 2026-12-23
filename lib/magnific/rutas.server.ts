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

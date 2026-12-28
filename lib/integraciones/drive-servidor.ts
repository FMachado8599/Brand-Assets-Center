import { decrypt } from "./crypto";
import { Drive } from "./google";
import { llaveServidor } from "./llave-servidor";
import { createSupabaseAnon } from "@/lib/supabase-server";

type Fila = { cuenta_id: string | null; access_token: string; refresh_token: string | null; expira: string | null; datos: Record<string, unknown> | null };

/**
 * El Drive del estudio sin la sesión de nadie: para los pedidos que llegan de afuera (la página del
 * cliente, las imágenes que baja Google Slides). El servidor pide la conexión con su propia llave
 * (servidor_llaves, migracion-presentaciones-cliente.sql); las credenciales nunca salen de acá.
 * null si un admin todavía no volvió a conectar el Drive desde que existe la llave.
 */
export async function driveDelServidor() {
  const db = createSupabaseAnon();
  const { data, error } = await db.rpc("drive_conexion_servidor", { p_llave: llaveServidor("drive") });
  if (error) throw new Error(error.message);
  const fila = data as Fila | null;
  if (!fila) return null;
  return new Drive(db, {
    proveedor: "google",
    cuenta_id: fila.cuenta_id,
    cuenta_nombre: null,
    conectada_por: null,
    accessToken: decrypt(fila.access_token),
    refreshToken: fila.refresh_token ? decrypt(fila.refresh_token) : null,
    expira: fila.expira ? new Date(fila.expira) : null,
    datos: fila.datos ?? {},
    conectada: "",
  });
}

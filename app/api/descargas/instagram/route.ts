import { NextResponse, type NextRequest } from "next/server";
import { studioSession } from "@/lib/access";
import { DownloadError } from "@/lib/downloads/http.server";
import { cuentaPublica, probarSesion } from "@/lib/downloads/instagram-cuenta.server";
import { hasSecret } from "@/lib/integraciones/crypto";
import { borrarConexion, esAdminApp, guardarConexion, leerPublicas } from "@/lib/integraciones/store";
import { createSupabaseServer, faltaSupabase, hasSupabaseEnv } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";
// La sesión se prueba (desde la PC de la oficina, con node:crypto para la cookie csrftoken) antes de guardarla.
export const runtime = "nodejs";

const SIN_MIGRACION = "Falta correr supabase/migracion-instagram.sql en Supabase";

/** La cuenta de Instagram del estudio, si hay una (sin la cookie): la ve todo el estudio. */
export async function GET() {
  if (!hasSupabaseEnv) return faltaSupabase();
  try {
    const db = createSupabaseServer();
    const [conexiones, admin] = await Promise.all([leerPublicas(db), esAdminApp(db)]);
    const c = conexiones.find((x) => x.proveedor === "instagram");
    return NextResponse.json({ listo: hasSecret(), admin, cuenta: c ? cuentaPublica(c) : null });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

/** Conectar (o cambiar) la cuenta: se prueba la sesión contra Instagram y, si anda, se guarda cifrada. Solo admins. */
export async function POST(request: NextRequest) {
  if (!hasSupabaseEnv) return faltaSupabase();
  if (!hasSecret()) return NextResponse.json({ error: "Falta INTEGRACIONES_SECRET en las variables del servidor" }, { status: 500 });
  const { sesion } = (await request.json().catch(() => ({}))) as { sesion?: unknown };
  if (typeof sesion !== "string" || !sesion.trim()) return NextResponse.json({ error: "Pegá la cookie sessionid de la cuenta" }, { status: 400 });

  const db = createSupabaseServer();
  try {
    if (!(await esAdminApp(db))) return NextResponse.json({ error: "Solo un admin de la app puede conectar la cuenta de Instagram" }, { status: 403 });
    const probada = await probarSesion(sesion);
    const session = await studioSession(db);
    await guardarConexion(db, {
      proveedor: "instagram",
      cuenta_id: probada.sesion.userId,
      cuenta_nombre: probada.usuario,
      conectada_por: session?.name ?? session?.email ?? null,
      accessToken: probada.sesion.sessionid,
      datos: probada.usuario ? {} : { sin_confirmar: true },
    });
    return NextResponse.json({ ok: true, usuario: probada.usuario, aviso: probada.aviso ?? null });
  } catch (e) {
    if (e instanceof DownloadError) return NextResponse.json({ error: e.message }, { status: e.status });
    const message = (e as Error).message;
    // Sin la migración, la base no acepta "instagram" como conexión.
    const sinMigracion = /integraciones_proveedor/i.test(message);
    return NextResponse.json({ error: sinMigracion ? SIN_MIGRACION : message }, { status: sinMigracion ? 503 : 500 });
  }
}

/** Desconectar: se borra la cookie guardada. Solo admins. */
export async function DELETE() {
  if (!hasSupabaseEnv) return faltaSupabase();
  try {
    const db = createSupabaseServer();
    if (!(await esAdminApp(db))) return NextResponse.json({ error: "Solo un admin de la app puede desconectar la cuenta de Instagram" }, { status: 403 });
    await borrarConexion(db, "instagram");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

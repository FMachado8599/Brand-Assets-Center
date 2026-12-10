import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { desdeOficina } from "@/lib/downloads/oficina.server";
import { createSupabaseServer, hasSupabaseEnv } from "@/lib/supabase-server";
import { NAVEGACIONES, type Navegacion } from "@/lib/uso/catalogo";
import { anotarEntrada, anotarVisita, rutaDe, type Entrada } from "@/lib/uso/uso.server";

export const dynamic = "force-dynamic";

/**
 * Registro de visitas: una fila por página vista, en la tabla visits.
 *
 *  - Con sesión: se guarda el usuario (lo saca el servidor de la cookie de sesión).
 *  - Invitado: se guarda un id anónimo (cookie "vid", un año), para contar
 *    personas distintas sin saber quiénes son.
 *
 * No se guarda la IP. Los resúmenes están en las vistas visitas_por_dia y
 * visitas_por_usuario (ver supabase/migracion-usuarios.sql).
 *
 * Además, con sesión, la visita a una herramienta va al registro de uso (Ajustes → Uso): ahí no cuentan
 * las recargas. `navegacion` dice cómo se llegó (entrada, app, historial o recarga) y `desde`, de qué
 * página de la app venía.
 *
 * Y con sesión se anota la entrada del día (tabla entradas): la respuesta dice si es la primera vez en
 * el día que la persona entra, recién logueada o con la sesión abierta de antes. Con eso el panel de
 * Novedades se abre con lo que no vio (components/shell/Novedades.tsx). `entrada: null` es que no se
 * pudo saber (falta la migración).
 */
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|vercel-screenshot/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Del referrer solo interesa de qué sitio venían, no la URL completa. */
function referrerHost(value: unknown, ownHost: string | null) {
  if (typeof value !== "string" || !value) return null;
  try {
    const host = new URL(value).host;
    return host && host !== ownHost ? host.slice(0, 120) : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const path = typeof body?.path === "string" && body.path.startsWith("/") ? body.path.slice(0, 200) : null;
  if (!path) return NextResponse.json({ error: "path inválido" }, { status: 400 });

  const userAgent = req.headers.get("user-agent") ?? "";
  if (!hasSupabaseEnv || BOT.test(userAgent)) return new NextResponse(null, { status: 204 });

  let visitor = cookies().get("vid")?.value;
  const newVisitor = !visitor || !UUID.test(visitor);
  if (newVisitor) visitor = crypto.randomUUID();

  let conSesion = false;
  let entrada: Entrada | null = null;
  try {
    const supabase = createSupabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    conSesion = Boolean(user);
    const [{ error }, anotada] = await Promise.all([
      supabase.from("visits").insert({
        path,
        referrer: referrerHost(body?.referrer, new URL(req.url).host),
        user_id: user?.id ?? null,
        visitor_id: visitor,
        user_agent: userAgent.slice(0, 300) || null,
        country: req.headers.get("x-vercel-ip-country"),
      }),
      user ? anotarEntrada(supabase) : null,
    ]);
    if (error) console.error("[visitas] no se pudo registrar:", error.message);
    entrada = anotada;

    const navegacion = NAVEGACIONES.includes(body?.navegacion) ? (body.navegacion as Navegacion) : null;
    // Sin navegación (una pestaña con la versión anterior de la app) no se sabe si fue una recarga: no se anota.
    if (user && navegacion && navegacion !== "recarga") {
      await anotarVisita(supabase, { ruta: path, desde: rutaDe(body?.desde), desdeOficina: () => desdeOficina(req) });
    }
  } catch (e) {
    // Una visita sin registrar no puede romper la página.
    console.error("[visitas]", e instanceof Error ? e.message : e);
  }

  // Con sesión, el navegador se entera de si es su primera entrada del día; sin sesión no hay nada que decir.
  const res = conSesion ? NextResponse.json({ entrada }) : new NextResponse(null, { status: 204 });
  if (newVisitor) {
    res.cookies.set("vid", visitor!, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }
  return res;
}

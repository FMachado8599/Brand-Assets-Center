"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AtSign,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Loader2,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
} from "lucide-react";
import { ClientMark } from "@/components/clients/ClientMark";
import { TONO, etapaDe, tonoDe } from "@/lib/board/flujo";
import { inkOn } from "@/lib/clients/color";
import { useMailsInicio } from "@/lib/inicio/correoCliente";
import { cuentasRegresivas, hoyISO } from "@/lib/inicio/fechas";
import { colorPrincipal } from "@/lib/inicio/marcas";
import { proximaVez } from "@/lib/inicio/repo";
import { fechaLarga, saludoDe } from "@/lib/inicio/saludo";
import { fechaCorta } from "@/lib/perfil";
import { STUDIO } from "@/lib/site";
import { cn } from "@/lib/utils";
import { PestanasMarca, SelectorEquipo } from "./Cliente";
import { Confeti } from "./Confeti";
import { BarraRapida } from "./Rapido";
import { abrirGrupo } from "./TuDia";
import { primerNombre, useAjustesInicio } from "./piezas";
import type { Equipos, VistaCliente } from "./useCliente";
import type { DatosInicio } from "./useInicio";

/**
 * Arriba de todo: el saludo (cambia con la hora y el día), la fecha, el clima de Montevideo y las
 * cuentas regresivas. Lo tiñe el color de la marca en foco; los viernes después de las 17 se pone
 * amarillo. Abajo, la barra rápida (pegar un link, un HEX o soltar un archivo) y el resumen del día.
 * En el Inicio de un equipo de cliente (`eq.vista`) lo tiñe el color del cliente, arriba se elige el
 * equipo, abajo del saludo van las pestañas de sus marcas y el resumen mira al cliente y al equipo.
 */
export function Encabezado({ d, acciones, eq }: { d: DatosInicio; acciones: (viernes: boolean) => ReactNode; eq?: Equipos }) {
  const { ajustes } = useAjustesInicio();
  // La hora es la del navegador: se arma después de montar (el servidor no la sabe).
  const [ahora, setAhora] = useState<Date | null>(null);
  useEffect(() => {
    setAhora(new Date());
    const id = window.setInterval(() => setAhora(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const nombre = primerNombre(d.nombre);
  const saludo = ahora ? saludoDe(nombre || null, ahora, { cumple: d.cumpleHoy }) : null;
  const viernes = Boolean(saludo?.viernes);
  const cuentas = useMemo(() => (ahora ? cuentasRegresivas(ahora, ajustes.vacaciones) : []), [ahora, ajustes.vacaciones]);
  const v = eq?.vista ?? null;
  const foco = v ? v.principal : (d.foco?.marca.brand ?? null);
  const tinte = foco ? colorPrincipal(foco) : null;

  return (
    <header
      className={cn(
        "relative isolate overflow-hidden rounded-[1.75rem] px-5 pb-5 pt-6 sm:px-8 sm:pb-7 sm:pt-8",
        viernes ? "bg-primary text-ink" : "grain bg-ink text-cream dark:ring-1 dark:ring-cream/10"
      )}
    >
      {/* El color de la marca en foco, como una luz desde la esquina. */}
      {!viernes && tinte && (
        <div
          aria-hidden
          className="pointer-events-none absolute -right-[18%] -top-[60%] -z-10 h-[150%] w-[75%] rounded-full opacity-60 blur-3xl transition-colors duration-700"
          style={{ background: `radial-gradient(closest-side, ${tinte}, transparent)` }}
        />
      )}
      {d.cumpleHoy && <Confeti />}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {eq ? (
          <SelectorEquipo eq={eq} viernes={viernes} />
        ) : (
          <p className={cn("site-label", viernes ? "text-ink/60" : "text-cream/55")}>
            {STUDIO} <span className={viernes ? "text-ink" : "text-primary"}>\</span> {viernes ? "Modo viernes" : "Herramientas"}
          </p>
        )}
        <div className="flex items-center gap-2">
          <span className={cn("site-label h-[11px]", viernes ? "text-ink/60" : "text-cream/55")}>{ahora ? fechaLarga(ahora) : ""}</span>
          <Clima viernes={viernes} />
        </div>
      </div>

      <h1 className="mt-6 max-w-4xl text-balance font-display text-[clamp(2.5rem,6.5vw,5.25rem)] leading-[0.92] tracking-[-0.02em]">
        {saludo ? (
          <span className="duration-700 animate-in fade-in-0">
            {saludo.titulo} <em className={viernes ? "text-ink/45" : "text-cream/45"}>{v && !d.cumpleHoy ? `Hoy, ${v.hub.nombre}.` : saludo.bajada}</em>
          </span>
        ) : (
          <span className="opacity-0">Hola.</span>
        )}
      </h1>

      {/* La marca en foco y las cuentas regresivas. */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {!v && d.foco && (
          <a
            href="#marcas"
            className="inline-flex h-9 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[13px] font-medium transition-transform hover:scale-[1.02]"
            style={{ background: tinte ?? undefined, color: tinte ? inkOn(tinte) : undefined }}
          >
            <ClientMark brand={d.foco.marca.brand} className="h-7 w-7 rounded-full text-[9px]" pad="p-[16%]" />
            <span>
              <span className="opacity-70">En foco:</span> {d.foco.marca.brand.name}
            </span>
          </a>
        )}
        {d.urgentes.length > 0 && (
          <a
            href="#dia"
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium",
              viernes ? "bg-ink/10" : "bg-cream/10 text-cream/85 hover:bg-cream/15"
            )}
          >
            🔥 {d.urgentes.length} {d.urgentes.length === 1 ? "tarea vence" : "tareas vencen"} ya
          </a>
        )}
        {cuentas.map((c) => (
          <span
            key={c.id}
            className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px]", viernes ? "bg-ink/10" : "bg-cream/10 text-cream/80")}
          >
            <span aria-hidden>{c.emoji}</span> {c.texto}
          </span>
        ))}
      </div>

      {v && <PestanasMarca v={v} viernes={viernes} />}

      <div className="mt-6 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <BarraRapida oscuro={!viernes} />
        <div className="flex flex-wrap items-center gap-2">{acciones(viernes)}</div>
      </div>

      <Resumen d={d} viernes={viernes} v={v} />
    </header>
  );
}

/* ───────────── Clima ───────────── */

type Clima = {
  temperatura: number;
  codigo: number;
  deDia: boolean;
  hoy: { max: number | null; min: number | null; lluvia: number | null; codigo: number | null };
};

/** El ícono y el nombre del tiempo según el código WMO de Open-Meteo. */
function tiempo(codigo: number, deDia: boolean) {
  if (codigo === 0) return { Icono: deDia ? Sun : Moon, texto: "Despejado" };
  if (codigo <= 2) return { Icono: deDia ? CloudSun : CloudMoon, texto: "Algo nublado" };
  if (codigo === 3) return { Icono: Cloud, texto: "Nublado" };
  if (codigo === 45 || codigo === 48) return { Icono: CloudFog, texto: "Niebla" };
  if (codigo >= 51 && codigo <= 57) return { Icono: CloudDrizzle, texto: "Llovizna" };
  if ((codigo >= 61 && codigo <= 67) || (codigo >= 80 && codigo <= 82)) return { Icono: CloudRain, texto: "Lluvia" };
  if ((codigo >= 71 && codigo <= 77) || codigo === 85 || codigo === 86) return { Icono: CloudSnow, texto: "Nieve" };
  if (codigo >= 95) return { Icono: CloudLightning, texto: "Tormenta" };
  return { Icono: Cloud, texto: "" };
}

/** Lo que conviene saber antes de salir. */
export function avisoDelClima(c: Clima) {
  if ((c.hoy.lluvia ?? 0) >= 50 || (c.codigo >= 61 && c.codigo <= 82) || c.codigo >= 95) return "Llevá paraguas ☔";
  if ((c.hoy.max ?? c.temperatura) >= 30) return "Hidratate 🥵";
  if ((c.hoy.min ?? c.temperatura) <= 6) return "Abrigate 🧣";
  return null;
}

function Clima({ viernes }: { viernes: boolean }) {
  const [c, setC] = useState<Clima | null>(null);
  useEffect(() => {
    fetch("/api/inicio/clima")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && typeof j.temperatura === "number" && setC(j))
      .catch(() => {});
  }, []);
  if (!c) return null;
  const { Icono, texto } = tiempo(c.codigo, c.deDia);
  const aviso = avisoDelClima(c);
  return (
    <span
      title={`${texto} en Montevideo${c.hoy.max != null ? ` · máx. ${Math.round(c.hoy.max)}° mín. ${Math.round(c.hoy.min ?? 0)}°` : ""}`}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-medium duration-500 animate-in fade-in-0",
        viernes ? "bg-ink/10" : "bg-cream/10 text-cream/85"
      )}
    >
      <Icono className="h-4 w-4" />
      {Math.round(c.temperatura)}°
      {aviso && <span className={cn("hidden sm:inline", viernes ? "text-ink/70" : "text-cream/60")}>· {aviso}</span>}
    </span>
  );
}

/* ───────────── Resumen del día ───────────── */

type MiTareaInicio = DatosInicio["misTareas"][number];
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const nombreDePersona = (p: { nombre: string; perfil?: { nombre_visible?: string | null } | null }) =>
  primerNombre(p.perfil?.nombre_visible || p.nombre);

/** Lo que se le pasa a la IA: lo mismo que ya muestra el resumen, en frases cortas. */
function hechosDe(d: DatosInicio, v: VistaCliente | null, mailsSinLeer: number) {
  const hechos: string[] = [];
  const nombreMarca = (id: string | null) => (id ? (d.marcaPorId.get(id)?.name ?? null) : null);
  if (v) {
    const ids = new Set(v.enVista.map((b) => b.id));
    const delEquipo = d.flujo.tareas.filter((t) => t.brand_id && ids.has(t.brand_id) && !t.completada && etapaDe(t) !== "finalizada" && !t.pausada);
    const vencidas = delEquipo.filter((t) => tonoDe(t) === "vencida").length;
    const enCliente = delEquipo.filter((t) => etapaDe(t) === "cliente").length;
    hechos.push(`Trabajás en el equipo de ${v.hub.nombre} (un cliente): ${v.enVista.map((b) => b.name).join(", ")}.`);
    hechos.push(`El equipo tiene ${delEquipo.length} tareas abiertas${vencidas ? `, ${vencidas} vencidas` : ""}${enCliente ? `, ${enCliente} esperando al cliente` : ""}.`);
    if (mailsSinLeer) hechos.push(`Tenés ${mailsSinLeer} ${mailsSinLeer === 1 ? "mail" : "mails"} del cliente sin leer.`);
  }
  for (const m of d.misTareas.slice(0, 8)) {
    const marca = nombreMarca(m.t.brand_id) ?? m.t.proyecto;
    const cuando = m.tono === "vencida" ? "vencida" : m.tono === "pronto" ? "vence hoy o mañana" : m.fecha ? `entrega ${m.fecha}` : "sin fecha";
    hechos.push(`${m.valida ? "Tenés que validar" : "Tarea tuya"}: «${m.t.titulo}» (${marca}), ${cuando}.`);
  }
  if (d.misTareas.length > 8) hechos.push(`En total tenés ${d.misTareas.length} tareas abiertas.`);
  const menciones = d.avisos.grupos.filter((g) => g.noLeidas && g.menciones);
  if (menciones.length) hechos.push(`Tenés ${menciones.length} ${menciones.length === 1 ? "mención" : "menciones"} sin leer.`);
  for (const c of d.celebraciones.filter((x) => x.dias === 0)) {
    const n = nombreDePersona(c.persona);
    if (c.tipo === "cumple") hechos.push(`Hoy cumple años ${n}.`);
    if (c.tipo === "aniversario") hechos.push(`Hoy ${n} cumple ${c.anios} ${c.anios === 1 ? "año" : "años"} en el estudio.`);
  }
  for (const f of d.fuera.slice(0, 4)) hechos.push(`${nombreDePersona(f.persona)} está fuera de oficina hasta el ${f.hasta}.`);
  return hechos;
}

/** Las tareas, en grupos de lo más urgente a lo menos. */
function gruposDeTareas(d: DatosInicio) {
  const de = (f: (m: MiTareaInicio) => boolean) => d.misTareas.filter(f);
  return [
    { clave: "vencida", texto: (n: number) => plural(n, "vencida", "vencidas"), color: TONO.vencida.fg, tareas: de((m) => !m.valida && m.tono === "vencida") },
    { clave: "pronto", texto: (n: number) => `${plural(n, "vence", "vencen")} hoy o mañana`, color: TONO.pronto.fg, tareas: de((m) => !m.valida && m.tono === "pronto") },
    { clave: "validar", texto: (n: number) => plural(n, "para validar", "para validar"), color: TONO.esperando.fg, tareas: de((m) => m.valida) },
    {
      clave: "resto",
      texto: (n: number) => plural(n, "en curso o por empezar", "en curso o por empezar"),
      color: TONO.curso.fg,
      tareas: de((m) => !m.valida && m.tono !== "vencida" && m.tono !== "pronto"),
    },
  ].filter((g) => g.tareas.length > 0);
}

/** El resumen del día, ordenado: tus tareas, quién te busca y el equipo. La IA, si se la pide, dice por dónde arrancar. */
function Resumen({ d, viernes, v }: { d: DatosInicio; viernes: boolean; v: VistaCliente | null }) {
  const router = useRouter();
  const listo = d.equipo.loaded && d.flujo.loaded;
  const sinBoard = d.equipo.sinMigracion || d.flujo.sinMigracion;

  const tenue = viernes ? "text-ink/60" : "text-cream/55";
  const texto = viernes ? "text-ink/85" : "text-cream/85";
  const enlace = cn("underline-offset-2 hover:underline", viernes ? "text-ink" : "text-cream");

  const grupos = useMemo(() => gruposDeTareas(d), [d]);
  const menciones = d.avisos.grupos.filter((g) => g.noLeidas > 0 && (g.menciones > 0 || g.nivel === "ahora"));
  const sinLeer = d.avisos.grupos.filter((g) => g.noLeidas > 0).length;

  // En el Inicio de un equipo de cliente: lo del cliente (sus mails, los avisos de sus marcas) y solo su gente.
  const idsCliente = useMemo(() => (v ? v.enVista.map((b) => b.id) : []), [v]);
  const mails = useMailsInicio(idsCliente, Boolean(v));
  const mailsSinLeer = mails.estado === "listo" ? mails.mails.filter((m) => !m.leido && !m.enviado).length : 0;
  const avisosCliente = v ? d.avisos.grupos.filter((g) => g.noLeidas > 0 && g.ultima.brand_id && idsCliente.includes(g.ultima.brand_id)).length : 0;
  const gente = v ? new Set(v.gente.map((p) => p.id)) : null;
  const delEquipo = (id: string) => !gente || gente.has(id);

  const hoy = d.celebraciones.filter((c) => c.dias === 0 && c.tipo !== "bienvenida" && delEquipo(c.persona.id));
  const pronto = d.celebraciones.filter((c) => c.tipo === "cumple" && c.dias > 0 && c.dias <= 7 && delEquipo(c.persona.id));
  const bienvenidas = d.celebraciones.filter((c) => c.tipo === "bienvenida" && c.dias >= -7 && delEquipo(c.persona.id));
  const fuera = d.fuera.filter((f) => delEquipo(f.persona.id));
  const fechas = (
    v
      ? d.fechas
          .filter((f) => idsCliente.includes(f.brand_id))
          .map((f) => ({ marca: d.marcaPorId.get(f.brand_id)?.name ?? "", titulo: f.titulo, cuando: proximaVez(f, hoyISO()) }))
          .filter((f): f is { marca: string; titulo: string; cuando: string } => Boolean(f.cuando) && diasHasta(f.cuando!) <= 7)
      : d.misMarcas
          .filter((m) => m.proximaFecha && diasHasta(m.proximaFecha.cuando) <= 7)
          .map((m) => ({ marca: m.brand.name, titulo: m.proximaFecha!.titulo, cuando: m.proximaFecha!.cuando }))
  )
    .sort((a, b) => a.cuando.localeCompare(b.cuando))
    .slice(0, 2);

  const equipo: { clave: string; emoji: string; contenido: ReactNode }[] = [
    ...hoy.map((c) => ({
      clave: `hoy-${c.persona.id}-${c.tipo}`,
      emoji: c.tipo === "cumple" ? "🎂" : "🎉",
      contenido:
        c.tipo === "cumple" ? (
          <>Hoy cumple años {nombreDePersona(c.persona)}</>
        ) : (
          <>
            {nombreDePersona(c.persona)} cumple {plural(c.anios ?? 1, "año", "años")} en el estudio
          </>
        ),
    })),
    ...bienvenidas.map((c) => ({ clave: `bienvenida-${c.persona.id}`, emoji: "👋", contenido: <>Bienvenida a {nombreDePersona(c.persona)}</> })),
    ...pronto.map((c) => ({
      clave: `pronto-${c.persona.id}`,
      emoji: "🎈",
      contenido: (
        <>
          Cumple {nombreDePersona(c.persona)} <span className={tenue}>· {c.dias === 1 ? "mañana" : `en ${c.dias} días`}</span>
        </>
      ),
    })),
    ...fuera.map((f) => ({
      clave: `fuera-${f.persona.id}`,
      emoji: "🌴",
      contenido: (
        <>
          {nombreDePersona(f.persona)} fuera <span className={tenue}>· vuelve después del {fechaCorta(f.hasta)}</span>
        </>
      ),
    })),
    ...fechas.map((f) => ({
      clave: `fecha-${f.marca}-${f.titulo}`,
      emoji: "📅",
      contenido: (
        <>
          {f.titulo} <span className={tenue}>· {f.marca}, {fechaCorta(f.cuando)}</span>
        </>
      ),
    })),
  ];

  return (
    <div className={cn("mt-5 border-t pt-4", viernes ? "border-ink/15" : "border-cream/10")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={cn("site-label", tenue)}>Resumen del día</p>
        <PorDondeArranco d={d} viernes={viernes} listo={listo} v={v} mailsSinLeer={mailsSinLeer} />
      </div>

      {!listo ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className={cn("h-20 animate-pulse rounded-xl", viernes ? "bg-ink/10" : "bg-cream/[0.06]")} />
          ))}
        </div>
      ) : (
        <div className={cn("mt-3 grid gap-x-8 gap-y-5 text-[14px] leading-snug sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr]", texto)}>
          {/* Tus tareas */}
          <section aria-label="Tus tareas">
            <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em]">
              Tus tareas {d.misTareas.length > 0 && <span className={tenue}>· {d.misTareas.length}</span>}
            </h3>
            {sinBoard ? (
              <p className={tenue}>El Board todavía no está conectado en este entorno.</p>
            ) : !d.yo ? (
              <p className={tenue}>Tu cuenta todavía no está en el equipo del Board.</p>
            ) : !grupos.length ? (
              <p>✅ Nada abierto a tu nombre.</p>
            ) : (
              <ul className="space-y-2">
                {grupos.map((g) => (
                  <li key={g.clave}>
                    <span className="flex items-center gap-2 font-medium">
                      <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: g.color }} />
                      {g.texto(g.tareas.length)}
                    </span>
                    {g.clave !== "resto" && (
                      <ul className="ml-4 mt-1 space-y-0.5">
                        {g.tareas.slice(0, 2).map(({ t }) => (
                          <li key={t.id} className="flex min-w-0 gap-1.5">
                            <span aria-hidden className={tenue}>–</span>
                            <Link href={`/board?tarea=${t.id}`} className={cn("min-w-0 truncate", enlace)}>
                              {t.titulo}
                              <span className={tenue}> · {(t.brand_id && d.marcaPorId.get(t.brand_id)?.name) || t.proyecto}</span>
                            </Link>
                          </li>
                        ))}
                        {g.tareas.length > 2 && (
                          <li className={cn("pl-3", tenue)}>
                            <a href="#dia" className="hover:underline">
                              y {g.tareas.length - 2} más
                            </a>
                          </li>
                        )}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Te buscan (en un equipo de cliente: lo del cliente, y quién te busca) */}
          <section aria-label={v ? "Del cliente y para vos" : "Te buscan"}>
            <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em]">
              {v ? "Del cliente y para vos" : "Te buscan"} {menciones.length > 0 && <span className={tenue}>· {menciones.length}</span>}
            </h3>
            {v && (mailsSinLeer > 0 || avisosCliente > 0) && (
              <ul className="mb-1.5 space-y-1.5">
                {mailsSinLeer > 0 && (
                  <li className="flex min-w-0 gap-2">
                    <span aria-hidden className="w-4 shrink-0 text-center">
                      ✉️
                    </span>
                    <a href="#cliente" className={enlace}>
                      {plural(mailsSinLeer, "mail", "mails")} del cliente sin leer
                    </a>
                  </li>
                )}
                {avisosCliente > 0 && (
                  <li className="flex min-w-0 gap-2">
                    <span aria-hidden className="w-4 shrink-0 text-center">
                      🔔
                    </span>
                    <span>
                      {plural(avisosCliente, "aviso", "avisos")} de {v.hub.nombre} sin leer
                    </span>
                  </li>
                )}
              </ul>
            )}
            {!menciones.length ? (
              v && (mailsSinLeer > 0 || avisosCliente > 0) ? null : v ? (
                <p>🙌 Nada nuevo del cliente ni para vos.</p>
              ) : (
              <p>🙌 Nadie te mencionó.{sinLeer > 0 && <span className={tenue}> {plural(sinLeer, "aviso", "avisos")} sin leer en la campanita.</span>}</p>
              )
            ) : (
              <ul className="space-y-1.5">
                {menciones.slice(0, 3).map((g) => (
                  <li key={g.clave} className="flex min-w-0 gap-2">
                    <AtSign className={cn("mt-[3px] h-3.5 w-3.5 shrink-0", tenue)} />
                    <button type="button" onClick={() => abrirGrupo(g, router.push)} className={cn("min-w-0 truncate text-left", enlace)}>
                      {g.principal.autor ? `${primerNombre(g.principal.autor)}: ` : ""}
                      {g.principal.titulo || g.principal.texto || "Una mención"}
                    </button>
                  </li>
                ))}
                {menciones.length > 3 && (
                  <li className={cn("pl-5", tenue)}>
                    <a href="#dia" className="hover:underline">
                      y {menciones.length - 3} más
                    </a>
                  </li>
                )}
                {sinLeer > menciones.length && <li className={cn("pl-5", tenue)}>{plural(sinLeer - menciones.length, "aviso más", "avisos más")} sin leer</li>}
              </ul>
            )}
          </section>

          {/* El estudio */}
          <section aria-label={v ? `El equipo ${v.hub.nombre} hoy` : "En el estudio"}>
            <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em]">{v ? `El equipo ${v.hub.nombre} hoy` : "En el estudio"}</h3>
            {!equipo.length ? (
              <p>{v ? "Está todo el equipo y no se viene ninguna fecha del cliente esta semana." : "Está todo el equipo. Nada que festejar (todavía)."}</p>
            ) : (
              <ul className="space-y-1.5">
                {equipo.slice(0, 5).map((e) => (
                  <li key={e.clave} className="flex min-w-0 gap-2">
                    <span aria-hidden className="w-4 shrink-0 text-center">
                      {e.emoji}
                    </span>
                    <span className="min-w-0">{e.contenido}</span>
                  </li>
                ))}
                {equipo.length > 5 && <li className={cn("pl-6", tenue)}>y {equipo.length - 5} más</li>}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

/** Días desde hoy hasta una fecha ISO (negativo si ya pasó). */
function diasHasta(iso: string) {
  const [y, m, dd] = iso.split("-").map(Number);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, dd).getTime() - hoy.getTime()) / 86_400_000);
}

/** Con la IA: dos o tres viñetas con por dónde arrancar. Se guarda en la sesión por el día. */
function PorDondeArranco({ d, viernes, listo, v, mailsSinLeer }: { d: DatosInicio; viernes: boolean; listo: boolean; v: VistaCliente | null; mailsSinLeer: number }) {
  const clave = `inicio:arranco:${hoyISO()}${v ? `:${v.hub.id}:${v.marcaId ?? "todo"}` : ""}`;
  const [puntos, setPuntos] = useState<string[] | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Al cambiar de equipo o de marca, lo de ese Inicio (o nada).
  useEffect(() => {
    setError(null);
    try {
      const guardado = sessionStorage.getItem(clave);
      setPuntos(guardado ? JSON.parse(guardado) : null);
    } catch {
      /* sin almacenamiento */
    }
  }, [clave]);

  const pedir = async () => {
    const hechos = hechosDe(d, v, mailsSinLeer);
    if (!hechos.length) {
      setPuntos(["Hoy no hay nada urgente a tu nombre: buen día para adelantar algo (o para un dino en Rest)."]);
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const r = await fetch("/api/inicio/resumen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hechos, nombre: primerNombre(d.nombre) }),
      });
      const j = (await r.json().catch(() => ({}))) as { puntos?: string[]; error?: string };
      if (!r.ok || !j.puntos?.length) throw new Error(j.error ?? "No se pudo armar");
      setPuntos(j.puntos);
      try {
        sessionStorage.setItem(clave, JSON.stringify(j.puntos));
      } catch {
        /* sin almacenamiento */
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={pedir}
        disabled={cargando || !listo}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold transition-transform hover:scale-[1.02] disabled:opacity-50",
          viernes ? "bg-ink text-cream" : "bg-primary text-primary-foreground"
        )}
      >
        {cargando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : puntos ? <RefreshCw className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
        {puntos ? "Volver a priorizar" : "¿Por dónde arranco?"}
      </button>
      {(puntos || error) && (
        <div className={cn("order-last mt-1 w-full rounded-xl px-4 py-3", viernes ? "bg-ink/10" : "bg-cream/[0.06]")}>
          {error ? (
            <p className={cn("text-[13px]", viernes ? "text-ink/70" : "text-cream/60")}>{error}</p>
          ) : (
            <ol className={cn("space-y-1 text-[14px] leading-snug", viernes ? "text-ink/85" : "text-cream/85")}>
              {puntos!.map((p, i) => (
                <li key={i} className="flex gap-2">
                  <span className={cn("w-4 shrink-0 font-semibold", viernes ? "text-ink" : "text-primary")}>{i + 1}.</span>
                  <span>{p}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </>
  );
}

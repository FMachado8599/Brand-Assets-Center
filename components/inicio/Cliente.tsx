"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronDown, Download, Mail, MessageSquare, PenLine, Pin, Presentation, Settings2, SquareKanban } from "lucide-react";
import { ClientMark } from "@/components/clients/ClientMark";
import { abrirPerfil } from "@/components/perfil/abrir";
import { FotoPerfil } from "@/components/perfil/piezas";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/components/ui/toaster";
import { ETAPA_LABEL, TONO, etapaDe, fechaDe, responsableDe, tonoDe, validadoresDe, visible, type Etapa, type TareaFlujo, type Tono } from "@/lib/board/flujo";
import type { Hub } from "@/lib/board/equipo";
import { downloadLogoFile } from "@/lib/clients/logos";
import { nombreDireccion } from "@/lib/correo/types";
import { useMailsInicio } from "@/lib/inicio/correoCliente";
import { aISO, diasHasta, hoyISO, sumarDias } from "@/lib/inicio/fechas";
import { logoParaBajar } from "@/lib/inicio/marcas";
import { proximaVez, tipoFecha } from "@/lib/inicio/repo";
import type { MensajeSlack, RespuestaSlack } from "@/lib/notificaciones/fuentes";
import { estadoInfo, MESES } from "@/lib/plani/config";
import type { PlaniEstado } from "@/lib/plani/types";
import { estadoVigente, fechaCorta, fotoElegida, fueraDeOficina, nombreDe } from "@/lib/perfil";
import { STUDIO } from "@/lib/site";
import type { Brand } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useMarcaActiva } from "./MarcaActiva";
import { Colores } from "./TusMarcas";
import { BOTON_CHICO, CAJA, Seccion, hace, primerNombre } from "./piezas";
import type { Equipos, VistaCliente } from "./useCliente";
import type { DatosInicio } from "./useInicio";

/**
 * Las piezas del Inicio de un equipo de cliente (BBVA, Nuevo Centro…): el selector de equipo y las
 * pestañas de marca (van en el encabezado), la marca a mano, lo próximo, el tablero del equipo y lo
 * que llega del cliente. Todo mira las marcas del equipo (o la elegida en las pestañas).
 */

/** "BBVA" → "Equipo BBVA"; "Equipo Danone" queda igual. */
export const nombreEquipo = (h: Pick<Hub, "nombre">) => (/^equipo\b/i.test(h.nombre.trim()) ? h.nombre.trim() : `Equipo ${h.nombre.trim()}`);

/* ───────────── Selector de equipo ───────────── */

/**
 * La etiqueta de arriba del encabezado, que abre el selector: tu equipo, los otros equipos de cliente
 * (para quien es de uno, y para los admins) y el Inicio de siempre.
 */
export function SelectorEquipo({ eq, viernes }: { eq: Equipos; viernes: boolean }) {
  const actual = eq.vista?.hub ?? null;
  const otros = eq.equipos.filter((h) => h.id !== eq.propio?.id);
  const opcion = "flex w-full flex-col items-start gap-0.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-foreground/[0.06]";
  const marca = (on: boolean) => (on ? <Check className="ml-auto h-4 w-4 shrink-0" /> : null);
  const etiqueta = actual ? nombreEquipo(actual) : "Herramientas";

  if (!eq.puedeElegir) {
    return (
      <p className={cn("site-label", viernes ? "text-ink/60" : "text-cream/55")}>
        {STUDIO} <span className={viernes ? "text-ink" : "text-primary"}>\</span> {viernes && !actual ? "Modo viernes" : etiqueta}
      </p>
    );
  }

  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          "site-label -mx-2 inline-flex items-center gap-1 rounded-full px-2 py-1 transition-colors",
          viernes ? "text-ink/60 hover:bg-ink/10" : "text-cream/55 hover:bg-cream/10 hover:text-cream/80"
        )}
      >
        {STUDIO} <span className={viernes ? "text-ink" : "text-primary"}>\</span> {etiqueta}
        <ChevronDown className="h-3 w-3" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-1.5">
        <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Ver el Inicio de</p>
        {eq.propio && (
          <PopoverClose asChild>
            <button type="button" onClick={() => eq.ver(null)} className={opcion}>
              <span className="flex w-full items-center gap-2 text-[13.5px] font-semibold">
                {nombreEquipo(eq.propio)} {marca(actual?.id === eq.propio.id)}
              </span>
              <span className="text-[12px] text-muted-foreground">Tu equipo · cliente</span>
            </button>
          </PopoverClose>
        )}
        {otros.map((h) => (
          <PopoverClose asChild key={h.id}>
            <button type="button" onClick={() => eq.ver(h.id)} className={opcion}>
              <span className="flex w-full items-center gap-2 text-[13.5px] font-semibold">
                {nombreEquipo(h)} {marca(actual?.id === h.id)}
              </span>
              <span className="text-[12px] text-muted-foreground">Equipo de cliente · mirarlo como lo ven ellos</span>
            </button>
          </PopoverClose>
        ))}
        <PopoverClose asChild>
          <button type="button" onClick={() => eq.ver(eq.propio ? "clasico" : null)} className={opcion}>
            <span className="flex w-full items-center gap-2 text-[13.5px] font-semibold">
              El Inicio de siempre {marca(!actual)}
            </span>
            <span className="text-[12px] text-muted-foreground">Con tus marcas, la marca en foco y tu día</span>
          </button>
        </PopoverClose>
        <p className="mx-3 mb-1.5 mt-1 border-t pt-2 text-[12px] leading-snug text-muted-foreground">
          Si te cambian de equipo en Organización, el Inicio cambia solo.
        </p>
      </PopoverContent>
    </Popover>
  );
}

/* ───────────── Pestañas de marca ───────────── */

/** Cuando el equipo lleva más de una marca: "Todo BBVA" o una sola. Elegir una también la fija. */
export function PestanasMarca({ v, viernes }: { v: VistaCliente; viernes: boolean }) {
  const { marcaId: fijada, setMarca } = useMarcaActiva();
  if (v.marcas.length < 2) return null;
  const elegir = (b: Brand | null) => {
    v.elegirMarca(b?.id ?? null);
    if (b && fijada !== b.id) {
      setMarca(b.id);
      toast(`📌 ${b.name} fijada: Redacción, Tarjetas, Ads y Presentaciones arrancan con ella.`);
    }
  };
  const pestana = (on: boolean) =>
    cn(
      "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors",
      on ? (viernes ? "bg-ink text-cream" : "bg-cream text-ink") : viernes ? "text-ink/70 hover:bg-ink/10" : "text-cream/75 hover:bg-cream/10"
    );
  return (
    <div className="mt-4 flex items-center gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Marcas del equipo">
      <span className={cn("mr-1 shrink-0 text-[11px] font-semibold uppercase tracking-[0.1em]", viernes ? "text-ink/55" : "text-cream/45")}>Marca</span>
      <button type="button" role="tab" aria-selected={!v.marcaId} onClick={() => elegir(null)} className={pestana(!v.marcaId)}>
        Todo {v.hub.nombre}
      </button>
      {v.marcas.map((b) => (
        <button key={b.id} type="button" role="tab" aria-selected={v.marcaId === b.id} onClick={() => elegir(b)} className={pestana(v.marcaId === b.id)}>
          <span aria-hidden className="h-2 w-2 rounded-full ring-1 ring-black/10" style={{ background: b.color }} />
          {b.name}
        </button>
      ))}
    </div>
  );
}

/**
 * La primera vez que alguien entra a su equipo de cliente sin ninguna marca fijada, se fija la del
 * equipo: así Redacción, Tarjetas, Ads y Presentaciones ya arrancan con ella. Una sola vez por equipo.
 */
export function useFijarMarcaDelEquipo(v: VistaCliente | null) {
  const { marcaId, listo, setMarca } = useMarcaActiva();
  const hub = v?.propio ? v.hub.id : null;
  const primera = v?.principal ?? null;
  useEffect(() => {
    if (!hub || !primera || !listo || marcaId) return;
    const clave = `inicio:cliente:auto-fijada:${hub}`;
    try {
      if (localStorage.getItem(clave)) return;
      localStorage.setItem(clave, "1");
    } catch {
      return;
    }
    setMarca(primera.id);
  }, [hub, primera, listo, marcaId, setMarca]);
}

/* ───────────── La marca, a mano ───────────── */

export function KitMarca({ d, v }: { d: DatosInicio; v: VistaCliente }) {
  const [elegida, setElegida] = useState<string | null>(null);
  const b = v.enVista.find((m) => m.id === elegida) ?? v.principal;
  const admin = Boolean(d.equipo.data?.yo?.admin);

  return (
    <Seccion
      id="kit"
      titulo={v.marcaId || v.marcas.length === 1 ? "La marca, a mano" : "Las marcas, a mano"}
      className="flex min-w-0 flex-col"
      extra={b ? <FijarMarca b={b} /> : undefined}
    >
      {!b && d.cargandoClientes ? (
        <div className="min-h-72 flex-1 animate-pulse rounded-2xl bg-foreground/[0.05]" />
      ) : !b ? (
        <div className={cn(CAJA, "flex flex-1 flex-col items-start gap-3 p-6")}>
          <p className="max-w-lg text-sm text-muted-foreground">
            Todavía no sabemos qué marcas lleva el {nombreEquipo(v.hub)}. {admin ? "Elegilas en Organización y acá aparece su kit: logo, colores, tipografías y voz." : "Un admin las elige en Organización y acá aparece su kit."}
          </p>
          {admin && (
            <Link href="/board/organizacion" className={BOTON_CHICO}>
              <Settings2 className="h-3.5 w-3.5" /> Ir a Organización
            </Link>
          )}
        </div>
      ) : (
        <div className={cn(CAJA, "flex flex-1 flex-col overflow-hidden")}>
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:p-6">
            <Link href={`/clientes/${b.id}`} aria-label={`La ficha de ${b.name}`} className="shrink-0">
              <ClientMark brand={b} className="h-28 w-28 rounded-2xl text-2xl sm:h-32 sm:w-32" pad="p-[16%]" />
            </Link>
            <div className="min-w-0 flex-1 space-y-4">
              <div>
                <div className="min-w-0">
                  <Link href={`/clientes/${b.id}`} className="block truncate font-display text-[1.9rem] leading-tight hover:underline">
                    {b.name}
                  </Link>
                  {v.enVista.length > 1 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {v.enVista.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setElegida(m.id)}
                          className={cn(
                            "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium transition-colors",
                            m.id === b.id ? "border-foreground bg-foreground text-background" : "border-foreground/[0.12] hover:border-foreground/30"
                          )}
                        >
                          <span aria-hidden className="h-2 w-2 rounded-full ring-1 ring-black/10" style={{ background: m.color }} />
                          {m.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <Kit b={b} />
              <AccionesKit b={b} />
            </div>
          </div>
          {admin && v.origen !== "organizacion" && (
            <p className="mx-5 mb-4 rounded-xl bg-foreground/[0.04] px-3 py-2 text-[12.5px] text-muted-foreground sm:mx-6">
              {v.origen === "nombre" ? "Estas marcas salen del nombre del equipo." : "Estas marcas salen de lo que tiene designado su gente."}{" "}
              <Link href="/board/organizacion" className="font-medium text-foreground underline underline-offset-2">
                Elegilas en Organización
              </Link>{" "}
              para que queden fijas.
            </p>
          )}
          <div className="mt-auto">
            <Colores brand={b} alto="h-10" />
          </div>
        </div>
      )}
    </Seccion>
  );
}

function Kit({ b }: { b: Brand }) {
  const fuentes = b.font_families ?? [];
  const voz = b.voz_marca ?? {};
  const lineas = [voz.tono, ...(voz.vocabulario ?? []).slice(0, 2).map((x) => `Decir: ${x}`), ...(voz.evitar ?? []).slice(0, 2).map((x) => `Evitar: ${x}`)].filter(
    (x): x is string => Boolean(x?.trim())
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="min-w-0">
        <p className="site-label text-foreground/50">Tipografías</p>
        <p className="mt-1 text-[14px] leading-snug">{fuentes.length ? fuentes.join(" · ") : <span className="text-muted-foreground">Sin tipografías en la ficha</span>}</p>
      </div>
      <div className="min-w-0">
        <p className="site-label text-foreground/50">Voz de la marca</p>
        {lineas.length ? (
          <ul className="mt-1 space-y-0.5 text-[14px] leading-snug">
            {lineas.slice(0, 4).map((l) => (
              <li key={l} className="line-clamp-2">
                · {l}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[14px] text-muted-foreground">
            Sin cargar.{" "}
            <Link href={`/clientes/${b.id}`} className="underline underline-offset-2">
              Sumala en la ficha
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

function AccionesKit({ b }: { b: Brand }) {
  const logo = logoParaBajar(b);
  return (
    <div className="flex flex-wrap gap-1.5">
      <button
        type="button"
        disabled={!logo.url}
        onClick={async () => {
          if (!logo.url) return;
          await downloadLogoFile(logo.url, logo.nombre);
          toast(`Bajando ${logo.nombre}`);
        }}
        className={BOTON_CHICO}
      >
        <Download className="h-3.5 w-3.5" /> {logo.url ? "Bajar el logo" : "Sin logo cargado"}
      </button>
      <Link href={`/redaccion?cliente=${b.id}`} className={BOTON_CHICO}>
        <PenLine className="h-3.5 w-3.5" /> Redacción
      </Link>
      <Link href={`/board?marca=${b.id}`} className={BOTON_CHICO}>
        <SquareKanban className="h-3.5 w-3.5" /> Board
      </Link>
      <Link href={`/clientes/${b.id}`} className={BOTON_CHICO}>
        <ArrowUpRight className="h-3.5 w-3.5" /> La ficha completa
      </Link>
    </div>
  );
}

function FijarMarca({ b }: { b: Brand }) {
  const { marcaId, setMarca } = useMarcaActiva();
  const activa = marcaId === b.id;
  return (
    <button
      type="button"
      onClick={() => {
        setMarca(activa ? null : b.id);
        toast(activa ? `${b.name} ya no está fijada` : `📌 ${b.name} fijada: Redacción, Tarjetas, Ads y Presentaciones arrancan con ella.`);
      }}
      aria-pressed={activa}
      title={activa ? `Desfijar ${b.name}` : "Fijar: Redacción, Tarjetas, Ads y Presentaciones arrancan con esta marca"}
      className={cn(BOTON_CHICO, activa && "border-primary bg-primary text-primary-foreground hover:border-primary")}
    >
      <Pin className={cn("h-3.5 w-3.5", activa ? "fill-current" : "rotate-45")} /> {activa ? "Fijada" : "Fijar"}
    </button>
  );
}

/* ───────────── Lo próximo ───────────── */

type Proximo = { clave: string; fecha: string; titulo: string; detalle: string; tipo: string; color: string; href: string | null };

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const diaCorto = (iso: string) => {
  const n = diasHasta(iso);
  if (n === 0) return "Hoy";
  if (n === 1) return "Mañana";
  const [y, m, dd] = iso.split("-").map(Number);
  return DIAS[new Date(y, m - 1, dd).getDay()];
};

/** Lo que se viene con el cliente: sus fechas (las de la ficha) y las entregas del equipo de las próximas 3 semanas. */
export function LoProximo({ d, v }: { d: DatosInicio; v: VistaCliente }) {
  const items = useMemo<Proximo[]>(() => {
    const ids = new Set(v.enVista.map((b) => b.id));
    const hoy = hoyISO();
    const limite = aISO(sumarDias(new Date(), 21));
    const nombre = (id: string | null) => (id ? (d.marcaPorId.get(id)?.name ?? "") : "");
    const fechas: Proximo[] = d.fechas
      .filter((f) => ids.has(f.brand_id))
      .map((f) => ({ f, cuando: proximaVez(f, hoy) }))
      .filter((x): x is { f: (typeof d.fechas)[number]; cuando: string } => Boolean(x.cuando) && x.cuando! <= aISO(sumarDias(new Date(), 60)))
      .map(({ f, cuando }) => {
        const t = tipoFecha(f.tipo);
        return { clave: `f-${f.id}`, fecha: cuando, titulo: f.titulo, detalle: `${t.emoji} ${nombre(f.brand_id)}`, tipo: t.label, color: "rgba(21, 189, 153, 0.22)", href: `/clientes/${f.brand_id}` };
      });
    const entregas: Proximo[] = [];
    if (d.ctx) {
      for (const t of d.flujo.tareas) {
        if (!t.brand_id || !ids.has(t.brand_id) || etapaDe(t) === "finalizada" || t.pausada) continue;
        const f = fechaDe(t);
        if (!f.fecha || f.vieja || f.fecha < hoy || f.fecha > limite) continue;
        const quien = responsableDe(t, d.ctx).persona;
        entregas.push({
          clave: `t-${t.id}`,
          fecha: f.fecha,
          titulo: t.titulo,
          detalle: [quien ? primerNombre(nombreDe(quien.perfil, quien.nombre)) : null, ETAPA_LABEL[etapaDe(t)], ids.size > 1 ? nombre(t.brand_id) : null].filter(Boolean).join(" · "),
          tipo: "Entrega",
          color: TONO.pronto.bg,
          href: `/board?tarea=${t.id}`,
        });
      }
    }
    return [...fechas, ...entregas].sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 6);
  }, [d.fechas, d.flujo.tareas, d.ctx, d.marcaPorId, v.enVista]);

  return (
    <Seccion
      id="proximo"
      titulo="Lo próximo"
      className="flex min-w-0 flex-col"
      extra={
        <Link href="/calendario" className={BOTON_CHICO}>
          Calendario
        </Link>
      }
    >
      <div className={cn(CAJA, "flex-1 p-2")}>
        {!d.fechasListas || !d.flujo.loaded ? (
          <div className="space-y-2 p-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-foreground/[0.05]" />
            ))}
          </div>
        ) : !items.length ? (
          <p className="p-4 text-sm text-muted-foreground">Nada en las próximas semanas. Las fechas del cliente (lanzamientos, campañas) se suman en su ficha.</p>
        ) : (
          <ul>
            {items.map((p) => {
              const contenido = (
                <>
                  <span className="w-11 shrink-0 text-center">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{diaCorto(p.fecha)}</span>
                    <span className="block font-display text-[1.6rem] leading-none">{Number(p.fecha.slice(8))}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{p.titulo}</span>
                    <span className="block truncate text-[12.5px] text-muted-foreground">{p.detalle}</span>
                  </span>
                  <span className="shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-medium" style={{ background: p.color }}>
                    {p.tipo}
                  </span>
                </>
              );
              const clase = "flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-foreground/[0.04]";
              return <li key={p.clave}>{p.href ? <Link href={p.href} className={clase}>{contenido}</Link> : <div className={clase}>{contenido}</div>}</li>;
            })}
          </ul>
        )}
      </div>
    </Seccion>
  );
}

/* ───────────── El tablero del equipo ───────────── */

const COLUMNAS: { id: string; nombre: string; etapas: Etapa[] }[] = [
  { id: "entrada", nombre: "Por empezar", etapas: ["entrada"] },
  { id: "curso", nombre: "En curso", etapas: ["redaccion", "diseno", "en_proceso", "implementacion"] },
  { id: "validacion", nombre: "Validación interna", etapas: ["validacion"] },
  { id: "cliente", nombre: "Con el cliente", etapas: ["cliente"] },
];
const POR_COLUMNA = 5;

/** Lo de todo el equipo, por etapa (lo ve todo el equipo). Las tuyas, marcadas. */
export function TableroEquipo({ d, v }: { d: DatosInicio; v: VistaCliente }) {
  const [soloMias, setSoloMias] = useState(false);
  const ids = useMemo(() => new Set(v.enVista.map((b) => b.id)), [v.enVista]);
  const yoId = d.yo?.id ?? null;

  const columnas = useMemo(() => {
    const ctx = d.ctx;
    const hoy = new Date();
    const tareas = ctx
      ? d.flujo.tareas
          .filter((t) => t.brand_id && ids.has(t.brand_id) && visible(t) && etapaDe(t) !== "finalizada")
          .map((t) => {
            const quien = responsableDe(t, ctx).persona;
            const valida = etapaDe(t) === "validacion" && Boolean(yoId) && validadoresDe(t, ctx).some((p) => p.id === yoId);
            return { t, quien, mia: Boolean(yoId) && (quien?.id === yoId || valida), tono: tonoDe(t, hoy), fecha: fechaDe(t, hoy) };
          })
      : [];
    const peso = (tono: Tono) => ({ vencida: 0, pronto: 1, curso: 2, vieja: 3, esperando: 2, nueva: 4, pausada: 5, finalizada: 6 })[tono];
    return COLUMNAS.map((c) => {
      const lista = tareas
        .filter((x) => c.etapas.includes(etapaDe(x.t)) && (!soloMias || x.mia))
        .sort((a, b) => peso(a.tono) - peso(b.tono) || (a.fecha.fecha ?? "9999").localeCompare(b.fecha.fecha ?? "9999"));
      return { ...c, tareas: lista };
    });
  }, [d.ctx, d.flujo.tareas, ids, soloMias, yoId]);

  const total = columnas.reduce((n, c) => n + c.tareas.length, 0);
  const verMas = v.enVista.length === 1 ? `/board?marca=${v.enVista[0].id}` : "/board";
  const toggle = (on: boolean) =>
    cn("h-8 rounded-full px-3 text-[12.5px] font-medium transition-colors", on ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground");

  return (
    <Seccion
      id="tablero"
      titulo={`El tablero de ${v.hub.nombre}`}
      extra={
        <div className="inline-flex rounded-full border border-foreground/[0.12] bg-card p-0.5">
          <button type="button" onClick={() => setSoloMias(false)} className={toggle(!soloMias)}>
            Todo el equipo
          </button>
          <button type="button" onClick={() => setSoloMias(true)} className={toggle(soloMias)} disabled={!yoId}>
            Solo las mías
          </button>
        </div>
      }
    >
      {d.flujo.sinMigracion || d.equipo.sinMigracion ? (
        <p className={cn(CAJA, "p-5 text-sm text-muted-foreground")}>El Board todavía no está conectado en este entorno.</p>
      ) : !d.flujo.loaded || !d.ctx ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {COLUMNAS.map((c) => (
            <div key={c.id} className="h-40 animate-pulse rounded-2xl bg-foreground/[0.05]" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {columnas.map((c) => (
              <div key={c.id} className="min-w-0 rounded-2xl bg-foreground/[0.035] p-2.5">
                <p className="mb-2 px-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-foreground/70">
                  {c.nombre} <span className="text-muted-foreground">· {c.tareas.length}</span>
                </p>
                {!c.tareas.length ? (
                  <p className="px-1 pb-2 text-[12.5px] text-muted-foreground">Nada acá.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {c.tareas.slice(0, POR_COLUMNA).map((x) => (
                      <li key={x.t.id}>
                        <TarjetaTarea x={x} marca={ids.size > 1 && x.t.brand_id ? (d.marcaPorId.get(x.t.brand_id)?.name ?? null) : null} />
                      </li>
                    ))}
                    {c.tareas.length > POR_COLUMNA && (
                      <li>
                        <Link href={verMas} className="block px-1 pt-1 text-[12.5px] font-medium text-muted-foreground hover:text-foreground hover:underline">
                          y {c.tareas.length - POR_COLUMNA} más en el Board
                        </Link>
                      </li>
                    )}
                  </ul>
                )}
              </div>
            ))}
          </div>
          {total === 0 && !soloMias && <p className="mt-2 text-[13px] text-muted-foreground">El equipo no tiene tareas abiertas de {v.enVista.map((b) => b.name).join(", ")}.</p>}
        </>
      )}
    </Seccion>
  );
}

type FilaTarea = { t: TareaFlujo; quien: DatosInicio["yo"]; mia: boolean; tono: Tono; fecha: ReturnType<typeof fechaDe> };

function TarjetaTarea({ x, marca }: { x: FilaTarea; marca: string | null }) {
  const { t, quien, mia, tono, fecha } = x;
  const cuando =
    tono === "vencida" && fecha.fecha
      ? `Venció el ${fechaCorta(fecha.fecha)}`
      : tono === "pronto" && fecha.fecha
        ? diasHasta(fecha.fecha) <= 0
          ? "Vence hoy"
          : "Vence mañana"
        : fecha.fecha && !fecha.vieja
          ? fechaCorta(fecha.fecha)
          : TONO[tono].label;
  const nombre = quien ? nombreDe(quien.perfil, quien.nombre) : null;
  return (
    <Link
      href={`/board?tarea=${t.id}`}
      className={cn(
        "flex flex-col gap-1.5 rounded-xl border border-foreground/[0.08] bg-card px-3 py-2.5 transition-colors hover:border-foreground/25",
        mia && "shadow-[inset_3px_0_0_hsl(var(--primary))]"
      )}
    >
      <span className="line-clamp-2 text-[13.5px] font-medium leading-snug">{t.titulo}</span>
      {marca && <span className="w-fit rounded-full bg-foreground/[0.06] px-2 py-0.5 text-[11px] font-medium">{marca}</span>}
      <span className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px]" style={{ color: tono === "nueva" ? undefined : TONO[tono].fg }}>
          <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: TONO[tono].fg }} />
          <span className={cn("truncate", tono === "nueva" && "text-muted-foreground")}>{cuando}</span>
        </span>
        {quien && nombre ? (
          <span title={`${nombre}${mia ? " (vos)" : ""}`} className={cn("shrink-0 rounded-full", mia && "ring-2 ring-primary")}>
            <FotoPerfil nombre={nombre} url={fotoElegida(quien.perfil, quien.avatar_bc) ?? quien.avatar_url} size={22} />
          </span>
        ) : (
          <span className="shrink-0 text-[11px] text-muted-foreground">Sin asignar</span>
        )}
      </span>
    </Link>
  );
}

/* ───────────── El equipo y lo que llega del cliente ───────────── */

export function EquipoYCliente({ d, v }: { d: DatosInicio; v: VistaCliente }) {
  return (
    <Seccion id="cliente" titulo="El equipo y el cliente">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <ElEquipo d={d} v={v} />
        <ConElCliente v={v} />
      </div>
    </Seccion>
  );
}

function ElEquipo({ d, v }: { d: DatosInicio; v: VistaCliente }) {
  const lideres = new Set(v.hub.lideres);
  const puestos = useMemo(() => new Map((d.equipo.data?.puestos ?? []).map((p) => [p.id, p.nombre])), [d.equipo.data]);
  return (
    <div className={cn(CAJA, "p-5")}>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="font-display text-[1.7rem] leading-none">El equipo</h3>
        <span className="text-[12.5px] text-muted-foreground">
          {v.gente.length} {v.gente.length === 1 ? "persona" : "personas"}
        </span>
      </div>
      {!v.gente.length ? (
        <p className="text-sm text-muted-foreground">Nadie todavía. La gente se suma al equipo en Organización.</p>
      ) : (
        <ul className="space-y-0.5">
          {v.gente.map((p) => {
            const nombre = nombreDe(p.perfil, p.nombre);
            const fuera = fueraDeOficina(p.perfil);
            const estado = estadoVigente(p.perfil);
            const rol = p.puestos.map((id) => puestos.get(id)).filter(Boolean).join(" · ") || p.cargo || "";
            const soyYo = p.id === d.yo?.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => abrirPerfil(p.id)}
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-foreground/[0.04]"
                >
                  <span className={cn(fuera && "opacity-50 grayscale")}>
                    <FotoPerfil nombre={nombre} url={fotoElegida(p.perfil, p.avatar_bc) ?? p.avatar_url} size={34} fuera={Boolean(fuera)} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[14px] font-medium">
                      <span className="truncate">
                        {nombre}
                        {soyYo && <span className="text-muted-foreground"> (vos)</span>}
                      </span>
                      {lideres.has(p.id) && <span className="shrink-0 rounded-full bg-foreground/[0.07] px-1.5 py-px text-[10.5px] font-semibold uppercase tracking-wide">Dirige</span>}
                    </span>
                    {rol && <span className="block truncate text-[12.5px] text-muted-foreground">{rol}</span>}
                  </span>
                  <span className="max-w-[40%] shrink-0 truncate text-right text-[12px] text-muted-foreground">
                    {fuera ? `🌴 Fuera hasta el ${fechaCorta(fuera)}` : estado ? `${estado.emoji ?? ""} ${estado.texto ?? ""}`.trim() : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ConElCliente({ v }: { v: VistaCliente }) {
  return (
    <div className={cn(CAJA, "flex flex-col gap-5 p-5")}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-display text-[1.7rem] leading-none">Con el cliente</h3>
        <span className="text-[12.5px] text-muted-foreground">Mails, presentaciones y Slack</span>
      </div>
      <MailsCliente v={v} />
      <div className="grid gap-5 sm:grid-cols-2">
        <PresentacionesCliente v={v} />
        <SlackCliente v={v} />
      </div>
    </div>
  );
}

function MailsCliente({ v }: { v: VistaCliente }) {
  const [modo, setModo] = useState<"cliente" | "bandeja">("cliente");
  const ids = useMemo(() => v.enVista.map((b) => b.id), [v.enVista]);
  const m = useMailsInicio(modo === "cliente" ? ids : null, ids.length > 0);
  const toggle = (on: boolean) => cn("h-7 rounded-full px-2.5 text-[12px] font-medium transition-colors", on ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground");
  const verTodo = modo === "cliente" && ids.length === 1 ? `/correo?cliente=${ids[0]}` : "/correo";

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="site-label flex items-center gap-1.5 text-foreground/55">
          <Mail className="h-3.5 w-3.5" /> Tu casilla
        </p>
        <div className="inline-flex rounded-full border border-foreground/[0.12] p-0.5">
          <button type="button" onClick={() => setModo("cliente")} className={toggle(modo === "cliente")}>
            Del cliente
          </button>
          <button type="button" onClick={() => setModo("bandeja")} className={toggle(modo === "bandeja")}>
            Toda la bandeja
          </button>
        </div>
      </div>
      {m.estado === "nada" || (m.estado === "cargando" && !m.mails.length) ? (
        <div className="space-y-1.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-8 animate-pulse rounded-lg bg-foreground/[0.05]" />
          ))}
        </div>
      ) : m.estado === "sin" ? (
        <p className="text-[13px] text-muted-foreground">
          Conectá tu casilla y acá aparecen los mails del cliente.{" "}
          <Link href="/correo" className="font-medium text-foreground underline underline-offset-2">
            Ir a Correo
          </Link>
        </p>
      ) : m.estado === "sinDirecciones" ? (
        <p className="text-[13px] text-muted-foreground">
          La ficha no tiene las direcciones del cliente, así que no hay a quién buscar. Sumalas en{" "}
          <Link href={`/clientes/${ids[0]}`} className="font-medium text-foreground underline underline-offset-2">
            la ficha
          </Link>{" "}
          (Correo del cliente) y aparecen acá.
        </p>
      ) : m.estado === "error" && !m.mails.length ? (
        <p className="text-[13px] text-muted-foreground">{m.error ?? "No se pudo leer el correo."}</p>
      ) : !m.mails.length ? (
        <p className="text-[13px] text-muted-foreground">{modo === "cliente" ? "Nada del cliente en tu casilla por ahora." : "La bandeja está vacía."}</p>
      ) : (
        <ul className="-mx-2">
          {m.mails.slice(0, 5).map((x) => {
            const quien = x.enviado ? x.para[0] : x.de[0];
            return (
              <li key={`${x.carpeta}:${x.uid}`}>
                <Link
                  href={`/correo?carpeta=${encodeURIComponent(x.carpeta)}&uid=${x.uid}`}
                  className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] transition-colors hover:bg-foreground/[0.04]"
                >
                  <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", x.leido || x.enviado ? "bg-transparent" : "bg-primary")} />
                  <span className={cn("w-28 shrink-0 truncate", !x.leido && !x.enviado && "font-semibold")}>
                    {x.enviado ? "Para " : ""}
                    {quien ? nombreDireccion(quien) : "—"}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{x.asunto || "(sin asunto)"}</span>
                  <span className="shrink-0 text-[12px] text-muted-foreground">{hace(x.fecha)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {m.mails.length > 0 && (
        <Link href={verTodo} className="mt-1 inline-block text-[12.5px] font-medium text-muted-foreground hover:text-foreground hover:underline">
          Ver todo en Correo
        </Link>
      )}
    </div>
  );
}

type PresentacionCliente = {
  id: string;
  titulo: string;
  brand_id: string;
  mes: number;
  anio: number;
  estado: PlaniEstado;
  updated_at: string;
  presentacion_piezas: { estado_cliente: string }[] | null;
  presentacion_comentarios: { interno: boolean; resuelto: boolean }[] | null;
};

function PresentacionesCliente({ v }: { v: VistaCliente }) {
  const ids = useMemo(() => v.enVista.map((b) => b.id), [v.enVista]);
  const clave = ids.join(",");
  const [lista, setLista] = useState<PresentacionCliente[] | null>(null);

  useEffect(() => {
    if (!clave) return;
    let vivo = true;
    setLista(null);
    import("@/lib/supabase")
      .then(({ supabase, hasSupabase }) =>
        hasSupabase
          ? supabase
              .from("presentaciones")
              .select("id, titulo, brand_id, mes, anio, estado, updated_at, presentacion_piezas(estado_cliente), presentacion_comentarios(interno, resuelto)")
              .in("brand_id", clave.split(","))
              .order("updated_at", { ascending: false })
              .limit(4)
          : { data: [], error: null }
      )
      .then(({ data, error }) => {
        if (!vivo) return;
        if (error) console.warn("[inicio]", error.message);
        setLista(((data ?? []) as PresentacionCliente[]) ?? []);
      })
      .catch(() => vivo && setLista([]));
    return () => {
      vivo = false;
    };
  }, [clave]);

  return (
    <div className="min-w-0">
      <p className="site-label mb-2 flex items-center gap-1.5 text-foreground/55">
        <Presentation className="h-3.5 w-3.5" /> Presentaciones
      </p>
      {!lista ? (
        <div className="space-y-1.5">
          {[0, 1].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-foreground/[0.05]" />
          ))}
        </div>
      ) : !lista.length ? (
        <p className="text-[13px] text-muted-foreground">Todavía no hay presentaciones de {v.enVista.length === 1 ? v.enVista[0].name : v.hub.nombre}.</p>
      ) : (
        <ul className="-mx-2">
          {lista.map((p) => {
            const info = estadoInfo(p.estado);
            const piezas = p.presentacion_piezas ?? [];
            const aprobadas = piezas.filter((x) => x.estado_cliente === "aprobada").length;
            const cambios = piezas.filter((x) => x.estado_cliente === "cambios").length;
            const comentarios = (p.presentacion_comentarios ?? []).filter((c) => !c.interno && !c.resuelto).length;
            const detalle = [
              comentarios > 0 && `${comentarios} ${comentarios === 1 ? "comentario" : "comentarios"} del cliente`,
              cambios > 0 && `${cambios} con cambios`,
              piezas.length > 0 && `${aprobadas}/${piezas.length} aprobadas`,
            ].filter(Boolean);
            return (
              <li key={p.id}>
                <Link href={`/presentaciones/${p.id}`} className="block rounded-lg px-2 py-1.5 transition-colors hover:bg-foreground/[0.04]">
                  <span className="block truncate text-[13.5px] font-medium">{p.titulo || `${MESES[p.mes - 1]} ${p.anio}`}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: info.color }} />
                      {info.label}
                    </span>
                    {detalle.map((x) => (
                      <span key={String(x)} className={cn(String(x).includes("comentario") && "font-medium text-foreground")}>
                        · {x}
                      </span>
                    ))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function SlackCliente({ v }: { v: VistaCliente }) {
  const ids = useMemo(() => v.enVista.map((b) => b.id), [v.enVista]);
  const clave = ids.join(",");
  const [r, setR] = useState<(RespuestaSlack & { error?: string }) | null>(null);

  useEffect(() => {
    if (!clave) return;
    let vivo = true;
    setR(null);
    fetch(`/api/notificaciones/slack?marcas=${clave}`, { cache: "no-store" })
      .then((x) => x.json().catch(() => ({ error: "No contestó" })))
      .then((j) => vivo && setR(j))
      .catch(() => vivo && setR({ conectado: false }));
    return () => {
      vivo = false;
    };
  }, [clave]);

  if (r && "conectado" in r && !r.conectado) return null;
  const mensajes: MensajeSlack[] = r && "mensajes" in r ? r.mensajes : [];
  const canal = mensajes[0]?.canal ?? null;

  return (
    <div className="min-w-0">
      <p className="site-label mb-2 flex items-center gap-1.5 text-foreground/55">
        <MessageSquare className="h-3.5 w-3.5" /> {canal ? `#${canal} en Slack` : "Slack"}
      </p>
      {!r ? (
        <div className="space-y-1.5">
          {[0, 1].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-foreground/[0.05]" />
          ))}
        </div>
      ) : "sinPermiso" in r && r.sinPermiso ? (
        <p className="text-[13px] text-muted-foreground">A la conexión de Slack le falta el permiso para leer los canales: un admin la vuelve a conectar en Ajustes → Slack.</p>
      ) : r.error ? (
        <p className="text-[13px] text-muted-foreground">Slack no contestó. Probá de nuevo en un rato.</p>
      ) : !mensajes.length ? (
        <p className="text-[13px] text-muted-foreground">Nada nuevo en el canal, o la marca todavía no tiene un canal de Slack vinculado.</p>
      ) : (
        <ul className="-mx-2">
          {mensajes.slice(0, 3).map((m) => {
            const contenido = (
              <>
                <span className="line-clamp-2 text-[13px] leading-snug">
                  <b className="font-semibold">{primerNombre(m.autor)}:</b> {m.texto || "(un adjunto)"}
                </span>
                <span className="mt-0.5 block text-[11.5px] text-muted-foreground">
                  {ids.length > 1 ? `#${m.canal} · ` : ""}
                  {hace(new Date(Number(m.ts) * 1000).toISOString())}
                </span>
              </>
            );
            const clase = cn("block rounded-lg px-2 py-1.5 transition-colors hover:bg-foreground/[0.04]", m.mencion && "bg-primary/10");
            return (
              <li key={`${m.canal_id}-${m.ts}`}>
                {m.link ? (
                  <a href={m.link} target="_blank" rel="noreferrer" className={clase}>
                    {contenido}
                  </a>
                ) : (
                  <div className={clase}>{contenido}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

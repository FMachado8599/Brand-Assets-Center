"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, BarChart3, Eye, EyeOff, FileDown, Table2, X } from "lucide-react";
import { PLATFORM_NAMES, PlatformIcon } from "@/components/downloads/PlatformIcon";
import { BAR_COLOR, DailyChart, DailyTable, type Bucket } from "@/components/downloads/metrics/DailyChart";
import { BarList, Card, Stat } from "@/components/downloads/metrics/DownloadMetrics";
import { BarAction, BarDivider, BarSegmented, ContextBar } from "@/components/shell/ContextBar";
import { AjustesNav } from "@/components/tareas/comun";
import { toast } from "@/components/ui/toaster";
import type { Platform } from "@/lib/downloads/types";
import { moduloPorId } from "@/lib/modules";
import { supabase } from "@/lib/supabase";
import { cantidadDe, esTipoUso, TIPOS_USO, type AccionUso } from "@/lib/uso/catalogo";
import { cn } from "@/lib/utils";

/* ───────────── Lo que devuelve la base (supabase/migracion-uso.sql) ───────────── */

/** dias: en cuántos días del período entró a la app (de la tabla entradas). */
type Persona = { id: string; nombre: string | null; email: string | null; foto: string | null; ultima: string | null; dias?: number };
type Fila = {
  dia: string;
  user: string | null;
  herramienta: string;
  accion: AccionUso;
  tipo: string | null;
  plataforma: string | null;
  veces: number;
  cantidad: number;
  oficina: number;
  conDato: number;
};
type Hora = { dow: number; hora: number; user: string | null; herramienta: string; accion: AccionUso; veces: number };
type Resumen = { personas: Persona[]; filas: Fila[]; horas: Hora[] };

type Reciente = {
  creado: string;
  user: string | null;
  herramienta: string;
  accion: AccionUso;
  tipo: string | null;
  plataforma: string | null;
  formato: string | null;
  item: string | null;
  cantidad: number;
  desde: string | null;
  oficina: boolean | null;
};
type Item = { herramienta: string; accion: AccionUso; tipo: string | null; plataforma: string | null; item: string; veces: number; cantidad: number; personas: number };
type Detalle = { recientes: Reciente[]; items: Item[] };

type Raw = { personas?: Persona[]; filas?: unknown[][]; horas?: unknown[][] };
type RawDetalle = { recientes?: unknown[][]; items?: unknown[][] };

function leerResumen(raw: Raw | null): Resumen {
  return {
    personas: raw?.personas ?? [],
    filas: (raw?.filas ?? []).map(([dia, user, herramienta, accion, tipo, plataforma, veces, cantidad, oficina, conDato]) => ({
      dia: dia as string,
      user: user as string | null,
      herramienta: herramienta as string,
      accion: accion as AccionUso,
      tipo: tipo as string | null,
      plataforma: plataforma as string | null,
      veces: Number(veces),
      cantidad: Number(cantidad),
      oficina: Number(oficina),
      conDato: Number(conDato),
    })),
    horas: (raw?.horas ?? []).map(([dow, hora, user, herramienta, accion, veces]) => ({
      dow: Number(dow),
      hora: Number(hora),
      user: user as string | null,
      herramienta: herramienta as string,
      accion: accion as AccionUso,
      veces: Number(veces),
    })),
  };
}

function leerDetalle(raw: RawDetalle | null): Detalle {
  return {
    recientes: (raw?.recientes ?? []).map(([creado, user, herramienta, accion, tipo, plataforma, formato, item, cantidad, desde, oficina]) => ({
      creado: creado as string,
      user: user as string | null,
      herramienta: herramienta as string,
      accion: accion as AccionUso,
      tipo: tipo as string | null,
      plataforma: plataforma as string | null,
      formato: formato as string | null,
      item: item as string | null,
      cantidad: Number(cantidad),
      desde: desde as string | null,
      oficina: oficina as boolean | null,
    })),
    items: (raw?.items ?? []).map(([herramienta, accion, tipo, plataforma, item, veces, cantidad, personas]) => ({
      herramienta: herramienta as string,
      accion: accion as AccionUso,
      tipo: tipo as string | null,
      plataforma: plataforma as string | null,
      item: item as string,
      veces: Number(veces),
      cantidad: Number(cantidad),
      personas: Number(personas),
    })),
  };
}

/** Lo que dice la base cuando falla, en castellano. */
function errorDe(err: { code?: string; message?: string }) {
  if (err.code === "42501") return "Tu cuenta no puede ver el uso: es solo para admins de la app.";
  if (err.code === "PGRST202" || err.code === "42883") return "Falta crear el registro de uso en la base: en Supabase → SQL Editor, corré supabase/migracion-uso.sql.";
  return `No se pudo leer el uso (${err.message ?? "error"}). Probá de nuevo.`;
}

/* ───────────── Fechas y textos ───────────── */

type Periodo = "7" | "30" | "90" | "todo";
const PERIODOS: { value: Periodo; label: string }[] = [
  { value: "7", label: "7 días" },
  { value: "30", label: "30 días" },
  { value: "90", label: "90 días" },
  { value: "todo", label: "Todo" },
];

type Metrica = "personas" | "visita" | "copia" | "descarga";
const METRICAS: { value: Metrica; label: string; uno: string; varios: string }[] = [
  { value: "personas", label: "Personas", uno: "persona", varios: "personas" },
  { value: "visita", label: "Visitas", uno: "visita", varios: "visitas" },
  { value: "copia", label: "Copias", uno: "copia", varios: "copias" },
  { value: "descarga", label: "Descargas", uno: "descarga", varios: "descargas" },
];

const SIN_CUENTA = "sin-cuenta";
const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const deClave = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-AR", opts);
const LARGA = fmt({ weekday: "long", day: "numeric", month: "long" });
const CORTA = fmt({ day: "numeric", month: "short" });
const CON_DIA = fmt({ weekday: "short", day: "numeric" });
const CUANDO = fmt({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const n = (v: number) => v.toLocaleString("es-AR");
const plural = (v: number, uno: string, varios: string) => `${n(v)} ${v === 1 ? uno : varios}`;

function desdeDe(p: Periodo) {
  if (p === "todo") return null;
  const d = startOfDay(new Date());
  d.setDate(d.getDate() - (Number(p) - 1));
  return d;
}

const nombreHerramienta = (id: string) => moduloPorId(id)?.label ?? (id === "afuera" ? "afuera" : id);
const plataformaTexto = (p: string | null) => (p && p in PLATFORM_NAMES ? PLATFORM_NAMES[p as Platform] : p);

/** "copió 10 emojis", "bajó 2 videos de Instagram", "5 visitas". */
function frase(accion: AccionUso, tipo: string | null, plataforma: string | null, veces: number, cantidad: number) {
  if (accion === "visita") return plural(veces, "visita", "visitas");
  const de = plataforma ? ` de ${plataformaTexto(plataforma)}` : "";
  return `${accion === "copia" ? "copió" : "bajó"} ${cantidadDe(tipo, cantidad)}${de}`;
}

const sumar = (filas: Fila[], accion: AccionUso) =>
  filas.reduce((s, f) => s + (f.accion !== accion ? 0 : accion === "visita" ? f.veces : f.cantidad), 0);

/* ───────────── CSV ───────────── */

function exportar(filas: Fila[], personas: Map<string, Persona>, periodo: Periodo) {
  // Punto y coma y BOM: así Excel en español lo abre en columnas y con los acentos bien.
  const cols: [string, (f: Fila) => string | number | null][] = [
    ["dia", (f) => f.dia],
    ["persona", (f) => (f.user ? (personas.get(f.user)?.nombre ?? "Sin nombre") : "Cuenta borrada")],
    ["email", (f) => (f.user ? (personas.get(f.user)?.email ?? null) : null)],
    ["herramienta", (f) => nombreHerramienta(f.herramienta)],
    ["accion", (f) => f.accion],
    ["tipo", (f) => f.tipo],
    ["plataforma", (f) => plataformaTexto(f.plataforma)],
    ["veces", (f) => f.veces],
    ["cantidad", (f) => f.cantidad],
    ["desde_oficina", (f) => (f.conDato ? f.oficina : null)],
  ];
  const cell = (v: string | number | null) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.map(([c]) => c).join(";"), ...filas.map((f) => cols.map(([, get]) => cell(get(f))).join(";"))].join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `uso-${periodo === "todo" ? "todo" : `${periodo}-dias`}-${dayKey(new Date())}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

/* ───────────── Piezas ───────────── */

function Avatar({ persona, className }: { persona: Persona | null; className?: string }) {
  const [roto, setRoto] = useState(false);
  const iniciales = (persona?.nombre ?? persona?.email ?? "?")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
  return persona?.foto && !roto ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={persona.foto}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setRoto(true)}
      className={cn("h-7 w-7 shrink-0 rounded-full object-cover", className)}
    />
  ) : (
    <span aria-hidden className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full bg-secondary text-[10px] font-semibold", className)}>
      {iniciales || "?"}
    </span>
  );
}

function IconoHerramienta({ id, className }: { id: string; className?: string }) {
  const Icon = moduloPorId(id)?.icon;
  return Icon ? <Icon aria-hidden className={cn("h-4 w-4 shrink-0", className)} /> : null;
}

/** Día de la semana × hora: cuándo se usa la app. Un solo tono, más oscuro donde hay más. */
function Calor({ horas }: { horas: Hora[] }) {
  const [activa, setActiva] = useState<string | null>(null);
  const celdas = new Map<string, { veces: number; gente: Set<string> }>();
  for (const h of horas) {
    const k = `${h.dow}:${h.hora}`;
    const c = celdas.get(k) ?? { veces: 0, gente: new Set<string>() };
    c.veces += h.veces;
    if (h.user) c.gente.add(h.user);
    celdas.set(k, c);
  }
  const conDato = horas.map((h) => h.hora);
  const desde = Math.min(8, ...conDato);
  const hasta = Math.max(19, ...conDato);
  const columnas = Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
  const max = Math.max(1, ...[...celdas.values()].map((c) => c.veces));
  // Cinco escalones del mismo ocre (sobre la tarjeta: anda en modo día y en modo noche).
  const paso = (v: number) => (v ? Math.min(4, Math.floor((v / max) * 5 - 1e-9)) : -1);
  const ALFAS = [0.18, 0.36, 0.55, 0.78, 1];
  const describir = (dow: number, hora: number) => {
    const c = celdas.get(`${dow}:${hora}`);
    const dia = DIAS[dow - 1];
    return c
      ? `${dia[0].toUpperCase()}${dia.slice(1)}, de ${hora} a ${hora + 1} h: ${plural(c.veces, "acción", "acciones")} de ${plural(c.gente.size, "persona", "personas")}`
      : `${dia[0].toUpperCase()}${dia.slice(1)}, de ${hora} a ${hora + 1} h: nada`;
  };
  const [dowActiva, horaActiva] = activa ? activa.split(":").map(Number) : [0, 0];

  return (
    <div>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[20rem] border-separate border-spacing-[2px] text-[10px] text-muted-foreground">
          <thead>
            <tr>
              <th className="w-8" />
              {columnas.map((h) => (
                <th key={h} scope="col" className="font-normal tabular-nums">
                  {h % 2 === 0 ? h : ""}
                  <span className="sr-only">{h % 2 === 0 ? " h" : `${h} h`}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DIAS.map((dia, i) => (
              <tr key={dia}>
                <th scope="row" className="pr-1 text-left font-normal capitalize">
                  {dia.slice(0, 3)}
                </th>
                {columnas.map((h) => {
                  const k = `${i + 1}:${h}`;
                  const c = celdas.get(k);
                  const s = paso(c?.veces ?? 0);
                  return (
                    <td key={h} className="p-0">
                      <button
                        type="button"
                        aria-label={describir(i + 1, h)}
                        onPointerEnter={() => setActiva(k)}
                        onPointerLeave={() => setActiva((a) => (a === k ? null : a))}
                        onFocus={() => setActiva(k)}
                        onBlur={() => setActiva((a) => (a === k ? null : a))}
                        className={cn(
                          "block h-6 w-full min-w-[14px] rounded-[4px] outline-none focus-visible:ring-2 focus-visible:ring-foreground/40",
                          s < 0 && "bg-secondary/70",
                          activa === k && "ring-2 ring-foreground/50"
                        )}
                        style={s >= 0 ? { background: BAR_COLOR, opacity: ALFAS[s] } : undefined}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <p aria-live="polite" className="min-h-[1rem]">
          {activa ? describir(dowActiva, horaActiva) : "Pasá el mouse (o el foco) por un cuadrito para ver el detalle."}
        </p>
        <span className="inline-flex items-center gap-1" aria-hidden>
          Menos
          {ALFAS.map((a) => (
            <span key={a} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: BAR_COLOR, opacity: a }} />
          ))}
          Más
        </span>
      </div>
    </div>
  );
}

/* ───────────── La página ───────────── */

export function UsoView() {
  const [periodo, setPeriodo] = useState<Periodo>("30");
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persona, setPersona] = useState<string | null>(null);
  const [herramienta, setHerramienta] = useState<string | null>(null);
  const [metrica, setMetrica] = useState<Metrica>("personas");
  const [vistaTabla, setVistaTabla] = useState(false);
  const [detalle, setDetalle] = useState<Detalle | null>(null);
  const [conVisitas, setConVisitas] = useState(false);
  const [limite, setLimite] = useState(100);

  const desde = useMemo(() => desdeDe(periodo), [periodo]);
  // "Todo" va por semana: así no crece sin límite con los meses.
  const semanal = periodo === "todo";

  useEffect(() => {
    let vivo = true;
    setCargando(true);
    Promise.resolve(supabase.rpc("uso_resumen", { p_desde: desde?.toISOString() ?? null, p_semanal: semanal }))
      .then(({ data, error: err }) => {
        if (!vivo) return;
        if (err) throw err;
        setResumen(leerResumen(data as Raw));
        setError(null);
      })
      .catch((err: { code?: string; message?: string }) => vivo && setError(errorDe(err)))
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [desde, semanal]);

  useEffect(() => setLimite(100), [desde, persona, herramienta, conVisitas]);

  useEffect(() => {
    if (error) return;
    let vivo = true;
    Promise.resolve(
      supabase.rpc("uso_detalle", {
        p_desde: desde?.toISOString() ?? null,
        p_user: persona && persona !== SIN_CUENTA ? persona : null,
        p_herramienta: herramienta,
        p_visitas: conVisitas,
        p_limite: limite,
      })
    )
      .then(({ data, error: err }) => vivo && !err && setDetalle(leerDetalle(data as RawDetalle)))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [desde, persona, herramienta, conVisitas, limite, error]);

  const personas = useMemo(() => new Map((resumen?.personas ?? []).map((p) => [p.id, p])), [resumen]);
  const claveDe = (user: string | null) => user ?? SIN_CUENTA;
  const personaDe = (key: string): Persona | null => (key === SIN_CUENTA ? null : (personas.get(key) ?? null));
  const nombreDe = (key: string) => (key === SIN_CUENTA ? "Cuenta borrada" : (personas.get(key)?.nombre ?? "Sin nombre"));

  const visibles = useMemo(
    () => (resumen?.filas ?? []).filter((f) => (!persona || claveDe(f.user) === persona) && (!herramienta || f.herramienta === herramienta)),
    [resumen, persona, herramienta]
  );
  const horasVisibles = useMemo(
    () => (resumen?.horas ?? []).filter((h) => (!persona || claveDe(h.user) === persona) && (!herramienta || h.herramienta === herramienta)),
    [resumen, persona, herramienta]
  );

  const datos = useMemo(() => {
    const gente = new Set(visibles.filter((f) => f.user).map((f) => f.user!));

    // Por día (o semana): de la primera fecha del período a hoy, también los días sin nada.
    const hoy = startOfDay(new Date());
    const inicio = (d: Date) => {
      const s = startOfDay(d);
      if (semanal) s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
      return s;
    };
    const dias = (resumen?.filas ?? []).map((f) => f.dia).sort();
    const primero = desde ?? (dias.length ? deClave(dias[0]) : hoy);
    const total = Math.round((hoy.getTime() - primero.getTime()) / 86_400_000) + 1;
    const porDia = new Map<string, { gente: Set<string>; visita: number; copia: number; descarga: number }>();
    for (const f of visibles) {
      const b = porDia.get(f.dia) ?? { gente: new Set<string>(), visita: 0, copia: 0, descarga: 0 };
      if (f.user) b.gente.add(f.user);
      b[f.accion] += f.accion === "visita" ? f.veces : f.cantidad;
      porDia.set(f.dia, b);
    }
    const buckets: Bucket[] = [];
    for (let d = inicio(primero); d <= hoy; d.setDate(d.getDate() + (semanal ? 7 : 1))) {
      const key = dayKey(d);
      const b = porDia.get(key);
      const valores: Record<Metrica, number> = {
        personas: b?.gente.size ?? 0,
        visita: b?.visita ?? 0,
        copia: b?.copia ?? 0,
        descarga: b?.descarga ?? 0,
      };
      buckets.push({
        key,
        label: semanal ? `semana del ${CORTA.format(d)}` : LARGA.format(d),
        short: !semanal && total <= 8 ? CON_DIA.format(d) : CORTA.format(d),
        total: valores[metrica],
        partes: METRICAS.filter((m) => m.value !== metrica).map((m) => ({ key: m.value, label: m.label, value: valores[m.value] })),
      });
    }

    // Por herramienta.
    const herramientas = new Map<string, { gente: Set<string>; visita: number; copia: number; descarga: number }>();
    for (const f of visibles) {
      const h = herramientas.get(f.herramienta) ?? { gente: new Set<string>(), visita: 0, copia: 0, descarga: 0 };
      if (f.user) h.gente.add(f.user);
      h[f.accion] += f.accion === "visita" ? f.veces : f.cantidad;
      herramientas.set(f.herramienta, h);
    }

    // Por persona.
    const porPersona = new Map<string, { visita: number; copia: number; descarga: number; usos: Map<string, number>; oficina: number; conDato: number }>();
    for (const f of visibles) {
      const key = claveDe(f.user);
      const p = porPersona.get(key) ?? { visita: 0, copia: 0, descarga: 0, usos: new Map<string, number>(), oficina: 0, conDato: 0 };
      const cuanto = f.accion === "visita" ? f.veces : f.cantidad;
      p[f.accion] += cuanto;
      p.usos.set(f.herramienta, (p.usos.get(f.herramienta) ?? 0) + f.veces);
      p.oficina += f.oficina;
      p.conDato += f.conDato;
      porPersona.set(key, p);
    }

    // Qué se hizo en cada herramienta, en frases.
    const frases = new Map<string, { total: number; partes: Map<string, { accion: AccionUso; tipo: string | null; plataforma: string | null; veces: number; cantidad: number }> }>();
    for (const f of visibles) {
      const h = frases.get(f.herramienta) ?? { total: 0, partes: new Map() };
      const k = `${f.accion}:${f.tipo ?? ""}:${f.plataforma ?? ""}`;
      const p = h.partes.get(k) ?? { accion: f.accion, tipo: f.tipo, plataforma: f.plataforma, veces: 0, cantidad: 0 };
      p.veces += f.veces;
      p.cantidad += f.cantidad;
      h.partes.set(k, p);
      h.total += f.accion === "visita" ? 0 : f.cantidad;
      frases.set(f.herramienta, h);
    }
    const ORDEN: Record<AccionUso, number> = { copia: 0, descarga: 1, visita: 2 };

    const conDato = visibles.reduce((s, f) => s + f.conDato, 0);
    return {
      gente: gente.size,
      visitas: sumar(visibles, "visita"),
      copias: sumar(visibles, "copia"),
      descargas: sumar(visibles, "descarga"),
      oficina: visibles.reduce((s, f) => s + f.oficina, 0),
      conDato,
      buckets,
      herramientas: [...herramientas.entries()].sort(
        (a, b) => b[1].gente.size - a[1].gente.size || b[1].visita + b[1].copia + b[1].descarga - (a[1].visita + a[1].copia + a[1].descarga)
      ),
      personas: [...porPersona.entries()].sort((a, b) => b[1].visita + b[1].copia + b[1].descarga - (a[1].visita + a[1].copia + a[1].descarga)),
      frases: [...frases.entries()]
        .map(([id, h]) => ({
          id,
          total: h.total,
          partes: [...h.partes.values()].sort((a, b) => ORDEN[a.accion] - ORDEN[b.accion] || b.cantidad - a.cantidad),
        }))
        .sort((a, b) => b.total - a.total || b.partes.length - a.partes.length),
    };
  }, [visibles, resumen, desde, semanal, metrica]);

  const periodoTexto = periodo === "todo" ? "desde que se empezó a registrar" : `en los últimos ${periodo} días`;
  const metricaInfo = METRICAS.find((m) => m.value === metrica)!;
  const elegirPersona = (key: string) => setPersona((v) => (v === key ? null : key));
  const elegirHerramienta = (id: string) => setHerramienta((v) => (v === id ? null : id));
  const quien = persona ? nombreDe(persona) : null;

  return (
    <div className="min-h-screen">
      <ContextBar>
        <AjustesNav />
        <BarDivider />
        <BarSegmented<Periodo> label="Período" value={periodo} onChange={setPeriodo} options={PERIODOS} />
        <BarDivider />
        <BarAction
          label="Exportar CSV"
          icon={FileDown}
          disabled={!visibles.length}
          onClick={() => {
            try {
              exportar(visibles, personas, periodo);
            } catch {
              toast("No se pudo armar el archivo.", "error");
            }
          }}
        />
      </ContextBar>

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-[6.5rem] sm:px-6">
        <div className="mb-6 text-center">
          <h1 className="font-display text-4xl leading-none tracking-[-0.01em] sm:text-5xl">Uso</h1>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
            Quién usa cada herramienta, cuándo y qué copia o baja, {periodoTexto}. Las recargas no cuentan como visita. Solo lo ven los
            admins.
          </p>
        </div>

        {(persona || herramienta) && (
          <div className="mb-4 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-muted-foreground">Mostrando solo:</span>
            {persona && (
              <button
                type="button"
                onClick={() => setPersona(null)}
                aria-label={`Quitar el filtro de ${quien}`}
                className="inline-flex items-center gap-1.5 rounded-full border bg-card py-0.5 pl-0.5 pr-2 font-medium hover:border-foreground/30"
              >
                <Avatar persona={personaDe(persona)} className="h-5 w-5" />
                {quien}
                <X className="h-3 w-3" />
              </button>
            )}
            {herramienta && (
              <button
                type="button"
                onClick={() => setHerramienta(null)}
                aria-label={`Quitar el filtro de ${nombreHerramienta(herramienta)}`}
                className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2 py-0.5 font-medium hover:border-foreground/30"
              >
                <IconoHerramienta id={herramienta} className="h-3.5 w-3.5" />
                {nombreHerramienta(herramienta)}
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}

        {error ? (
          <p className="mx-auto flex max-w-md items-start gap-2 rounded-2xl border bg-card p-4 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        ) : !resumen ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-busy>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-24 rounded-3xl" />
            ))}
          </div>
        ) : (
          <div className={cn("space-y-4 transition-opacity", cargando && "opacity-50")} aria-busy={cargando}>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat
                label="Personas"
                value={n(datos.gente)}
                sub={datos.conDato ? `${Math.round((datos.oficina / datos.conDato) * 100)}% de lo que hicieron, desde la oficina` : "usaron la app"}
              />
              <Stat label="Visitas" value={n(datos.visitas)} sub="páginas abiertas, sin recargas" />
              <Stat label="Copias" value={n(datos.copias)} sub="cosas copiadas al portapapeles" />
              <Stat label="Descargas" value={n(datos.descargas)} sub="archivos bajados" />
            </div>

            {!visibles.length ? (
              <p className="rounded-3xl border bg-card p-8 text-center text-sm text-muted-foreground">
                {resumen.filas.length ? "Nada con estos filtros." : `Todavía no hay nada anotado ${periodoTexto}.`}
              </p>
            ) : (
              <>
                <Card
                  title={`${metricaInfo.label} por ${semanal ? "semana" : "día"}`}
                  hint="Pasá el mouse (o el foco) por una columna para ver el detalle."
                  action={
                    <button
                      type="button"
                      onClick={() => setVistaTabla((v) => !v)}
                      aria-pressed={vistaTabla}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium hover:border-foreground/30"
                    >
                      {vistaTabla ? <BarChart3 className="h-3.5 w-3.5" /> : <Table2 className="h-3.5 w-3.5" />}
                      {vistaTabla ? "Ver gráfico" : "Ver tabla"}
                    </button>
                  }
                >
                  <div role="radiogroup" aria-label="Qué mostrar" className="mb-4 inline-flex flex-wrap rounded-full border p-0.5">
                    {METRICAS.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        role="radio"
                        aria-checked={metrica === m.value}
                        onClick={() => setMetrica(m.value)}
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
                          metrica === m.value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  {vistaTabla ? (
                    <DailyTable buckets={datos.buckets} totalLabel={metricaInfo.label} />
                  ) : (
                    <DailyChart buckets={datos.buckets} unidad={(v) => plural(v, metricaInfo.uno, metricaInfo.varios)} />
                  )}
                </Card>

                <div className="grid gap-4 md:grid-cols-2">
                  <Card title="Por herramienta" hint="Cuántas personas la usaron. Tocá una para ver solo esa.">
                    <BarList
                      porcentaje={false}
                      picked={herramienta}
                      onPick={elegirHerramienta}
                      items={datos.herramientas.map(([id, h]) => ({
                        key: id,
                        name: nombreHerramienta(id),
                        value: h.gente.size,
                        label: (
                          <>
                            <IconoHerramienta id={id} className="text-muted-foreground" />
                            <span className="truncate">{nombreHerramienta(id)}</span>
                            <span className="truncate text-xs text-muted-foreground">
                              {[
                                h.visita && plural(h.visita, "visita", "visitas"),
                                h.copia && plural(h.copia, "copia", "copias"),
                                h.descarga && plural(h.descarga, "descarga", "descargas"),
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </>
                        ),
                      }))}
                    />
                  </Card>

                  <Card title="Cuándo" hint={`Por día de la semana y hora, ${periodoTexto}.`}>
                    <Calor horas={horasVisibles} />
                  </Card>
                </div>

                <Card
                  title={quien ? `Lo que hizo ${quien}` : herramienta ? `Lo que se hizo en ${nombreHerramienta(herramienta)}` : "Lo que se hizo"}
                  hint="En cada herramienta: lo que se copió, lo que se bajó y cuántas visitas."
                >
                  <ul className="divide-y">
                    {datos.frases.map((h) => (
                      <li key={h.id} className="flex flex-col gap-1 py-2 text-sm sm:flex-row sm:items-baseline sm:gap-3">
                        <span className="flex w-40 shrink-0 items-center gap-2 font-medium">
                          <IconoHerramienta id={h.id} className="text-muted-foreground" />
                          {nombreHerramienta(h.id)}
                        </span>
                        <span className="text-muted-foreground">
                          {h.partes.map((p, i) => (
                            <span key={i}>
                              {i > 0 && " · "}
                              <span className={cn(p.accion !== "visita" && "text-foreground")}>{frase(p.accion, p.tipo, p.plataforma, p.veces, p.cantidad)}</span>
                            </span>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>

                <Card title="Por persona" hint="Tocá a alguien para ver solo lo suyo.">
                  <div className="relative -mx-5 overflow-x-auto">
                    <table className="w-full min-w-[44rem] text-sm">
                      <thead className="text-xs text-muted-foreground">
                        <tr className="border-b">
                          <th className="px-5 py-2 text-left font-medium">Persona</th>
                          <th className="px-2 py-2 text-right font-medium">Visitas</th>
                          <th className="px-2 py-2 text-right font-medium">Copias</th>
                          <th className="px-2 py-2 text-right font-medium">Descargas</th>
                          <th className="px-2 py-2 text-left font-medium">Lo que más usa</th>
                          <th className="px-2 py-2 text-right font-medium">Oficina</th>
                          <th className="px-2 py-2 text-right font-medium">
                            <abbr title="En cuántos días del período entró a la app" className="no-underline">Días</abbr>
                          </th>
                          <th className="px-5 py-2 text-right font-medium">Última vez</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {datos.personas.map(([key, p]) => {
                          const top = [...p.usos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
                          const ultima = personaDe(key)?.ultima;
                          const dias = personaDe(key)?.dias;
                          return (
                            <tr key={key} className={cn(persona === key && "bg-secondary/70")}>
                              <td className="px-5 py-2">
                                <button
                                  type="button"
                                  onClick={() => elegirPersona(key)}
                                  aria-pressed={persona === key}
                                  className="flex min-w-0 items-center gap-2 rounded-lg text-left hover:underline"
                                >
                                  <Avatar persona={personaDe(key)} />
                                  <span className="min-w-0">
                                    <span className="block truncate font-medium">{nombreDe(key)}</span>
                                    {personaDe(key)?.email && personaDe(key)?.nombre !== personaDe(key)?.email && (
                                      <span className="block truncate text-xs text-muted-foreground">{personaDe(key)?.email}</span>
                                    )}
                                  </span>
                                </button>
                              </td>
                              <td className="px-2 py-2 text-right tabular-nums">{p.visita || "–"}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{p.copia || "–"}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{p.descarga || "–"}</td>
                              <td className="px-2 py-2">
                                <span className="flex items-center gap-2 text-muted-foreground">
                                  {top.map(([id]) => (
                                    <span key={id} title={nombreHerramienta(id)} className="inline-flex items-center gap-1 text-xs">
                                      <IconoHerramienta id={id} className="h-3.5 w-3.5" />
                                      <span className="hidden lg:inline">{nombreHerramienta(id)}</span>
                                      <span className="sr-only lg:hidden">{nombreHerramienta(id)}</span>
                                    </span>
                                  ))}
                                </span>
                              </td>
                              <td className="px-2 py-2 text-right tabular-nums text-muted-foreground">
                                {p.conDato ? `${Math.round((p.oficina / p.conDato) * 100)}%` : "–"}
                              </td>
                              <td className="px-2 py-2 text-right tabular-nums">{dias || "–"}</td>
                              <td className="whitespace-nowrap px-5 py-2 text-right text-xs text-muted-foreground">
                                {ultima ? CUANDO.format(new Date(ultima)) : "–"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>

                {!!detalle?.items.length && (
                  <Card title="Lo más usado" hint="Lo que más se copió o se bajó: el emoji, el ícono, el cliente…">
                    <ol className="space-y-2">
                      {detalle.items.slice(0, 15).map((it, i) => (
                        <li key={`${it.herramienta}:${it.accion}:${it.tipo}:${it.item}`} className="flex items-center gap-3 text-sm">
                          <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                          {it.plataforma && it.plataforma in PLATFORM_NAMES ? (
                            <PlatformIcon platform={it.plataforma as Platform} className="text-muted-foreground" />
                          ) : (
                            <IconoHerramienta id={it.herramienta} className="text-muted-foreground" />
                          )}
                          <span className="min-w-0 flex-1 truncate" title={it.item}>
                            {it.item}
                            <span className="text-muted-foreground">
                              {" "}
                              · {nombreHerramienta(it.herramienta)}
                              {it.tipo && esTipoUso(it.tipo) ? ` · ${TIPOS_USO[it.tipo][0]}` : ""}
                            </span>
                          </span>
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                            <span className="font-medium text-foreground">{n(it.cantidad)}</span>{" "}
                            {it.accion === "copia" ? (it.cantidad === 1 ? "copia" : "copias") : it.cantidad === 1 ? "descarga" : "descargas"} ·{" "}
                            {plural(it.personas, "persona", "personas")}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </Card>
                )}

                <Card
                  title="Actividad reciente"
                  hint="Lo último que pasó, de lo más nuevo a lo más viejo."
                  action={
                    <button
                      type="button"
                      onClick={() => setConVisitas((v) => !v)}
                      aria-pressed={conVisitas}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium hover:border-foreground/30"
                    >
                      {conVisitas ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {conVisitas ? "Sin visitas" : "Con visitas"}
                    </button>
                  }
                >
                  {!detalle ? (
                    <div className="skeleton h-32 rounded-2xl" />
                  ) : (
                    <>
                      <div className="relative -mx-5 overflow-x-auto">
                        <table className="w-full min-w-[40rem] text-sm">
                          <thead className="text-xs text-muted-foreground">
                            <tr className="border-b">
                              <th className="px-5 py-2 text-left font-medium">Cuándo</th>
                              <th className="px-2 py-2 text-left font-medium">Quién</th>
                              <th className="px-2 py-2 text-left font-medium">Dónde</th>
                              <th className="px-2 py-2 text-left font-medium">Qué</th>
                              <th className="px-5 py-2 text-left font-medium">Desde</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {detalle.recientes
                              .filter((r) => persona !== SIN_CUENTA || !r.user)
                              .map((r, i) => (
                                <tr key={`${r.creado}:${i}`}>
                                  <td className="whitespace-nowrap px-5 py-2 text-xs text-muted-foreground">{CUANDO.format(new Date(r.creado))}</td>
                                  <td className="px-2 py-2">
                                    <span className="flex items-center gap-2">
                                      <Avatar persona={personaDe(claveDe(r.user))} className="h-6 w-6" />
                                      <span className="truncate">{nombreDe(claveDe(r.user))}</span>
                                    </span>
                                  </td>
                                  <td className="whitespace-nowrap px-2 py-2">
                                    <span className="inline-flex items-center gap-1.5">
                                      <IconoHerramienta id={r.herramienta} className="h-3.5 w-3.5 text-muted-foreground" />
                                      {nombreHerramienta(r.herramienta)}
                                    </span>
                                  </td>
                                  <td className="max-w-[18rem] px-2 py-2">
                                    <span className="block truncate" title={r.item ?? undefined}>
                                      {r.accion === "visita" ? (
                                        <span className="text-muted-foreground">
                                          Entró{r.desde && r.desde !== r.herramienta ? ` desde ${r.desde === "afuera" ? "afuera" : nombreHerramienta(r.desde)}` : ""}
                                        </span>
                                      ) : (
                                        <>
                                          {frase(r.accion, r.tipo, r.plataforma, 1, r.cantidad).replace(/^./, (c) => c.toUpperCase())}
                                          {r.formato && <span className="text-xs text-muted-foreground"> · {r.formato}</span>}
                                          {r.item && <span className="text-muted-foreground"> · {r.item}</span>}
                                        </>
                                      )}
                                    </span>
                                  </td>
                                  <td
                                    className="whitespace-nowrap px-5 py-2 text-muted-foreground"
                                    title={r.oficina === null ? "No se pudo saber" : undefined}
                                  >
                                    {r.oficina === true ? "Oficina" : r.oficina === false ? "Afuera" : "–"}
                                  </td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                      {!detalle.recientes.length && <p className="py-4 text-center text-sm text-muted-foreground">Nada todavía.</p>}
                      {detalle.recientes.length >= limite && limite < 1000 && (
                        <button
                          type="button"
                          onClick={() => setLimite((v) => Math.min(1000, v + 200))}
                          className="mt-3 w-full rounded-full border py-1.5 text-xs font-medium hover:border-foreground/30"
                        >
                          Ver más
                        </button>
                      )}
                    </>
                  )}
                </Card>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

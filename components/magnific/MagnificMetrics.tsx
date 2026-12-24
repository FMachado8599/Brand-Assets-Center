"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import type { Creacion, MetricasMagnific } from "@/lib/magnific/metricas.server";

const SIN_MARCA = "__sin_marca__";
const ORIGEN = { app: "Space armado por la app", manual: "Space a mano", fuera: "Fuera de un Space" } as const;
const n = (v: number) => Math.round(v).toLocaleString("es-AR");

function meses() {
  const hoy = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return { value, label: new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" }).format(d) };
  });
}

/** Agrupa por una clave y suma cantidad y créditos, de más a menos créditos. */
function agrupar(lista: Creacion[], clave: (c: Creacion) => string) {
  const m = new Map<string, { nombre: string; cantidad: number; creditos: number }>();
  for (const c of lista) {
    const k = clave(c);
    const f = m.get(k) ?? { nombre: k, cantidad: 0, creditos: 0 };
    f.cantidad += 1;
    f.creditos += c.creditos;
    m.set(k, f);
  }
  return [...m.values()].sort((a, b) => b.creditos - a.creditos || b.cantidad - a.cantidad);
}

function Tarjeta({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className="mt-1 font-display text-3xl leading-none">{valor}</p>
      {nota && <p className="mt-1.5 text-xs text-muted-foreground">{nota}</p>}
    </div>
  );
}

function Tabla({ titulo, filas }: { titulo: string; filas: { nombre: string; cantidad: number; creditos: number }[] }) {
  const max = Math.max(1, ...filas.map((f) => f.creditos));
  return (
    <section className="rounded-2xl border bg-card p-4">
      <h2 className="text-sm font-semibold">{titulo}</h2>
      {filas.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Sin datos en este mes.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {filas.map((f) => (
            <li key={f.nombre} className="text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate">{f.nombre}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {n(f.cantidad)} · {n(f.creditos)} créd.
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${(f.creditos / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function MagnificMetrics() {
  const opciones = useMemo(meses, []);
  const [mes, setMes] = useState(opciones[0].value);
  const [proyecto, setProyecto] = useState("");
  const [marca, setMarca] = useState("");
  const [datos, setDatos] = useState<MetricasMagnific | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError(null);
    fetch(`/api/magnific/metricas?mes=${mes}`)
      .then(async (r) => {
        const j = await r.json().catch(() => null);
        if (!r.ok) throw new Error(j?.error ?? "No se pudieron leer las métricas");
        return j as MetricasMagnific;
      })
      .then((j) => vigente && (setDatos(j), setProyecto(""), setMarca("")))
      .catch((e: Error) => vigente && (setDatos(null), setError(e.message)))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [mes]);

  const lista = useMemo(
    () =>
      (datos?.creaciones ?? []).filter(
        (c) => (!proyecto || c.proyectoId === proyecto) && (!marca || (marca === SIN_MARCA ? !c.marca : c.marca === marca)),
      ),
    [datos, proyecto, marca],
  );
  const marcas = useMemo(
    () => [...new Set((datos?.creaciones ?? []).map((c) => c.marca).filter((m): m is string => Boolean(m)))].sort(),
    [datos],
  );
  const imagenes = lista.filter((c) => c.tipo === "imagen");
  const videos = lista.filter((c) => c.tipo === "video");
  const suma = (l: Creacion[]) => l.reduce((t, c) => t + c.creditos, 0);

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-[6.5rem] sm:px-6">
      <h1 className="font-display text-4xl leading-none">Métricas de Magnific</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Lo que se generó en la cuenta del estudio. No incluye lo que se sube, solo lo que se genera o edita.
      </p>

      <div className="mt-5 flex flex-wrap gap-3">
        <select
          value={mes}
          onChange={(e) => setMes(e.target.value)}
          className="h-9 rounded-full border bg-card px-3 text-sm capitalize"
          aria-label="Mes"
        >
          {opciones.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={proyecto}
          onChange={(e) => setProyecto(e.target.value)}
          className="h-9 rounded-full border bg-card px-3 text-sm"
          aria-label="Proyecto"
          disabled={!datos}
        >
          <option value="">Todos los proyectos</option>
          {(datos?.proyectos ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
        <select
          value={marca}
          onChange={(e) => setMarca(e.target.value)}
          className="h-9 rounded-full border bg-card px-3 text-sm"
          aria-label="Marca"
          disabled={!datos}
        >
          <option value="">Todas las marcas</option>
          {marcas.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
          <option value={SIN_MARCA}>Sin marca</option>
        </select>
        {cargando && <Loader2 className="h-5 w-5 animate-spin self-center text-muted-foreground" aria-label="Cargando" />}
      </div>

      {error && (
        <p className="mt-6 flex items-center gap-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" /> {error}
        </p>
      )}

      {datos && (
        <>
          {datos.cortado && (
            <p className="mt-4 text-xs text-muted-foreground">
              Este mes tiene muchísimas creaciones: se leyeron las más recientes, no todas.
            </p>
          )}
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tarjeta titulo="Imágenes" valor={n(imagenes.length)} nota={`${n(suma(imagenes))} créditos`} />
            <Tarjeta titulo="Videos" valor={n(videos.length)} nota={`${n(suma(videos))} créditos`} />
            <Tarjeta titulo="Créditos del mes" valor={n(suma(lista))} />
            <Tarjeta
              titulo="Créditos del plan"
              valor={datos.creditos ? n(datos.creditos.disponibles) : "—"}
              nota={datos.creditos ? `quedan de ${n(datos.creditos.plan)}` : undefined}
            />
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Tabla titulo="Modelos más usados" filas={agrupar(lista, (c) => c.modelo)} />
            <Tabla titulo="Herramientas" filas={agrupar(lista, (c) => c.herramienta)} />
            <Tabla titulo="Por marca (Spaces armados por la app)" filas={agrupar(lista, (c) => c.marca ?? "Sin marca")} />
            <Tabla titulo="De dónde salió" filas={agrupar(lista, (c) => ORIGEN[c.origen])} />
            <Tabla titulo="Por proyecto de Magnific" filas={agrupar(lista, (c) => c.proyecto)} />
            <section className="rounded-2xl border bg-card p-4 text-sm">
              <h2 className="font-semibold">Qué no se puede medir</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted-foreground">
                <li>Quién generó: la cuenta de Magnific es una sola, así que todo figura a nombre del estudio.</li>
                <li>
                  Marca: sale de la presentación a la que la app le armó el Space. Los Spaces hechos a mano no tienen marca, y "fuera de un
                  Space" mezcla el generador directo con versiones viejas de un nodo (de cada nodo solo queda su última creación).
                </li>
                {datos.spacesSinLeer > 0 && (
                  <li>No alcanzó el tiempo de leer {n(datos.spacesSinLeer)} Spaces: lo suyo figura fuera de un Space.</li>
                )}
                <li>Tarea o pieza: todavía no se ata (hace falta ubicar cada nodo en su pieza).</li>
              </ul>
            </section>
          </div>
        </>
      )}
    </main>
  );
}

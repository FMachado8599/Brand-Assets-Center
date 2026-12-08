"use client";

import { useEffect, useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { ContextBar } from "@/components/shell/ContextBar";
import { useNovedades } from "@/components/shell/Novedades";
import { diaSemanaNovedad, mesNovedad, TIPO_NOVEDAD, type Novedad, type TipoNovedad } from "@/lib/novedades";
import { cn } from "@/lib/utils";
import { Chips, Destacada, opcionesDe, porFecha, Tarjeta, type FiltroTipo } from "./piezas";

/**
 * /novedades: todo lo que se sumó, mejoró o arregló (lib/novedades.ts), por mes y por día, para leerlo
 * con calma. Lo que la persona no había visto queda marcado mientras está acá, y al entrar ya cuenta
 * como visto (el panel que se abre al entrar no lo vuelve a mostrar). Cada novedad tiene su link:
 * /novedades#id lleva hasta ella.
 */

const TIPOS: TipoNovedad[] = ["nuevo", "mejora", "arreglo"];

const diaDe = (iso: string) => Number(iso.slice(8, 10));
const mesCorto = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("es-AR", { month: "short" }).format(new Date(y, m - 1, d)).replace(".", "");
};

/** Por mes ("2026-12") y, adentro, por día. */
function porMes(lista: Novedad[]) {
  return porFecha(lista).reduce<[string, [string, Novedad[]][]][]>((acc, dia) => {
    const mes = dia[0].slice(0, 7);
    const ultimo = acc[acc.length - 1];
    if (ultimo && ultimo[0] === mes) ultimo[1].push(dia);
    else acc.push([mes, [dia]]);
    return acc;
  }, []);
}

export function NovedadesView() {
  const { visibles, sinVer, listo, marcarVistas } = useNovedades();
  const [nuevas, setNuevas] = useState<Set<string> | null>(null);
  const [filtro, setFiltro] = useState<FiltroTipo>("todo");
  const [soloNuevas, setSoloNuevas] = useState(false);
  const [foco, setFoco] = useState<string | null>(null);

  // Lo que no había visto se anota al llegar (para marcarlo acá) y pasa a visto.
  useEffect(() => {
    if (!listo || nuevas) return;
    setNuevas(new Set(sinVer.map((n) => n.id)));
    if (sinVer.length) marcarVistas();
  }, [listo, nuevas, sinVer, marcarVistas]);

  // Un link a una novedad (/novedades#id): se va hasta ella y se resalta un momento.
  useEffect(() => {
    const ir = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const el = id ? document.getElementById(id) : null;
      if (!el) return;
      setFoco(id);
      requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "start" }));
    };
    ir();
    window.addEventListener("hashchange", ir);
    return () => window.removeEventListener("hashchange", ir);
  }, [visibles.length]);
  useEffect(() => {
    if (!foco) return;
    const t = setTimeout(() => setFoco(null), 2500);
    return () => clearTimeout(t);
  }, [foco]);

  const lista = useMemo(
    () => visibles.filter((n) => (filtro === "todo" || n.tipo === filtro) && (!soloNuevas || nuevas?.has(n.id))),
    [visibles, filtro, soloNuevas, nuevas]
  );
  const meses = porMes(lista);
  const cuantasNuevas = nuevas?.size ?? 0;

  return (
    <>
      <ContextBar>
        <span className="px-2 text-sm font-semibold tracking-tight text-cream">Novedades</span>
      </ContextBar>

      <main className="mx-auto max-w-5xl px-4 pb-24 pt-[5.5rem] sm:px-6">
        <section className="relative overflow-hidden rounded-[1.75rem] bg-primary px-6 pb-8 pt-9 text-primary-foreground sm:px-10 sm:pb-10 sm:pt-12">
          <Sparkles aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-64 w-64 rotate-12 opacity-[0.12]" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em]">Herramientas</p>
          <h1 className="mt-2 font-display text-6xl leading-[0.9] tracking-[-0.01em] sm:text-8xl">Novedades</h1>
          <p className="mt-4 max-w-xl text-sm text-primary-foreground/75 sm:text-base">
            Lo que se sumó, se mejoró y se arregló, a medida que llega al estudio. Cuando hay algo nuevo te lo mostramos una vez, al
            entrar; acá queda todo para leerlo con calma.
          </p>
          <dl className="mt-7 flex flex-wrap gap-x-10 gap-y-4">
            {TIPOS.map((t) => (
              <div key={t}>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary-foreground/60">{TIPO_NOVEDAD[t].plural}</dt>
                <dd className="font-display text-4xl tabular-nums sm:text-5xl">{visibles.filter((n) => n.tipo === t).length}</dd>
              </div>
            ))}
          </dl>
          {cuantasNuevas > 0 && (
            <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-cream">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />
              {cuantasNuevas === 1 ? "1 que no habías visto: está marcada" : `${cuantasNuevas} que no habías visto: están marcadas`}
            </p>
          )}
        </section>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <Chips<FiltroTipo> label="Qué mostrar" opciones={opcionesDe(visibles)} valor={filtro} onCambio={setFiltro} />
          {cuantasNuevas > 0 && (
            <button
              type="button"
              aria-pressed={soloNuevas}
              onClick={() => setSoloNuevas((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                soloNuevas ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
              )}
            >
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />
              Solo lo que no habías visto
            </button>
          )}
        </div>

        <div className="mt-10 space-y-16">
          {meses.map(([mes, dias]) => (
            <section key={mes} aria-labelledby={`mes-${mes}`}>
              <h2 id={`mes-${mes}`} className="flex items-center gap-4 font-display text-3xl first-letter:uppercase sm:text-4xl">
                {mesNovedad(dias[0][0])}
                <span aria-hidden className="h-px flex-1 bg-border" />
              </h2>
              <div className="mt-6 space-y-10">
                {dias.map(([fecha, items]) => {
                  // La destacada va grande; con un filtro, todas iguales.
                  const grandes = filtro === "todo" ? items.filter((n) => n.destacada) : [];
                  const resto = items.filter((n) => !grandes.includes(n));
                  return (
                    <div key={fecha} className="grid gap-4 sm:grid-cols-[7.5rem_1fr] sm:gap-8">
                      <div className="flex items-baseline gap-3 sm:sticky sm:top-24 sm:block sm:self-start">
                        <p className="font-display text-5xl leading-none tabular-nums">{diaDe(fecha)}</p>
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:mt-2">
                          {diaSemanaNovedad(fecha)} · {mesCorto(fecha)}
                        </p>
                      </div>
                      <div className="min-w-0 space-y-4 sm:border-l sm:pl-8">
                        {grandes.map((n) => (
                          <Destacada key={n.id} id={n.id} novedad={n} nueva={!!nuevas?.has(n.id)} resaltada={foco === n.id} />
                        ))}
                        {resto.length > 0 && (
                          <ul className="grid gap-3 sm:grid-cols-2">
                            {resto.map((n, i) => (
                              <Tarjeta key={n.id} id={n.id} novedad={n} nueva={!!nuevas?.has(n.id)} resaltada={foco === n.id} demora={i * 40} />
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
          {!meses.length && <p className="py-16 text-center text-sm text-muted-foreground">Nada por acá con ese filtro.</p>}
        </div>
      </main>
    </>
  );
}

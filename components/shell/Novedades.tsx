"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Chips, Destacada, opcionesDe, porFecha, Tarjeta, type FiltroTipo } from "@/components/novedades/piezas";
import { useEsAdminCargado } from "@/hooks/useEsAdmin";
import { useStoredState } from "@/hooks/useStoredState";
import { entradaPendiente, entradaUsada, EVENTO_ENTRADA, type EntradaDelDia } from "@/lib/entrada";
import { NOVEDADES } from "@/lib/modules";
import { desdeCuando, fechaNovedad, novedadesPara, type Novedad } from "@/lib/novedades";
import { cn } from "@/lib/utils";
import { useAccount } from "./AccountProvider";

/**
 * Las novedades (lib/novedades.ts) se anuncian una sola vez. El panel se abre solo en la primera entrada
 * del día de cada persona (lib/entrada.ts: recién logueada o con la sesión abierta de antes), en la
 * página que sea, con lo que todavía no vio; al mostrarse queda visto. Lo visto se guarda en la cuenta
 * (novedades:vistas): no vuelve a aparecer en otra computadora.
 *
 * Para leerlas con calma está /novedades, con todo el historial: se llega desde el panel, el menú de la
 * cuenta (que dice cuántas hay sin ver), la sidebar y el buscador.
 */

/** Más viejas que esto no se anuncian (alguien que entra al estudio no ve el historial como nuevo). */
const DIAS_RECIENTE = 60;

/** Páginas donde el panel no se abre: la entrada queda para cuando llegue a la app. */
const SIN_PANEL = ["/ingresar", "/contrasena", "/privacidad", "/auth"];

type Ctx = {
  /** Lo que le toca ver a esta persona (lo de admins, solo a los admins), lo más nuevo arriba. */
  visibles: Novedad[];
  /** Lo reciente que todavía no vio. */
  sinVer: Novedad[];
  /** Ya se sabe qué vio: la cuenta y sus preferencias están leídas. */
  listo: boolean;
  /** Marca todo como visto. */
  marcarVistas: () => void;
};
const NovedadesContext = createContext<Ctx>({ visibles: [], sinVer: [], listo: false, marcarVistas: () => {} });
export const useNovedades = () => useContext(NovedadesContext);

const reciente = (n: Novedad) => {
  const [y, m, d] = n.fecha.split("-").map(Number);
  return Date.now() - new Date(y, m - 1, d).getTime() < DIAS_RECIENTE * 86_400_000;
};

/** Lo que muestra el panel: lo que no había visto al abrirse y desde cuándo no entraba. */
type Anuncio = { novedades: Novedad[]; anterior: string | null };

export function NovedadesProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const pathname = usePathname();
  const admin = useEsAdminCargado();
  const [vistas, setVistas, cargado] = useStoredState<string[]>("novedades:vistas", []);
  const [entrada, setEntrada] = useState<EntradaDelDia | null>(null);
  const [anuncio, setAnuncio] = useState<Anuncio | null>(null);
  const [abierto, setAbierto] = useState(false);

  const visibles = useMemo(() => novedadesPara(admin === true), [admin]);
  const sinVer = useMemo(() => {
    const ya = new Set(Array.isArray(vistas) ? vistas : []);
    return account?.user ? visibles.filter((n) => reciente(n) && !ya.has(n.id)) : [];
  }, [visibles, vistas, account?.user]);
  // Con la cuenta leída: si no, aparecería lo que ya viste en otra compu.
  const listo = Boolean(account?.user && account.prefsReady && cargado && admin !== null);

  const marcarVistas = useCallback(() => {
    setVistas((prev) => {
      const ya = Array.isArray(prev) ? prev : [];
      const todas = [...new Set([...ya, ...visibles.map((n) => n.id)])];
      return todas.length === ya.length ? ya : todas.slice(-200);
    });
  }, [setVistas, visibles]);

  // La entrada del día: la que dejó guardada VisitTracker (si la pestaña se abrió antes) o la que avisa ahora.
  useEffect(() => {
    setEntrada(entradaPendiente());
    const alEntrar = (e: Event) => setEntrada(entradaPendiente() ?? (e as CustomEvent<EntradaDelDia>).detail ?? null);
    window.addEventListener(EVENTO_ENTRADA, alEntrar);
    return () => window.removeEventListener(EVENTO_ENTRADA, alEntrar);
  }, []);

  const enNovedades = pathname === NOVEDADES.href || pathname.startsWith(`${NOVEDADES.href}/`);
  const sinPanel = SIN_PANEL.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  useEffect(() => {
    if (!listo || !entrada || sinPanel) return;
    // En /novedades ya está todo a la vista (la página lo marca como visto); sin nada nuevo, no hay qué anunciar.
    if (enNovedades || !sinVer.length) {
      entradaUsada();
      setEntrada(null);
      return;
    }
    const t = setTimeout(() => {
      entradaUsada();
      setEntrada(null);
      setAnuncio({ novedades: sinVer, anterior: entrada.anterior });
      setAbierto(true);
      // Se muestra una vez y listo: queda visto aunque se cierre la pestaña con el panel abierto.
      marcarVistas();
    }, 1200);
    return () => clearTimeout(t);
  }, [listo, entrada, sinPanel, enNovedades, sinVer, marcarVistas]);

  const cerrar = useCallback(() => setAbierto(false), []);

  const valor = useMemo(() => ({ visibles, sinVer, listo, marcarVistas }), [visibles, sinVer, listo, marcarVistas]);
  return (
    <NovedadesContext.Provider value={valor}>
      {children}
      <NovedadesPanel abierto={abierto} onCerrar={cerrar} anuncio={anuncio} />
    </NovedadesContext.Provider>
  );
}

/* ───────────── El panel de la entrada ───────────── */

function NovedadesPanel({ abierto, onCerrar, anuncio }: { abierto: boolean; onCerrar: () => void; anuncio: Anuncio | null }) {
  const [filtro, setFiltro] = useState<FiltroTipo>("todo");
  useEffect(() => {
    if (abierto) setFiltro("todo");
  }, [abierto]);

  const novedades = anuncio?.novedades ?? [];
  const lista = novedades.filter((n) => filtro === "todo" || n.tipo === filtro);
  // La destacada (la primera que lo sea) va grande arriba; con un filtro, todas iguales.
  const destacada = filtro === "todo" ? lista.find((n) => n.destacada) : undefined;
  const fechas = porFecha(lista.filter((n) => n !== destacada));
  const opciones = opcionesDe(novedades);
  const n = novedades.length;
  const cuantas = `${n} ${n === 1 ? "cosa nueva" : "cosas nuevas"}`;

  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className="max-w-3xl gap-0 p-0 sm:rounded-3xl [&>button:last-child]:text-ink [&>button:last-child]:opacity-80">
        <header className="relative shrink-0 overflow-hidden bg-primary px-6 pb-6 pt-7 text-primary-foreground sm:px-8">
          <Sparkles aria-hidden className="pointer-events-none absolute -right-6 -top-6 h-40 w-40 rotate-12 opacity-[0.12]" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em]">Herramientas · Novedades</p>
          <DialogTitle className="mt-2 font-display text-5xl leading-[0.95] tracking-[-0.01em] sm:text-6xl">Lo nuevo</DialogTitle>
          <DialogDescription className="mt-2 max-w-md text-sm text-primary-foreground/75">
            {anuncio?.anterior ? `${cuantas} desde ${desdeCuando(anuncio.anterior)}.` : `${cuantas} en Herramientas.`}{" "}
            Te lo mostramos esta vez; después queda todo en Novedades.
          </DialogDescription>
        </header>

        {n > 3 && opciones.length > 2 && (
          <Chips<FiltroTipo> label="Qué mostrar" opciones={opciones} valor={filtro} onCambio={setFiltro} className="shrink-0 border-b px-6 py-3 sm:px-8" />
        )}

        <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-6 sm:px-8">
          {destacada && <Destacada novedad={destacada} nueva={false} onIr={onCerrar} />}
          {fechas.map(([fecha, items]) => (
            <section key={fecha} aria-label={fechaNovedad(fecha)}>
              <h3 className="mb-3 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {fechaNovedad(fecha)}
                <span aria-hidden className="h-px flex-1 bg-border" />
              </h3>
              <ul className="grid gap-3 sm:grid-cols-2">
                {items.map((x, i) => (
                  <Tarjeta key={x.id} novedad={x} nueva={false} onIr={onCerrar} demora={i * 40} />
                ))}
              </ul>
            </section>
          ))}
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t px-6 py-3 sm:px-8">
          <Link
            href={NOVEDADES.href}
            onClick={onCerrar}
            className="inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline"
          >
            Ver todas las novedades <ArrowRight aria-hidden className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={onCerrar}
            className="shrink-0 rounded-full bg-foreground px-4 py-1.5 text-sm font-semibold text-background transition-opacity hover:opacity-90"
          >
            Listo
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────── Los links a /novedades ───────────── */

const sinVerTexto = (n: number) => `${n} ${n === 1 ? "nueva" : "nuevas"}`;

/** La fila del menú de la cuenta: lleva a /novedades y dice cuántas hay sin ver. */
export function NovedadesFila() {
  const { sinVer } = useNovedades();
  return (
    <Link
      href={NOVEDADES.href}
      className="flex w-full items-center gap-3 rounded-2xl px-1.5 py-1.5 text-left transition-colors hover:bg-secondary/70"
    >
      <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground">
        <Sparkles className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1 text-sm font-medium">Novedades</span>
      {sinVer.length > 0 && (
        <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold tabular-nums text-primary-foreground">
          {sinVerTexto(sinVer.length)}
        </span>
      )}
    </Link>
  );
}

/** El link chico (al pie de la sidebar), con un punto si hay algo sin ver. */
export function NovedadesLink({ onClick, className }: { onClick?: () => void; className?: string }) {
  const { sinVer } = useNovedades();
  return (
    <Link href={NOVEDADES.href} onClick={onClick} className={cn("inline-flex items-center gap-1.5", className)}>
      Novedades
      {sinVer.length > 0 && (
        <span className="h-1.5 w-1.5 rounded-full bg-primary">
          <span className="sr-only">({sinVerTexto(sinVer.length)})</span>
        </span>
      )}
    </Link>
  );
}

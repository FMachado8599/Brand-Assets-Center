"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ArrowUpRight, Check, Sparkles, Wrench, type LucideIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useEsAdminCargado } from "@/hooks/useEsAdmin";
import { useStoredState } from "@/hooks/useStoredState";
import { moduloPorId } from "@/lib/modules";
import { fechaNovedad, novedadesPara, TIPO_NOVEDAD, type Novedad, type TipoNovedad } from "@/lib/novedades";
import { cn } from "@/lib/utils";
import { useAccount } from "./AccountProvider";

/**
 * El panel de Novedades: lo que se sumó, mejoró o arregló (lib/novedades.ts). Se abre solo en el Inicio
 * cuando hay algo que la persona no vio (una vez por sesión del navegador) y siempre desde el menú de la
 * cuenta, que muestra cuántas hay sin ver. Lo visto se guarda en la cuenta (novedades:vistas): no
 * vuelve a aparecer en otra computadora.
 */

const ABRIR = "app:abrir-novedades";
export const abrirNovedades = () => window.dispatchEvent(new Event(ABRIR));

/** Más viejas que esto no se anuncian solas (alguien que entra al estudio no ve el historial como nuevo). */
const DIAS_RECIENTE = 60;

type Ctx = { sinVer: Novedad[]; abrir: () => void };
const NovedadesContext = createContext<Ctx>({ sinVer: [], abrir: () => {} });
export const useNovedades = () => useContext(NovedadesContext);

const reciente = (n: Novedad) => {
  const [y, m, d] = n.fecha.split("-").map(Number);
  return Date.now() - new Date(y, m - 1, d).getTime() < DIAS_RECIENTE * 86_400_000;
};

export function NovedadesProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const pathname = usePathname();
  const admin = useEsAdminCargado();
  const [vistas, setVistas, cargado] = useStoredState<string[]>("novedades:vistas", []);
  const [abierto, setAbierto] = useState(false);

  const visibles = useMemo(() => novedadesPara(admin === true), [admin]);
  const sinVer = useMemo(() => {
    const ya = new Set(Array.isArray(vistas) ? vistas : []);
    return account?.user ? visibles.filter((n) => reciente(n) && !ya.has(n.id)) : [];
  }, [visibles, vistas, account?.user]);

  const abrir = useCallback(() => setAbierto(true), []);

  useEffect(() => {
    window.addEventListener(ABRIR, abrir);
    return () => window.removeEventListener(ABRIR, abrir);
  }, [abrir]);

  // Solo en el Inicio, con la cuenta leída (si no, aparecería lo que ya viste en otra compu) y una vez por sesión.
  const listo = Boolean(account?.user && account.prefsReady && cargado && admin !== null);
  const hay = sinVer.length > 0;
  useEffect(() => {
    if (!listo || !hay || pathname !== "/") return;
    try {
      if (sessionStorage.getItem("novedades:mostradas")) return;
    } catch {
      /* sin almacenamiento: se muestra */
    }
    const t = setTimeout(() => {
      setAbierto(true);
      try {
        sessionStorage.setItem("novedades:mostradas", "1");
      } catch {
        /* nada */
      }
    }, 1200);
    return () => clearTimeout(t);
  }, [listo, hay, pathname]);

  const cerrar = useCallback(() => {
    setAbierto(false);
    // Al cerrar queda todo visto (lo que no se ve, sigue en el panel: solo deja de contar como nuevo).
    if (sinVer.length) setVistas((prev) => [...new Set([...(Array.isArray(prev) ? prev : []), ...visibles.map((n) => n.id)])].slice(-200));
  }, [sinVer.length, setVistas, visibles]);

  const valor = useMemo(() => ({ sinVer, abrir }), [sinVer, abrir]);
  return (
    <NovedadesContext.Provider value={valor}>
      {children}
      <NovedadesPanel abierto={abierto} onCerrar={cerrar} novedades={visibles} nuevas={new Set(sinVer.map((n) => n.id))} />
    </NovedadesContext.Provider>
  );
}

/* ───────────── El panel ───────────── */

const ESTILO_TIPO: Record<TipoNovedad, { icon: LucideIcon; clase: string }> = {
  nuevo: { icon: Sparkles, clase: "bg-primary text-primary-foreground" },
  mejora: { icon: ArrowUpRight, clase: "bg-sky-500/15 text-sky-800 dark:text-sky-300" },
  arreglo: { icon: Wrench, clase: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" },
};

function TipoChip({ tipo, className }: { tipo: TipoNovedad; className?: string }) {
  const { icon: Icon, clase } = ESTILO_TIPO[tipo];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", clase, className)}>
      <Icon aria-hidden className="h-3 w-3" />
      {TIPO_NOVEDAD[tipo].label}
    </span>
  );
}

function IconoDe({ novedad, className }: { novedad: Novedad; className?: string }) {
  const Icon = (novedad.herramienta && moduloPorId(novedad.herramienta)?.icon) || ESTILO_TIPO[novedad.tipo].icon;
  return <Icon aria-hidden className={className} />;
}

const nombreDe = (n: Novedad) => (n.herramienta ? moduloPorId(n.herramienta)?.label : null) ?? null;

type Filtro = "todo" | TipoNovedad;

function NovedadesPanel({
  abierto,
  onCerrar,
  novedades,
  nuevas,
}: {
  abierto: boolean;
  onCerrar: () => void;
  novedades: Novedad[];
  nuevas: Set<string>;
}) {
  const [filtro, setFiltro] = useState<Filtro>("todo");
  useEffect(() => {
    if (abierto) setFiltro("todo");
  }, [abierto]);

  const lista = novedades.filter((n) => filtro === "todo" || n.tipo === filtro);
  // La destacada (la primera que lo sea) va grande arriba; con un filtro, todas iguales.
  const destacada = filtro === "todo" ? lista.find((n) => n.destacada) : undefined;
  const resto = lista.filter((n) => n !== destacada);
  const porFecha = resto.reduce<[string, Novedad[]][]>((acc, n) => {
    const ultimo = acc[acc.length - 1];
    if (ultimo && ultimo[0] === n.fecha) ultimo[1].push(n);
    else acc.push([n.fecha, [n]]);
    return acc;
  }, []);
  const cuenta = (t: TipoNovedad) => novedades.filter((n) => n.tipo === t).length;
  const filtros: { value: Filtro; label: string; n: number }[] = [
    { value: "todo", label: "Todo", n: novedades.length },
    ...(["nuevo", "mejora", "arreglo"] as TipoNovedad[]).map((t) => ({ value: t, label: TIPO_NOVEDAD[t].plural, n: cuenta(t) })),
  ];

  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className="max-w-3xl gap-0 p-0 sm:rounded-3xl [&>button:last-child]:text-ink [&>button:last-child]:opacity-80">
        <header className="relative shrink-0 overflow-hidden bg-primary px-6 pb-6 pt-7 text-primary-foreground sm:px-8">
          <Sparkles aria-hidden className="pointer-events-none absolute -right-6 -top-6 h-40 w-40 rotate-12 opacity-[0.12]" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em]">Herramientas · Novedades</p>
          <DialogTitle className="mt-2 font-display text-5xl leading-[0.95] tracking-[-0.01em] sm:text-6xl">Lo nuevo</DialogTitle>
          <DialogDescription className="mt-2 max-w-md text-sm text-primary-foreground/75">
            {nuevas.size
              ? `${nuevas.size} ${nuevas.size === 1 ? "cosa nueva" : "cosas nuevas"} desde la última vez que pasaste.`
              : "Lo que se sumó, se mejoró y se arregló, a medida que llega al estudio."}
          </DialogDescription>
        </header>

        <div role="radiogroup" aria-label="Qué mostrar" className="flex shrink-0 flex-wrap gap-1.5 border-b px-6 py-3 sm:px-8">
          {filtros
            .filter((f) => f.value === "todo" || f.n > 0)
            .map((f) => (
              <button
                key={f.value}
                type="button"
                role="radio"
                aria-checked={filtro === f.value}
                onClick={() => setFiltro(f.value)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                  filtro === f.value ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                )}
              >
                {f.label} <span className="ml-0.5 tabular-nums opacity-60">{f.n}</span>
              </button>
            ))}
        </div>

        <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-6 sm:px-8">
          {destacada && <Destacada novedad={destacada} nueva={nuevas.has(destacada.id)} onIr={onCerrar} />}
          {porFecha.map(([fecha, items]) => (
            <section key={fecha} aria-label={fechaNovedad(fecha)}>
              <h3 className="mb-3 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {fechaNovedad(fecha)}
                <span aria-hidden className="h-px flex-1 bg-border" />
              </h3>
              <ul className="grid gap-3 sm:grid-cols-2">
                {items.map((n, i) => (
                  <Tarjeta key={n.id} novedad={n} nueva={nuevas.has(n.id)} onIr={onCerrar} demora={i * 40} />
                ))}
              </ul>
            </section>
          ))}
          {!lista.length && <p className="py-10 text-center text-sm text-muted-foreground">Nada por acá todavía.</p>}
        </div>

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t px-6 py-3 sm:px-8">
          <p className="text-xs text-muted-foreground">Lo volvés a ver cuando quieras desde tu cuenta → Novedades.</p>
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

function Destacada({ novedad: n, nueva, onIr }: { novedad: Novedad; nueva: boolean; onIr: () => void }) {
  const nombre = nombreDe(n);
  const aca = usePathname() === n.href;
  return (
    <article className="relative overflow-hidden rounded-3xl bg-ink p-6 text-cream shadow-lg dark:ring-1 dark:ring-cream/10 duration-500 animate-in fade-in-0 slide-in-from-bottom-2 sm:p-7">
      <IconoDe novedad={n} className="pointer-events-none absolute -bottom-8 -right-8 h-48 w-48 text-cream/[0.06]" />
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground">
          <IconoDe novedad={n} className="h-5 w-5" />
        </span>
        <TipoChip tipo={n.tipo} />
        {nueva && <span className="text-[11px] font-semibold text-primary">● Sin ver</span>}
      </div>
      <h3 className="mt-4 font-display text-3xl leading-tight sm:text-4xl">{n.titulo}</h3>
      <p className="mt-2 max-w-xl text-sm text-cream/75">{n.bajada}</p>
      {n.puntos.length > 0 && (
        <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          {n.puntos.map((p) => (
            <li key={p} className="flex gap-2">
              <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span className="text-cream/90">{p}</span>
            </li>
          ))}
        </ul>
      )}
      {n.href && (
        <Link
          href={n.href}
          onClick={onIr}
          className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-transform hover:scale-[1.02]"
        >
          {aca ? "Verlo" : nombre ? `Ir a ${nombre}` : "Probalo"} <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </article>
  );
}

function Tarjeta({ novedad: n, nueva, onIr, demora }: { novedad: Novedad; nueva: boolean; onIr: () => void; demora: number }) {
  const nombre = nombreDe(n);
  const aca = usePathname() === n.href;
  return (
    <li
      className={cn(
        "flex flex-col rounded-2xl border bg-background/60 p-4 duration-500 animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-both",
        nueva && "border-[hsl(var(--primary))] shadow-[0_0_0_1px_hsl(var(--primary)/0.35)]"
      )}
      style={{ animationDelay: `${demora}ms` }}
    >
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary">
          <IconoDe novedad={n} className="h-[18px] w-[18px]" />
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <TipoChip tipo={n.tipo} />
          {nombre && <span className="truncate text-xs text-muted-foreground">{nombre}</span>}
          {n.soloAdmins && <span className="text-[11px] text-muted-foreground">· solo admins</span>}
        </div>
        {nueva && <span aria-label="Sin ver" className="ml-auto h-2 w-2 shrink-0 rounded-full bg-primary" />}
      </div>
      <h4 className="mt-3 font-semibold leading-snug">{n.titulo}</h4>
      <p className="mt-1 text-sm text-muted-foreground">{n.bajada}</p>
      {n.puntos.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-[13px]">
          {n.puntos.map((p) => (
            <li key={p} className="flex gap-2">
              <Check aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      )}
      {n.href && (
        <Link
          href={n.href}
          onClick={onIr}
          className="mt-auto inline-flex items-center gap-1 self-start pt-3 text-sm font-semibold underline-offset-4 hover:underline"
        >
          {aca ? "Verlo" : nombre ? `Ir a ${nombre}` : "Probalo"} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </li>
  );
}

/** La fila del menú de la cuenta: abre el panel y dice cuántas hay sin ver. */
export function NovedadesFila({ onAbrir }: { onAbrir?: () => void }) {
  const { sinVer, abrir } = useNovedades();
  return (
    <button
      type="button"
      onClick={() => {
        onAbrir?.();
        abrir();
      }}
      className="flex w-full items-center gap-3 rounded-2xl px-1.5 py-1.5 text-left transition-colors hover:bg-secondary/70"
    >
      <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground">
        <Sparkles className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1 text-sm font-medium">Novedades</span>
      {sinVer.length > 0 && (
        <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold tabular-nums text-primary-foreground">
          {sinVer.length} {sinVer.length === 1 ? "nueva" : "nuevas"}
        </span>
      )}
    </button>
  );
}

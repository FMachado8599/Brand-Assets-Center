"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ArrowUpRight, Check, Sparkles, Wrench, type LucideIcon } from "lucide-react";
import { moduloPorId } from "@/lib/modules";
import { TIPO_NOVEDAD, type Novedad, type TipoNovedad } from "@/lib/novedades";
import { cn } from "@/lib/utils";
import { ARTE } from "./arte";

/**
 * Las piezas de una novedad: el chip del tipo, el ícono, la tarjeta, la destacada y los filtros. Las
 * usan el panel que se abre al entrar (components/shell/Novedades.tsx) y la página /novedades.
 */

export const ESTILO_TIPO: Record<TipoNovedad, { icon: LucideIcon; clase: string }> = {
  nuevo: { icon: Sparkles, clase: "bg-primary text-primary-foreground" },
  mejora: { icon: ArrowUpRight, clase: "bg-sky-500/15 text-sky-800 dark:text-sky-300" },
  arreglo: { icon: Wrench, clase: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" },
};

export function TipoChip({ tipo, className }: { tipo: TipoNovedad; className?: string }) {
  const { icon: Icon, clase } = ESTILO_TIPO[tipo];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", clase, className)}>
      <Icon aria-hidden className="h-3 w-3" />
      {TIPO_NOVEDAD[tipo].label}
    </span>
  );
}

/** El ícono de la herramienta de la novedad (o el del tipo, si no es de una herramienta). */
export function IconoDe({ novedad, className }: { novedad: Novedad; className?: string }) {
  const Icon = (novedad.herramienta && moduloPorId(novedad.herramienta)?.icon) || ESTILO_TIPO[novedad.tipo].icon;
  return <Icon aria-hidden className={className} />;
}

export const nombreDe = (n: Novedad) => (n.herramienta ? moduloPorId(n.herramienta)?.label : null) ?? null;

/** Las novedades agrupadas por fecha, en el orden en que vienen (lo más nuevo arriba). */
export function porFecha(lista: Novedad[]) {
  return lista.reduce<[string, Novedad[]][]>((acc, n) => {
    const ultimo = acc[acc.length - 1];
    if (ultimo && ultimo[0] === n.fecha) ultimo[1].push(n);
    else acc.push([n.fecha, [n]]);
    return acc;
  }, []);
}

/** "Ir a Correo", o "Verlo" si ya estás ahí. */
function Ir({ novedad: n, onIr, className, flecha }: { novedad: Novedad; onIr?: () => void; className: string; flecha: string }) {
  const aca = usePathname() === n.href;
  if (!n.href) return null;
  const nombre = nombreDe(n);
  return (
    <Link href={n.href} onClick={onIr} className={className}>
      {aca ? "Verlo" : nombre ? `Ir a ${nombre}` : "Probalo"} <ArrowRight aria-hidden className={flecha} />
    </Link>
  );
}

/** Cómo se marca la novedad a la que apunta un link (/novedades#id). */
const RESALTADA = "ring-2 ring-[hsl(var(--primary))] ring-offset-2 ring-offset-background";

export function Destacada({
  novedad: n,
  nueva,
  onIr,
  id,
  resaltada,
}: {
  novedad: Novedad;
  nueva: boolean;
  onIr?: () => void;
  id?: string;
  resaltada?: boolean;
}) {
  return (
    <article
      id={id}
      className={cn(
        "relative scroll-mt-28 overflow-hidden rounded-3xl bg-ink p-6 text-cream shadow-lg duration-500 animate-in fade-in-0 slide-in-from-bottom-2 dark:ring-1 dark:ring-cream/10 sm:p-7",
        resaltada && RESALTADA
      )}
    >
      <IconoDe novedad={n} className="pointer-events-none absolute -bottom-8 -right-8 h-48 w-48 text-cream/[0.06]" />
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground">
          <IconoDe novedad={n} className="h-5 w-5" />
        </span>
        <TipoChip tipo={n.tipo} />
        {n.soloAdmins && <span className="text-[11px] text-cream/60">solo admins</span>}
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
      <Ir
        novedad={n}
        onIr={onIr}
        flecha="h-4 w-4"
        className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-transform hover:scale-[1.02]"
      />
    </article>
  );
}

export function Tarjeta({
  novedad: n,
  nueva,
  onIr,
  demora = 0,
  id,
  resaltada,
}: {
  novedad: Novedad;
  nueva: boolean;
  onIr?: () => void;
  demora?: number;
  id?: string;
  resaltada?: boolean;
}) {
  const nombre = nombreDe(n);
  return (
    <li
      id={id}
      className={cn(
        "flex scroll-mt-28 flex-col rounded-2xl border bg-background/60 p-4 duration-500 animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-both",
        nueva && "border-[hsl(var(--primary))] shadow-[0_0_0_1px_hsl(var(--primary)/0.35)]",
        resaltada && RESALTADA
      )}
      style={{ animationDelay: `${demora}ms` }}
    >
      {ARTE[n.id]?.()}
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
      <Ir
        novedad={n}
        onIr={onIr}
        flecha="h-3.5 w-3.5"
        className="mt-auto inline-flex items-center gap-1 self-start pt-3 text-sm font-semibold underline-offset-4 hover:underline"
      />
    </li>
  );
}

/* ───────────── Filtros ───────────── */

export type FiltroTipo = "todo" | TipoNovedad;

/** Todo y cada tipo que aparece en la lista, con cuántas hay. */
export function opcionesDe(lista: Novedad[]): { value: FiltroTipo; label: string; n: number }[] {
  const cuenta = (t: TipoNovedad) => lista.filter((n) => n.tipo === t).length;
  const tipos = (["nuevo", "mejora", "arreglo"] as const).map((t) => ({ value: t, label: TIPO_NOVEDAD[t].plural, n: cuenta(t) }));
  return [{ value: "todo" as const, label: "Todo", n: lista.length }, ...tipos.filter((o) => o.n > 0)];
}

export function Chips<T extends string>({
  opciones,
  valor,
  onCambio,
  label,
  className,
}: {
  opciones: { value: T; label: string; n?: number }[];
  valor: T;
  onCambio: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-1.5", className)}>
      {opciones.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={valor === o.value}
          onClick={() => onCambio(o.value)}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
            valor === o.value ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
          )}
        >
          {o.label}
          {o.n !== undefined && <span className="ml-1 tabular-nums opacity-60">{o.n}</span>}
        </button>
      ))}
    </div>
  );
}

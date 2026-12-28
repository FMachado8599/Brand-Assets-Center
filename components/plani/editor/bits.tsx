"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ESTADOS, FORMATOS, formatosDe } from "@/lib/plani/config";
import type { Formato, PlaniEstado } from "@/lib/plani/types";
import { cn } from "@/lib/utils";
import { useHerramientas } from "../herramientas";
import { FormatDot, FormatIcon } from "../bits";

/**
 * Agregar una pieza: el formato (y la fecha, si no viene del día). Se abre desde la barra, desde
 * cada día y desde el calendario.
 */
export function NuevaPiezaMenu({
  fecha,
  conFecha,
  onCrear,
  children,
  align = "end",
  ancla,
  open,
  onOpenChange,
}: {
  fecha: string;
  conFecha?: boolean;
  onCrear: (fecha: string, formato: Formato) => void;
  children: ReactNode;
  align?: "start" | "center" | "end";
  /** Se abre al lado de esto (el día tocado en el calendario) y no del botón. */
  ancla?: HTMLElement | null;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
}) {
  const [own, setOwn] = useState(false);
  const isOpen = open ?? own;
  const setOpen = onOpenChange ?? setOwn;
  const [dia, setDia] = useState(fecha);
  const herramientas = useHerramientas();
  const formatos = useRef<HTMLDivElement>(null);
  // Cada vez que se abre arranca en la fecha que corresponde (la del día tocado o la sugerida).
  useEffect(() => {
    if (isOpen) setDia(fecha);
  }, [isOpen, fecha]);
  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      {ancla && <PopoverAnchor virtualRef={{ current: ancla }} />}
      <PopoverContent
        align={align}
        sideOffset={ancla ? 6 : undefined}
        className="w-64"
        // Con el día ya elegido, lo que falta es el formato: el foco va ahí.
        onOpenAutoFocus={(e) => {
          if (!ancla) return;
          e.preventDefault();
          formatos.current?.querySelector("button")?.focus({ preventScroll: true });
        }}
      >
        <p className="mb-2 text-sm font-semibold">Nueva pieza</p>
        {conFecha && (
          <input
            type="date"
            value={dia}
            onChange={(e) => e.target.value && setDia(e.target.value)}
            className="mb-2 h-9 w-full rounded-xl border border-foreground/[0.08] bg-background/60 px-3 text-sm outline-none"
            aria-label="Fecha de la pieza"
          />
        )}
        <div ref={formatos} className="grid grid-cols-2 gap-1.5">
          {formatosDe(herramientas.gif).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setOpen(false);
                onCrear(conFecha ? dia : fecha, f);
              }}
              className="flex h-16 flex-col items-start justify-between rounded-xl border border-foreground/[0.06] bg-card p-2.5 text-left text-sm font-medium shadow-sm transition-colors hover:bg-secondary"
            >
              <span className="flex w-full items-center justify-between">
                <FormatIcon formato={f} className="h-4 w-4" />
                <FormatDot formato={f} className="h-2 w-2" />
              </span>
              {FORMATOS[f].label}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Las etapas de la plani, de redacción a lista. Click en una para moverla ahí. En el celular entran las seis sin
 * deslizar: los nombres no, así que se lee solo el de la actual.
 */
export function EstadoStepper({ value, onChange }: { value: PlaniEstado; onChange: (v: PlaniEstado) => void }) {
  const actual = ESTADOS.findIndex((e) => e.value === value);
  return (
    <>
      <p className="mb-2 flex items-baseline justify-between text-sm font-semibold sm:hidden">
        {ESTADOS[actual]?.label}
        <span className="text-xs font-normal text-muted-foreground">
          Paso {actual + 1} de {ESTADOS.length}
        </span>
      </p>
      <ol className="flex" aria-label="Etapa de la presentación">
        {ESTADOS.map((e, i) => {
          const hecho = i < actual;
          const aca = i === actual;
          const ultima = i === ESTADOS.length - 1;
          // Las etapas se reparten todo el ancho: la última se queda con lo justo y pega al borde derecho.
          return (
            <li key={e.value} className={cn("flex min-w-0 items-center", ultima ? "shrink-0" : "flex-1")}>
              <button
                type="button"
                onClick={() => onChange(e.value)}
                aria-current={aca ? "step" : undefined}
                aria-label={e.label}
                title={e.hint}
                className="group flex w-full min-w-0 flex-col items-start gap-1.5 py-1 text-left"
              >
                <span className="flex w-full items-center">
                  <span
                    className={cn(
                      "grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[11px] font-bold transition-colors sm:h-6 sm:w-6 sm:text-[10px]",
                      aca && "border-foreground bg-primary text-primary-foreground shadow-[0_0_0_4px_hsl(var(--primary)/0.25)]",
                      hecho && "border-foreground bg-foreground text-background",
                      !aca && !hecho && "border-foreground/25 bg-card text-muted-foreground group-hover:border-foreground/50"
                    )}
                  >
                    {hecho ? <Check className="h-3 w-3" /> : i + 1}
                  </span>
                  {!ultima && <span className={cn("mx-1.5 h-px flex-1", hecho ? "bg-foreground" : "bg-foreground/15")} />}
                </span>
                <span className={cn("hidden whitespace-nowrap pr-2 text-xs font-medium sm:block", aca ? "text-foreground" : "text-muted-foreground group-hover:text-foreground")}>{e.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Check, ChevronDown, Lightbulb, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAccount } from "@/components/shell/AccountProvider";
import { useStoredState } from "@/hooks/useStoredState";
import { CIERRE, estadoInfo } from "@/lib/plani/config";
import type { Pieza, PlaniEstado } from "@/lib/plani/types";
import { cn } from "@/lib/utils";
import { EstadoStepper } from "./bits";

type Cuenta = { id: "material" | "aprobadas" | "programadas"; label: string; corto: string; n: number };

/** El número que importa en cada etapa: es el que se ve sin abrir el desplegable. */
const CUENTA_DE: Record<PlaniEstado, Cuenta["id"]> = {
  redaccion: "material",
  diseno: "material",
  revision: "material",
  cliente: "aprobadas",
  programacion: "programadas",
  lista: "programadas",
};

/**
 * En qué etapa está la presentación: los pasos, cómo viene (en un desplegable) y el botón para dar la etapa por
 * terminada. El consejo de cada etapa se muestra una sola vez por persona.
 */
export function Etapas({ estado, piezas, conTarea, onPasar }: { estado: PlaniEstado; piezas: Pieza[]; conTarea: boolean; onPasar: (e: PlaniEstado) => void }) {
  const cierre = CIERRE[estado];
  return (
    <div className="mt-8 rounded-3xl border border-foreground/[0.06] bg-card/80 p-4 lg:px-5">
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:gap-6">
        <div className="min-w-0 flex-1">
          <EstadoStepper value={estado} onChange={onPasar} />
        </div>
        <div className="flex shrink-0 items-center justify-between gap-2">
          <Avance estado={estado} piezas={piezas} />
          {cierre && (
            <button
              type="button"
              onClick={() => onPasar(cierre.siguiente)}
              className="inline-flex h-9 min-w-0 items-center gap-1.5 rounded-full bg-foreground px-4 text-sm font-semibold text-background transition-opacity hover:opacity-90"
            >
              <Check className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {cierre.label} → {estadoInfo(cierre.siguiente).label}
              </span>
            </button>
          )}
        </div>
      </div>
      <Consejo key={estado} estado={estado} conTarea={conTarea} />
    </div>
  );
}

/** Cómo viene: el número de la etapa a la vista y los demás adentro. */
function Avance({ estado, piezas }: { estado: PlaniEstado; piezas: Pieza[] }) {
  const total = piezas.length;
  const cuentas: Cuenta[] = [
    { id: "material", label: "Con material final", corto: "con material", n: piezas.filter((p) => p.medios.some((m) => m.rol === "final")).length },
    { id: "aprobadas", label: "Aprobadas por el cliente", corto: "aprobadas", n: piezas.filter((p) => p.estado_cliente === "aprobada").length },
    { id: "programadas", label: "Programadas", corto: "programadas", n: piezas.filter((p) => p.programada).length },
  ];
  const actual = cuentas.find((c) => c.id === CUENTA_DE[estado])!;
  if (!total) return <span />;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Cómo viene: ${actual.n} de ${total} ${actual.corto}`}
          className="group inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2.5 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground data-[state=open]:bg-secondary data-[state=open]:text-foreground"
        >
          <Anillo parte={actual.n / total} />
          <span>
            <b className="font-semibold tabular-nums text-foreground">
              {actual.n}/{total}
            </b>
            <span className="hidden min-[430px]:inline"> {actual.corto}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-4">
        <ul className="space-y-3.5">
          {cuentas.map((c) => (
            <li key={c.id}>
              <p className="flex items-baseline justify-between text-xs">
                <span className="font-medium">{c.label}</span>
                <span className="tabular-nums text-muted-foreground">
                  {c.n} de {total}
                </span>
              </p>
              <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-foreground/10">
                <span className={cn("block h-full rounded-full", c.n === total ? "bg-emerald-600" : "bg-primary")} style={{ width: `${(c.n / total) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/** Un anillo que se va completando; entero, verde. */
function Anillo({ parte }: { parte: number }) {
  const largo = 2 * Math.PI * 7;
  return (
    <svg viewBox="0 0 18 18" aria-hidden className="h-[18px] w-[18px] shrink-0 -rotate-90" fill="none" strokeWidth={3}>
      <circle cx={9} cy={9} r={7} className="stroke-foreground/15" />
      <circle cx={9} cy={9} r={7} strokeDasharray={largo} strokeDashoffset={largo * (1 - parte)} className={parte === 1 ? "stroke-emerald-600" : "stroke-primary"} />
    </svg>
  );
}

/** Con cuánto a la vista se da por leído. */
const LEIDO = 5000;

/** Qué se hace en la etapa. Se ve la primera vez que cada persona llega a esa etapa, y después no vuelve. */
function Consejo({ estado, conTarea }: { estado: PlaniEstado; conTarea: boolean }) {
  const cuenta = useAccount();
  const [vistos, setVistos, cargado] = useStoredState<PlaniEstado[]>("presentacion:consejos", []);
  // Hasta no leer lo guardado en la cuenta no se sabe si ya lo vio (en otra computadora, por ejemplo).
  const listo = cargado && Boolean(cuenta?.prefsReady);
  // Mientras se mira no desaparece, aunque ya se haya anotado.
  const [aca, setAca] = useState<"" | "visible" | "cerrado">("");
  const visto = vistos.includes(estado);
  const cierre = CIERRE[estado];

  useEffect(() => {
    if (!listo || visto || !cierre) return;
    const mostrar = setTimeout(() => setAca((a) => a || "visible"), 600);
    const anotar = setTimeout(() => setVistos((v) => (v.includes(estado) ? v : [...v, estado])), LEIDO);
    return () => {
      clearTimeout(mostrar);
      clearTimeout(anotar);
    };
  }, [listo, visto, cierre, estado, setVistos]);

  if (!cierre || aca !== "visible") return null;
  return (
    <div className="mt-3.5 flex items-start gap-2.5 rounded-2xl bg-primary/15 py-2.5 pl-3.5 pr-2 text-sm animate-in fade-in-0 slide-in-from-top-1">
      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="min-w-0 flex-1 leading-snug">
        {estadoInfo(estado).hint}. Cuando esté, pasala a {estadoInfo(cierre.siguiente).label}
        {conTarea ? " (la tarea también pasa en Status)" : ""}. Si hay ajustes, se puede volver tocando un paso.
      </p>
      <button
        type="button"
        aria-label="Entendido"
        onClick={() => {
          setAca("cerrado");
          setVistos((v) => (v.includes(estado) ? v : [...v, estado]));
        }}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-foreground/10"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

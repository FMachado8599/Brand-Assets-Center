"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { hoyISO, type Perfil, type PerfilPatch } from "@/lib/perfil";
import type { Cumple } from "@/lib/cumple";
import { CumpleEditor } from "./CumpleEditor";

type Guardar = (patch: PerfilPatch, ok?: string) => Promise<boolean>;

/** El cumpleaños propio: vive en el equipo (supabase/migracion-cumpleanos.sql), no en el perfil. */
export type CumplePropio = {
  valor: Cumple | null;
  guardar: (c: Cumple | null) => Promise<unknown> | void;
};

/**
 * Tu cumple (día y mes, sin el año: no dice la edad) y el día que entraste al estudio. El cumple es
 * el del equipo, el mismo que ven el Calendario y Slack y que un admin puede cargar desde
 * Organización; el ingreso va en el perfil (supabase/migracion-inicio.sql). Con los dos, el Inicio
 * te saluda y le avisa al estudio para que te salude.
 * `cumple` es null si no estás en el equipo (no hay dónde guardarlo) y undefined mientras se carga.
 */
export function FechasEditor({
  perfil,
  guardar,
  cumple,
  disabled,
}: {
  perfil: Perfil;
  guardar: Guardar;
  cumple: CumplePropio | null | undefined;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="eyebrow">Tu cumpleaños</p>
        {cumple === undefined ? (
          <div className="skeleton h-10 w-72 rounded-md" />
        ) : cumple ? (
          <CumpleEditor valor={cumple.valor} guardar={cumple.guardar} disabled={disabled} />
        ) : (
          <p className="text-sm text-muted-foreground">Para cargarlo tenés que estar en el equipo: pedile a un admin que te sume desde Ajustes → Organización.</p>
        )}
        <p className="text-xs text-muted-foreground">
          Sin el año. Lo ve el estudio en tu perfil y en el Calendario; ese día el Inicio te festeja y Slack les avisa a tus compañeros.
        </p>
      </div>

      <div className="space-y-2">
        <p className="eyebrow">Entraste al estudio</p>
        <IngresoInput valor={perfil.ingreso} guardar={guardar} disabled={disabled} />
        <p className="text-xs text-muted-foreground">Para los aniversarios y para darte la bienvenida si recién llegás.</p>
      </div>
    </div>
  );
}

/** Una fecha completa y que la base acepta (profiles_ingreso_valido: desde 1950, y no en el futuro). */
const ingresoValido = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= "1950-01-01" && v <= hoyISO();

/**
 * La fecha de ingreso. Mientras se escribe, el navegador va mandando fechas a medias (el año "0002"
 * cuando recién va el primer dígito): eso queda solo en el campo. Se guarda una vez, cuando la fecha
 * está completa y quieta un momento (o al salir del campo), y ahí avisa con un toast y un tilde al lado.
 */
function IngresoInput({ valor, guardar, disabled }: { valor: string | null; guardar: Guardar; disabled?: boolean }) {
  const [borrador, setBorrador] = useState(valor ?? "");
  const [estado, setEstado] = useState<"quieto" | "guardando" | "guardado">("quieto");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const editando = useRef(false);

  // Si cambió desde otro lado (o se recargó), se muestra lo guardado; no mientras se está escribiendo.
  useEffect(() => {
    if (!editando.current) setBorrador(valor ?? "");
  }, [valor]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const confirmar = async (v: string) => {
    clearTimeout(timer.current);
    editando.current = false;
    if (v === (valor ?? "")) return;
    if (v && !ingresoValido(v)) return;
    setEstado("guardando");
    const ok = await guardar({ ingreso: v || null }, v ? "Fecha de ingreso guardada: cada año se festeja tu aniversario 🎉" : "Sacaste la fecha");
    if (!ok) {
      setBorrador(valor ?? "");
      setEstado("quieto");
      return;
    }
    setEstado(v ? "guardado" : "quieto");
  };

  const cambiar = (v: string) => {
    editando.current = true;
    setBorrador(v);
    setEstado("quieto");
    clearTimeout(timer.current);
    // Vacío (se borró con la cruz del navegador) o completa: se guarda al ratito, si no se sigue tocando.
    if (!v || ingresoValido(v)) timer.current = setTimeout(() => confirmar(v), 1500);
  };

  const invalida = borrador !== "" && /^\d{4}-\d{2}-\d{2}$/.test(borrador) && !ingresoValido(borrador);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="date"
          value={borrador}
          min="1950-01-01"
          max={hoyISO()}
          disabled={disabled}
          onChange={(e) => cambiar(e.target.value)}
          onBlur={() => {
            if (!borrador || ingresoValido(borrador)) confirmar(borrador);
          }}
          aria-invalid={invalida || undefined}
          className="h-10 rounded-md border bg-card px-3 text-sm shadow-sm disabled:opacity-50 aria-[invalid]:border-destructive"
        />
        {estado === "guardando" && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Guardando" />}
        {estado === "guardado" && (
          <span className="inline-flex items-center gap-1 text-[13px] text-emerald-600 dark:text-emerald-400">
            <Check className="h-4 w-4" /> Guardada
          </span>
        )}
        {valor && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setBorrador("");
              confirmar("");
            }}
            className="text-[13px] text-muted-foreground underline-offset-2 hover:underline"
          >
            Sacar
          </button>
        )}
      </div>
      {invalida && <p className="text-xs text-destructive">Tiene que ser entre 1950 y hoy.</p>}
    </div>
  );
}

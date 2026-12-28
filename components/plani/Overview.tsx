"use client";

import { Clapperboard, GalleryHorizontalEnd, Plus } from "lucide-react";
import { DIAS_SEMANA, FORMATOS, FORMATO_ORDEN, MESES } from "@/lib/plani/config";
import { enElMes, hoyISO, partes, semanasDelMes } from "@/lib/plani/fechas";
import type { Pieza } from "@/lib/plani/types";
import { cn } from "@/lib/utils";
import { FormatDot, useMedioUrl } from "./bits";
import { finales, portadaDe } from "./Mockups";

/**
 * El calendario del mes, como la slide de siempre: un punto de color por pieza (post, carrusel,
 * reel, historia). Click en un día con piezas lleva a ellas; en uno vacío, agrega una.
 */
export function Calendario({
  anio,
  mes,
  piezas,
  onDia,
  onAgregar,
  compacto,
  className,
}: {
  anio: number;
  mes: number;
  piezas: Pick<Pieza, "id" | "fecha" | "formato">[];
  onDia?: (fecha: string) => void;
  /** Con el día tocado, para abrir el menú al lado. */
  onAgregar?: (fecha: string, dia: HTMLElement) => void;
  compacto?: boolean;
  className?: string;
}) {
  const porDia = new Map<string, Pick<Pieza, "id" | "fecha" | "formato">[]>();
  for (const p of piezas) porDia.set(p.fecha, [...(porDia.get(p.fecha) ?? []), p]);
  const hoy = hoyISO();
  const fuera = piezas.filter((p) => !enElMes(p.fecha, anio, mes)).length;
  const usados = FORMATO_ORDEN.filter((f) => piezas.some((p) => p.formato === f));

  return (
    <div className={className}>
      <div className="grid grid-cols-7 border-l border-t border-foreground/15">
        {DIAS_SEMANA.map((d) => (
          <div key={d} className="border-b border-r border-foreground/15 px-1.5 py-1 text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
            <span className="hidden sm:inline">{d}</span>
            <span className="sm:hidden">{d.slice(0, 2)}</span>
          </div>
        ))}
        {semanasDelMes(anio, mes)
          .flat()
          .map((fecha, i) => {
            if (!fecha) return <div key={`v${i}`} className="border-b border-r border-foreground/15 bg-foreground/[0.025]" />;
            const items = porDia.get(fecha) ?? [];
            const dia = partes(fecha).dia;
            const clickable = items.length ? onDia : onAgregar;
            return (
              <button
                key={fecha}
                type="button"
                disabled={!clickable}
                onClick={(e) => (items.length ? onDia?.(fecha) : onAgregar?.(fecha, e.currentTarget))}
                aria-label={`${dia} de ${MESES[mes - 1]}: ${items.length ? `${items.length} ${items.length === 1 ? "pieza" : "piezas"}` : "sin piezas"}`}
                className={cn(
                  "group relative flex flex-col items-start border-b border-r border-foreground/15 p-1.5 text-left transition-colors enabled:hover:bg-primary/15",
                  compacto ? "min-h-[3.25rem]" : "min-h-[4.5rem] sm:min-h-[5.25rem]"
                )}
              >
                <span className={cn("text-[11px] tabular-nums text-muted-foreground", fecha === hoy && "rounded-full bg-foreground px-1.5 font-semibold text-background")}>
                  {String(dia).padStart(2, "0")}
                </span>
                {items.length > 0 ? (
                  <span className="mt-auto flex flex-wrap gap-1 pt-1">
                    {items.map((p) => (
                      <FormatDot key={p.id} formato={p.formato} className={compacto ? "h-2 w-2" : "h-3 w-3 sm:h-3.5 sm:w-3.5"} />
                    ))}
                  </span>
                ) : (
                  onAgregar && (
                    <Plus className="absolute bottom-1.5 right-1.5 h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                  )
                )}
              </button>
            );
          })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {(usados.length ? usados : FORMATO_ORDEN).map((f) => (
          <span key={f} className="inline-flex items-center gap-1.5">
            <FormatDot formato={f} /> {FORMATOS[f].label}
          </span>
        ))}
        {fuera > 0 && <span className="ml-auto">{fuera} fuera del mes</span>}
      </div>
    </div>
  );
}

/**
 * El feed como va a quedar en el perfil: arriba las historias (el círculo de Instagram), abajo la
 * grilla 3:4 con lo más nuevo arriba a la izquierda. Los banners no van al feed.
 */
export function FeedGrid({
  piezas,
  onPieza,
  className,
}: {
  piezas: Pieza[];
  onPieza?: (id: string) => void;
  className?: string;
}) {
  const medioUrl = useMedioUrl();
  const feed = piezas.filter((p) => p.formato !== "historia" && p.formato !== "banner").sort((a, b) => b.fecha.localeCompare(a.fecha) || b.orden - a.orden);
  const historias = piezas.filter((p) => p.formato === "historia").sort((a, b) => a.fecha.localeCompare(b.fecha) || a.orden - b.orden);
  if (!feed.length && !historias.length) {
    return (
      <div className={cn("grid aspect-[3/4] place-items-center rounded-xl border border-dashed border-foreground/15 p-6 text-center text-sm text-muted-foreground", className)}>
        Los posts, carruseles, reels e historias van a aparecer acá como en el perfil.
      </div>
    );
  }
  return (
    <div className={className}>
      {historias.length > 0 && (
        <div className="no-scrollbar mb-3 flex gap-3 overflow-x-auto pb-1" aria-label="Historias">
          {historias.map((p) => {
            // Una adaptación sin material propio usa el de la pieza que adapta.
            const padre = p.adapta_de ? piezas.find((x) => x.id === p.adapta_de) : undefined;
            const img = finales(p)[0] ?? (padre ? finales(padre)[0] : undefined);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onPieza?.(p.id)}
                className="group flex w-[4.25rem] shrink-0 flex-col items-center gap-1"
                aria-label={`Historia del ${partes(p.fecha).dia}`}
              >
                <span className="rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-fuchsia-600 p-[2.5px] transition-transform duration-200 group-hover:scale-105">
                  <span className="block rounded-full bg-card p-[2px]">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={medioUrl(img, 200)} alt="" className="h-14 w-14 rounded-full object-cover" draggable={false} />
                    ) : (
                      <span className="grid h-14 w-14 place-items-center rounded-full font-display text-xl leading-none" style={{ background: `${FORMATOS.historia.color}33` }}>
                        {partes(p.fecha).dia}
                      </span>
                    )}
                  </span>
                </span>
                <span className="w-full truncate text-center text-[10px] text-muted-foreground">{p.titulo || `Día ${partes(p.fecha).dia}`}</span>
              </button>
            );
          })}
        </div>
      )}
      {feed.length > 0 && (
        <div className="grid grid-cols-3 gap-[2px] overflow-hidden rounded-xl bg-foreground/10">
          {feed.map((p) => {
            const img = p.formato === "reel" ? portadaDe(p) ?? finales(p)[0] : finales(p)[0];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onPieza?.(p.id)}
                className="group relative aspect-[3/4] overflow-hidden bg-secondary"
                aria-label={`${FORMATOS[p.formato].label} del ${partes(p.fecha).dia}`}
              >
                {img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={medioUrl(img, 400)} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" draggable={false} />
                ) : (
                  <span className="flex h-full w-full flex-col items-center justify-center gap-1 p-2" style={{ background: `${FORMATOS[p.formato].color}33` }}>
                    <span className="font-display text-2xl leading-none">{partes(p.fecha).dia}</span>
                    <span className="line-clamp-2 text-center text-[10px] text-muted-foreground">{p.titulo || "Pendiente"}</span>
                  </span>
                )}
                {p.formato === "carrusel" && <GalleryHorizontalEnd className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-white drop-shadow" />}
                {p.formato === "reel" && <Clapperboard className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-white drop-shadow" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

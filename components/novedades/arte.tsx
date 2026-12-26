"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * La imagen de las novedades especiales (arriba de la tarjeta, en el panel y en /novedades). Se engancha
 * por el id de la novedad, así lib/novedades.ts no cambia. Cada una tiene un GIF de fondo
 * (public/novedades/fondo-*.gif) y los logos encima, con un efecto al pasarles el mouse. Con "reducir
 * movimiento" los logos quedan quietos.
 */

const CSS = `
@keyframes arte-flota { 0%,100% { transform: translateY(0) rotate(-1.5deg); } 50% { transform: translateY(-6px) rotate(1.5deg); } }
@keyframes arte-aro { 0% { transform: scale(.85); opacity: .7; } 100% { transform: scale(1.5); opacity: 0; } }
.arte-flota { animation: arte-flota 3.6s ease-in-out infinite; }
.arte-aro { animation: arte-aro 2.2s ease-out infinite; }
.arte-logo { transition: transform .3s cubic-bezier(.3,1.6,.5,1), box-shadow .3s; }
.arte:hover .arte-logo { transform: scale(1.1) rotate(-4deg); }
.arte .arte-logo:hover { transform: scale(1.22) rotate(6deg); }
@media (prefers-reduced-motion: reduce) { .arte-flota, .arte-aro { animation: none; } .arte-logo { transition: none; } }
`;

/** El recuadro: GIF de fondo y el contenido centrado. Las dos cards miden lo mismo. */
function Marco({ children, label, fondo, velo, alineado = "centro" }: { children: ReactNode; label: string; fondo: string; velo: string; alineado?: "centro" | "izquierda" }) {
  return (
    <div role="img" aria-label={label} className={cn("arte relative -mx-4 -mt-4 mb-4 flex h-36 items-center overflow-hidden rounded-t-2xl", alineado === "centro" ? "justify-center" : "justify-start pl-[5%]")}>
      <style>{CSS}</style>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={fondo} alt="" aria-hidden draggable={false} className="absolute inset-0 h-full w-full object-cover" />
      <div aria-hidden className={cn("absolute inset-0", velo)} />
      <div className="relative flex items-center justify-center gap-3">{children}</div>
    </div>
  );
}

/** Un logo en su baldosa blanca (todos del mismo tamaño). */
function Logo({ src, nombre, demora = 0, className }: { src: string; nombre: string; demora?: number; className?: string }) {
  return (
    <div className="arte-flota" style={{ animationDelay: `${demora}s` }}>
      <div className={cn("arte-logo grid h-[72px] w-[72px] place-items-center rounded-2xl bg-white p-3.5 shadow-lg ring-1 ring-black/5", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={nombre} draggable={false} className="h-full w-full object-contain" />
      </div>
    </div>
  );
}

/** Magnific: su logo a la izquierda, con un aro que late, y atrás un Space en el que alguien mueve nodos y corre. */
export function ArteMagnific() {
  return (
    <Marco label="Logo de Magnific" fondo="/novedades/fondo-magnific.gif" velo="bg-transparent" alineado="izquierda">
      <div className="relative">
        <span aria-hidden className="arte-aro absolute inset-0 rounded-[15px] bg-fuchsia-400/60" />
        <span aria-hidden className="arte-aro absolute inset-0 rounded-[15px] bg-sky-400/50" style={{ animationDelay: "1.1s" }} />
        <div className="arte-flota">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/novedades/magnific.png"
            alt="Magnific"
            draggable={false}
            className="arte-logo relative h-[60px] w-[60px] rounded-[15px] shadow-[0_8px_28px_rgba(217,70,239,.55)] ring-1 ring-white/25"
          />
        </div>
      </div>
    </Marco>
  );
}

/** Google Drive, Slides y Docs, uno al lado del otro, sobre un fondo de festejo. */
export function ArteDocs() {
  return (
    <Marco label="Logos de Google Drive, Google Slides y Google Docs" fondo="/novedades/fondo-docs.gif" velo="bg-white/20">
      <Logo src="/novedades/google-drive.svg" nombre="Google Drive" />
      <Logo src="/novedades/google-slides.svg" nombre="Google Slides" demora={-1.2} />
      <Logo src="/novedades/google-docs.svg" nombre="Google Docs" demora={-2.4} />
    </Marco>
  );
}

/** La imagen de cada novedad especial, por id. */
export const ARTE: Record<string, () => ReactNode> = {
  "2026-12-presentacion-a-magnific": () => <ArteMagnific />,
  "2026-12-redaccion-word-docs": () => <ArteDocs />,
};

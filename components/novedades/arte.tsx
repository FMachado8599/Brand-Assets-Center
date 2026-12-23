"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * La imagen de las novedades especiales (arriba de la tarjeta, en el panel y en /novedades). Se
 * engancha por el id de la novedad, así lib/novedades.ts no cambia. Son SVG animados: se ven nítidos,
 * pesan nada y se mueven con el mouse encima. Con "reducir movimiento" quedan quietos.
 */

const CSS = `
@keyframes arte-flujo { to { stroke-dashoffset: -24; } }
@keyframes arte-flota { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
@keyframes arte-pulso { 0%,100% { opacity: .35; transform: scale(1); } 50% { opacity: 1; transform: scale(1.25); } }
@keyframes arte-giro { to { transform: rotate(360deg); } }
.arte-flujo { stroke-dasharray: 4 8; animation: arte-flujo 1.4s linear infinite; }
.arte-flota { animation: arte-flota 4s ease-in-out infinite; }
.arte-pulso { transform-box: fill-box; transform-origin: center; animation: arte-pulso 2.4s ease-in-out infinite; }
.arte-giro { transform-box: fill-box; transform-origin: center; animation: arte-giro 14s linear infinite; }
.arte-nodo { transition: transform .3s ease; transform-box: fill-box; transform-origin: center; }
.arte:hover .arte-nodo { transform: scale(1.06); }
@media (prefers-reduced-motion: reduce) { .arte-flujo, .arte-flota, .arte-pulso, .arte-giro { animation: none; } }
`;

function Marco({ children, className, label }: { children: ReactNode; className?: string; label: string }) {
  return (
    <div role="img" aria-label={label} className={cn("arte relative -mx-4 -mt-4 mb-4 overflow-hidden rounded-t-2xl", className)}>
      <style>{CSS}</style>
      {children}
    </div>
  );
}

/** El destello de Magnific. */
function Destello({ x, y, s = 1, className, fill = "currentColor" }: { x: number; y: number; s?: number; className?: string; fill?: string }) {
  return (
    <path
      className={className}
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 -14 C2 -5 5 -2 14 0 C5 2 2 5 0 14 C-2 5 -5 2 -14 0 C-5 -2 -2 -5 0 -14Z"
      fill={fill}
    />
  );
}

const NODOS = [
  { x: 28, y: 22, w: 62, t: "Texto" },
  { x: 28, y: 84, w: 62, t: "Imagen" },
  { x: 214, y: 22, w: 62, t: "Video" },
  { x: 214, y: 84, w: 62, t: "Agente" },
];

/** Un Space de Magnific: el lienzo de nodos conectados, con el logo en el medio. */
export function ArteMagnific() {
  return (
    <Marco label="Un Space de Magnific con nodos conectados" className="bg-[#0d0b1a] text-white">
      <svg viewBox="0 0 304 150" className="block h-auto w-full" aria-hidden>
        <defs>
          <pattern id="mg-puntos" width="14" height="14" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1" fill="#ffffff" fillOpacity=".12" />
          </pattern>
          <radialGradient id="mg-brillo" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#8b5cf6" stopOpacity=".55" />
            <stop offset="1" stopColor="#8b5cf6" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="mg-logo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#a78bfa" />
            <stop offset="1" stopColor="#ec4899" />
          </linearGradient>
        </defs>
        <rect width="304" height="150" fill="url(#mg-puntos)" />
        <circle cx="152" cy="75" r="70" fill="url(#mg-brillo)" className="arte-pulso" />
        {NODOS.map((n) => (
          <path
            key={n.t}
            className="arte-flujo"
            d={`M${n.x < 100 ? n.x + n.w : n.x} ${n.y + 18} C ${n.x < 100 ? 120 : 184} ${n.y + 18}, ${n.x < 100 ? 120 : 184} 75, 152 75`}
            fill="none"
            stroke="#a78bfa"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        ))}
        {NODOS.map((n, i) => (
          <g key={n.t} className="arte-nodo">
            <rect x={n.x} y={n.y} width={n.w} height="36" rx="9" fill="#1b1730" stroke="#ffffff" strokeOpacity=".16" />
            <circle cx={n.x + 12} cy={n.y + 18} r="3.5" fill={["#a78bfa", "#ec4899", "#38bdf8", "#facc15"][i]} className="arte-pulso" style={{ animationDelay: `${i * 0.5}s` }} />
            <text x={n.x + 22} y={n.y + 21.5} fontSize="10" fontWeight="600" fill="#fff" fillOpacity=".85" fontFamily="system-ui, sans-serif">
              {n.t}
            </text>
          </g>
        ))}
        <g className="arte-nodo">
          <rect x="112" y="45" width="80" height="60" rx="16" fill="#120f24" stroke="url(#mg-logo)" strokeWidth="1.5" />
          <Destello x={152} y={68} s={0.95} className="arte-giro" fill="url(#mg-logo)" />
          <text x="152" y="97" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff" fontFamily="system-ui, sans-serif" letterSpacing=".02em">
            Magnific
          </text>
        </g>
        <Destello x={268} y={136} s={0.35} className="arte-pulso" />
        <Destello x={30} y={138} s={0.28} className="arte-pulso" />
      </svg>
    </Marco>
  );
}

/** Logos simples de Drive, Docs y Word (a mano, en sus colores). */
function Drive({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M12 2 L22 2 L34 23 L24 23Z" fill="#fbbc04" />
      <path d="M12 2 L0 23 L5.5 33 L17.5 12Z" fill="#0f9d58" />
      <path d="M5.5 33 L11 23 L34 23 L28.5 33Z" fill="#4285f4" />
    </g>
  );
}
function Docs({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M4 0 H20 L32 12 V36 a4 4 0 0 1 -4 4 H4 a4 4 0 0 1 -4 -4 V4 a4 4 0 0 1 4 -4Z" fill="#4285f4" />
      <path d="M20 0 L32 12 H24 a4 4 0 0 1 -4 -4Z" fill="#a1c2fa" />
      <path d="M8 22 H24 M8 27 H24 M8 32 H18" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}
function Word({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="0" y="0" width="40" height="40" rx="7" fill="#2b579a" />
      <rect x="0" y="0" width="22" height="40" rx="7" fill="#1e4686" />
      <text x="11" y="26" textAnchor="middle" fontSize="19" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">
        W
      </text>
      <path d="M26 12 H36 M26 18 H36 M26 24 H36 M26 30 H36" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

/** Word ↔ Google Docs, con el Drive del estudio al medio. */
export function ArteDocs() {
  return (
    <Marco label="Logos de Word, Google Docs y Google Drive" className="bg-gradient-to-br from-[#eaf1ff] to-[#fff7e0] text-[#1f2a44]">
      <svg viewBox="0 0 304 150" className="block h-auto w-full" aria-hidden>
        <path className="arte-flujo" d="M74 75 H112" stroke="#4285f4" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path className="arte-flujo" d="M192 75 H230" stroke="#4285f4" strokeWidth="2" strokeLinecap="round" fill="none" style={{ animationDirection: "reverse" }} />
        <g className="arte-flota arte-nodo" style={{ animationDelay: "-.5s" }}>
          <Word x={30} y={52} />
        </g>
        <g className="arte-flota arte-nodo">
          <circle cx="152" cy="76" r="34" fill="#fff" />
          <circle cx="152" cy="76" r="34" fill="none" stroke="#4285f4" strokeOpacity=".25" className="arte-pulso" />
          <Drive x={135} y={59} />
        </g>
        <g className="arte-flota arte-nodo" style={{ animationDelay: "-2s" }}>
          <Docs x={238} y={55} />
        </g>
        <text x="50" y="112" textAnchor="middle" fontSize="9" fontWeight="600" fill="#1f2a44" fillOpacity=".7" fontFamily="system-ui, sans-serif">
          Word
        </text>
        <text x="152" y="128" textAnchor="middle" fontSize="9" fontWeight="600" fill="#1f2a44" fillOpacity=".7" fontFamily="system-ui, sans-serif">
          Drive
        </text>
        <text x="254" y="112" textAnchor="middle" fontSize="9" fontWeight="600" fill="#1f2a44" fillOpacity=".7" fontFamily="system-ui, sans-serif">
          Google Docs
        </text>
      </svg>
    </Marco>
  );
}

/** La imagen de cada novedad especial, por id. */
export const ARTE: Record<string, () => ReactNode> = {
  "2026-12-presentacion-a-magnific": () => <ArteMagnific />,
  "2026-12-redaccion-word-docs": () => <ArteDocs />,
};

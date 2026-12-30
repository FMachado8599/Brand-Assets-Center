"use client";

import { useEffect, useRef, useState } from "react";
import { MODULES } from "@/lib/modules";
import { cn } from "@/lib/utils";
import { Ventana, VENTANAS, type VentanaId } from "./ventanas";

/** Todas las herramientas, en renglones. Una nueva se suma acá y en ventanas.tsx. */
const RENGLONES: VentanaId[][] = [
  ["status", "correo", "calendario"],
  ["presentaciones", "clientes"],
  ["redaccion", "tarjetas", "ads", "gif"],
  ["descargas", "conversor", "retoque"],
  ["emojis", "gifs", "iconos"],
  ["rest", "spotify"],
];
const TODAS = RENGLONES.flat();
const nombre = (id: VentanaId) => MODULES.find((m) => m.id === id)?.label ?? id;

/**
 * Las herramientas como texto enorme: la que está elegida se ensancha y muestra su ventana abajo a la derecha, donde
 * los renglones son cortos (en el celular queda pegada abajo). Pasa sola de una a otra hasta que alguien la maneja (mouse, dedo o teclado).
 */
export function Herramientas() {
  const caja = useRef<HTMLDivElement>(null);
  const [activa, setActiva] = useState<VentanaId>("status");
  const [sola, setSola] = useState(true);

  // Pasa sola, solo mientras se ve.
  useEffect(() => {
    if (!sola || !caja.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let reloj: ReturnType<typeof setInterval> | undefined;
    const ojo = new IntersectionObserver(([e]) => {
      clearInterval(reloj);
      if (e.isIntersecting) reloj = setInterval(() => setActiva((a) => TODAS[(TODAS.indexOf(a) + 1) % TODAS.length]), 2200);
    }, { threshold: 0.3 });
    ojo.observe(caja.current);
    return () => {
      clearInterval(reloj);
      ojo.disconnect();
    };
  }, [sola]);

  const elegir = (id: VentanaId) => {
    setSola(false);
    setActiva(id);
  };

  return (
    <div ref={caja} className="palabras">
      {RENGLONES.map((renglon) => (
        <div key={renglon[0]} className={cn("palabras-renglon", renglon.includes(activa) && "palabras-renglon-activo")}>
          {renglon.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === activa}
              aria-label={`${nombre(id)}: ${VENTANAS[id].frase}`}
              onPointerEnter={(e) => e.pointerType === "mouse" && elegir(id)}
              onFocus={() => elegir(id)}
              onClick={() => elegir(id)}
              className={cn("palabra", id === activa && "palabra-activa")}
            >
              {nombre(id)}
            </button>
          ))}
        </div>
      ))}
      <div className="palabras-ventana">
        <Ventana key={activa} id={activa} />
      </div>
    </div>
  );
}

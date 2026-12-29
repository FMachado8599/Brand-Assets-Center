"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Check, Disc3, Gamepad2, RotateCcw, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { PARADAS } from "./datos";

/**
 * El mapa: el recorrido de una pieza dibujado como un hilo con seis nudos. Cada carta muestra una vuelta de
 * siempre; al darla vuelta aparece cómo se resuelve en la app y su nudo se endereza. La pieza (el logo) avanza
 * hasta el primer nudo que queda y, cuando no queda ninguno, llega a "Aprobada".
 *
 * En pantallas anchas el hilo es horizontal, con las cartas arriba y abajo; en las angostas baja por la izquierda.
 * El nudo es una cicloide: `tension` va de 0 (enredado) a 1 (derecho) y achica los rulos hasta que son una línea.
 */

type Punto = [number, number];
type Medidas = { ancho: boolean; w: number; h: number; eje: number; centros: number[]; largo: number; radio: number; inicio: number; fin: number; llegada: number };

const PASOS = 90;
const suave = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Los puntos de un nudo, a lo largo del hilo (a) y a través (b). */
function nudo(centro: number, largo: number, radio: number, rulos: number, lado: number, tension: number): Punto[] {
  const amp = radio * (1 - tension);
  return Array.from({ length: PASOS + 1 }, (_, i) => {
    const u = i / PASOS;
    const giro = 2 * Math.PI * rulos * u;
    const borde = suave(u / 0.3) * suave((1 - u) / 0.3) * amp;
    return [centro - largo / 2 + largo * u + borde * Math.sin(giro), -lado * borde * Math.cos(giro)];
  });
}

/** Según los rulos: con uno solo, el nudo es más corto y más alto (si no, no llega a cerrarse; en vertical, más todavía). */
const FORMA: Record<number, { largo: number; angosto: number; radio: number }> = {
  1: { largo: 0.72, angosto: 0.5, radio: 1.2 },
  2: { largo: 0.95, angosto: 0.82, radio: 1 },
  3: { largo: 1.08, angosto: 1.05, radio: 0.84 },
};
const largoNudo = (m: Medidas, i: number) => m.largo * FORMA[PARADAS[i].rulos][m.ancho ? "largo" : "angosto"];

/** El lugar de "Aprobada", a la derecha del hilo (el mismo que --util en portada.css). */
const ESPACIO_FIN = 132;

export function Mapa() {
  const tablero = useRef<HTMLDivElement>(null);
  const cartas = useRef<(HTMLButtonElement | null)[]>([]);
  const hilo = useRef<SVGPathElement>(null);
  const hecho = useRef<SVGPathElement>(null);
  const uniones = useRef<SVGPathElement>(null);
  const pieza = useRef<HTMLDivElement>(null);
  const medidas = useRef<Medidas | null>(null);
  const tensiones = useRef(PARADAS.map(() => ({ t: 0 })));
  const avance = useRef({ a: 0 });
  const [dadas, setDadas] = useState<boolean[]>(() => PARADAS.map(() => false));
  const dadasRef = useRef(dadas);
  dadasRef.current = dadas;

  const faltan = dadas.filter((d) => !d).length;
  const lista = faltan === 0;

  const dibujar = useCallback(() => {
    const m = medidas.current;
    if (!m || !hilo.current || !hecho.current || !pieza.current) return;
    const xy = ([a, b]: Punto) => (m.ancho ? `${a.toFixed(1)} ${(m.eje + b).toFixed(1)}` : `${(m.eje + b).toFixed(1)} ${a.toFixed(1)}`);
    const puntos: Punto[] = [[m.inicio, 0]];
    PARADAS.forEach((p, i) => {
      puntos.push(...nudo(m.centros[i], largoNudo(m, i), m.radio * FORMA[p.rulos].radio, p.rulos, i % 2 ? -1 : 1, tensiones.current[i].t));
    });
    puntos.push([m.fin, 0]);
    hilo.current.setAttribute("d", `M${puntos.map(xy).join("L")}`);
    hecho.current.setAttribute("d", `M${xy([m.inicio, 0])}L${xy([avance.current.a, 0])}`);
    const [x, y] = m.ancho ? [avance.current.a, m.eje] : [m.eje, avance.current.a];
    pieza.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  }, []);

  /** Dónde queda la pieza: antes del primer nudo que falta, o al final. */
  const destino = useCallback((estado: boolean[]) => {
    const m = medidas.current;
    if (!m) return 0;
    const i = estado.indexOf(false);
    return i === -1 ? m.llegada : m.centros[i] - largoNudo(m, i) / 2 - (m.ancho ? 12 : 8);
  }, []);

  const medir = useCallback(() => {
    const el = tablero.current;
    if (!el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const ancho = window.matchMedia("(min-width: 1024px)").matches;
    if (ancho) {
      const util = w - ESPACIO_FIN;
      const paso = util / 6;
      medidas.current = {
        ancho, w, h, eje: h / 2, centros: PARADAS.map((_, i) => paso * (i + 0.5)), largo: paso * 0.78, radio: 32,
        inicio: -Math.max(24, (window.innerWidth - w) / 2), fin: w - ESPACIO_FIN + 6, llegada: w - ESPACIO_FIN - 18,
      };
    } else {
      const centros = cartas.current.map((c) => (c ? c.offsetTop + c.offsetHeight / 2 : 0));
      medidas.current = { ancho, w, h, eje: 26, centros, largo: 118, radio: 15, inicio: -40, fin: h - 26, llegada: h - 26 };
    }
    const m = medidas.current;
    uniones.current?.setAttribute(
      "d",
      m.centros
        .map((c, i) => {
          if (!m.ancho) return `M${m.eje + 22} ${c}H58`;
          const arriba = i % 2 === 0;
          return `M${c} ${m.eje + (arriba ? -48 : 48)}V${m.eje + (arriba ? -74 : 74)}`;
        })
        .join("")
    );
    avance.current.a = destino(dadasRef.current);
    dibujar();
  }, [destino, dibujar]);

  useEffect(() => {
    medir();
    const obs = new ResizeObserver(medir);
    if (tablero.current) obs.observe(tablero.current);
    return () => obs.disconnect();
  }, [medir]);

  // Al dar vuelta una carta, su nudo se estira (con un poco de rebote, como un hilo) y la pieza avanza.
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tweens = dadas.map((d, i) =>
      gsap.to(tensiones.current[i], {
        t: d ? 1 : 0,
        duration: quieto ? 0 : d ? 1.5 : 0.9,
        ease: d ? "elastic.out(1, 0.42)" : "power3.inOut",
        overwrite: true,
        onUpdate: dibujar,
      })
    );
    tweens.push(gsap.to(avance.current, { a: destino(dadas), duration: quieto ? 0 : 1.2, delay: quieto ? 0 : 0.25, ease: "power3.inOut", overwrite: true, onUpdate: dibujar }));
    return () => tweens.forEach((t) => t.kill());
  }, [dadas, destino, dibujar]);

  const espera = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => espera.current.forEach(clearTimeout), []);

  /** Todas, de a una: que se vea cómo se va enderezando. */
  const todas = (valor: boolean) => {
    espera.current.forEach(clearTimeout);
    espera.current = PARADAS.map((_, i) => setTimeout(() => setDadas((d) => d.map((v, j) => (j === i ? valor : v))), i * (valor ? 170 : 60)));
  };

  return (
    <div>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-[46ch] text-[17px] leading-relaxed text-flip-bruma">
          Cada nudo es una vuelta que no suma. Dá vuelta las cartas y mirá cómo se endereza el camino.
        </p>
        <div className="flex shrink-0 items-center gap-4">
          <p aria-live="polite" className="text-[15px] tabular-nums text-flip-bruma">
            {lista ? "Camino derecho" : faltan === 1 ? "Queda 1 nudo" : `Quedan ${faltan} nudos`}
          </p>
          <button type="button" onClick={() => todas(!lista)} className="boton-flip-suave">
            {lista ? <Undo2 className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
            {lista ? "Volver a enredarlo" : "Desenredar todo"}
          </button>
        </div>
      </div>

      <div ref={tablero} className={cn("mapa mt-12 lg:mt-14", lista && "mapa-listo")}>
        <svg aria-hidden className="mapa-hilo">
          <defs>
            <linearGradient id="mapa-luz" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1100" y2="600">
              <stop offset="0" stopColor="#9af0c9" />
              <stop offset="0.5" stopColor="#3ddc97" />
              <stop offset="1" stopColor="#2bb3a3" />
            </linearGradient>
          </defs>
          <path ref={uniones} className="mapa-union" />
          <path ref={hilo} className="mapa-camino" />
          <path ref={hecho} className="mapa-hecho" stroke="url(#mapa-luz)" />
        </svg>

        <div ref={pieza} aria-hidden className="mapa-pieza">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/fliphub.svg" alt="" width={22} height={24} />
        </div>

        {PARADAS.map((p, i) => {
          const dada = dadas[i];
          return (
            <button
              key={p.id}
              ref={(el) => {
                cartas.current[i] = el;
              }}
              type="button"
              aria-pressed={dada}
              onClick={() => setDadas((d) => d.map((v, j) => (j === i ? !v : v)))}
              className={cn("carta", dada && "carta-dada", i % 2 === 1 && "carta-abajo")}
              style={{ "--i": i } as React.CSSProperties}
            >
              <span className="carta-hoja">
                <span className="carta-cara carta-frente" aria-hidden={dada}>
                  <span className="text-[14px] text-flip-bruma">{p.momento}</span>
                  <span className="font-display text-[clamp(1.6rem,2.1vw,2rem)] leading-[1.08] tracking-[-0.01em] [overflow-wrap:anywhere]">{p.vuelta}</span>
                  <span className="flex items-center gap-2 text-[14px] font-medium text-flip-menta">
                    <RotateCcw className="h-3.5 w-3.5" /> Dala vuelta
                  </span>
                </span>
                <span className={cn("carta-cara carta-dorso", i % 2 === 1 && "carta-dorso-agua")} aria-hidden={!dada}>
                  <span className="text-[1.15rem] font-medium leading-snug tracking-[-0.012em]">{p.salida}</span>
                  <span className="carta-vidrio">
                    {p.herramientas.map(({ label, icon: Icon }) => (
                      <span key={label} className="inline-flex items-center gap-1.5">
                        <Icon className="h-4 w-4 shrink-0" /> {label}
                      </span>
                    ))}
                  </span>
                </span>
              </span>
            </button>
          );
        })}

        <div className={cn("mapa-fin", lista && "mapa-fin-listo")}>
          <Check className="h-4 w-4" strokeWidth={2.5} /> Aprobada
        </div>
      </div>

      <div className={cn("mapa-premio", lista && "mapa-premio-listo")} aria-hidden={!lista}>
        <div>
          <div className="flex flex-col gap-4 pt-10 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-display text-[clamp(1.75rem,3vw,2.5rem)] leading-tight">Aprobada, y todavía es de día.</p>
            <p className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] text-flip-bruma">
              <span className="inline-flex items-center gap-2">
                <Gamepad2 className="h-4 w-4 text-flip-menta" /> Rest: juegos cortos, con ranking
              </span>
              <span className="inline-flex items-center gap-2">
                <Disc3 className="h-4 w-4 text-flip-menta" /> Spotify: el Jam del equipo
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

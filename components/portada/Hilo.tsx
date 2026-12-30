"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ESCENAS } from "./escenas";

gsap.registerPlugin(ScrollTrigger);

/**
 * El hilo: el recorrido de un pedido, de izquierda a derecha, al ritmo del scroll. Llega hecho un nudo y se endereza
 * a medida que se avanza; en cada parada, lo que andaba suelto cae en su lugar y arma una pantalla de la app.
 *
 * El cuadro queda fijo (position: sticky) y lo que se mueve es el mundo. Cada parada tiene su --k (0 a 1), que ordena
 * su escena (escenas.tsx) y estira su nudo. Con movimiento reducido, las paradas van una abajo de la otra, ya en orden.
 */
const PARADAS = ESCENAS.length + 2;
/** Qué parte de cada tramo se queda quieto, para poder mirar; el resto, viaja. */
const QUIETO = 0.5;

const entre = (x: number) => Math.min(1, Math.max(0, x));
const suave = (x: number) => {
  const t = entre(x);
  return t * t * (3 - 2 * t);
};

/** Los rulos de cada nudo y su semilla: que no haya dos iguales. El último no tiene: ahí el hilo ya llega derecho. */
const NUDOS = [
  { rulos: 12, semilla: 0.4, tam: 1.25 },
  { rulos: 8, semilla: 2.1, tam: 1.1 },
  { rulos: 7, semilla: 4.2, tam: 1.15 },
  { rulos: 9, semilla: 1.3, tam: 1.05 },
  { rulos: 6, semilla: 5.5, tam: 1.15 },
  { rulos: 8, semilla: 3.4, tam: 1 },
];
const PUNTOS = 260;

export function Hilo() {
  const root = useRef<HTMLElement>(null);
  const mundo = useRef<HTMLDivElement>(null);
  const linea = useRef<SVGPathElement>(null);
  const luz = useRef<SVGLinearGradientElement>(null);
  const paradas = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const el = root.current;
    const m = mundo.current;
    if (!el || !m) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      let w = 0;
      let h = 0;
      let centros: number[] = [];
      let eje = 0;
      let u = 0;

      const dibujar = () => {
        const i = Math.floor(u);
        const cam = (i + suave((u - i - QUIETO) / (1 - QUIETO))) * w;
        m.style.transform = `translate3d(${-cam.toFixed(1)}px, 0, 0)`;
        const orden = paradas.current.map((p, n) => {
          const k = n === 0 ? entre(u / 0.62) : entre((u - (n - 0.2)) / 0.42);
          p?.style.setProperty("--k", k.toFixed(4));
          return k;
        });

        const fin = centros[PARADAS - 1] - cam;
        let d = `M${Math.min(-40, -cam - 40).toFixed(1)} ${eje.toFixed(1)}`;
        NUDOS.forEach(({ rulos, semilla, tam }, n) => {
          const c = centros[n] - cam;
          const largo = Math.min(w * 0.86, 1150);
          if (c + largo < -60 || c - largo > w + 60) return;
          const flojo = 1 - suave(orden[n]);
          const amp = Math.min(h * 0.25, w * 0.3) * tam * flojo;
          let px = 0;
          let py = 0;
          for (let j = 0; j <= PUNTOS; j++) {
            const v = j / PUNTOS;
            const g = Math.PI * 2 * rulos * v;
            const a = amp * suave(v / 0.28) * suave((1 - v) / 0.28);
            const x = c - largo / 2 + largo * v + a * (Math.sin(g) * 0.95 + 0.7 * Math.sin(g * 0.618 + semilla));
            const y = eje - a * (Math.cos(g) * 0.75 + 0.55 * Math.cos(g * 0.41 + semilla * 2));
            // Curvas por los puntos medios: en grande, con rectas se le notan las esquinas.
            d += j ? `Q${px.toFixed(1)} ${py.toFixed(1)} ${((px + x) / 2).toFixed(1)} ${((py + y) / 2).toFixed(1)}` : `L${x.toFixed(1)} ${y.toFixed(1)}`;
            [px, py] = [x, y];
          }
        });
        d += `L${Math.min(fin, w + 60).toFixed(1)} ${eje.toFixed(1)}`;
        linea.current?.setAttribute("d", d);
      };

      const medir = () => {
        w = m.parentElement!.clientWidth;
        h = m.parentElement!.clientHeight;
        // El nudo va en el centro de cada escena (la ventana), y el hilo pasa por el medio de las ventanas.
        const caja = m.getBoundingClientRect().left;
        const medios = paradas.current.map((p) => p?.querySelector<HTMLElement>("[data-nudo]")?.getBoundingClientRect());
        centros = medios.map((r, n) => (r ? r.left - caja + r.width / 2 : w * (n + 0.5)));
        const primero = medios[1];
        const arriba = m.getBoundingClientRect().top;
        eje = primero ? primero.top - arriba + primero.height / 2 : h * 0.6;
        luz.current?.setAttribute("x2", String(w));
        el.style.setProperty("--eje", `${eje.toFixed(1)}px`);
        dibujar();
      };

      const estado = { u: 0 };
      const aplicar = () => {
        u = estado.u;
        dibujar();
      };
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (s) => gsap.to(estado, { u: s.progress * (PARADAS - 1), duration: 0.5, ease: "power2.out", overwrite: true, onUpdate: aplicar }),
        onRefresh: (s) => {
          estado.u = u = s.progress * (PARADAS - 1);
          medir();
        },
      });
      estado.u = u = st.progress * (PARADAS - 1);
      medir();
      const obs = new ResizeObserver(medir);
      obs.observe(m.parentElement!);
      document.fonts?.ready.then(medir);
      return () => {
        obs.disconnect();
        gsap.killTweensOf(estado);
        m.style.transform = "";
        paradas.current.forEach((p) => p?.style.removeProperty("--k"));
      };
    });
    return () => mm.revert();
  }, []);

  const parada = (n: number) => (nodo: HTMLDivElement | null) => {
    paradas.current[n] = nodo;
  };

  return (
    <section ref={root} className="hilo" style={{ "--tramos": PARADAS - 1 } as React.CSSProperties}>
      <div className="hilo-cuadro">
        <svg className="hilo-dibujo" aria-hidden>
          <defs>
            <linearGradient ref={luz} id="hilo-luz" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1400" y2="0">
              <stop offset="0" stopColor="#9af0c9" />
              <stop offset="0.45" stopColor="#3ddc97" />
              <stop offset="1" stopColor="#1f8f80" />
            </linearGradient>
          </defs>
          <path ref={linea} className="hilo-linea" stroke="url(#hilo-luz)" />
        </svg>

        <div ref={mundo} className="hilo-mundo">
          <div ref={parada(0)} className="parada parada-inicio">
            <h2 className="hilo-titulo">
              Un pedido da <span>muchas vueltas</span> antes de salir.
            </h2>
            <i data-nudo />
          </div>
          {ESCENAS.map(({ id, titulo, texto, Escena }, n) => (
            <div key={id} ref={parada(n + 1)} className={`parada parada-${id}`}>
              <h3 className="hilo-titulo">{titulo}</h3>
              <p className="hilo-texto">{texto}</p>
              <div data-nudo className="parada-escena">
                <Escena />
              </div>
            </div>
          ))}
          <div ref={parada(PARADAS - 1)} className="parada parada-fin">
            <h3 className="hilo-titulo">
              Aprobada. <span>Y todavía es de día.</span>
            </h3>
            <i data-nudo className="hilo-llegada">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/marca/fliphub-claro.svg" alt="" />
            </i>
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Pause, Play } from "lucide-react";
import { APP_NAME } from "@/lib/site";
import { Entrar } from "./Entrar";
import { Marca } from "./Marca";
import { Ventana, VENTANAS, type VentanaId } from "./ventanas";

/**
 * La tapa: las pantallas de la app giran en órbita alrededor del título. Las de atrás pasan por detrás de las letras
 * y las de adelante, por delante. Al cargar da una vuelta rápida y frena (menos vueltas); después avanza de a una
 * ventana. Se puede arrastrar, y tocar una la trae al frente. Con movimiento reducido no gira sola.
 *
 * La órbita se calcula acá (posición, escala y orden de cada ventana) y no con preserve-3d, porque adentro de una
 * escena 3D el vidrio (backdrop-filter) no ve lo que tiene atrás.
 */
const ORBITA: VentanaId[] = ["presentaciones", "status", "retoque", "calendario", "ads", "clientes", "gif", "redaccion"];
const N = ORBITA.length;
const PASO = (Math.PI * 2) / N;
const ESPERA = 2.6;

export function Giro() {
  const root = useRef<HTMLElement>(null);
  const pista = useRef<HTMLDivElement>(null);
  const placas = useRef<(HTMLDivElement | null)[]>([]);
  const control = useRef<{ ir: (i: number) => void; pausar: (si: boolean) => void } | null>(null);
  const [pausado, setPausado] = useState(false);

  useEffect(() => {
    const el = pista.current;
    if (!el) return;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const giro = { a: 0 };
    let medidas = { rx: 0, ry: 0, chico: 0.3 };

    const dibujar = () => {
      placas.current.forEach((p, i) => {
        if (!p) return;
        const t = i * PASO + giro.a;
        const d = Math.cos(t);
        const s = Math.sin(t);
        const cerca = (d + 1) / 2;
        const escala = medidas.chico + (1 - medidas.chico) * Math.pow(cerca, 1.75);
        p.style.transform = `translate(-50%, -50%) translate3d(${(s * medidas.rx).toFixed(1)}px, ${(d * medidas.ry).toFixed(1)}px, 0) perspective(1400px) rotateY(${(-s * 24).toFixed(2)}deg) scale(${escala.toFixed(4)})`;
        // El título va en 20: lo de atrás queda abajo de las letras.
        p.style.zIndex = String(d > 0.05 ? 30 + Math.round(d * 20) : Math.round(cerca * 18));
        p.classList.toggle("giro-atras", d <= 0.05);
      });
    };
    const medir = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      medidas = w < 768 || w < h ? { rx: w * 0.82, ry: h * 0.15, chico: 0.32 } : { rx: Math.min(w * 0.45, 860), ry: h * 0.17, chico: 0.3 };
      dibujar();
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);

    // El giro solo: espera, avanza una ventana, espera.
    let tween: gsap.core.Tween | null = null;
    let reloj: gsap.core.Tween | null = null;
    const frenos = new Set<string>(quieto ? ["quieto"] : []);
    const parar = () => {
      tween?.kill();
      reloj?.kill();
      tween = reloj = null;
    };
    const girarA = (a: number, duration: number, ease = "power3.inOut") => {
      parar();
      tween = gsap.to(giro, { a, duration: quieto ? 0 : duration, ease, onUpdate: dibujar, onComplete: programar });
    };
    const programar = () => {
      reloj?.kill();
      reloj = frenos.size ? null : gsap.delayedCall(ESPERA, () => girarA((Math.round(giro.a / PASO) - 1) * PASO, 1.15));
    };
    const frenar = (motivo: string, si: boolean) => {
      if (si) frenos.add(motivo);
      else frenos.delete(motivo);
      if (si) {
        reloj?.kill();
        reloj = null;
      } else if (!tween?.isActive()) programar();
    };
    control.current = {
      // Por el camino más corto.
      ir: (i) => {
        const a = -i * PASO;
        girarA(a + Math.round((giro.a - a) / (Math.PI * 2)) * Math.PI * 2, 0.9);
      },
      pausar: (si) => frenar("boton", si),
    };

    if (quieto) dibujar();
    else {
      giro.a = Math.PI * 2 + PASO * 2;
      dibujar();
      girarA(0, 2.6, "expo.out");
    }

    // Arrastrar: sigue al dedo y, al soltar, termina en la ventana más cercana.
    let desde: { x: number; a: number; v: number; t: number; movio: boolean } | null = null;
    const bajar = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as Element).closest("a, button")) return;
      desde = { x: e.clientX, a: giro.a, v: 0, t: e.timeStamp, movio: false };
    };
    const mover = (e: PointerEvent) => {
      if (!desde) return;
      const dx = e.clientX - desde.x;
      if (!desde.movio && Math.abs(dx) < 6) return;
      if (!desde.movio) {
        desde.movio = true;
        parar();
        el.setPointerCapture(e.pointerId);
        el.classList.add("giro-agarrado");
      }
      const antes = giro.a;
      giro.a = desde.a + dx / (medidas.rx * 0.9);
      desde.v = (giro.a - antes) / Math.max(1, e.timeStamp - desde.t);
      desde.t = e.timeStamp;
      dibujar();
    };
    const soltar = (e: PointerEvent) => {
      if (!desde) return;
      const { movio, v } = desde;
      desde = null;
      el.classList.remove("giro-agarrado");
      if (movio) return girarA(Math.round((giro.a + v * 260) / PASO) * PASO, 1, "expo.out");
      const i = placas.current.findIndex((p) => p?.contains(e.target as Node));
      if (i >= 0) control.current?.ir(i);
    };
    const cancelar = () => {
      if (!desde) return;
      const { movio } = desde;
      desde = null;
      el.classList.remove("giro-agarrado");
      if (movio) girarA(Math.round(giro.a / PASO) * PASO, 0.8);
    };
    el.addEventListener("pointerdown", bajar);
    el.addEventListener("pointermove", mover);
    el.addEventListener("pointerup", soltar);
    el.addEventListener("pointercancel", cancelar);
    // Fuera de la pantalla no gira.
    const ojo = new IntersectionObserver(([e]) => frenar("afuera", !e.isIntersecting), { threshold: 0.15 });
    ojo.observe(el);

    return () => {
      parar();
      obs.disconnect();
      ojo.disconnect();
      el.removeEventListener("pointerdown", bajar);
      el.removeEventListener("pointermove", mover);
      el.removeEventListener("pointerup", soltar);
      el.removeEventListener("pointercancel", cancelar);
    };
  }, []);

  return (
    <section ref={root} className="tapa">
      <div ref={pista} className="giro">
        <div className="tapa-logo">
          <Marca />
        </div>

        <h1 className="tapa-titulo">
          <span className="tapa-menos">Menos vueltas.</span> <span className="tapa-mas">Más diseño.</span>
        </h1>
        <p className="tapa-bajada">{APP_NAME} junta en un solo lugar todo lo que un equipo de diseño usa en el día.</p>

        {ORBITA.map((id, i) => (
          <div
            key={id}
            ref={(el) => {
              placas.current[i] = el;
            }}
            className="giro-placa"
          >
            <Ventana id={id} />
          </div>
        ))}

        <div className="tapa-entrar">
          <Entrar />
          <button
            type="button"
            className="tapa-pausa"
            aria-label={pausado ? "Seguir girando" : "Frenar el giro"}
            onClick={() => {
              control.current?.pausar(!pausado);
              setPausado(!pausado);
            }}
          >
            {pausado ? <Play /> : <Pause />}
          </button>
        </div>
      </div>
      <p className="sr-only">
        Pantallas de {APP_NAME}: {ORBITA.map((id) => VENTANAS[id].frase).join(". ")}.
      </p>
    </section>
  );
}

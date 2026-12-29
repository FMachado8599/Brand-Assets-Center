"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/**
 * El logo vivo de la portada: las mismas tres cards del SVG, con vidrio de verdad (backdrop-filter). Al cargar
 * llegan las dos sólidas y la de vidrio se da vuelta encima. Después el vidrio sigue apenas al mouse: lo que
 * se ve a través cambia. Con movimiento reducido queda quieto.
 */
export function Efe() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const [palo, brazo, medio] = ["palo", "brazo", "medio"].map((c) => root.current!.querySelector(`.efe-${c}`)!);
        gsap
          .timeline({ defaults: { ease: "expo.out", duration: 1.3 } })
          .from(brazo, { xPercent: 45, autoAlpha: 0 }, 0.25)
          .from(medio, { xPercent: 70, autoAlpha: 0 }, 0.37)
          .from(palo, { rotateY: -115, autoAlpha: 0, transformPerspective: 900, transformOrigin: "0% 50%", duration: 1.5 }, 0.75);

        if (!window.matchMedia("(hover: hover)").matches) return;
        const mover = (el: Element, fuerza: number) => {
          const x = gsap.quickTo(el, "x", { duration: 0.9, ease: "power3" });
          const y = gsap.quickTo(el, "y", { duration: 0.9, ease: "power3" });
          return (dx: number, dy: number) => (x(dx * fuerza), y(dy * fuerza * 0.5));
        };
        const partes = [mover(palo, 34), mover(brazo, -12), mover(medio, -22)];
        const alMover = (e: PointerEvent) => {
          const dx = (e.clientX / window.innerWidth) * 2 - 1;
          const dy = (e.clientY / window.innerHeight) * 2 - 1;
          partes.forEach((p) => p(dx, dy));
        };
        window.addEventListener("pointermove", alMover, { passive: true });
        return () => window.removeEventListener("pointermove", alMover);
      });
    },
    { scope: root }
  );

  return (
    <div ref={root} aria-hidden className="efe">
      <span className="efe-brazo" />
      <span className="efe-medio" />
      <span className="efe-palo" />
    </div>
  );
}

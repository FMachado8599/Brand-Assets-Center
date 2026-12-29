"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

/**
 * La animación de la portada: al cargar, el título sube línea por línea y después llega el resto; al
 * scrollear, el texto con data-read se enciende mientras se lee. Solo transform y opacity. Con movimiento
 * reducido no corre nada.
 */
export function PortadaMotion({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      // Sobre lo oscuro, la cabecera pasa a vidrio oscuro.
      q(".noche").forEach((trigger) => {
        ScrollTrigger.create({ trigger, start: "top 42px", end: "bottom 42px", toggleClass: { targets: q(".cabecera"), className: "cabecera-noche" } });
      });
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(q("[data-intro='linea']"), { yPercent: 105, duration: 1.3, ease: "expo.out", stagger: 0.12, delay: 0.1 });
        gsap.from(q("[data-intro='resto']"), { autoAlpha: 0, y: 14, duration: 1, ease: "expo.out", stagger: 0.1, delay: 0.7 });
        q("[data-read]").forEach((el) => {
          const { words } = SplitText.create(el, { type: "words" });
          gsap.from(words, {
            opacity: 0.16,
            ease: "none",
            stagger: 0.1,
            scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 55%", scrub: 0.6 },
          });
        });
      });
    },
    { scope: root }
  );

  return <div ref={root}>{children}</div>;
}

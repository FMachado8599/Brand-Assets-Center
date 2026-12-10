"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { avisarEntrada } from "@/lib/entrada";
import type { Navegacion } from "@/lib/uso/catalogo";

/**
 * Avisa al servidor cada vez que se abre una página (también al navegar sin
 * recargar). El servidor anota la visita como invitado o con la cuenta de la
 * sesión: el cliente nunca dice quién es.
 *
 * También dice cómo se llegó, para el registro de uso (Ajustes → Uso), donde las
 * recargas no cuentan: la primera página de la pestaña es una entrada, una recarga
 * o "atrás/adelante" del navegador; las siguientes, navegación dentro de la app.
 *
 * Con sesión, el servidor contesta si es la primera entrada del día de la persona (lib/entrada.ts): así
 * se entera el panel de Novedades, aunque la pestaña estuviera abierta desde ayer.
 */
function primeraCarga(): Navegacion {
  try {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type === "reload") return "recarga";
    if (nav?.type === "back_forward") return "historial";
  } catch {
    /* navegador sin Navigation Timing: cuenta como entrada */
  }
  return "entrada";
}

/** La página de la app de la que se vino con un link común (recarga la página entera), si se vino de una. */
function referrerPropio() {
  try {
    const url = new URL(document.referrer);
    return url.origin === window.location.origin ? url.pathname : null;
  } catch {
    return null;
  }
}

export function VisitTracker() {
  const pathname = usePathname();
  const last = useRef("");

  useEffect(() => {
    // En desarrollo React monta dos veces: que no cuente doble.
    if (last.current === pathname) return;
    const primera = last.current === "";
    const desde = primera ? referrerPropio() : last.current;
    last.current = pathname;
    fetch("/api/visits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: pathname,
        referrer: document.referrer || null,
        navegacion: primera ? primeraCarga() : "app",
        desde,
      }),
      keepalive: true,
    })
      .then((res) => (res.status === 200 ? res.json() : null))
      .then(avisarEntrada)
      .catch(() => {});
  }, [pathname]);

  return null;
}

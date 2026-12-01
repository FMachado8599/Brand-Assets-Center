import type { EventoUso } from "./catalogo";

/**
 * Anota algo que se copió o se bajó (Ajustes → Uso). Se llama recién cuando salió bien, y nunca molesta:
 * si no se puede anotar, no pasa nada. Junta lo que pasa en un par de segundos y lo manda de una
 * (copiar diez emojis seguidos es un solo pedido); al cerrar o cambiar de pestaña manda lo que quede.
 *
 * Quién es y desde dónde lo decide el servidor; la herramienta sale de la página donde pasó.
 */
type Pendiente = EventoUso & { ruta: string };

const cola: Pendiente[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let escuchando = false;

export function registrarUso(evento: EventoUso) {
  if (typeof window === "undefined") return;
  cola.push({ ...evento, ruta: window.location.pathname });
  if (!escuchando) {
    escuchando = true;
    // keepalive: el pedido sale aunque la pestaña se esté cerrando.
    window.addEventListener("pagehide", enviar);
    document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && enviar());
  }
  if (cola.length >= 20) enviar();
  else if (!timer) timer = setTimeout(enviar, 2000);
}

function enviar() {
  if (timer) clearTimeout(timer);
  timer = null;
  while (cola.length) {
    const eventos = cola.splice(0, 50);
    fetch("/api/uso", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventos }),
      keepalive: true,
    }).catch(() => {});
  }
}

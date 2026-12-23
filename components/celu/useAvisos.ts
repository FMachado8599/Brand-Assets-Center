"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Activar o apagar los avisos al celu en este aparato (Web Push, ver lib/avisos/push.server.ts).
 * En iPhone solo andan con la app agregada a la pantalla de inicio (iOS 16.4 o más nuevo), y el permiso
 * se pide únicamente al tocar un botón.
 */

export type EstadoAvisos =
  | "cargando"
  | "no-soportado" // este navegador no tiene Web Push
  | "instalar-primero" // iPhone en Safari: hay que agregarla a inicio
  | "sin-config" // faltan las claves en el servidor
  | "bloqueado" // dijeron que no al permiso: se cambia en Ajustes del celu
  | "apagado"
  | "activo";

/** Registra el service worker (public/sw.js). Se llama al abrir la app del celu. */
export function registrarServiceWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => null);
}

const esIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const instalada = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** La clave pública VAPID viene en base64url; el navegador la quiere en bytes. */
function aBytes(base64url: string) {
  const relleno = "=".repeat((4 - (base64url.length % 4)) % 4);
  const bin = atob((base64url + relleno).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function aparato() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  return "Compu";
}

async function pedir(metodo: "GET" | "POST" | "DELETE", ruta: string, body?: unknown) {
  try {
    const res = await fetch(ruta, {
      method: metodo,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: "same-origin",
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: string };
    return res.ok ? data : { ...data, error: data.error ?? "No se pudo. Probá de nuevo." };
  } catch {
    return { error: "No hay conexión. Probá de nuevo." };
  }
}

export function useAvisos() {
  const [estado, setEstado] = useState<EstadoAvisos>("cargando");
  const [clave, setClave] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const revisar = useCallback(async () => {
    const soporta = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!soporta) return setEstado(esIOS() && !instalada() ? "instalar-primero" : "no-soportado");
    const r = (await pedir("GET", "/api/avisos")) as { listo?: boolean; clave?: string | null };
    if (!r.listo || !r.clave) return setEstado("sin-config");
    setClave(r.clave);
    if (Notification.permission === "denied") return setEstado("bloqueado");
    const reg = await registrarServiceWorker();
    const sub = await reg?.pushManager.getSubscription();
    setEstado(sub && Notification.permission === "granted" ? "activo" : "apagado");
  }, []);

  useEffect(() => {
    void revisar();
  }, [revisar]);

  /** Pide el permiso (tiene que ser desde un toque), suscribe este celu y lo guarda en el servidor. */
  const activar = useCallback(async (): Promise<string | null> => {
    if (!clave) return "Los avisos todavía no están configurados";
    setOcupado(true);
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") {
        setEstado(permiso === "denied" ? "bloqueado" : "apagado");
        return permiso === "denied" ? "Bloqueaste los avisos: se habilitan en Ajustes del celu" : "No activaste los avisos";
      }
      const reg = (await registrarServiceWorker()) ?? (await navigator.serviceWorker.ready);
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(clave) }));
      const r = await pedir("POST", "/api/avisos", { suscripcion: sub.toJSON(), aparato: aparato() });
      if (r.error) return r.error;
      setEstado("activo");
      return null;
    } catch {
      return "No se pudieron activar los avisos en este celu";
    } finally {
      setOcupado(false);
    }
  }, [clave]);

  const desactivar = useCallback(async (): Promise<string | null> => {
    setOcupado(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await pedir("DELETE", "/api/avisos", { endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setEstado("apagado");
      return null;
    } finally {
      setOcupado(false);
    }
  }, []);

  const probar = useCallback(async (): Promise<string | null> => {
    const r = await pedir("POST", "/api/avisos/prueba");
    return r.error ?? null;
  }, []);

  return { estado, ocupado, activar, desactivar, probar };
}

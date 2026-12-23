"use client";

import { useEffect, useSyncExternalStore } from "react";
import { pedirAuth } from "@/components/auth/piezas";

/**
 * Los pedidos para entrar que esperan a un admin (los de Ajustes → Accesos), para la app del celu: la
 * pestaña Acceso muestra cuántos hay y la pantalla los lista. Una sola lectura para las dos, que se
 * repite cada tanto mientras la app está a la vista y al volver a ella (al abrirla desde la pantalla de
 * inicio, iOS la despierta en lugar de recargarla).
 */

export type PedidoAcceso = {
  id: string;
  email: string;
  nombre: string;
  created_at: string;
  permitido: boolean;
  ya_tiene_cuenta: boolean;
  ya_tiene_contrasena: boolean;
};

type Estado = { pedidos: PedidoAcceso[] | null; error: string | null };

const CADA_MS = 30_000;

let estado: Estado = { pedidos: null, error: null };
const oyentes = new Set<() => void>();
let enCurso: Promise<void> | null = null;

function poner(nuevo: Estado) {
  estado = nuevo;
  oyentes.forEach((f) => f());
}

/** Vuelve a pedir la lista (si ya hay un pedido en camino, espera ese). */
export function recargarPedidos() {
  enCurso ??= pedirAuth<{ pedidos?: PedidoAcceso[] }>("solicitudes")
    .then((r) => poner(r.error ? { pedidos: estado.pedidos, error: r.error } : { pedidos: r.pedidos ?? [], error: null }))
    .finally(() => {
      enCurso = null;
    });
  return enCurso;
}

/** Saca un pedido de la lista apenas se resuelve, sin esperar a la próxima lectura. */
export function quitarPedido(id: string) {
  if (estado.pedidos) poner({ ...estado, pedidos: estado.pedidos.filter((p) => p.id !== id) });
}

const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};

/** `activo`: solo los admins preguntan (al resto la API le responde 403). */
export function usePedidosAcceso(activo: boolean) {
  const actual = useSyncExternalStore(
    suscribir,
    () => estado,
    () => estado
  );

  useEffect(() => {
    if (!activo) return;
    recargarPedidos();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") recargarPedidos();
    }, CADA_MS);
    const alVolver = () => {
      if (document.visibilityState === "visible") recargarPedidos();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [activo]);

  return actual;
}

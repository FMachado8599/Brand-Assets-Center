"use client";

import { useMemo } from "react";
import { codigoQR } from "@/lib/qr";
import { cn } from "@/lib/utils";

/**
 * Un código QR dibujado como un solo path (un cuadradito por módulo oscuro), sobre blanco: es lo que
 * mejor leen las cámaras. Lo usan el Jam (unirse desde el celular) y la app del celu (abrirla en el celu).
 */
export function CodigoQR({ texto, label, className }: { texto: string; label: string; className?: string }) {
  const m = useMemo(() => codigoQR(texto), [texto]);
  // Con el color del texto de alrededor, bajado: anda sobre lo claro y sobre lo oscuro del Jam.
  if (!m) return <p className="text-xs opacity-60">El link es demasiado largo para un QR.</p>;
  const margen = 3;
  const lado = m.length + margen * 2;
  let d = "";
  m.forEach((fila, y) => fila.forEach((oscuro, x) => oscuro && (d += `M${x + margen} ${y + margen}h1v1h-1z`)));
  return (
    <svg viewBox={`0 0 ${lado} ${lado}`} className={cn("rounded-2xl bg-white", className)} shapeRendering="crispEdges" role="img" aria-label={label}>
      <path d={d} fill="#121212" />
    </svg>
  );
}

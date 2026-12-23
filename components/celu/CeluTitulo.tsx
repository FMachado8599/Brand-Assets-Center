import type { ReactNode } from "react";

/** El encabezado de cada pantalla de la app del celu: título grande, una línea y, si hace falta, un botón. */
export function CeluTitulo({ titulo, bajada, accion }: { titulo: string; bajada?: string; accion?: ReactNode }) {
  return (
    <header className="mb-5 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-5xl leading-none tracking-[-0.01em]">{titulo}</h1>
        {bajada && <p className="mt-2 text-sm text-muted-foreground">{bajada}</p>}
      </div>
      {accion}
    </header>
  );
}

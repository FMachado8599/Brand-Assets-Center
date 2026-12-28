"use client";

import type { ReactNode } from "react";
import { ArrowUpRight, Check, Loader2, MoreHorizontal, TriangleAlert } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Hint } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** El logo de la app: con su color si está conectado; gris si falta conectar o elegir algo. */
export function Logo({ src, conectado, className }: { src: string; conectado: boolean; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" aria-hidden draggable={false} className={cn("h-6 w-6 shrink-0 object-contain transition", !conectado && "opacity-45 grayscale", className)} />;
}

export const LOGO_DRIVE = "/novedades/google-drive.svg";
export const LOGO_SLIDES = "/novedades/google-slides.svg";

const TONO = {
  listo: "text-emerald-700 dark:text-emerald-400",
  haciendo: "text-foreground",
  aviso: "text-[#8A6A3B] dark:text-[#D4B27E]",
  error: "text-destructive",
};

/** El estado en dos palabras: "✓ Al día", "⟳ 3 de 8". */
export function Etiqueta({ tono, children }: { tono: keyof typeof TONO; children: ReactNode }) {
  const Icono = tono === "listo" ? Check : tono === "haciendo" ? Loader2 : TriangleAlert;
  return (
    <span className={cn("inline-flex items-baseline gap-1 font-semibold", TONO[tono])}>
      <Icono className={cn("h-3 w-3 shrink-0 self-center", tono === "haciendo" && "animate-spin")} strokeWidth={2.75} />
      {children}
    </span>
  );
}

/**
 * Una de las apps de la presentación (Drive, Google Slides, Magnific), en la franja de arriba: el logo, cómo está en
 * pocas palabras y lo que se puede hacer. Si tiene `href`, tocar en cualquier lado la abre.
 */
export function Conexion({ logo, nombre, estado, href, titulo, children }: { logo: ReactNode; nombre: string; estado: ReactNode; href?: string | null; titulo?: string; children?: ReactNode }) {
  return (
    <div className={cn("group relative flex min-h-[3.75rem] min-w-0 items-center gap-3 px-4 py-2.5 transition-colors", href && "hover:bg-secondary/50")}>
      {logo}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold leading-tight">
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer" title={titulo} aria-label={`Abrir ${nombre}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:ring-offset-0">
              {nombre} <ArrowUpRight className="inline h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:-translate-y-px group-hover:translate-x-px group-hover:text-foreground" />
            </a>
          ) : (
            nombre
          )}
        </p>
        <div className="mt-0.5 truncate text-xs text-muted-foreground" title={titulo}>
          {estado}
        </div>
      </div>
      {children && <div className="relative z-10 flex shrink-0 items-center gap-0.5">{children}</div>}
    </div>
  );
}

/** Un botón de ícono de la franja. */
export function BotonIcono({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <Hint label={label}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        disabled={disabled}
        className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40"
      >
        {children}
      </button>
    </Hint>
  );
}

/** El ⋯ de una app, con lo que se usa de vez en cuando. */
export function MenuConexion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground data-[state=open]:bg-secondary data-[state=open]:text-foreground"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

/** El botón de lo que falta: conectar, elegir la carpeta, crear. */
export const CLASE_FALTA = "inline-flex h-8 items-center rounded-full bg-foreground px-3 text-xs font-semibold text-background transition-opacity hover:opacity-90";

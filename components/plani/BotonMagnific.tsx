import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** El símbolo de Magnific, en el color del texto. */
export function MarcaMagnific({ className }: { className?: string }) {
  return (
    <svg viewBox="134 162 243 172" fill="currentColor" aria-hidden className={cn("h-3 w-auto shrink-0", className)}>
      <path d="M183 162h49l24 59 24-59h49l48 172h-61l-60-77-61 77h-61z" />
    </svg>
  );
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  /** A dónde lleva, si es un link. */
  href?: string;
  /** Lo que se ve al lado del logo. Por defecto, `label`. */
  children?: ReactNode;
};

/**
 * El botón con la marca de Magnific: negro, con una trama de puntos, el logo en blanco y un
 * anillo de colores que gira (`.magnific` en globals.css).
 */
export const BotonMagnific = forwardRef<HTMLButtonElement, Props>(({ label, href, className, children, ...props }, ref) => {
  const clases = cn("magnific flex h-9 w-max shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold text-white", className);
  const adentro = (
    <>
      <span aria-hidden className="magnific-aro magnific-halo" />
      <span aria-hidden className="magnific-aro" />
      <span aria-hidden className="magnific-fondo" />
      <MarcaMagnific />
      <span className="whitespace-nowrap">{children ?? label}</span>
    </>
  );
  if (href) {
    return (
      <a href={href} aria-label={label} className={clases}>
        {adentro}
      </a>
    );
  }
  return (
    <button ref={ref} type="button" aria-label={label} className={clases} {...props}>
      {adentro}
    </button>
  );
});
BotonMagnific.displayName = "BotonMagnific";

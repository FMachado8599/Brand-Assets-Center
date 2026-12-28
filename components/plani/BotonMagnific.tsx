import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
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
  /** De punta a punta y con esta línea abajo del título: para llamar la atención cuando falta conectar. */
  ancho?: string;
};

/**
 * El botón con la marca de Magnific: negro, con una trama de puntos, el logo en blanco y un
 * anillo de colores que gira (`.magnific` en globals.css).
 */
export const BotonMagnific = forwardRef<HTMLButtonElement, Props>(({ label, href, className, children, ancho, ...props }, ref) => {
  const clases = cn(
    "magnific flex items-center font-semibold text-white",
    ancho ? "magnific-ancho group min-h-[4.25rem] w-full gap-3.5 rounded-3xl px-5 py-3 text-left" : "h-9 w-max shrink-0 gap-2 rounded-full px-4 text-sm",
    className
  );
  const adentro = (
    <>
      <span aria-hidden className="magnific-aro magnific-halo" />
      <span aria-hidden className="magnific-aro" />
      <span aria-hidden className="magnific-fondo" />
      <MarcaMagnific className={ancho && "h-5"} />
      {ancho ? (
        <>
          <span className="magnific-texto min-w-0 flex-1">
            <span className="block text-base leading-tight">{children ?? label}</span>
            <span className="mt-0.5 block text-xs font-normal text-white/75">{ancho}</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
        </>
      ) : (
        <span className="magnific-texto whitespace-nowrap">{children ?? label}</span>
      )}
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

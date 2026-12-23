"use client";

import { inkOn, initials } from "@/lib/clients/color";
import type { Brand, LogoBg, LogoMargin } from "@/lib/types";
import { cn } from "@/lib/utils";

/** El fondo detrás del logo, según lo que se eligió en la ficha. */
export function logoBackground(brand: Pick<Brand, "color" | "logo_bg" | "logo_bg_color">, bg?: LogoBg) {
  // Un fondo elegido a mano manda; con `bg` se pide uno de los tres de siempre (ej: para mostrar las opciones).
  if (!bg && brand.logo_bg_color) return brand.logo_bg_color;
  bg ??= brand.logo_bg ?? "light";
  if (bg === "dark") return "#0b0b0e";
  if (bg === "brand") return brand.color;
  return "#ffffff";
}

/** El margen en px (sobre un cuadro de 256) como padding en %, para que escale con el cuadro. */
export const marginPadding = (margin: LogoMargin | null | undefined) => (margin ? `${(margin / 256) * 100}%` : undefined);

/** Un logo SVG se puede pintar de otro color: se usa como máscara sobre un color liso. */
export const isSvgUrl = (url: string | null | undefined) => !!url && /\.svg($|\?)/i.test(url);

/** El logo pintado de `tint` (un SVG, que no es foto de perfil), ocupando todo el recuadro. */
export function TintedLogo({ url, tint, className, padding }: { url: string; tint: string; className?: string; padding?: string }) {
  const mask = `url("${url}") center / contain no-repeat`;
  return (
    <span aria-hidden className={cn("block h-full w-full", className)} style={{ padding }}>
      <span className="block h-full w-full" style={{ background: tint, mask, WebkitMask: mask }} />
    </span>
  );
}

/**
 * La cara de un cliente: su logo sobre el fondo elegido o, si todavía no
 * tiene, sus iniciales sobre su color. El tamaño y el redondeo los da quien
 * lo usa (className).
 *
 * Si el logo es la foto de perfil de una de sus redes, ocupa todo el recuadro
 * (cuadrada, sin círculo: la foto ya trae su fondo y su margen).
 */
export function ClientMark({
  brand,
  className,
  pad = "p-[14%]",
  photoPad,
}: {
  brand: Pick<Brand, "name" | "color" | "logo_url" | "logo_bg" | "logo_from"> & Pick<Partial<Brand>, "logo_bg_color" | "logo_tint" | "logo_margin">;
  className?: string;
  /** Aire alrededor del logo. */
  pad?: string;
  /** Aire alrededor de la foto de perfil; sin nada, ocupa todo el alto. */
  photoPad?: string;
}) {
  if (brand.logo_url) {
    const photo = !!brand.logo_from;
    const margin = photo ? undefined : marginPadding(brand.logo_margin);
    return (
      <span
        className={cn(
          "grid shrink-0 place-items-center overflow-hidden ring-1 ring-inset ring-foreground/[0.06]",
          // La fila mide lo que el recuadro: si no, el h-full de la foto toma su alto natural (720 px) y se sale.
          photo && "grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]",
          photo && photoPad,
          className
        )}
        style={{ background: logoBackground(brand) }}
      >
        {!photo && brand.logo_tint && isSvgUrl(brand.logo_url) ? (
          <TintedLogo url={brand.logo_url} tint={brand.logo_tint} className={margin ? undefined : pad} padding={margin} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={brand.logo_url}
            alt=""
            draggable={false}
            className={photo ? "h-full w-full object-cover" : cn("h-full w-full object-contain", !margin && pad)}
            style={!photo && margin ? { padding: margin } : undefined}
          />
        )}
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 select-none place-items-center overflow-hidden font-display leading-none", className)}
      style={{ background: brand.color, color: inkOn(brand.color) }}
    >
      {initials(brand.name)}
    </span>
  );
}

import { APP_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

/** El logo con el nombre. El dibujo sale de public/marca/fliphub.svg (el mismo archivo sirve sobre claro y sobre oscuro). */
export function Marca({ className, soloLogo = false }: { className?: string; soloLogo?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/marca/fliphub.svg" alt={soloLogo ? APP_NAME : ""} width={29} height={32} className="h-8 w-auto" />
      {!soloLogo && <span className="text-[17px] font-semibold tracking-[-0.02em]">{APP_NAME}</span>}
    </span>
  );
}

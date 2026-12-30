import Link from "next/link";
import type { ReactNode } from "react";
import { Marca } from "@/components/portada/Marca";
import { mona } from "@/components/site/fonts";
import { APP_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * El marco de Entrar y de Crear contraseña: la identidad de la portada (tema-flip), con el logo arriba y la placa
 * al medio. data-portada esconde la barra de la app, que sin sesión no tiene nada para mostrar.
 */
export function Marco({ children, pie }: { children: ReactNode; pie?: ReactNode }) {
  return (
    <div data-portada className={cn(mona.variable, "tema-flip fondo-flip min-h-screen text-foreground")}>
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-14">
        <Link href="/" aria-label={`${APP_NAME}, inicio`} className="mb-7 self-center">
          <Marca className="[&_img]:h-9 [&_span]:text-xl" />
        </Link>
        <section className="placa-flip p-6 sm:p-8">{children}</section>
        {pie}
      </main>
    </div>
  );
}

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Disc3, Gamepad2, UserCheck, type LucideIcon } from "lucide-react";
import { useEsAdminCargado } from "@/hooks/useEsAdmin";
import { usePedidosAcceso } from "@/hooks/usePedidosAcceso";
import { cn } from "@/lib/utils";
import { registrarServiceWorker } from "./useAvisos";

type Pestana = { href: string; label: string; icon: LucideIcon; soloAdmins?: boolean };

/** Las pestañas de la app del celu. Acceso es solo de los admins; el Jam y Rest, de todos. */
export const PESTANAS: Pestana[] = [
  { href: "/celu/acceso", label: "Acceso", icon: UserCheck, soloAdmins: true },
  { href: "/celu/jam", label: "Jam", icon: Disc3 },
  { href: "/celu/rest", label: "Rest", icon: Gamepad2 },
];

/** Lo que ocupan las pestañas (sin el borde de abajo del iPhone): los avisos suben por encima. */
const ALTO = "4.75rem";

/**
 * La barra de abajo de la app del celu, como la de una app nativa: fija, al alcance del pulgar y por
 * encima de la rayita del iPhone (env(safe-area-inset-bottom), con viewport-fit=cover en app/celu/layout.tsx).
 */
export function CeluPestanas() {
  const pathname = usePathname();
  const admin = useEsAdminCargado();
  const { pedidos } = usePedidosAcceso(admin === true);
  const visibles = PESTANAS.filter((p) => !p.soloAdmins || admin);

  // El service worker (public/sw.js) recibe los avisos: se registra apenas se abre la app del celu.
  useEffect(() => {
    void registrarServiceWorker();
  }, []);

  useEffect(() => {
    const raiz = document.documentElement;
    raiz.style.setProperty("--alto-pestanas", `calc(${ALTO} + env(safe-area-inset-bottom, 0px))`);
    return () => {
      raiz.style.removeProperty("--alto-pestanas");
    };
  }, []);

  return (
    <nav
      aria-label="Secciones"
      className="floating-ink fixed inset-x-0 bottom-0 z-40 rounded-t-[26px] border-x-0 border-b-0 pb-[env(safe-area-inset-bottom,0px)]"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around px-2">
        {visibles.map((p) => {
          const activa = pathname.startsWith(p.href);
          const cuantos = p.href === "/celu/acceso" ? (pedidos?.length ?? 0) : 0;
          const Icon = p.icon;
          return (
            <li key={p.href} className="flex-1">
              <Link
                href={p.href}
                aria-current={activa ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-1 rounded-2xl pb-2 pt-2.5 text-[11px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/70",
                  activa ? "text-cream" : "text-cream/45 active:text-cream/80"
                )}
                style={{ minHeight: ALTO }}
              >
                <span
                  className={cn(
                    "grid h-8 w-14 place-items-center rounded-full transition-colors",
                    activa && "bg-primary text-primary-foreground"
                  )}
                >
                  <Icon className="h-[19px] w-[19px]" aria-hidden />
                </span>
                {p.label}
                {cuantos > 0 && (
                  <span
                    aria-label={`${cuantos} esperando`}
                    className="absolute left-1/2 top-1 ml-3 grid h-5 min-w-5 place-items-center rounded-full bg-[#e5484d] px-1 text-[11px] font-bold leading-none text-white"
                  >
                    {cuantos}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

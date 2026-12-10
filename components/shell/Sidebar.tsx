"use client";

import { useCallback, useEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import Link from "next/link";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronDown, ChevronUp, Plus, Settings2, X } from "lucide-react";
import { openNewClient } from "@/components/clients/newClient";
import { Hint } from "@/components/ui/tooltip";
import { useEsAdmin } from "@/hooks/useEsAdmin";
import { refrescarNoLeidos, useNoLeidosCorreo } from "@/lib/correo/noLeidos";
import { AJUSTES, AJUSTES_LABEL, LIBRARY_HUB, MODULES, NAV, type AppModule } from "@/lib/modules";
import { STUDIO } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useAccount } from "./AccountProvider";
import { NovedadesLink } from "./Novedades";

/** El título de cada sección de la lista. */
const SECCION_CLASE = "site-label mt-3 flex items-center gap-2 border-t border-cream/10 px-2 pb-1 pt-4 text-cream/45";

/** Lo que tapa el degradé con la flecha: un módulo que queda ahí abajo no se ve entero. */
const FADE = 44;

/**
 * La lista de módulos: si no entra en el alto del panel, se scrollea (sin barra a la vista). Una flecha
 * abajo baja de a un módulo y, cuando ya se bajó, otra arriba sube. Al abrir, el módulo actual queda a la vista.
 */
function ScrollingNav({ children, navRef }: { children: ReactNode; navRef?: MutableRefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLElement | null>(null);
  const [edges, setEdges] = useState({ up: false, down: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ up: el.scrollTop > 1, down: el.scrollTop + el.clientHeight < el.scrollHeight - 1 });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const active = el.querySelector<HTMLElement>("[aria-current=page]");
    const item = active?.closest<HTMLElement>("nav > *");
    if (item && item.offsetTop + item.offsetHeight > el.clientHeight - FADE) {
      el.scrollTop = item.offsetTop - (el.clientHeight - item.offsetHeight) / 2;
    }
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  /** Muestra entero el módulo siguiente (o el anterior) que está cortado o fuera de la vista. */
  const step = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const items = [...el.children] as HTMLElement[];
    const top = el.scrollTop;
    const bottom = top + el.clientHeight;
    if (dir > 0) {
      const next = items.find((i) => i.offsetTop + i.offsetHeight > bottom - FADE + 1);
      if (!next) return;
      const last = next === items[items.length - 1];
      el.scrollTo({ top: next.offsetTop + next.offsetHeight - el.clientHeight + (last ? 0 : FADE), behavior: "smooth" });
    } else {
      const prev = [...items].reverse().find((i) => i.offsetTop < top + FADE - 1);
      if (!prev) return;
      el.scrollTo({ top: prev === items[0] ? 0 : prev.offsetTop - FADE, behavior: "smooth" });
    }
  };

  const arrow = "pointer-events-auto grid h-8 w-8 place-items-center rounded-full bg-cream/10 text-cream/80 transition-colors hover:bg-cream/20 hover:text-cream";
  return (
    <div className="relative -mx-1 min-h-0 flex-1">
      <nav
        ref={(el) => {
          ref.current = el;
          if (navRef) navRef.current = el;
        }}
        onScroll={measure} className="no-scrollbar relative flex h-full flex-col gap-1 overflow-y-auto overscroll-contain px-1" aria-label="Módulos">
        {children}
      </nav>
      {/* Con el mouse; con el teclado, el foco ya trae a la vista cada módulo. */}
      {edges.up && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex h-11 items-start justify-center bg-gradient-to-b from-ink via-ink/85 to-transparent">
          <button type="button" tabIndex={-1} aria-label="Subir un módulo" onClick={() => step(-1)} className={arrow}>
            <ChevronUp className="h-4 w-4" />
          </button>
        </div>
      )}
      {edges.down && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-11 items-end justify-center bg-gradient-to-t from-ink via-ink/85 to-transparent">
          <button type="button" tabIndex={-1} aria-label="Bajar un módulo" onClick={() => step(1)} className={arrow}>
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/** Navegación entre módulos: un panel negro que entra desde la izquierda. */
export function Sidebar({
  open,
  onOpenChange,
  current,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  current: AppModule;
}) {
  const admin = useEsAdmin();
  // Los mails sin leer de Recibidos van al lado de Correo: se pregunta al abrir (como mucho, una vez por minuto).
  const yo = useAccount()?.user?.id ?? null;
  const noLeidos = useNoLeidosCorreo(yo);
  useEffect(() => {
    if (open) refrescarNoLeidos(yo);
  }, [open, yo]);

  // Los ajustes (solo admins) van al final de la lista, cerrados: no compiten con las herramientas. Se
  // abren desde su título o desde el engranaje de arriba, que además baja hasta ellos. Si estás en uno,
  // arrancan abiertos.
  const enAjustes = AJUSTES.includes(current);
  const [ajustesAbiertos, setAjustesAbiertos] = useState(enAjustes);
  useEffect(() => {
    if (open) setAjustesAbiertos(enAjustes);
  }, [open, enAjustes]);
  const navRef = useRef<HTMLElement | null>(null);
  const irAAjustes = () => {
    setAjustesAbiertos(true);
    // Después de que se abran: bajar hasta el final.
    window.setTimeout(() => navRef.current?.scrollTo({ top: navRef.current.scrollHeight, behavior: "smooth" }), 60);
  };

  const item = (m: AppModule) => {
    const active = m.href === current.href;
    const sinLeer = m.href === "/correo" && noLeidos ? noLeidos : 0;
    const body = (
      <>
        <span
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors",
            active ? "bg-primary text-primary-foreground" : "bg-cream/10 text-cream/70 group-hover:text-cream"
          )}
        >
          <m.icon className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 font-display text-[1.35rem] leading-tight">
            {m.label}
            {(m.soon || m.soloAdmins) && (
              <span className="rounded-full bg-cream/10 px-1.5 py-px font-ui text-[10px] font-medium text-cream/50">
                pronto
              </span>
            )}
          </span>
          <span className="block truncate text-xs text-cream/45">{m.description}</span>
        </span>
        {sinLeer > 0 && (
          <span
            title={`${sinLeer} ${sinLeer === 1 ? "mail sin leer" : "mails sin leer"} en Recibidos`}
            className="mr-1 shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold tabular-nums text-primary-foreground"
          >
            {sinLeer > 99 ? "99+" : sinLeer}
            <span className="sr-only"> sin leer</span>
          </span>
        )}
      </>
    );

    if (m.soon) {
      return (
        <div key={m.href} aria-disabled className="group flex items-center gap-3 rounded-2xl p-1.5 opacity-55">
          {body}
        </div>
      );
    }
    const link = (
      <Link
        key={m.href}
        href={m.href}
        aria-current={active ? "page" : undefined}
        onClick={() => onOpenChange(false)}
        className={cn(
          "group flex items-center gap-3 rounded-2xl p-1.5 transition-colors hover:bg-cream/10",
          active && "bg-cream/10",
          m.href === "/clientes" && "pr-12"
        )}
      >
        {body}
      </Link>
    );
    if (m.href !== "/clientes") return link;
    // Un cliente nuevo se crea desde cualquier módulo, sin ir a Clientes.
    return (
      <div key={m.href} className="relative">
        {link}
        <Hint label="Nuevo cliente" side="right">
          <button
            type="button"
            aria-label="Nuevo cliente"
            onClick={() => {
              onOpenChange(false);
              openNewClient();
            }}
            className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-cream/10 text-cream/70 transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <Plus className="h-4 w-4" />
          </button>
        </Hint>
      </div>
    );
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        {/* Sin backdrop-filter en el fondo: desenfocar toda la página mientras se anima traba la apertura. */}
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/25 duration-300 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content className="floating-ink fixed bottom-3 left-3 top-3 z-50 flex w-[min(19rem,calc(100vw-1.5rem))] flex-col rounded-[1.75rem] bg-ink p-3 outline-none will-change-transform ease-smooth data-[state=closed]:duration-200 data-[state=open]:duration-500 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-left-8 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-left-8">
          <div className="flex shrink-0 items-start justify-between gap-2 px-2 pb-6 pt-2">
            <div>
              <DialogPrimitive.Description className="site-label text-cream/50">
                {STUDIO} <span className="text-primary">\</span>
              </DialogPrimitive.Description>
              <DialogPrimitive.Title className="mt-2 font-display text-[2rem] leading-none">Herramientas</DialogPrimitive.Title>
            </div>
            <div className="flex items-center gap-1">
              {admin && (
                <Hint label={`${AJUSTES_LABEL} (solo admins)`}>
                  <button
                    type="button"
                    aria-label={`Ir a ${AJUSTES_LABEL}`}
                    onClick={irAAjustes}
                    className={cn(
                      "grid h-9 w-9 place-items-center rounded-full transition-colors",
                      enAjustes ? "bg-primary text-primary-foreground" : "text-cream/60 hover:bg-cream/10 hover:text-cream"
                    )}
                  >
                    <Settings2 className="h-4 w-4" />
                  </button>
                </Hint>
              )}
              <DialogPrimitive.Close
                aria-label="Cerrar"
                className="grid h-9 w-9 place-items-center rounded-full text-cream/60 transition-colors hover:bg-cream/10 hover:text-cream"
              >
                <X className="h-4 w-4" />
              </DialogPrimitive.Close>
            </div>
          </div>

          <ScrollingNav navRef={navRef}>
            {MODULES.filter((m) => !m.seccion).map(item)}
            {/* Por sección: Trabajo, Crear, Archivos, Librerías y Recreo. El título de Librerías lleva a
                /library, que abre la última que usaste. */}
            {NAV.map((s) => ({ ...s, modulos: s.modulos.filter((m) => admin || !m.soloAdmins) }))
              .filter((s) => s.modulos.length)
              .map((s) => [
              s.id === "librerias" ? (
                <Link
                  key={`s-${s.id}`}
                  href={LIBRARY_HUB.href}
                  onClick={() => onOpenChange(false)}
                  title={s.descripcion}
                  className={cn(SECCION_CLASE, "transition-colors hover:text-cream")}
                >
                  <LIBRARY_HUB.icon className="h-3.5 w-3.5" />
                  {s.label}
                </Link>
              ) : (
                <p key={`s-${s.id}`} className={SECCION_CLASE} title={s.descripcion}>
                  {s.label}
                </p>
              ),
              ...s.modulos.map(item),
            ])}
            {/* Los ajustes del estudio (solo admins): no son una herramienta más, por eso van al final y
                cerrados; abiertos, en amarillo. */}
            {admin && (
              <div key="ajustes" className="mt-3 border-t border-cream/10 pt-3">
                <button
                  type="button"
                  onClick={() => (ajustesAbiertos ? setAjustesAbiertos(false) : irAAjustes())}
                  aria-expanded={ajustesAbiertos}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-2xl px-2 py-2 text-left transition-colors",
                    ajustesAbiertos ? "bg-primary text-primary-foreground rounded-b-none" : "text-cream/55 hover:bg-cream/10 hover:text-cream"
                  )}
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  <span className="site-label flex-1">{AJUSTES_LABEL} · solo admins</span>
                  <ChevronDown className={cn("h-4 w-4 transition-transform", ajustesAbiertos && "rotate-180")} />
                </button>
                {ajustesAbiertos && (
                  <div className="rounded-b-2xl bg-primary p-1.5 pt-0 text-primary-foreground duration-200 animate-in fade-in-0 slide-in-from-top-1">
                    {AJUSTES.map((m) => {
                      const active = m.href === current.href;
                      return (
                        <Link
                          key={m.href}
                          href={m.href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => onOpenChange(false)}
                          title={m.description}
                          className={cn("flex items-center gap-2.5 rounded-xl px-1.5 py-1 transition-colors hover:bg-ink/10", active && "bg-ink/15")}
                        >
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-ink/10">
                            <m.icon className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold leading-tight">{m.label}</span>
                            <span className="block truncate text-[11px] leading-tight text-primary-foreground/60">{m.description}</span>
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </ScrollingNav>

          <div className="flex shrink-0 items-center justify-between px-2 pb-1 pt-3">
            <div className="flex items-center gap-3">
              <NovedadesLink onClick={() => onOpenChange(false)} className="site-label text-cream/40 transition-colors hover:text-cream" />
              <Link href="/privacidad" onClick={() => onOpenChange(false)} className="site-label text-cream/40 transition-colors hover:text-cream">
                Privacidad
              </Link>
            </div>
            <p className="text-[11px] text-cream/40">
              <kbd className="rounded border border-cream/20 bg-cream/5 px-1 font-ui">Esc</kbd> para cerrar
            </p>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

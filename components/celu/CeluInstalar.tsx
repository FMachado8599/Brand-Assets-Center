"use client";

import { useEffect, useState } from "react";
import { Share, SquarePlus, X } from "lucide-react";

const CERRADO_KEY = "celu:instalar-cerrado";

/** El evento que Chrome (Android) dispara cuando la app se puede instalar; no está en los tipos de TS. */
type PedidoInstalar = Event & { prompt: () => Promise<void> };

/**
 * Si la app del celu se abre en el navegador (no desde el ícono), explica cómo agregarla a la pantalla
 * de inicio: en iPhone se hace a mano desde Compartir; en Android, Chrome la ofrece con un botón.
 * Ya instalada (display-mode: standalone) no aparece.
 */
export function CeluInstalar() {
  const [modo, setModo] = useState<"ios" | "android" | null>(null);
  const [pedido, setPedido] = useState<PedidoInstalar | null>(null);

  useEffect(() => {
    const instalada =
      window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    let cerrado = false;
    try {
      cerrado = localStorage.getItem(CERRADO_KEY) === "1";
    } catch {
      /* sin almacenamiento */
    }
    // Llegó a propósito para instalarla (el link o el QR de la cuenta, ver AppCeluFila): aunque lo haya cerrado antes.
    if (new URLSearchParams(window.location.search).has("instalar")) cerrado = false;
    if (instalada || cerrado) return;
    const ua = navigator.userAgent;
    // iPadOS se presenta como Mac: se lo reconoce por la pantalla táctil.
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    if (ios) setModo("ios");
    const alPoder = (e: Event) => {
      e.preventDefault();
      setPedido(e as PedidoInstalar);
      setModo("android");
    };
    window.addEventListener("beforeinstallprompt", alPoder);
    return () => window.removeEventListener("beforeinstallprompt", alPoder);
  }, []);

  if (!modo) return null;

  const cerrar = () => {
    setModo(null);
    try {
      localStorage.setItem(CERRADO_KEY, "1");
    } catch {
      /* sin almacenamiento */
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-[calc(0.75rem+var(--alto-pestanas,0px))] z-30 mx-auto max-w-md px-3">
      <section className="relative rounded-3xl bg-primary p-4 pr-12 text-primary-foreground shadow-[0_20px_50px_-20px_rgba(0,0,0,0.55)]">
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
        <p className="font-semibold">Tenela como app en el celu</p>
        {modo === "ios" ? (
          <ol className="mt-2 space-y-1.5 text-sm">
            <li>
              1. Tocá <Share className="inline h-4 w-4 align-[-3px]" aria-hidden /> <b>Compartir</b>, abajo en Safari.
            </li>
            <li>
              2. Elegí <SquarePlus className="inline h-4 w-4 align-[-3px]" aria-hidden /> <b>Agregar a inicio</b>.
            </li>
            <li>3. Abrila desde el ícono y entrá con tu cuenta una vez.</li>
          </ol>
        ) : (
          <button
            type="button"
            onClick={async () => {
              await pedido?.prompt();
              cerrar();
            }}
            className="mt-3 inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-cream"
          >
            Instalar la app
          </button>
        )}
      </section>
    </div>
  );
}

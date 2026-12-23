"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, Smartphone } from "lucide-react";
import { CodigoQR } from "@/components/ui/codigo-qr";
import { PopoverClose } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type Donde = "celu" | "compu" | "instalada";

function dondeEstoy(): Donde {
  const instalada =
    window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (instalada) return "instalada";
  const ua = navigator.userAgent;
  // iPadOS se presenta como Mac: se lo reconoce por la pantalla táctil (igual que en CeluInstalar).
  const celu = /iPhone|iPad|iPod|Android/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  return celu ? "celu" : "compu";
}

/** ?instalar: el cartel de cómo agregarla a inicio aparece aunque lo hayan cerrado antes (ver CeluInstalar). */
const INSTALAR = "/celu?instalar";

const FILA = "flex w-full items-center gap-3 rounded-2xl px-1.5 py-1.5 text-left transition-colors hover:bg-secondary/70";

function Etiqueta({ bajada }: { bajada: string }) {
  return (
    <>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-foreground/70">
        <Smartphone className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">App del celu</span>
        <span className="block truncate text-xs text-muted-foreground">{bajada}</span>
      </span>
    </>
  );
}

/**
 * En el menú de la cuenta, el camino a la app del celu (/celu, ver app/manifest.ts). Desde el celu lleva a
 * /celu, donde el cartel de CeluInstalar explica cómo agregarla a la pantalla de inicio. Desde la compu
 * abre un QR para escanearla con el celu. Ya instalada, o estando en /celu, no aparece.
 */
export function AppCeluFila() {
  const pathname = usePathname();
  const [donde, setDonde] = useState<Donde | null>(null);
  const [link, setLink] = useState("");
  const [qr, setQr] = useState(false);

  useEffect(() => {
    setDonde(dondeEstoy());
    setLink(`${window.location.origin}${INSTALAR}`);
  }, []);

  if (!donde || donde === "instalada" || pathname === "/celu" || pathname.startsWith("/celu/")) return null;

  if (donde === "celu") {
    return (
      <PopoverClose asChild>
        <Link href={INSTALAR} className={FILA}>
          <Etiqueta bajada="Agregala a la pantalla de inicio" />
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
      </PopoverClose>
    );
  }

  return (
    <div>
      <button type="button" onClick={() => setQr((v) => !v)} aria-expanded={qr} className={FILA}>
        <Etiqueta bajada="Escaneá el QR con el celu" />
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", qr && "rotate-180")} />
      </button>
      {qr && (
        <div className="mt-2 flex items-center gap-3 rounded-2xl bg-secondary/60 p-3">
          <CodigoQR texto={link} label="Código QR para abrir la app del celu" className="h-28 w-28 shrink-0" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Escanealo con la cámara del celu. En iPhone, en Safari: Compartir → <span className="font-medium text-foreground">Agregar a inicio</span>. En Android, Chrome te ofrece instalarla.
          </p>
        </div>
      )}
    </div>
  );
}

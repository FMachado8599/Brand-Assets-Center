"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "@/components/ui/toaster";
import { useEquipo } from "@/hooks/useEquipo";
import { conectarUrl, useIntegraciones } from "@/hooks/useIntegraciones";
import { gruposDe } from "@/lib/plani/magnific-space";
import { planiRepo } from "@/lib/plani/repo";
import type { Pieza } from "@/lib/plani/types";
import { cn } from "@/lib/utils";
import { BotonMagnific, MarcaMagnific } from "../BotonMagnific";
import { Conexion, Etiqueta } from "./Conexion";

/**
 * Sin la cuenta conectada, Magnific sale de la franja y ocupa todo el ancho, para que se vea. A un admin lo lleva
 * derecho a conectarla; a los demás les abre la ventana, que dice quién puede.
 */
export function ConectarMagnific({ onAbrir }: { onAbrir: () => void }) {
  const { data } = useIntegraciones();
  const { admin } = useEquipo();
  return (
    <BotonMagnific
      label="Conectar a Magnific"
      ancho="Pasá tus piezas a un Space, día por día"
      className="mt-3"
      href={admin && data?.listo.secreto ? conectarUrl("magnific") : undefined}
      onClick={onAbrir}
    />
  );
}

/**
 * El Space de Magnific de la presentación, en la franja de arriba: abrirlo, cuántas piezas ya se pasaron y el botón
 * para pasar las que falten.
 */
export function MagnificSpace({ planiId, piezas, abierto, onAbrir }: { planiId: string; piezas: Pieza[]; abierto: boolean; onAbrir: () => void }) {
  const { loaded, magnificOk } = useIntegraciones();
  const [space, setSpace] = useState<{ url: string | null; pasadas: Set<string> } | null>(null);

  // Al cerrar la ventana se relee: ahí se pueden haber pasado piezas.
  useEffect(() => {
    if (abierto || !magnificOk) return;
    let vivo = true;
    planiRepo.magnific(planiId).then((s) => vivo && setSpace(s));
    return () => {
      vivo = false;
    };
  }, [planiId, magnificOk, abierto]);

  // Las adaptaciones a historia no se pasan: usan la imagen de su post.
  const van = useMemo(() => gruposDe(piezas).flatMap((g) => g.piezas.map((p) => p.pieza.id)), [piezas]);
  const pasadas = space ? van.filter((id) => space.pasadas.has(id)).length : 0;
  const conSpace = magnificOk && !!space?.url;

  return (
    <Conexion
      logo={
        <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-[7px] bg-[#0a0a0b] text-white transition", !magnificOk && "opacity-45")}>
          <MarcaMagnific className="h-[9px]" />
        </span>
      }
      nombre="Magnific"
      href={conSpace ? space!.url : null}
      titulo={conSpace ? "El Space de la presentación" : undefined}
      estado={
        !loaded || (magnificOk && !space) ? (
          "Leyendo…"
        ) : !magnificOk ? (
          "No se pudo leer la conexión"
        ) : !conSpace ? (
          "Todavía sin Space"
        ) : van.length > 0 && pasadas === van.length ? (
          <Etiqueta tono="listo">{pasadas === 1 ? "1 pieza pasada" : `Las ${pasadas} piezas pasadas`}</Etiqueta>
        ) : (
          `${pasadas} de ${van.length} piezas pasadas`
        )
      }
    >
      {magnificOk && (
        <BotonMagnific
          label="Pasar a Magnific"
          className="h-8 gap-1.5 px-3 text-xs"
          onClick={() => (piezas.length ? onAbrir() : toast("La presentación todavía no tiene piezas", "error"))}
        >
          Pasar
        </BotonMagnific>
      )}
    </Conexion>
  );
}

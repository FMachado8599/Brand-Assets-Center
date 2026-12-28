"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "@/components/ui/toaster";
import { useIntegraciones } from "@/hooks/useIntegraciones";
import { gruposDe } from "@/lib/plani/magnific-space";
import { planiRepo } from "@/lib/plani/repo";
import type { Pieza } from "@/lib/plani/types";
import { cn } from "@/lib/utils";
import { BotonMagnific, MarcaMagnific } from "../BotonMagnific";
import { Conexion, Etiqueta } from "./Conexion";

/**
 * El Space de Magnific de la presentación, en la franja de arriba: abrirlo, cuántas piezas ya se pasaron y el botón
 * para pasar las que falten (o para conectar la cuenta).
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
          "Sin conectar"
        ) : !conSpace ? (
          "Todavía sin Space"
        ) : van.length > 0 && pasadas === van.length ? (
          <Etiqueta tono="listo">{pasadas === 1 ? "1 pieza pasada" : `Las ${pasadas} piezas pasadas`}</Etiqueta>
        ) : (
          `${pasadas} de ${van.length} piezas pasadas`
        )
      }
    >
      {loaded && (
        <BotonMagnific
          label={magnificOk ? "Pasar a Magnific" : "Conectar a Magnific"}
          className="h-8 gap-1.5 px-3 text-xs"
          onClick={() => (piezas.length || !magnificOk ? onAbrir() : toast("La presentación todavía no tiene piezas", "error"))}
        >
          {magnificOk ? "Pasar" : "Conectar"}
        </BotonMagnific>
      )}
    </Conexion>
  );
}

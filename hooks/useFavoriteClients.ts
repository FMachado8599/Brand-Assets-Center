"use client";

import { useCallback, useMemo } from "react";
import { toast } from "@/components/ui/toaster";
import { cambiarEquipo, useEquipo } from "@/hooks/useEquipo";
import { equipoRepo, type Persona } from "@/lib/board/equipo";

/**
 * Los clientes favoritos de cada uno: son sus marcas principales y secundarias (las que elige en su
 * perfil, por sector). Van primero en Clientes y en Presentaciones. Se arman desde el equipo, así que
 * valen igual en cualquier pantalla y desde cualquier compu.
 */
export function useFavoriteClients() {
  const { data, loaded } = useEquipo();
  const yo = data?.yo?.equipo_id ? (data.personas.find((p) => p.id === data.yo?.equipo_id) ?? null) : null;

  const { ids, principales } = useMemo(() => {
    const ids = new Set<string>();
    const principales = new Set<string>();
    if (data && yo) {
      for (const d of data.designaciones) if (d.persona_id === yo.id) (ids.add(d.brand_id), principales.add(d.brand_id));
      for (const d of data.secundarias) if (d.persona_id === yo.id) ids.add(d.brand_id);
    }
    return { ids, principales };
  }, [data, yo]);

  // Los sectores de sus puestos: donde se anota una marca nueva.
  const sectores = useMemo(() => {
    if (!data || !yo) return [] as string[];
    return [...new Set(yo.puestos.flatMap((id) => data.puestos.find((p) => p.id === id)?.sectores ?? []))];
  }, [data, yo]);

  /** La estrella de una marca que todavía no es favorita: la suma como secundaria en cada uno de sus sectores. */
  const agregar = useCallback(
    async (brandId: string) => {
      if (!yo || !sectores.length) return false;
      return cambiarEquipo(async () => {
        for (const s of sectores) await equipoRepo.secundaria(brandId, s, yo.id);
      });
    },
    [yo, sectores]
  );

  /** Saca una secundaria de todos sus sectores. Las principales se sacan desde "Mis marcas" (son las designadas). */
  const quitar = useCallback(
    async (brandId: string) => {
      if (!data || !yo) return false;
      const en = data.secundarias.filter((d) => d.persona_id === yo.id && d.brand_id === brandId);
      return cambiarEquipo(async () => {
        for (const d of en) await equipoRepo.quitarDesignacion(brandId, d.sector_id, yo.id);
      });
    },
    [data, yo]
  );

  /** La estrella: suma o saca el favorito. Devuelve "principal" si no se pudo sacar porque es una designada. */
  const toggle = useCallback(
    async (brandId: string, nombre: string): Promise<"principal" | void> => {
      if (principales.has(brandId)) return "principal";
      if (ids.has(brandId)) {
        if (await quitar(brandId)) toast(`${nombre} ya no está en tus marcas`);
        return;
      }
      if (!yo || !sectores.length) {
        toast("Para tener favoritos necesitás un puesto en Equipo: las marcas se eligen por sector.", "error");
        return;
      }
      if (await agregar(brandId)) toast(`${nombre} está en tus marcas`);
    },
    [principales, ids, yo, sectores, agregar, quitar]
  );

  return {
    toggle,
    has: (id: string) => ids.has(id),
    /** Es principal de alguno de sus sectores (no se saca con la estrella). */
    isPrincipal: (id: string) => principales.has(id),
    ids,
    yo: yo as Persona | null,
    loaded,
  };
}

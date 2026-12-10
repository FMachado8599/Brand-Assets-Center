import type { EquipoData, Hub, Persona } from "@/lib/board/equipo";
import { fold } from "@/lib/redaccion/text";
import type { Brand } from "@/lib/types";

/**
 * El Inicio de un equipo de cliente (un hub de tipo "cliente" en Organización, ej. "BBVA"): quien está
 * ahí trabaja todo el día en las mismas marcas, así que el Inicio gira alrededor de ellas. Acá, lo que
 * no depende de React: qué equipos hay, cuáles son sus marcas y quiénes son su gente.
 */

/** De dónde salieron las marcas del equipo. */
export type OrigenMarcas = "organizacion" | "nombre" | "designaciones" | "ninguna";

/** Los equipos de cliente, por nombre. */
export const equiposDeCliente = (data: EquipoData | null) =>
  (data?.hubs ?? []).filter((h) => h.tipo === "cliente").sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

/** El equipo de quien entró, si es de cliente. */
export function miEquipoDeCliente(data: EquipoData | null): Hub | null {
  const yo = data?.yo?.equipo_id ? data.personas.find((p) => p.id === data.yo!.equipo_id) : null;
  const hub = yo?.hub_id ? data!.hubs.find((h) => h.id === yo.hub_id) : null;
  return hub?.tipo === "cliente" ? hub : null;
}

const compacto = (s: string) => fold(s).replace(/[^a-z0-9]/g, "");

/**
 * Las marcas del equipo. Lo que manda es Organización (las marcas del hub). Si ahí no tiene ninguna,
 * las que se llaman como el equipo ("Nuevo Centro" → "Nuevocentro Shopping") y, si tampoco hay, las que
 * tiene designadas su gente. Así el Inicio anda desde el primer día, y queda bien cuando un admin las elige.
 */
export function marcasDelEquipo(hub: Hub, data: EquipoData, brands: Brand[]): { marcas: Brand[]; origen: OrigenMarcas } {
  const porId = new Map(brands.map((b) => [b.id, b]));
  const ordenar = (lista: Brand[]) => lista.sort((a, b) => a.name.localeCompare(b.name, "es"));

  const propias = hub.marcas.map((id) => porId.get(id)).filter((b): b is Brand => Boolean(b));
  if (propias.length) return { marcas: ordenar(propias), origen: "organizacion" };

  const nombre = compacto(hub.nombre);
  if (nombre.length >= 3) {
    const parecidas = brands.filter((b) => compacto(b.name).includes(nombre));
    if (parecidas.length) return { marcas: ordenar(parecidas), origen: "nombre" };
  }

  const gente = new Set(genteDelEquipo(hub, data).map((p) => p.id));
  const designadas = new Map<string, number>();
  for (const d of data.designaciones) if (gente.has(d.persona_id)) designadas.set(d.brand_id, (designadas.get(d.brand_id) ?? 0) + 1);
  const deSuGente = [...designadas.keys()].map((id) => porId.get(id)).filter((b): b is Brand => Boolean(b));
  if (deSuGente.length) return { marcas: ordenar(deSuGente), origen: "designaciones" };

  return { marcas: [], origen: "ninguna" };
}

/** La gente del equipo: quienes lo dirigen primero, después el resto por nombre. Solo los activos. */
export function genteDelEquipo(hub: Hub, data: EquipoData): Persona[] {
  const lideres = new Set(hub.lideres);
  return data.personas
    .filter((p) => p.activo && (p.hub_id === hub.id || lideres.has(p.id)))
    .sort((a, b) => Number(lideres.has(b.id)) - Number(lideres.has(a.id)) || a.nombre.localeCompare(b.nombre, "es"));
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { useStoredState } from "@/hooks/useStoredState";
import type { Hub, Persona } from "@/lib/board/equipo";
import { equiposDeCliente, genteDelEquipo, marcasDelEquipo, miEquipoDeCliente, type OrigenMarcas } from "@/lib/inicio/cliente";
import type { Brand } from "@/lib/types";
import type { DatosInicio } from "./useInicio";

/** Qué Inicio se ve: null, el de tu equipo (o el de siempre si no sos de un equipo de cliente) · "clasico" · el id de otro equipo de cliente. */
type Eleccion = string | null;
const CLASICO = "clasico";
/** Lo último que se vio, para no mostrar un Inicio y saltar al otro mientras se lee el equipo. */
const PISTA = "inicio:vista-pista";

export type VistaCliente = {
  hub: Hub;
  /** El equipo es el tuyo (no lo estás mirando desde afuera). */
  propio: boolean;
  marcas: Brand[];
  origen: OrigenMarcas;
  /** La marca elegida en las pestañas; null: todas. */
  marcaId: string | null;
  elegirMarca: (id: string | null) => void;
  /** Las marcas que se ven ahora (la elegida o todas). */
  enVista: Brand[];
  /** La de la ficha "a mano": la elegida o la primera. */
  principal: Brand | null;
  gente: Persona[];
};

export type Equipos = {
  /** El Inicio de cliente que se ve, o null si se ve el de siempre. */
  vista: VistaCliente | null;
  /** Todavía no se sabe (se está leyendo el equipo) y la última vez fue de cliente. */
  esperando: boolean;
  /** Tu equipo, si es de cliente. */
  propio: Hub | null;
  /** Todos los equipos de cliente, para el selector. */
  equipos: Hub[];
  /** Ver el Inicio de un equipo de cliente (null: el tuyo) o el de siempre ("clasico"). */
  ver: (eleccion: Eleccion) => void;
  /** Elegiste el de siempre aunque tenés equipo de cliente. */
  enClasico: boolean;
  /** Puede mirar el Inicio de otros equipos (los admins, y la gente de un equipo de cliente). */
  puedeElegir: boolean;
};

export function useEquiposCliente(d: DatosInicio): Equipos {
  const data = d.equipo.data;
  const [eleccion, setEleccion] = useStoredState<Eleccion>("inicio:equipo", null);
  const [marcaPorHub, setMarcaPorHub] = useStoredState<Record<string, string | null>>("inicio:equipo-marca", {});
  const [pista, setPista] = useState<string | null>(null);

  useEffect(() => {
    try {
      setPista(localStorage.getItem(PISTA));
    } catch {
      /* sin almacenamiento */
    }
  }, []);

  const propio = useMemo(() => miEquipoDeCliente(data), [data]);
  const equipos = useMemo(() => equiposDeCliente(data), [data]);

  const hub = useMemo(() => {
    if (eleccion === CLASICO) return null;
    if (eleccion) return equipos.find((h) => h.id === eleccion) ?? propio;
    return propio;
  }, [eleccion, equipos, propio]);

  const vista = useMemo<VistaCliente | null>(() => {
    if (!hub || !data) return null;
    const { marcas, origen } = marcasDelEquipo(hub, data, d.clients);
    const guardada = marcaPorHub[hub.id] ?? null;
    const marcaId = guardada && marcas.some((m) => m.id === guardada) ? guardada : null;
    const enVista = marcaId ? marcas.filter((m) => m.id === marcaId) : marcas;
    return {
      hub,
      propio: hub.id === propio?.id,
      marcas,
      origen,
      marcaId,
      elegirMarca: (id) => setMarcaPorHub((m) => ({ ...m, [hub.id]: id })),
      enVista,
      principal: enVista[0] ?? null,
      gente: genteDelEquipo(hub, data),
    };
  }, [hub, data, d.clients, marcaPorHub, propio, setMarcaPorHub]);

  // La pista para la próxima vez: qué Inicio se terminó viendo.
  const listo = d.equipo.loaded && !d.cargandoClientes;
  useEffect(() => {
    if (!listo) return;
    try {
      localStorage.setItem(PISTA, vista ? "cliente" : CLASICO);
    } catch {
      /* sin almacenamiento */
    }
  }, [listo, vista]);

  return {
    vista,
    esperando: !d.equipo.loaded && pista === "cliente",
    propio,
    equipos,
    ver: (e) => setEleccion(e && e === propio?.id ? null : e),
    enClasico: Boolean(propio) && eleccion === CLASICO,
    puedeElegir: equipos.length > 0 && (Boolean(propio) || Boolean(data?.yo?.admin)),
  };
}

import { supabase } from "@/lib/supabase";
import { FORMATOS } from "./config";
import type { Comentario, Formato, Pieza, PiezaNueva, PiezaPatch, Plani, PlaniEstado, PlaniPatch, PlaniResumen, PlaniTarjeta, PlaniTipo, Plataforma, Proporcion } from "./types";
import { despacharSlack } from "@/lib/slack/despachar";

/** Lo que devuelve presentacion_cambiar_estado: la etapa a la que pasó la tarea en el Board, si tiene una. */
export type CambioEstado = { estado: PlaniEstado; tarea: number | null; etapa: string | null; avisados: number };

/** Lo que se trae de cada pieza para la lista (sin copys ni indicaciones: solo para contar y mostrar el feed). */
const RESUMEN = "id, formato, fecha, programada, estado_agencia, estado_cliente, medios";

export const planiRepo = {
  list: () =>
    supabase
      .from("presentaciones")
      .select(`*, presentacion_piezas(${RESUMEN})`)
      .order("anio", { ascending: false })
      .order("mes", { ascending: false })
      .returns<PlaniResumen[]>(),

  /** Lo del tablero: las del mes y las de antes que no están listas, con lo justo para cada tarjeta. */
  async tablero(anio: number, mes: number) {
    const r = await supabase.rpc("presentaciones_tablero", { p_anio: anio, p_mes: mes });
    return { data: (r.data ?? []) as PlaniTarjeta[], error: r.error };
  },

  /** Las planis de un cliente, la más nueva primero. */
  porCliente: (brandId: string) =>
    supabase
      .from("presentaciones")
      .select(`*, presentacion_piezas(${RESUMEN})`)
      .eq("brand_id", brandId)
      .order("anio", { ascending: false })
      .order("mes", { ascending: false })
      .returns<PlaniResumen[]>(),

  get: (id: string) => supabase.from("presentaciones").select("*").eq("id", id).maybeSingle<Plani>(),

  create: (input: { brand_id: string; anio: number; mes: number; tipo: PlaniTipo; titulo: string; bc_tarea_id?: number | null }) =>
    supabase.from("presentaciones").insert(input).select().single<Plani>(),

  update: (id: string, patch: PlaniPatch) => supabase.from("presentaciones").update(patch).eq("id", id).select().single<Plani>(),

  remove: (id: string) => supabase.from("presentaciones").delete().eq("id", id),

  /** Su Space de Magnific y las piezas que ya se pasaron, según la base (si algo se borró en Magnific, lo dice la ventana). */
  async magnific(id: string) {
    const { data } = await supabase.from("presentacion_magnific").select("space_id, url").eq("presentacion_id", id).maybeSingle<{ space_id: string | null; url: string | null }>();
    if (!data?.space_id) return { url: null, pasadas: new Set<string>() };
    const { data: filas } = await supabase.from("presentacion_magnific_piezas").select("pieza_id").eq("space_id", data.space_id).returns<{ pieza_id: string }[]>();
    return { url: data.url, pasadas: new Set((filas ?? []).map((f) => f.pieza_id)) };
  },

  /**
   * Pasa la presentación a otra etapa y, si está vinculada a una tarea, la mueve en el Board y le
   * avisa al designado del sector nuevo (supabase/migracion-presentaciones-board.sql).
   */
  cambiarEstado: (id: string, estado: PlaniEstado) =>
    supabase.rpc("presentacion_cambiar_estado", { p_presentacion: id, p_estado: estado }).returns<CambioEstado>(),

  piezas: (planiId: string) =>
    supabase
      .from("presentacion_piezas")
      .select("*")
      .eq("presentacion_id", planiId)
      .order("fecha")
      .order("orden")
      .order("created_at")
      .returns<Pieza[]>(),

  createPieza: (input: PiezaNueva) =>
    supabase.from("presentacion_piezas").insert(input).select().single<Pieza>(),

  /** Varias de una vez: o quedan todas o no queda ninguna. */
  createPiezas: (lista: PiezaNueva[]) =>
    supabase.from("presentacion_piezas").insert(lista, { defaultToNull: false }).select().returns<Pieza[]>(),

  updatePieza: (id: string, patch: PiezaPatch) =>
    supabase.from("presentacion_piezas").update(patch).eq("id", id).select().single<Pieza>(),

  removePieza: (id: string) => supabase.from("presentacion_piezas").delete().eq("id", id),

  comentarios: (planiId: string) =>
    supabase.from("presentacion_comentarios").select("*").eq("presentacion_id", planiId).order("created_at").returns<Comentario[]>(),

  comentar: (input: {
    presentacion_id: string;
    pieza_id: string | null;
    texto: string;
    autor_nombre: string;
    interno: boolean;
    respuesta_a?: string | null;
    menciones?: string[];
  }) =>
    supabase
      .from("presentacion_comentarios")
      .insert(input)
      .select()
      .single<Comentario>()
      .then((r) => {
        // Quien quedó nombrado (@) y lo pidió por Slack se entera ahí.
        if (!r.error && input.menciones?.length) despacharSlack();
        return r;
      }),

  resolver: (id: string, resuelto: boolean) =>
    supabase.from("presentacion_comentarios").update({ resuelto }).eq("id", id).select().single<Comentario>(),

  borrarComentario: (id: string) => supabase.from("presentacion_comentarios").delete().eq("id", id),
};

/** Una pieza nueva con lo mínimo para empezar: un carrusel arranca con 3 slides. */
export function piezaNueva(
  presentacion_id: string,
  fecha: string,
  formato: Formato,
  extra: Partial<Pieza> = {}
): PiezaNueva {
  const proporcion: Proporcion = FORMATOS[formato].proporciones[0];
  const plataformas: Plataforma[] = ["instagram"];
  return {
    presentacion_id,
    fecha,
    formato,
    proporcion,
    plataformas,
    slides: formato === "carrusel" ? [{ instruccion: "" }, { instruccion: "" }, { instruccion: "" }] : [],
    ...(formato === "banner" ? { ancho: 300, alto: 250, plataformas: [] } : {}),
    ...extra,
  };
}

/** Falta correr supabase/migracion-presentaciones.sql: las tablas no existen. */
export const isMissingPlaniMigration = (message: string) =>
  /presentaciones|presentacion_piezas|presentacion_comentarios|presentacion_tipos|schema cache|does not exist/i.test(message);

export function planiErrorMessage(error: { message: string }) {
  if (/compartida|share_token|presentacion_publica/i.test(error.message)) return "Falta correr supabase/migracion-presentaciones-cliente.sql en Supabase";
  if (/presentacion_cambiar_estado/i.test(error.message)) return "Falta correr supabase/migracion-presentaciones-board.sql en Supabase";
  if (isMissingPlaniMigration(error.message)) return "Falta correr supabase/migracion-presentaciones.sql en Supabase";
  return error.message;
}

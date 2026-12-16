import { tonoDe, type Etapa, type Tono } from "@/lib/board/flujo";

/**
 * Cómo se ordenan las notificaciones: lo que es para vos y urgente, siempre arriba. Veinte
 * comentarios de algo que no es tuyo nunca tapan una mención o una tarea tuya que vence hoy.
 *
 * Cada notificación trae el motivo (por qué te llega: te nombraron, es tuya, es de tu marca…) y el
 * tipo (qué pasó: un comentario, se movió, cambió la fecha…). La prioridad sale del tipo (TIPOS).
 *
 * 1. Se agrupan por conversación (una card, un mensaje…): "5 comentarios nuevos" es una fila.
 * 2. Cada grupo va a un nivel, según su notificación más fuerte sin leer y lo urgente de la tarea:
 *      ahora     → prioridad alta (te nombraron, te asignaron, te toca) o media en algo vencido o que
 *                  vence hoy/mañana
 *      tuyas     → prioridad media: comentarios en lo tuyo, respuestas, cambió la fecha, la reabrieron
 *      sin-apuro → prioridad baja: se movió de columna, se terminó. Se ve en "Para mí", pero no suma
 *                  al número de la campanita
 *      marcas    → algo de tus marcas que no es tuyo (solo en "Todo")
 *      leidas    → lo ya visto
 * 3. Dentro de cada nivel, un puntaje: el del tipo (mención 5, asignación y te toca 4, lo tuyo 3, tu
 *    conversación 2, sin apuro 1, tu marca 0,5) más lo urgente de la tarea si no es sin apuro (vencida +4,
 *    vence hoy o mañana +2; una fecha vieja de Basecamp o algo que espera al cliente no suma). Así lo
 *    vencido va primero, después las menciones y lo que vence pronto, después las asignaciones; a
 *    igual puntaje, lo más nuevo arriba.
 */

export type Motivo = "mencion" | "asignacion" | "tuya" | "hilo" | "marca";

/** Qué pasó. Lo pone la base (bc_recibir_evento y notificacion_tipo, supabase/migracion-notificaciones.sql). */
export type Tipo =
  | "mencion"
  | "asignacion"
  | "te_toca"
  | "comentario"
  | "respuesta"
  | "fecha"
  | "reabierta"
  | "nueva"
  | "movida"
  | "terminada"
  | "publicada"
  | "otro";

export type Prioridad = "alta" | "media" | "baja";

export const TIPOS: Record<Tipo, { label: string; prioridad: Prioridad; rango: number }> = {
  mencion: { label: "Te nombraron", prioridad: "alta", rango: 5 },
  asignacion: { label: "Te la asignaron", prioridad: "alta", rango: 4 },
  te_toca: { label: "Te toca", prioridad: "alta", rango: 4 },
  comentario: { label: "Tu tarea", prioridad: "media", rango: 3 },
  fecha: { label: "Cambió la fecha", prioridad: "media", rango: 3 },
  reabierta: { label: "La reabrieron", prioridad: "media", rango: 3 },
  nueva: { label: "Tarea nueva", prioridad: "media", rango: 3 },
  otro: { label: "Tu tarea", prioridad: "media", rango: 3 },
  respuesta: { label: "Tu conversación", prioridad: "media", rango: 2 },
  movida: { label: "Se movió", prioridad: "baja", rango: 1 },
  terminada: { label: "Se terminó", prioridad: "baja", rango: 1 },
  publicada: { label: "Publicaron", prioridad: "baja", rango: 1 },
};

/** El evento con el que la campanita le pide al Board que abra una tarea (si ya se está en /board). */
export const ABRIR_TAREA = "board:abrir-tarea";

/** Una fila de la vista mis_notificaciones (supabase/migracion-notificaciones.sql). */
export type Notificacion = {
  id: number;
  origen: "basecamp" | "app";
  motivo: Motivo;
  /** null si la base todavía no tiene la columna (falta correr la migración): sale del motivo. */
  tipo?: Tipo | null;
  hilo_id: number | null;
  tarea_id: number | null;
  proyecto_id: number | null;
  creada: string;
  leida: string | null;
  kind: string | null;
  titulo: string | null;
  texto: string | null;
  autor: string | null;
  autor_avatar: string | null;
  app_url: string | null;
  /** Las de una presentación (ej: un comentario): cuál, y adónde lleva adentro de la app. */
  presentacion_id?: string | null;
  enlace?: string | null;
  proyecto: string | null;
  brand_id: string | null;
  brand_name: string | null;
  brand_color: string | null;
  brand_logo_url: string | null;
  brand_logo_bg: string | null;
  brand_logo_from: string | null;
  // La tarea del Board, si la conversación es una card (para saber qué tan urgente es).
  vence: string | null;
  vigencia: string | null;
  /** La fecha de entrega de la app: manda sobre vence. */
  entrega: string | null;
  completada: boolean | null;
  etapa: string | null;
  estado: string | null;
  columna: string | null;
  tablero: string | null;
  pausada: boolean | null;
};

export type Nivel = "ahora" | "tuyas" | "sin-apuro" | "marcas" | "leidas";
export type Filtro = "para-mi" | "menciones" | "todo";
export type Orden = "prioridad" | "recientes";

export type Grupo = {
  clave: string;
  nivel: Nivel;
  /** El motivo y el tipo de la notificación más fuerte (entre las sin leer; si están todas leídas, entre todas). */
  motivo: Motivo;
  tipo: Tipo;
  /** Qué tan urgente es la tarea (null si no es una card del Board). */
  tono: Tono | null;
  urgente: boolean;
  /** La más nueva del grupo (de ahí sale la fecha). */
  ultima: Notificacion;
  /** La que se muestra y se abre: la más nueva de las más fuertes (ej: la mención, no la respuesta de después). */
  principal: Notificacion;
  noLeidas: number;
  /** Ids para marcar como leídas. */
  ids: number[];
  idsNoLeidas: number[];
  /** Quiénes escribieron, del más nuevo al más viejo. */
  autores: string[];
  menciones: number;
  fecha: string;
};

export const NIVEL_LABEL: Record<Nivel, string> = {
  ahora: "Para vos, ahora",
  tuyas: "Tus tareas y conversaciones",
  "sin-apuro": "Sin apuro",
  marcas: "En tus marcas",
  leidas: "Anteriores",
};

/**
 * El tipo de una notificación. Si la base todavía no lo trae (falta correr la migración), sale del
 * motivo y de lo que pasó en Basecamp, igual que en notificacion_tipo.
 */
export function tipoDe(n: Pick<Notificacion, "tipo" | "motivo" | "origen" | "kind" | "presentacion_id">): Tipo {
  if (n.tipo && n.tipo in TIPOS) return n.tipo;
  if (n.motivo === "mencion" || n.motivo === "asignacion") return n.motivo;
  if (n.presentacion_id) return n.motivo === "hilo" ? "respuesta" : "comentario";
  if (n.origen === "app") return n.motivo === "tuya" ? "te_toca" : "otro";
  const kind = n.kind ?? "";
  if (kind === "comment_created") return n.motivo === "hilo" ? "respuesta" : "comentario";
  if (/_(moved|adopted|moved_in)$/.test(kind)) return "movida";
  if (/_uncompleted$/.test(kind)) return "reabierta";
  if (/_completed$/.test(kind)) return "terminada";
  if (kind === "kanban_card_due_on_changed" || kind === "todo_rescheduled" || kind === "todo_scheduled") return "fecha";
  if (kind === "kanban_card_created") return "nueva";
  if (/^(message|document)_(created|active)$/.test(kind)) return "publicada";
  return "otro";
}

/** Lo que dice arriba de cada fila: qué pasó, o "Tu marca" si es de una marca tuya y no es tuyo. */
export const etiqueta = (g: Pick<Grupo, "motivo" | "tipo">) => (g.motivo === "marca" ? "Tu marca" : TIPOS[g.tipo].label);

/** Qué tan fuerte es una notificación. Lo de tu marca que no es tuyo, lo mínimo: en la misma tarea, lo tuyo gana. */
const MARCA = 0.5;
const rango = (n: Notificacion) => (n.motivo === "marca" ? MARCA : TIPOS[tipoDe(n)].rango);

const URGENCIA: Partial<Record<Tono, number>> = { vencida: 4, pronto: 2 };

/** El puntaje de un grupo para ordenar por prioridad (ver arriba). */
export const puntaje = (g: Pick<Grupo, "motivo" | "tipo" | "tono">) =>
  (g.motivo === "marca" ? MARCA : TIPOS[g.tipo].rango) + (TIPOS[g.tipo].prioridad === "baja" ? 0 : (URGENCIA[g.tono ?? "nueva"] ?? 0));

/** Qué tan urgente es la tarea de la notificación. null si no es una card (un mensaje, un to-do…). */
export function tonoDeNotificacion(n: Notificacion, hoy = new Date()): Tono | null {
  if (n.tarea_id == null || (n.etapa == null && n.estado == null && n.vence == null && n.entrega == null && n.completada == null)) return null;
  return tonoDe(
    {
      // La base solo guarda etapas válidas (tarea_flujo tiene un check).
      etapa: (n.etapa as Etapa | null) ?? null,
      estado: n.estado,
      columna: n.columna,
      tablero: n.tablero,
      completada: Boolean(n.completada),
      pausada: Boolean(n.pausada),
      vence: n.vence,
      entrega: n.entrega ?? null,
    },
    hoy
  );
}

/** La más fuerte de la lista; a igual fuerza, la primera (la lista va de la más nueva a la más vieja). */
const fuerte = (lista: Notificacion[]) => lista.reduce((m, n) => (rango(n) > rango(m) ? n : m), lista[0]);

function nivelDe(motivo: Motivo, tipo: Tipo, noLeidas: number, urgente: boolean): Nivel {
  if (!noLeidas) return "leidas";
  if (motivo === "marca") return "marcas";
  const prioridad = TIPOS[tipo].prioridad;
  if (prioridad === "alta") return "ahora";
  if (prioridad === "baja") return "sin-apuro";
  return urgente ? "ahora" : "tuyas";
}

/** Una conversación: el hilo de Basecamp, o la tarea (lo del Board y lo de Basecamp de la misma card van juntos). */
const claveDe = (n: Notificacion) =>
  n.presentacion_id ? `p${n.presentacion_id}` : (n.hilo_id ?? n.tarea_id) != null ? `h${n.hilo_id ?? n.tarea_id}` : `n${n.id}`;

export function agrupar(lista: Notificacion[], hoy = new Date()): Grupo[] {
  const porClave = new Map<string, Notificacion[]>();
  for (const n of lista) {
    const k = claveDe(n);
    const g = porClave.get(k);
    if (g) g.push(n);
    else porClave.set(k, [n]);
  }
  return [...porClave].map(([clave, items]) => {
    const orden = [...items].sort((a, b) => b.creada.localeCompare(a.creada));
    const sinLeer = orden.filter((n) => !n.leida);
    const ultima = orden[0];
    const principal = fuerte(sinLeer.length ? sinLeer : orden);
    const motivo = principal.motivo;
    const tipo = tipoDe(principal);
    // La urgencia es de la tarea: cualquiera del grupo que la traiga (las del Board y las de Basecamp son la misma card).
    const tono = tonoDeNotificacion(orden.find((n) => n.tarea_id != null) ?? ultima, hoy);
    const urgente = tono != null && (URGENCIA[tono] ?? 0) > 0;
    return {
      clave,
      nivel: nivelDe(motivo, tipo, sinLeer.length, urgente),
      motivo,
      tipo,
      tono,
      urgente,
      ultima,
      principal,
      noLeidas: sinLeer.length,
      ids: orden.map((n) => n.id),
      idsNoLeidas: sinLeer.map((n) => n.id),
      autores: [...new Set(orden.map((n) => n.autor).filter((a): a is string => Boolean(a)))],
      menciones: orden.filter((n) => n.motivo === "mencion").length,
      fecha: ultima.creada,
    };
  });
}

const NIVELES: Nivel[] = ["ahora", "tuyas", "sin-apuro", "marcas", "leidas"];

/** Lo que entra en cada filtro. "Para mí" deja afuera lo de tus marcas que no es tuyo. */
export function pasaFiltro(g: Grupo, filtro: Filtro) {
  if (filtro === "menciones") return g.menciones > 0;
  if (filtro === "para-mi") return g.nivel !== "marcas" && !(g.nivel === "leidas" && g.motivo === "marca");
  return true;
}

export function comparar(a: Grupo, b: Grupo, orden: Orden) {
  if (orden === "prioridad") {
    const p = puntaje(b) - puntaje(a);
    if (p) return p;
  }
  return b.fecha.localeCompare(a.fecha);
}

/**
 * Las secciones a mostrar. Por prioridad: un nivel por sección, en orden. Por recientes: las sin
 * leer juntas (de la más nueva a la más vieja) y después las leídas.
 */
export function secciones(grupos: Grupo[], filtro: Filtro, orden: Orden): { nivel: Nivel | "nuevas"; grupos: Grupo[] }[] {
  const visibles = grupos.filter((g) => pasaFiltro(g, filtro));
  if (orden === "recientes") {
    const nuevas = visibles.filter((g) => g.nivel !== "leidas").sort((a, b) => comparar(a, b, orden));
    const leidas = visibles.filter((g) => g.nivel === "leidas").sort((a, b) => comparar(a, b, orden));
    return [
      { nivel: "nuevas" as const, grupos: nuevas },
      { nivel: "leidas" as const, grupos: leidas },
    ].filter((s) => s.grupos.length);
  }
  return NIVELES.map((nivel) => ({ nivel, grupos: visibles.filter((g) => g.nivel === nivel).sort((a, b) => comparar(a, b, orden)) })).filter(
    (s) => s.grupos.length
  );
}

/** El número de la campanita: lo sin leer que es para vos (lo sin apuro y lo de tus marcas no suman). */
export function contador(grupos: Grupo[]) {
  const paraVos = grupos.filter((g) => g.nivel === "ahora" || g.nivel === "tuyas");
  return { total: paraVos.length, urgentes: paraVos.filter((g) => g.nivel === "ahora").length };
}

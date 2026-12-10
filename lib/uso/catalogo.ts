/**
 * El vocabulario del registro de uso (supabase/migracion-uso.sql): qué se puede anotar y cómo se dice
 * en la página de Uso. Una herramienta nueva no necesita nada acá (sale de lib/modules.ts); una cosa
 * nueva que se copia o se baja, sí: sumarla a TIPOS_USO.
 */

export const ACCIONES_USO = ["visita", "copia", "descarga"] as const;
export type AccionUso = (typeof ACCIONES_USO)[number];

export const ACCION_LABEL: Record<AccionUso, { titulo: string; verbo: string }> = {
  visita: { titulo: "Visitas", verbo: "entró" },
  copia: { titulo: "Copias", verbo: "copió" },
  descarga: { titulo: "Descargas", verbo: "bajó" },
};

/** Cada tipo con su singular y su plural ("1 emoji", "10 emojis"). */
export const TIPOS_USO = {
  emoji: ["emoji", "emojis"],
  gif: ["GIF", "GIFs"],
  sticker: ["sticker", "stickers"],
  icono: ["ícono", "íconos"],
  tarjeta: ["tarjeta", "tarjetas"],
  texto: ["texto", "textos"],
  hashtags: ["hashtags", "hashtags"],
  link: ["link", "links"],
  mail: ["mail", "mails"],
  logo: ["logo", "logos"],
  color: ["color", "colores"],
  tipografia: ["tipografía", "tipografías"],
  imagen: ["imagen", "imágenes"],
  mockup: ["mockup", "mockups"],
  banner: ["GIF animado", "GIFs animados"],
  archivo: ["archivo", "archivos"],
  script: ["script de Illustrator", "scripts de Illustrator"],
  // Descargas (vienen de descargas_registro).
  video: ["video", "videos"],
  foto: ["foto", "fotos"],
  portada: ["portada", "portadas"],
  audio: ["audio", "audios"],
} as const satisfies Record<string, readonly [string, string]>;

export type TipoUso = keyof typeof TIPOS_USO;

export const esTipoUso = (v: unknown): v is TipoUso => typeof v === "string" && Object.prototype.hasOwnProperty.call(TIPOS_USO, v);

/** "1 emoji", "10 emojis". Un tipo que ya no está en el catálogo se muestra tal cual. */
export function cantidadDe(tipo: string | null, n: number) {
  const nombres = tipo && esTipoUso(tipo) ? TIPOS_USO[tipo] : null;
  const cual = nombres ? nombres[n === 1 ? 0 : 1] : tipo ?? "cosas";
  return `${n.toLocaleString("es-AR")} ${cual}`;
}

/** Lo que se le pide al servidor que anote (la herramienta la saca el servidor de la página). */
export type EventoUso = {
  accion: Exclude<AccionUso, "visita">;
  tipo: TipoUso;
  /** png, svg, texto, zip… si importa. Minúsculas y números, hasta 12. */
  formato?: string;
  /** Cuántas cosas de una vez (un ZIP de 10 emojis: 10). */
  cantidad?: number;
  /** El nombre de lo que era (el emoji, el ícono, el cliente). Nunca el contenido de lo copiado. */
  item?: string | null;
};

/** Cómo se llegó a una página (VisitTracker → /api/visits). Las recargas no cuentan como visita. */
export const NAVEGACIONES = ["entrada", "app", "historial", "recarga"] as const;
export type Navegacion = (typeof NAVEGACIONES)[number];

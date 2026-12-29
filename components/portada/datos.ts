import { ArrowDownToLine, Briefcase, CalendarDays, Film, Library, Mail, Megaphone, PenLine, Presentation, SquareKanban, StickyNote, WandSparkles, type LucideIcon } from "lucide-react";

/**
 * El mapa de la portada: el recorrido de una pieza, de que llega el pedido a que el cliente la aprueba. Cada
 * parada tiene la vuelta de siempre (el frente de la carta) y cómo se resuelve en la app (el dorso).
 * Solo va lo que la app hace hoy.
 */
export type Parada = {
  id: string;
  /** El momento del trabajo. */
  momento: string;
  vuelta: string;
  salida: string;
  herramientas: { label: string; icon: LucideIcon }[];
  /** Cuántos rulos tiene el nudo del camino. */
  rulos: number;
};

export const PARADAS: Parada[] = [
  {
    id: "pedido",
    momento: "Llega el pedido",
    vuelta: "¿Quién lo tiene? ¿Y para cuándo era?",
    salida: "Ves en qué anda cada uno y qué vence, sin salir a preguntar.",
    herramientas: [
      { label: "Status", icon: SquareKanban },
      { label: "Calendario", icon: CalendarDays },
      { label: "Correo", icon: Mail },
    ],
    rulos: 2,
  },
  {
    id: "marca",
    momento: "Buscás la marca",
    vuelta: "El logo bueno está en un mail. De marzo.",
    salida: "Cada cliente con su logo, sus colores y sus tipografías, siempre a mano.",
    herramientas: [{ label: "Clientes", icon: Briefcase }],
    rulos: 1,
  },
  {
    id: "referencias",
    momento: "Juntás referencias",
    vuelta: "Grabás la pantalla para guardarte un reel.",
    salida: "Pegás el link y bajás el video, la portada o la foto.",
    herramientas: [
      { label: "Descargas", icon: ArrowDownToLine },
      { label: "Librerías", icon: Library },
    ],
    rulos: 3,
  },
  {
    id: "pieza",
    momento: "Armás la pieza",
    vuelta: "Diez banners casi iguales, uno por uno.",
    salida: "Subís los frames y sale el banner animado. El fondo de la foto se va con un click.",
    herramientas: [
      { label: "GIF", icon: Film },
      { label: "Retoque", icon: WandSparkles },
      { label: "Tarjetas", icon: StickyNote },
    ],
    rulos: 2,
  },
  {
    id: "prueba",
    momento: "La ves publicada",
    vuelta: "El botón de Instagram tapó el logo.",
    salida: "La mirás en feed, Reels e historias antes de que salga, con todo lo que Instagram tapa.",
    herramientas: [
      { label: "Ads", icon: Megaphone },
      { label: "Redacción", icon: PenLine },
    ],
    rulos: 1,
  },
  {
    id: "cliente",
    momento: "Se la mostrás al cliente",
    vuelta: "final_final_v7_ahora_sí.pdf",
    salida: "El cliente abre un link, comenta y aprueba. Sin cuenta y desde el celular.",
    herramientas: [{ label: "Presentaciones", icon: Presentation }],
    rulos: 3,
  },
];

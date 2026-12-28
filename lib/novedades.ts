/**
 * Las novedades de Herramientas: lo que se sumó, mejoró o arregló, para anunciarlo en el panel de
 * Novedades (components/shell/Novedades.tsx). Lo más nuevo va arriba.
 *
 * Cada vez que algo llega a producción, su anuncio se suma acá en el mismo cambio: un id que no se
 * repita (no se cambia después: con él se sabe quién ya lo vio), la fecha en que llega al estudio y
 * qué puede hacer la gente con eso, en criollo. Lo que es solo para admins lleva soloAdmins.
 */

export type TipoNovedad = "nuevo" | "mejora" | "arreglo";

export type Novedad = {
  /** Único y fijo: lo que ya vio cada persona se guarda por id. */
  id: string;
  /** Cuándo llega al estudio (AAAA-MM-DD). */
  fecha: string;
  tipo: TipoNovedad;
  /** La herramienta (el id de lib/modules.ts): pone el ícono y el "Ir a…". */
  herramienta?: string;
  titulo: string;
  /** Una línea: qué es. */
  bajada: string;
  /** Lo que se puede hacer, de a una cosa por punto. */
  puntos: string[];
  /** Adónde ir a probarlo. */
  href?: string;
  /** Va grande arriba de todo. */
  destacada?: boolean;
  soloAdmins?: boolean;
};

export const TIPO_NOVEDAD: Record<TipoNovedad, { label: string; plural: string }> = {
  nuevo: { label: "Nuevo", plural: "Nuevo" },
  mejora: { label: "Mejora", plural: "Mejoras" },
  arreglo: { label: "Arreglo", plural: "Arreglos" },
};

export const NOVEDADES: Novedad[] = [
  {
    id: "2026-12-stickers-de-historia",
    fecha: "2026-12-28",
    tipo: "mejora",
    herramienta: "presentaciones",
    titulo: "Los stickers de historia, como en Instagram",
    bajada: "Link, encuesta, pregunta, cuenta regresiva y los demás, con la letra, los colores y el tamaño de los originales.",
    puntos: [
      "La pregunta lleva el logo de la marca arriba, como la foto de la cuenta.",
      "La cuenta regresiva puede ir en degradé, blanco o negro; el link, la mención, la ubicación y el hashtag, en blanco o transparentes.",
      "Los que ya estaban puestos quedan en su lugar, con el dibujo nuevo.",
    ],
    href: "/presentaciones",
  },
  {
    id: "2026-12-presentacion-a-google-slides",
    fecha: "2026-12-23",
    tipo: "nuevo",
    herramienta: "presentaciones",
    titulo: "La presentación, armada sola en Google Slides",
    bajada: "Se copia la plantilla del estudio y cada pieza suma sus slides, con su copy y su material.",
    puntos: [
      "En la presentación, al lado de Drive: Google Slides → Crear. Elegís el nombre y en qué carpeta queda.",
      "También se arman el calendario del mes, el feed y el logo de la marca.",
      "Se actualiza sola con cada cambio de la plani, y solo rehace los slides de las piezas que cambiaron.",
      "Va de la app a Slides: lo que se toque a mano en los slides de una pieza se pierde si esa pieza cambia en la app.",
    ],
    href: "/presentaciones",
  },
  {
    id: "2026-12-redaccion-word-docs",
    fecha: "2026-12-23",
    tipo: "nuevo",
    herramienta: "redaccion",
    titulo: "Redacción: importá y exportá Word y Google Docs",
    bajada: "Si ya tenés el texto en un Word o un Google Doc, traelo; y si lo escribiste acá, llevátelo con su formato.",
    puntos: [
      "Importar: subí un Word (.docx) o pegá el link de un Google Doc y se abre como redacción nueva.",
      "Exportar: bajalo como Word (.docx) o creá un Google Doc en el Drive del estudio, en Redacción / tu cliente.",
      "Se mantienen negrita, cursiva, subrayado, tachado, títulos y listas. Colores, tablas e imágenes no.",
    ],
    href: "/redaccion",
  },
  {
    id: "2026-12-traer-de-google-slides",
    fecha: "2026-12-23",
    tipo: "nuevo",
    herramienta: "presentaciones",
    titulo: "Traé una plani de Google Slides",
    bajada: "Los días, los copys y los comentarios de la presentación pasan a ser piezas de la app.",
    puntos: [
      "En la presentación, en el ⋯ de Google Slides: Traer piezas de un Slides. Pegá el link o subí el PowerPoint que bajás de Slides.",
      "Los links de los comentarios van a referencias y lo demás a indicaciones. “Adaptar a historia” une la historia con su post.",
      "Antes de guardar ves qué entendió de cada slide y corregís el día o el formato.",
      "Si la traés de nuevo, no repite nada: solo suma lo que falte.",
    ],
    href: "/presentaciones",
  },
  {
    id: "2026-12-presentacion-a-magnific",
    fecha: "2026-12-23",
    tipo: "nuevo",
    herramienta: "presentaciones",
    titulo: "Pasar la presentación a Magnific",
    bajada: "Las indicaciones y las referencias, ya bajadas, en un Space con un grupo por día.",
    puntos: [
      "En la presentación, al lado de Drive y Google Slides, el botón negro con el anillo de colores: Pasar. Va entera, un día solo o las piezas que elijas.",
      "Cada presentación tiene su Space: lo que sumes después va al mismo, en el grupo de su día.",
      "Elegís la carpeta (hub, persona, marca) y qué se crea por pieza: texto, imágenes, asistente y generadores de imágenes y de video. Queda guardado para la marca.",
      "No genera nada: no gasta créditos.",
    ],
    href: "/presentaciones",
  },
  {
    id: "2026-12-app-del-celu",
    fecha: "2026-12-16",
    tipo: "nuevo",
    destacada: true,
    titulo: "Herramientas, como app en el celu",
    bajada: "El Jam y Rest en el celular, con su ícono en la pantalla de inicio y sin la barra del navegador.",
    puntos: [
      "Para tenerla: tu foto (arriba a la derecha) → App del celu. En la compu te muestra un QR para escanear con el celu.",
      "En iPhone, en Safari: Compartir → Agregar a inicio. En Android, Chrome te ofrece instalarla.",
      "Abrila desde el ícono y entrá con tu cuenta una vez.",
      "Adentro: el Jam (lo que suena, unirte y sumar canciones) y los juegos de Rest.",
    ],
  },
  {
    id: "2026-12-app-del-celu-acceso",
    fecha: "2026-12-16",
    tipo: "nuevo",
    soloAdmins: true,
    titulo: "Acceso en la app del celu, con avisos",
    bajada: "Los pedidos para entrar, para aprobarlos o rechazarlos desde el celular.",
    puntos: [
      "En la app del celu, la pestaña Acceso muestra los pedidos y cuántos hay esperando.",
      "En Acceso → Avisos en este celu, activá los avisos: te llega uno cada vez que alguien pide entrar, y al tocarlo se abre Acceso.",
      "En iPhone los avisos solo andan con la app agregada a inicio (iOS 16.4 o más nuevo).",
    ],
  },
  {
    id: "2026-12-descargas-instagram-cuenta",
    fecha: "2026-12-10",
    tipo: "mejora",
    herramienta: "descargas",
    titulo: "Instagram: también los posteos de bebidas",
    bajada: "Descargas baja los posteos que Instagram solo muestra a mayores de edad, como los de marcas de cerveza.",
    puntos: [
      "Pegás el link como siempre: si el posteo no se ve sin una cuenta, lo pide con la cuenta de Instagram del estudio.",
      "Esos posteos salen desde la PC de la oficina (la misma de YouTube): tiene que estar prendida. Los demás andan igual sin ella.",
      "Un admin conecta la cuenta desde el ícono de Instagram en la barra de Descargas.",
    ],
    href: "/descargas",
  },
  {
    id: "2026-12-inicio-personalizado",
    fecha: "2026-12-08",
    tipo: "nuevo",
    herramienta: "inicio",
    destacada: true,
    titulo: "Tu Inicio, a tu medida",
    bajada: "Al entrar, lo tuyo del día: tus marcas, tus tareas y las herramientas que más usás.",
    puntos: [
      "Tus marcas, con sus colores a un click, el logo para bajar y el modo marca: Redacción, Tarjetas, Ads y Presentaciones arrancan con esa marca.",
      "Tu día: lo que vence, las menciones sin leer, tu semana y un calendario de dos semanas.",
      "Las herramientas ordenadas por cuánto las usás, y Seguí donde dejaste.",
      "Ctrl K (⌘K) para buscar herramientas, clientes, gente y emojis. En la barra del Inicio, pegá un link de Instagram y te lleva a Descargas; pegá un HEX y te dice de qué marca es.",
      "Un respiro: el emoji del estudio, el tip del día, una Paleta rápida, el modo foco y tu Wrapped 2026.",
    ],
    href: "/",
  },
  {
    id: "2026-12-correo",
    fecha: "2026-12-08",
    tipo: "nuevo",
    herramienta: "correo",
    titulo: "Tu correo, adentro de la app",
    bajada: "Conectá tu casilla @camaratbwa.com y leé, respondé y mandá sin salir de Herramientas.",
    puntos: [
      "Buscá, respondé, reenviá y mandá con adjuntos. Es la misma casilla que Outlook: lo que hacés acá se ve allá.",
      "Los mails sin leer aparecen al lado de Correo en el menú.",
      "Cada mail con la foto de quien escribe.",
      "Al abrir un mail de un cliente: sus tareas abiertas, sus presentaciones del mes y quién lleva la marca.",
      "En la ficha de cada cliente, sus mails y tus últimas conversaciones con él.",
    ],
    href: "/correo",
  },
  {
    id: "2026-12-calendario",
    fecha: "2026-12-08",
    tipo: "nuevo",
    herramienta: "calendario",
    titulo: "Calendario del estudio",
    bajada: "Entregas, reuniones, cumpleaños, feriados y quién está fuera de oficina, mes a mes.",
    puntos: [
      "Las entregas tuyas, de tus marcas o de todo el estudio.",
      "Agendá una reunión con invitados y Meet desde acá.",
      "Sumalo a tu Google Calendar u Outlook con tu link personal (.ics).",
    ],
    href: "/calendario",
  },
  {
    id: "2026-12-cumpleanos",
    fecha: "2026-12-08",
    tipo: "nuevo",
    herramienta: "perfil",
    titulo: "Cumpleaños y aniversarios",
    bajada: "Cargá tu cumple en tu perfil y el estudio se entera.",
    puntos: [
      "Tu cumple y el día que entraste, en Tu perfil → Fechas para festejar.",
      "Aparecen en el Calendario y en el Inicio de todos, con un botón para saludar.",
    ],
    href: "/perfil",
  },
  {
    id: "2026-12-presentaciones-acceso",
    fecha: "2026-12-08",
    tipo: "mejora",
    herramienta: "presentaciones",
    titulo: "Presentaciones más seguras para el cliente",
    bajada: "El link solo ya no alcanza: el cliente entra con su mail y un código.",
    puntos: [
      "Solo entran los mails y dominios cargados en la ficha del cliente.",
      "El código le llega desde la casilla de quien compartió (conectá la tuya en Correo).",
      "Ves quién entró y le podés cortar la entrada. Cambiar el link corta todas.",
    ],
    href: "/presentaciones",
  },
  {
    id: "2026-12-clientes-ficha",
    fecha: "2026-12-08",
    tipo: "mejora",
    herramienta: "clientes",
    titulo: "La ficha del cliente, como vos quieras",
    bajada: "Acomodá las secciones de la ficha a tu gusto: el orden es tuyo y vale para todos los clientes.",
    puntos: [
      "Con Ordenar, arrastrá las secciones, cambiales el ancho y el alto, u ocultalas.",
      "El logo, con Subir y Editar: elegí entre los subidos o la foto de sus redes.",
      "Las redes, con sus colores.",
    ],
    href: "/clientes",
  },
  {
    id: "2026-12-redaccion-ia",
    fecha: "2026-12-08",
    tipo: "mejora",
    herramienta: "redaccion",
    titulo: "Redacción te ayuda a escribir",
    bajada: "Texto predictivo y palabras sugeridas con lo que sabemos de cada cliente.",
    puntos: [
      "Mientras escribís, sugiere cómo seguir: Tab para aceptar.",
      "Hasta tres palabras de la IA (Alt 1, 2 y 3), con las notas y el material del cliente.",
      "En la ficha del cliente, la sección Material de marca para subir sus PDFs y presentaciones.",
    ],
    href: "/redaccion",
  },
  {
    id: "2026-12-paleta",
    fecha: "2026-12-08",
    tipo: "nuevo",
    herramienta: "rest",
    titulo: "Paleta, un juego nuevo en Rest",
    bajada: "¿De quién es esta paleta? Adiviná la marca del estudio por sus colores, contra reloj.",
    puntos: ["Con ranking semanal del estudio, como los demás juegos."],
    href: "/rest/paleta",
  },
  {
    id: "2026-12-menciones",
    fecha: "2026-12-08",
    tipo: "arreglo",
    titulo: "Las menciones dicen a quién nombran",
    bajada: "En la campanita, «Te nombraron» ahora muestra el @Nombre en vez de signos raros.",
    puntos: [],
  },
  {
    id: "2026-12-novedades",
    fecha: "2026-12-08",
    tipo: "nuevo",
    herramienta: "novedades",
    titulo: "Novedades, para leer con calma",
    bajada: "Lo nuevo te lo mostramos una vez, la primera vez que entrás en el día. Después queda todo en Novedades.",
    puntos: [
      "Todo lo que se sumó, mejoró o arregló, por día, con lo que no habías visto marcado.",
      "Desde tu cuenta (la foto, arriba a la derecha), el pie del menú o Ctrl K.",
    ],
    href: "/novedades",
  },
  {
    id: "2026-12-uso",
    fecha: "2026-12-08",
    tipo: "nuevo",
    herramienta: "uso",
    soloAdmins: true,
    titulo: "Ajustes → Uso",
    bajada: "Quién usa cada herramienta, cuándo, y qué copia o baja.",
    puntos: [
      "Visitas por herramienta (las recargas no cuentan), copias y descargas.",
      "Por persona, en frases: «Emojis: copió 10 emojis · bajó 2», y cuántos días entró cada uno.",
      "Cuándo se usa (día y hora), lo más usado, actividad reciente y CSV.",
    ],
    href: "/board/uso",
  },
  {
    id: "2026-12-slack",
    fecha: "2026-12-08",
    tipo: "nuevo",
    herramienta: "slack",
    soloAdmins: true,
    titulo: "Slack del estudio",
    bajada: "Conectá el bot y la app avisa por Slack.",
    puntos: [
      "Un canal por marca con su equipo.",
      "El aviso de cada mañana: cumples, quién no está y el resumen del día.",
      "Menciones y asignaciones por privado.",
    ],
    href: "/board/slack",
  },
];

/** Lo que le toca ver a cada uno (lo de admins, solo a los admins). */
export function novedadesPara(admin: boolean) {
  return NOVEDADES.filter((n) => admin || !n.soloAdmins);
}

/** "8 de diciembre" (con el año si no es el de ahora). */
export function fechaNovedad(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const fecha = new Date(y, m - 1, d);
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" };
  if (y !== new Date().getFullYear()) opts.year = "numeric";
  return new Intl.DateTimeFormat("es-AR", opts).format(fecha);
}

const deISO = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** "diciembre de 2026": para agrupar por mes. */
export function mesNovedad(iso: string) {
  return new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" }).format(deISO(iso));
}

/** "lunes": el día de la semana de una fecha. */
export function diaSemanaNovedad(iso: string) {
  return new Intl.DateTimeFormat("es-AR", { weekday: "long" }).format(deISO(iso));
}

/**
 * Desde cuándo, para "3 cosas nuevas desde ayer": "ayer", "el jueves" (en la semana) o "el 30 de
 * noviembre". `anterior` es el último día en que la persona había entrado (AAAA-MM-DD).
 */
export function desdeCuando(anterior: string, ahora = new Date()) {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const dias = Math.round((hoy.getTime() - deISO(anterior).getTime()) / 86_400_000);
  if (dias <= 1) return "ayer";
  if (dias < 7) return `el ${diaSemanaNovedad(anterior)}`;
  return `el ${fechaNovedad(anterior)}`;
}

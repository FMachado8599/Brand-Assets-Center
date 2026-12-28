"use client";

import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { CircleChevronRight, Link } from "lucide-react";
import { Barlow_Condensed } from "next/font/google";
import { ClientMark } from "@/components/clients/ClientMark";
import { imageUrl } from "@/lib/emojis/types";
import { aDate } from "@/lib/plani/fechas";
import type { Sticker } from "@/lib/plani/types";
import type { Brand } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Los stickers de una historia de Instagram, dibujados para que se vean como en la app: las
 * medidas y los colores salen de capturas de los originales. Todo se mide en "em" sobre el ancho
 * del mockup, así escalan con la pieza. Las tarjetas (encuesta, pregunta, cuenta y slider) miden
 * 12em de ancho, que en una historia de verdad es el 65 % de la pantalla (ver `stickerNuevo`).
 */

/** La letra de los stickers. La de Instagram (Aveny T) es paga: esta es la libre más parecida. */
const letra = Barlow_Condensed({ weight: "500", subsets: ["latin"], display: "swap", preload: false });

const AZUL = "linear-gradient(90deg, #2f6bf2, #1fa4f6)";
const NARANJA = "linear-gradient(90deg, #f1683a, #f39a35 40%, #f4d23c)";
const VIOLETA = "linear-gradient(90deg, #8f16a6, #6410b4 45%, #2402cd)";
const ROSA = "linear-gradient(90deg, #d9277f, #ee4a4a 55%, #f5813c)";

const TARJETA = "flex w-[12em] flex-col rounded-[0.5em] bg-white text-[0.6em] text-[#1c1c1e] shadow-[0_0.05em_0.35em_rgba(0,0,0,0.1)]";

const EMOJI = /(\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*|\p{Regional_Indicator}{2})/u;

/** El texto pintado con un degradé. Los emojis quedan afuera del recorte: si no, se verían como una mancha. */
function Degrade({ fondo, children }: { fondo: string; children: string }) {
  return (
    <span style={{ backgroundImage: fondo, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
      {children.split(EMOJI).map((t, i) => (i % 2 ? <span key={i} className="text-black">{t}</span> : t))}
    </span>
  );
}

/** Los de una sola línea: link, mención, ubicación y hashtag. Un texto largo se achica para no salirse de la historia. */
function Pastilla({ s, icono, texto, fondo }: { s: Sticker; icono?: ReactNode; texto: string; fondo: string }) {
  const transparente = s.estilo === "transparente";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[0.18em] whitespace-nowrap rounded-[0.27em] px-[0.36em] py-[0.2em] uppercase leading-[1.05]",
        letra.className,
        transparente ? "bg-[rgba(165,165,165,0.7)] text-white" : "bg-white shadow-[0_0.03em_0.2em_rgba(0,0,0,0.1)]"
      )}
      style={{ fontSize: `${(0.84 * Math.min(1, 26 / Math.max(1, texto.length))).toFixed(3)}em`, letterSpacing: "-0.01em" }}
    >
      {icono}
      {transparente ? texto : <Degrade fondo={fondo}>{texto}</Degrade>}
    </span>
  );
}

/** El pin relleno de la ubicación, con el agujero que deja ver el fondo. */
function Pin({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 45 62" fill="currentColor" aria-hidden className={className}>
      <path fillRule="evenodd" d="M22.5 0C10 0 0 9.8 0 22c0 14.5 14 25.5 20 38 1 2.2 4 2.2 5 0 6-12.5 20-23.5 20-38C45 9.8 35 0 22.5 0Zm0 14a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17Z" />
    </svg>
  );
}

/** Días, horas y minutos entre la fecha de la historia y la del evento. */
function faltan(desde: string, hasta?: string) {
  if (!hasta) return { d: 0, h: 0, m: 0 };
  const ms = Math.max(0, aDate(hasta).getTime() - aDate(desde).getTime());
  // Dos dígitos, como el original.
  const d = Math.min(99, Math.floor(ms / 86_400_000));
  return { d, h: 0, m: 0 };
}

/** El emoji del sticker con la imagen de Apple (la misma del módulo Emojis); si no hay id, el carácter. */
function Emoji({ s, fallback, className }: { s: Sticker; fallback: string; className?: string }) {
  if (s.emojiId) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl(s.emojiId)} alt={s.emoji ?? ""} draggable={false} className={cn("inline-block h-[1em] w-[1em] max-w-none", className)} />;
  }
  return <span className={className}>{s.emoji || fallback}</span>;
}

/** Los colores de la cuenta regresiva: la tarjeta, las cajas de los dígitos y el número. */
const CUENTA: Record<"degrade" | "blanco" | "negro", { tarjeta: CSSProperties; caja: string; digito: string }> = {
  degrade: { tarjeta: { background: "linear-gradient(135deg, #c81fe3, #7a5cf0 50%, #17a6f7)", color: "#fff" }, caja: "rgba(255,255,255,0.86)", digito: "#8a2fb0" },
  blanco: { tarjeta: { background: "#fff", color: "#1c1c1e" }, caja: "#eeeeee", digito: "#1c1c1e" },
  negro: { tarjeta: { background: "#000", color: "#fff" }, caja: "#f2f3f6", digito: "#1c1c1e" },
};

/** Los dígitos de la cuenta regresiva. En SVG: a este tamaño el navegador redondea los espacios y quedan desparejos. */
function Reloj({ grupos, caja, digito }: { grupos: { nombre: string; digitos: string }[]; caja: string; digito: string }) {
  // En centésimas de "em" de la tarjeta: cada caja mide 1,34 × 2,22.
  const ancho = 964, grupo = 281, salto = (ancho - grupo) / 2;
  return (
    <svg viewBox={`0 0 ${ancho} 312`} role="img" aria-label={grupos.map((g) => `${Number(g.digitos)} ${g.nombre}`).join(", ")} className="mt-[0.5em] block w-full overflow-visible">
      {grupos.map((g, i) => (
        <g key={g.nombre} transform={`translate(${i * salto} 0)`}>
          {i > 0 && [81, 141].map((y) => <circle key={y} cx={(grupo - salto) / 2} cy={y} r={9} fill="currentColor" />)}
          {g.digitos.split("").map((d, k) => (
            <g key={k} transform={`translate(${k * 147} 0)`}>
              <rect width={134} height={222} rx={20} fill={caja} />
              <text x={67} y={163} textAnchor="middle" fontSize={147} fill={digito} className={letra.className}>
                {d}
              </text>
            </g>
          ))}
          <text y={295} fontSize={52} fontWeight={600} fill="currentColor">
            {g.nombre}
          </text>
        </g>
      ))}
    </svg>
  );
}

export type StickerBrand = Pick<Brand, "name" | "color" | "logo_url" | "logo_bg">;

export function StickerBody({ s, fechaPieza, usuario, brand }: { s: Sticker; fechaPieza: string; usuario: string; brand: StickerBrand }) {
  switch (s.tipo) {
    case "reaccion":
      return (
        <span className="flex flex-col items-center gap-[0.35em] text-[0.6em]">
          <span className="relative grid h-[4.4em] w-[4.4em] place-items-center">
            <span className="absolute bottom-[4%] right-[2.5%] h-[45%] w-[45%] rounded-br-[0.35em] bg-[#e3e3e3]" />
            <span className="absolute inset-0 rounded-full bg-white" />
            <Emoji s={s} fallback="😍" className="relative text-[2.2em] leading-none" />
          </span>
          {s.texto && <span className="max-w-[9em] text-center text-[0.9em] font-semibold leading-tight text-white [text-shadow:0_0.05em_0.4em_rgba(0,0,0,0.55)]">{s.texto}</span>}
        </span>
      );
    case "link":
      return (
        <Pastilla
          s={s}
          fondo={AZUL}
          icono={<Link className={cn("h-[0.8em] w-[0.8em]", s.estilo !== "transparente" && "text-[#2f6bf2]")} strokeWidth={2.4} />}
          texto={s.texto || (s.url ? s.url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] : "Link")}
        />
      );
    case "mencion":
      return <Pastilla s={s} fondo={NARANJA} texto={`@${(s.texto || usuario).replace(/^@/, "")}`} />;
    case "ubicacion":
      return (
        <Pastilla
          s={s}
          fondo={VIOLETA}
          icono={<Pin className={cn("mr-[0.06em] h-[0.56em] w-auto", s.estilo !== "transparente" && "text-[#8f16a6]")} />}
          texto={s.texto || "Montevideo"}
        />
      );
    case "hashtag":
      return <Pastilla s={s} fondo={ROSA} texto={`#${(s.texto || "hashtag").replace(/^#/, "")}`} />;
    case "encuesta": {
      const opciones = s.opciones?.length ? s.opciones : ["Sí", "No"];
      return (
        <span className={cn(TARJETA, "gap-[0.36em] px-[0.68em] pb-[0.68em]", s.texto ? "pt-[0.95em]" : "pt-[0.68em]")}>
          {s.texto && <span className="mb-[0.5em] text-balance px-[0.2em] text-center text-[0.86em] font-semibold leading-[1.2]">{s.texto}</span>}
          {opciones.slice(0, 4).map((o, i) => (
            <span key={i} className="grid min-h-[1.95em] place-items-center rounded-[0.3em] bg-[#efefef] px-[0.6em] py-[0.3em] text-center">
              <span className="text-[0.76em] font-semibold leading-[1.15]">{o || `Opción ${i + 1}`}</span>
            </span>
          ))}
        </span>
      );
    }
    case "pregunta":
      return (
        <span className="block pt-[0.6em]">
          <span className={cn(TARJETA, "relative px-[0.68em] pb-[0.68em] pt-[1.6em]")}>
            {/* La foto de la cuenta, montada sobre el borde de arriba. */}
            <span className="absolute left-1/2 top-0 h-[1.8em] w-[1.8em] -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_0_0.1em_#fff]">
              <ClientMark brand={brand} className="h-full w-full rounded-full text-[0.7em]" pad="p-[16%]" />
            </span>
            <span className="text-balance text-center text-[0.86em] font-medium leading-[1.2]">{s.texto || "Hacenos una pregunta"}</span>
            <span className="mt-[0.75em] grid h-[2.07em] place-items-center rounded-[0.25em] bg-[#e0e0e0] text-[#777]">
              <span className="text-[0.66em]">Escribe algo...</span>
            </span>
          </span>
        </span>
      );
    case "cuenta": {
      const f = faltan(fechaPieza, s.fecha);
      const grupos = ([[f.d, "días"], [f.h, "horas"], [f.m, "minutos"]] as const).map(([n, nombre]) => ({ nombre, digitos: String(n).padStart(2, "0") }));
      const color = CUENTA[s.estilo === "degrade" || s.estilo === "negro" ? s.estilo : "blanco"];
      return (
        <span className={cn(TARJETA, "px-[1.18em] pb-[1.05em] pt-[1.15em]")} style={color.tarjeta}>
          <span className="flex items-center justify-between gap-[0.4em]">
            <span className={cn("min-w-0 text-[1.05em] uppercase leading-[1.1] tracking-[-0.01em]", letra.className)}>{s.texto || "Cuenta regresiva"}</span>
            <CircleChevronRight aria-hidden className="h-[1.2em] w-[1.2em] shrink-0" strokeWidth={2} />
          </span>
          <Reloj grupos={grupos} caja={color.caja} digito={color.digito} />
        </span>
      );
    }
    case "slider":
      return (
        <span className={cn(TARJETA, "gap-[0.75em] px-[1.05em] pb-[1.1em]", s.texto ? "pt-[1em]" : "pt-[1.1em]")}>
          {s.texto && <span className="text-balance text-center text-[0.86em] font-medium leading-[1.2]">{s.texto}</span>}
          {/* Antes de responder el emoji está al principio y la barra es gris. */}
          <span className="relative flex h-[1.5em] items-center">
            <span className="h-[0.34em] w-full rounded-full bg-[#e0e0e0]" />
            <Emoji s={s} fallback="😍" className="absolute left-0 text-[1.5em] leading-none" />
          </span>
        </span>
      );
  }
}

/**
 * La capa de stickers sobre una historia. Con `onChange`, se pueden arrastrar (y `selected`
 * marca el que se está editando); sin él, solo se muestran.
 */
export function StickerLayer({
  stickers,
  fechaPieza,
  usuario,
  brand,
  onChange,
  selected,
  onSelect,
}: {
  stickers: Sticker[];
  fechaPieza: string;
  usuario: string;
  /** La cuenta: su logo va en el sticker de preguntas. */
  brand: StickerBrand;
  onChange?: (next: Sticker[]) => void;
  selected?: string | null;
  onSelect?: (id: string | null) => void;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const start = (e: ReactPointerEvent, s: Sticker) => {
    if (!onChange || !layer.current) return;
    e.preventDefault();
    e.stopPropagation();
    onSelect?.(s.id);
    const r = layer.current.getBoundingClientRect();
    drag.current = { id: s.id, dx: e.clientX - (r.left + (s.x / 100) * r.width), dy: e.clientY - (r.top + (s.y / 100) * r.height) };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const move = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || !layer.current || !onChange) return;
    const r = layer.current.getBoundingClientRect();
    const x = Math.min(98, Math.max(2, ((e.clientX - d.dx - r.left) / r.width) * 100));
    const y = Math.min(98, Math.max(2, ((e.clientY - d.dy - r.top) / r.height) * 100));
    onChange(stickers.map((s) => (s.id === d.id ? { ...s, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 } : s)));
  };

  const end = () => {
    drag.current = null;
  };

  return (
    <div
      ref={layer}
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      // El tamaño de letra sigue al ancho de la pieza: los stickers escalan con el mockup.
      style={{ containerType: "inline-size" }}
    >
      {stickers.map((s) => (
        <div
          key={s.id}
          role={onChange ? "button" : undefined}
          aria-label={onChange ? `Sticker ${s.tipo}: arrastrá para moverlo` : undefined}
          onPointerDown={(e) => start(e, s)}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          className={cn(
            "absolute w-max select-none leading-none",
            onChange && "pointer-events-auto",
            onChange && "cursor-grab touch-none active:cursor-grabbing",
            onChange && selected === s.id && "outline outline-2 outline-offset-4 outline-primary [border-radius:0.6em]"
          )}
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            // La escala va en la letra y no en el transform: así el texto y los bordes salen nítidos.
            fontSize: `calc(clamp(8px, 5.6cqw, 36px) * ${s.escala})`,
            transform: `translate(-50%, -50%) rotate(${s.rotacion ?? 0}deg)`,
          }}
        >
          <StickerBody s={s} fechaPieza={fechaPieza} usuario={usuario} brand={brand} />
        </div>
      ))}
    </div>
  );
}

/**
 * Un sticker nuevo en el medio de la pieza, con textos de ejemplo. Entra con el tamaño que tiene
 * en Instagram al agregarlo (las tarjetas, el 65 % del ancho de la historia).
 */
export function stickerNuevo(tipo: Sticker["tipo"]): Sticker {
  const base = { id: crypto.randomUUID(), tipo, x: 50, y: 62, escala: 1.4 };
  const tarjeta = { ...base, escala: 1.6 };
  switch (tipo) {
    case "link":
      return { ...base, texto: "Comprá acá", url: "" };
    case "encuesta":
      return { ...tarjeta, texto: "¿Vos qué preferís?", opciones: ["Sí", "No"] };
    case "pregunta":
      return { ...tarjeta, texto: "Hacenos una pregunta" };
    case "cuenta":
      return { ...tarjeta, texto: "Cuenta regresiva", fecha: "", estilo: "degrade" };
    case "slider":
      return { ...tarjeta, texto: "¿Cuánto te gusta?", emoji: "😍", emojiId: "1f60d" };
    case "reaccion":
      return { ...base, texto: "", emoji: "😍", emojiId: "1f60d" };
    default:
      return { ...base, texto: "" };
  }
}

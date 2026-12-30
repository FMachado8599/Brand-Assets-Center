import {
  Bookmark, Check, Copy, Download, Eraser, Hash, Heart, Link2, MessageCircle, Music2, Play, Search, Send, SkipForward, Smile,
  type LucideIcon,
} from "lucide-react";
import { MODULES } from "@/lib/modules";
import { cn } from "@/lib/utils";
import { Aviso, LogoPomelo, Pieza } from "./Pieza";

/**
 * Las pantallas de la app en chico, para la portada: dibujadas en código (no son capturas), con la misma barra y los
 * mismos nombres. Todo se mide en em y 1em es 1/40 del ancho de la ventana, así que escalan enteras.
 * Son decorativas: quien las muestra pone el nombre y la frase para los lectores de pantalla.
 */

export type VentanaId =
  | "status" | "correo" | "calendario" | "presentaciones" | "clientes" | "redaccion" | "tarjetas" | "ads" | "gif"
  | "descargas" | "conversor" | "retoque" | "emojis" | "gifs" | "iconos" | "rest" | "spotify";

const Foto = ({ n }: { n: 1 | 2 | 3 | 4 }) => <i className={cn("m-foto", `m-foto-${n}`)}>{["", "L", "T", "M", "J"][n]}</i>;

export const TareaMini = ({ titulo, quien, cuando, etapa }: { titulo: string; quien: 1 | 2 | 3 | 4; cuando: string; etapa: "a" | "b" | "c" }) => (
  <div className={cn("m-tarea", `m-tarea-${etapa}`)}>
    <b>{titulo}</b>
    <span>
      <Foto n={quien} /> <em>{cuando}</em>
    </span>
  </div>
);

const Status = () => (
  <div className="m-columnas">
    {(
      [
        ["Para hacer", "a", [["Historias de enero", 3, "vie 8"], ["Etiqueta de litro", 4, "lun 11"]]],
        ["En curso", "b", [["Reel de verano", 1, "hoy"], ["Banners del lanzamiento", 2, "mañana"]]],
        ["Validación", "c", [["Aviso de vía pública", 1, "mié 6"]]],
      ] as const
    ).map(([nombre, etapa, tareas]) => (
      <div key={nombre} className="m-columna">
        <p>{nombre}</p>
        {tareas.map(([titulo, quien, cuando]) => (
          <TareaMini key={titulo} titulo={titulo} quien={quien} cuando={cuando} etapa={etapa} />
        ))}
      </div>
    ))}
  </div>
);

const Clientes = () => (
  <div className="m-ficha">
    <div className="m-ficha-logo">
      <LogoPomelo />
      <b>pomelo</b>
    </div>
    <div className="m-ficha-lado">
      <div className="m-colores">
        {["#ff5b45", "#ffc4b5", "#ffe6dc", "#1d5b45"].map((c) => (
          <i key={c} style={{ background: c }}>
            {c}
          </i>
        ))}
      </div>
      <div className="m-letra">
        <b>Aa</b>
        <span>
          Mona Sans
          <br />
          Expanded Black
        </span>
      </div>
    </div>
  </div>
);

/** Los cuatro frames del banner: el pomelo entra rodando y al final aparece el nombre. */
const FRAMES = [
  { x: 10, y: 215, r: 80 },
  { x: 120, y: 200, r: 105 },
  { x: 215, y: 185, r: 128 },
  { x: 290, y: 165, r: 140 },
];
export const Frame = ({ n }: { n: number }) => (
  <Pieza w={400} h={240} {...FRAMES[n]} giro={n * 38} nombre={n > 1 ? { x: 24, y: 66, t: 58 } : undefined} />
);
/** El banner terminado, con el pomelo girando. */
export const Banner = () => (
  <Pieza w={600} h={240} x={430} y={152} r={136} nombre={{ x: 30, y: 92, t: 88 }} bajada={{ x: 34, y: 130, t: 25 }} />
);

const Gif = () => (
  <div className="m-gif">
    <div className="m-gif-grande">
      <Banner />
      <span className="m-chapa">300 × 250 · 0:03</span>
    </div>
    <div className="m-tira">
      {[0, 1, 2, 3].map((n) => (
        <Frame key={n} n={n} />
      ))}
    </div>
  </div>
);

const Retoque = () => (
  <div className="m-retoque">
    <div className="m-cuadros">
      <Pieza w={600} h={350} x={300} y={178} r={150} recorte />
    </div>
    <div className="m-retoque-foto">
      <Pieza w={600} h={350} x={300} y={178} r={150} fondo="#f29a86">
        <path d="M0 262H600V350H0Z" fill="#d97c69" />
      </Pieza>
    </div>
    <i className="m-corte">
      <Eraser />
    </i>
    <span className="m-chapa">PNG sin fondo</span>
  </div>
);

export const InterfazReel = () => (
  <>
    <div className="m-reel-lado">
      <Heart />
      <MessageCircle />
      <Send />
      <Bookmark />
    </div>
    <div className="m-reel-pie">
      <b>pomelo.uy</b>
      <span>Agua con ganas. Desde enero, en todos lados</span>
    </div>
  </>
);

const Ads = () => (
  <div className="m-ads">
    <div className="m-reel">
      <Pieza w={225} h={400} x={112} y={232} r={92} nombre={{ x: 17, y: 66, t: 38 }} />
      <InterfazReel />
      <i className="m-zona" />
    </div>
    <div className="m-ads-lado">
      <p className="m-ok">
        <Check /> Nada queda tapado
      </p>
      {["Feed", "Reels", "Historias"].map((n) => (
        <p key={n} className={cn("m-opcion", n === "Reels" && "m-opcion-si")}>
          {n}
        </p>
      ))}
    </div>
  </div>
);

const Presentaciones = () => (
  <div className="m-plani">
    <Aviso className="m-plani-pieza" />
    <div className="m-plani-lado">
      <b>Aviso de vía pública</b>
      <div className="m-comentario">
        <Foto n={4} />
        <span>¡Ahora sí! Me encanta cómo quedó.</span>
      </div>
      <div className="m-botones">
        <span className="m-boton m-boton-si">
          <Check /> Aprobada
        </span>
        <span className="m-boton">Pedir cambios</span>
      </div>
    </div>
  </div>
);

const EVENTOS: Record<number, [string, string]> = { 4: ["Entrega", "v"], 8: ["Reunión", "a"], 9: ["Reunión", "a"], 13: ["Cumple de Lu", "c"], 16: ["Entrega", "v"], 18: ["Feriado", "f"] };
const Calendario = () => (
  <div className="m-calendario">
    {Array.from({ length: 21 }, (_, i) => (
      <div key={i} className={cn(i % 7 > 4 && "m-finde", i === 9 && "m-hoy")}>
        <em>{i + 4}</em>
        {EVENTOS[i] && <span className={`m-evento-${EVENTOS[i][1]}`}>{EVENTOS[i][0]}</span>}
      </div>
    ))}
  </div>
);

const Redaccion = () => (
  <div className="m-texto">
    <b>Reel de verano</b>
    <p>
      Se terminó el agua <mark>aburrida</mark>. Pomelo, sin azúcar y con ganas 🍊
    </p>
    <p className="m-hashtags">#Pomelo #AguaConGanas #Verano</p>
    <div className="m-barra-texto">
      <i>B</i>
      <i className="italic">I</i>
      <Smile />
      <Hash />
      <span>
        <Copy /> Copiar
      </span>
    </div>
  </div>
);

const Correo = () => (
  <ul className="m-lista">
    {(
      [
        [4, "Juana, de Pomelo", "Va el brief del lanzamiento", "10:24", true],
        [1, "Lucas", "Te paso los banners en alta", "9:51", true],
        [3, "Mica", "Reunión del jueves", "ayer", false],
        [2, "Tomás", "Fotos de la producción", "ayer", false],
      ] as const
    ).map(([n, quien, asunto, hora, nuevo]) => (
      <li key={quien} className={cn(nuevo && "m-nuevo")}>
        <Foto n={n} />
        <span>
          <b>{quien}</b>
          {asunto}
        </span>
        <em>{hora}</em>
      </li>
    ))}
  </ul>
);

const Tarjetas = () => (
  <div className="m-tarjetas">
    <p className="m-tarjeta-1">
      <b>Agua con ganas</b>
    </p>
    <p className="m-tarjeta-2">
      <b>Desde enero</b>
    </p>
    <p className="m-tarjeta-3">
      <b>¡Probala!</b>
    </p>
  </div>
);

const Descargas = () => (
  <div className="m-descargas">
    <p className="m-link">
      <Link2 /> instagram.com/reel/DGx7…
      <span>
        <Download /> Bajar
      </span>
    </p>
    <div>
      {[0, 60, 130].map((g, i) => (
        <span key={g} className="m-bajada">
          <Pieza w={200} h={230} x={[100, 150, 40][i]} y={[130, 190, 90][i]} r={[78, 130, 110][i]} giro={g} fondo={["#ffc4b5", "#bfeedd", "#ff8f7c"][i]} />
          <i>{i === 0 ? <Play /> : <Check />}</i>
        </span>
      ))}
    </div>
  </div>
);

const Conversor = () => (
  <ul className="m-convertir">
    {[
      ["Fotos de la producción", "HEIC", "JPG", 100],
      ["Reel de verano", "MOV", "MP4", 72],
      ["Etiqueta de litro", "PDF", "PNG", 40],
    ].map(([nombre, de, a, p]) => (
      <li key={nombre}>
        <b>{nombre}</b>
        <span>
          <i>{de}</i> a <i className="m-a">{a}</i>
        </span>
        <u style={{ "--p": `${p}%` } as React.CSSProperties} />
      </li>
    ))}
  </ul>
);

const Emojis = () => (
  <div className="m-grilla m-grilla-emojis">
    {["😀", "🔥", "🍊", "✨", "💚", "🎉", "👀", "🙌", "🌊", "🧊", "🥤", "🌞", "💬", "🚀", "🍀", "🎧", "📌", "🫶"].map((e) => (
      <span key={e}>{e}</span>
    ))}
  </div>
);

/** Alto, radio y fondo de cada GIF, por columna. */
const GIFS = [
  [[150, 62, "#3ddc97"], [210, 120, "#ffc4b5"]],
  [[210, 84, "#ffe6dc"], [150, 50, "#1d5b45"]],
  [[130, 110, "#2bb3a3"], [230, 74, "#9af0c9"]],
] as const;
const Gifs = () => (
  <div className="m-gifs">
    {GIFS.map((columna, i) => (
      <div key={i}>
        {columna.map(([h, radio, fondo]) => (
          <Pieza key={fondo} w={200} h={h} x={100} y={h / 2} r={radio} fondo={fondo} />
        ))}
      </div>
    ))}
  </div>
);

const Iconos = () => (
  <div className="m-iconos">
    <p className="m-link">
      <Search /> Buscar íconos
    </p>
    <div className="m-grilla">
      {([Heart, Music2, Send, Bookmark, Smile, Hash, Play, Link2, Download, MessageCircle, Eraser, Copy] as LucideIcon[]).map((I, i) => (
        <span key={i}>
          <I />
        </span>
      ))}
    </div>
  </div>
);

/** El dino en píxeles: cada fila es una cadena, # es un píxel. */
const DINO = ["....#####", "....#.###", "....#####", "....###..", "#..#####.", "########.", ".######..", "..####...", "..#..#...", "..#..##.."];
const Rest = () => (
  <div className="m-rest">
    <svg viewBox="0 0 60 26" aria-hidden>
      <g className="m-dino">
        {DINO.flatMap((fila, y) => [...fila].map((c, x) => (c === "#" ? <rect key={`${x}-${y}`} x={8 + x} y={11 + y} width={1.03} height={1.03} /> : null)))}
      </g>
      <path className="m-cactus" d="M38 21v-7h2v7zM36 15h1v3h1v1h-2zM41 14h1v3h-2v-1h1zM51 21v-5h1.5v5zM49.5 17h1v2h-1z" />
      <path d="M0 21h60" stroke="currentColor" strokeWidth={0.4} />
    </svg>
    <p>
      <b>1.</b> Lucas <em>1.240</em>
      <b>2.</b> Mica <em>1.185</em>
    </p>
  </div>
);

const Spotify = () => (
  <div className="m-musica">
    <div className="m-tapa-disco">
      <Pieza w={200} h={200} x={100} y={100} r={74} fondo="#1d5b45" />
    </div>
    <div>
      <b>Jugo de tarde</b>
      <span>Los Cítricos</span>
      <u />
      <p>
        <SkipForward /> Sigue lo que eligió Mica
      </p>
    </div>
  </div>
);

/** Qué es cada una, en pocas palabras: la frase va en la barra de la ventana. */
export const VENTANAS: Record<VentanaId, { frase: string; Pantalla: () => React.ReactElement }> = {
  status: { frase: "Quién hace qué, de un vistazo", Pantalla: Status },
  correo: { frase: "El mail del trabajo, acá mismo", Pantalla: Correo },
  calendario: { frase: "Entregas, reuniones y cumpleaños", Pantalla: Calendario },
  presentaciones: { frase: "El cliente mira, comenta y aprueba", Pantalla: Presentaciones },
  clientes: { frase: "La marca entera, siempre a mano", Pantalla: Clientes },
  redaccion: { frase: "El copy, con emojis y hashtags", Pantalla: Redaccion },
  tarjetas: { frase: "Textos con tipografía, para pegar", Pantalla: Tarjetas },
  ads: { frase: "Tu anuncio, con lo que Instagram tapa", Pantalla: Ads },
  gif: { frase: "De los frames al banner animado", Pantalla: Gif },
  descargas: { frase: "Pegás el link y bajás el video", Pantalla: Descargas },
  conversor: { frase: "Cada archivo, al formato que va", Pantalla: Conversor },
  retoque: { frase: "Chau fondo, en un click", Pantalla: Retoque },
  emojis: { frase: "Los de Apple, en PNG", Pantalla: Emojis },
  gifs: { frase: "Para bajar o pegar", Pantalla: Gifs },
  iconos: { frase: "En SVG y en PNG", Pantalla: Iconos },
  rest: { frase: "Juegos cortos, con ranking", Pantalla: Rest },
  spotify: { frase: "La música que pone el equipo", Pantalla: Spotify },
};

const modulo = (id: VentanaId) => MODULES.find((m) => m.id === id)!;

/** El marco de vidrio de una ventana: la barra con la herramienta y la hoja con lo de adentro. */
export function Marco({ id, className, frase = true, children }: { id: VentanaId; className?: string; frase?: boolean; children?: React.ReactNode }) {
  const m = modulo(id);
  return (
    <div className={cn("ventana", className)} aria-hidden>
      <div className="ventana-marco">
        <div className="ventana-barra">
          <span className="ventana-pastilla">
            <i>
              <m.icon />
            </i>
            {m.label}
          </span>
          {frase && <span className="ventana-frase">{VENTANAS[id].frase}</span>}
        </div>
        <div className="ventana-hoja">{children}</div>
      </div>
    </div>
  );
}

export function Ventana({ id, className }: { id: VentanaId; className?: string }) {
  const { Pantalla } = VENTANAS[id];
  return (
    <Marco id={id} className={className}>
      <Pantalla />
    </Marco>
  );
}

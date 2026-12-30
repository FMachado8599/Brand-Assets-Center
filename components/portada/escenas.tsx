import { Bookmark, Check, FileText, Heart, MessageCircle, Send } from "lucide-react";
import type { CSSProperties, ReactElement, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Aviso, LogoPomelo, Pieza } from "./Pieza";
import { Banner, Frame, Marco, TareaMini, type VentanaId } from "./ventanas";

/**
 * Las escenas del hilo: en cada una, lo que anda suelto (mensajes, archivos, frames) vuela a su lugar y se arma una
 * pantalla de la app. Todo depende de una sola variable, --k (0: desordenado, 1: en su lugar), que mueve Hilo.tsx con
 * el scroll. Las medidas van en em, como en las ventanas: 40 × 27.
 */

type SueltoProps = {
  /** Dónde termina, adentro de la ventana. */
  x: number;
  y: number;
  w: number;
  h?: number;
  /** De dónde viene: cuánto está corrido, girado y agrandado cuando anda suelto. */
  dx: number;
  dy: number;
  r?: number;
  z?: number;
  /** Cuánto tarda en salir (0 a 0.4): así no se mueven todos a la vez. */
  d?: number;
  /** Lo que se ve mientras anda suelto. Si falta, es lo mismo en los dos momentos. */
  antes?: ReactNode;
  children?: ReactNode;
  className?: string;
};

function Suelto({ x, y, w, h, dx, dy, r = 0, z = 0, d = 0, antes, children, className }: SueltoProps) {
  return (
    <div
      className={cn("suelto", antes && "suelto-cambia", className)}
      style={{ left: `${x}em`, top: `${y}em`, width: `${w}em`, height: h ? `${h}em` : undefined, "--dx": `${dx}em`, "--dy": `${dy}em`, "--r": `${r}deg`, "--z": z, "--d": d } as CSSProperties}
    >
      {antes && <div className="suelto-antes">{antes}</div>}
      <div className="suelto-despues">{children}</div>
    </div>
  );
}

const Globo = ({ children, mio = false }: { children: ReactNode; mio?: boolean }) => <span className={cn("globo", mio && "globo-mio")}>{children}</span>;
const Archivo = ({ children }: { children: ReactNode }) => (
  <span className="archivo">
    <FileText /> {children}
  </span>
);

const Escenario = ({ id, fondo, children }: { id: VentanaId; fondo: ReactNode; children: ReactNode }) => (
  <div className="escena">
    <Marco id={id} className="escena-ventana" frase={false}>
      {fondo}
    </Marco>
    <div className="sueltos" aria-hidden>
      <div>{children}</div>
    </div>
  </div>
);

const Pedido = () => (
  <Escenario
    id="status"
    fondo={
      <div className="m-columnas">
        {["Para hacer", "En curso", "Validación"].map((n) => (
          <div key={n} className="m-columna">
            <p>{n}</p>
          </div>
        ))}
      </div>
    }
  >
    <Suelto x={2.4} y={7.6} w={10.2} dx={-13} dy={-3} r={-9} antes={<Globo>¿Quién lo tiene?</Globo>}>
      <TareaMini titulo="Historias de enero" quien={3} cuando="vie 8" etapa="a" />
    </Suelto>
    <Suelto x={2.4} y={14.9} w={10.2} dx={-5} dy={8} r={7} d={0.14} antes={<Globo mio>¿Esto ya salió?</Globo>}>
      <TareaMini titulo="Etiqueta de litro" quien={4} cuando="lun 11" etapa="a" />
    </Suelto>
    <Suelto x={14.9} y={7.6} w={10.2} dx={3} dy={-9} r={5} d={0.06} antes={<Globo mio>¿Para cuándo era?</Globo>}>
      <TareaMini titulo="Reel de verano" quien={1} cuando="hoy" etapa="b" />
    </Suelto>
    <Suelto x={14.9} y={14.9} w={10.2} dx={5} dy={3} r={-6} d={0.22} antes={<Globo>Te lo pasé por mail</Globo>}>
      <TareaMini titulo="Banners del lanzamiento" quien={2} cuando="mañana" etapa="b" />
    </Suelto>
    <Suelto x={27.3} y={7.6} w={10.2} dx={6} dy={7} r={12} d={0.3} antes={<Globo>Urgente!!!</Globo>}>
      <TareaMini titulo="Aviso de vía pública" quien={1} cuando="mié 6" etapa="c" />
    </Suelto>
  </Escenario>
);

const Marca = () => (
  <Escenario id="clientes" fondo={null}>
    <Suelto x={1.7} y={4.8} w={18.6} h={20.5} dx={-14} dy={-6} r={-8} antes={<Archivo>logo_final.png</Archivo>}>
      <div className="m-ficha-logo">
        <LogoPomelo />
        <b>pomelo</b>
      </div>
    </Suelto>
    <Suelto x={21.2} y={4.8} w={17.1} h={9.8} dx={2} dy={-8} r={6} d={0.12} antes={<Archivo>colores??.txt</Archivo>}>
      <div className="m-colores">
        {["#ff5b45", "#ffc4b5", "#ffe6dc", "#1d5b45"].map((c) => (
          <i key={c} style={{ background: c }}>
            {c}
          </i>
        ))}
      </div>
    </Suelto>
    <Suelto x={21.2} y={15.5} w={17.1} h={9.8} dx={8} dy={5} r={-7} d={0.24} antes={<Archivo>fuentes (2).zip</Archivo>}>
      <div className="m-letra">
        <b>Aa</b>
        <span>
          Mona Sans
          <br />
          Expanded Black
        </span>
      </div>
    </Suelto>
    <Suelto x={6} y={10} w={10} h={5} dx={-9} dy={12} r={11} d={0.05} antes={<Archivo>logo_OK_este.ai</Archivo>} />
    <Suelto x={6} y={10} w={10} h={5} dx={12} dy={9} r={-4} d={0.18} antes={<Archivo>logo (3).jpg</Archivo>} />
  </Escenario>
);

const PiezaGif = () => (
  <Escenario
    id="gif"
    fondo={
      <div className="m-gif tarde">
        <div className="m-gif-grande">
          <Banner />
        </div>
      </div>
    }
  >
    {[0, 1, 2, 3].map((n) => (
      <Suelto key={n} x={1.7 + n * 9.31} y={20.1} w={8.62} h={5.2} dx={[-11, 0, 4, 8][n]} dy={[-9, -15, -6, -14][n]} r={[-14, 8, -7, 13][n]} z={0.95} d={n * 0.09}>
        <span className="frame">
          <Frame n={n} />
          <i>frame_{n + 1}.png</i>
        </span>
      </Suelto>
    ))}
  </Escenario>
);

const Prueba = () => (
  <Escenario
    id="ads"
    fondo={
      <div className="prueba">
        <div className="m-reel">
          <Pieza w={225} h={326} x={112} y={200} r={88}>
            <text x={17} y={62} fontSize={38} className="pieza-nombre prueba-nombre">
              pomelo
            </text>
          </Pieza>
          <i className="m-zona tarde" />
        </div>
        <div className="m-ads-lado tarde">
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
    }
  >
    {[Heart, MessageCircle, Send, Bookmark].map((I, n) => (
      <Suelto key={n} x={17.05} y={16.05 + n * 2.5} w={1.55} h={1.55} dx={[-16, 14, -9, 19][n]} dy={[-9, -11, 5, -1][n]} r={[-24, 18, 12, -16][n]} z={3.4} d={n * 0.07}>
        <I className="icono-ig" />
      </Suelto>
    ))}
    <Suelto x={5.7} y={23.2} w={10.6} dx={13} dy={2.4} r={5} z={0.9} d={0.2}>
      <span className="pie-ig">
        <b>pomelo.uy</b> Agua con ganas
      </span>
    </Suelto>
  </Escenario>
);

const VERSIONES = [
  ["final.pdf", -16, -4, -11],
  ["final_v2.pdf", 4, -10, 7],
  ["final_final.pdf", 21, -5, 9],
  ["final_final_v7.pdf", 17, 8, -6],
  ["ahora_sí_final.pdf", -10, 9, 8],
] as const;
const Cliente = () => (
  <Escenario
    id="presentaciones"
    fondo={
      <div className="m-plani">
        <Aviso className="m-plani-pieza tarde" />
        <div className="m-plani-lado">
          <b className="block">Aviso de vía pública</b>
          <div className="m-comentario tarde">
            <i className="m-foto m-foto-4">J</i>
            <span>¡Ahora sí! Me encanta cómo quedó.</span>
          </div>
          <div className="m-botones">
            <span className="m-boton m-boton-si aprobada">
              <Check /> Aprobada
            </span>
          </div>
        </div>
      </div>
    }
  >
    {VERSIONES.map(([nombre, dx, dy, r], n) => (
      <Suelto key={nombre} x={4.5} y={12} w={10} h={5} dx={dx} dy={dy} r={r} d={n * 0.07} antes={<Archivo>{nombre}</Archivo>} />
    ))}
  </Escenario>
);

export const ESCENAS: { id: string; titulo: string; texto: string; Escena: () => ReactElement }[] = [
  { id: "pedido", titulo: "Todos saben quién hace qué.", texto: "Cada tarea con su persona, su fecha y su etapa. Sin salir a preguntar.", Escena: Pedido },
  { id: "marca", titulo: "El logo bueno es uno solo.", texto: "Cada cliente con sus logos, sus colores y sus tipografías, siempre a mano.", Escena: Marca },
  { id: "pieza", titulo: "Los frames se arman solos.", texto: "Los subís todos juntos y sale el banner animado.", Escena: PiezaGif },
  { id: "prueba", titulo: "Nada le tapa el logo.", texto: "Ves la pieza en feed, Reels e historias, con todo lo que Instagram le pone arriba.", Escena: Prueba },
  { id: "cliente", titulo: "Un link, y está aprobada.", texto: "El cliente la abre desde el celular, comenta y aprueba. Sin crear una cuenta.", Escena: Cliente },
];

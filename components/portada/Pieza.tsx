/**
 * La pieza de ejemplo de la portada: un aviso de Pomelo, una marca inventada. Es la misma en todas las pantallas (la
 * tarea, la ficha, los frames, el Reel, la presentación): se la ve pasar por la app. Todo en vectores.
 */

const GAJOS = 10;

/** Un gajo: una cuña entre dos radios, con las puntas redondeadas por el trazo. */
function gajo(i: number, r: number) {
  const paso = (Math.PI * 2) / GAJOS;
  const [a, b] = [i * paso + 0.12, (i + 1) * paso - 0.12];
  const p = (ang: number, radio: number) => `${(Math.cos(ang) * radio).toFixed(2)} ${(Math.sin(ang) * radio).toFixed(2)}`;
  const medio = (a + b) / 2;
  return `M${p(medio, r * 0.17)}L${p(a, r * 0.76)}Q${p(medio, r * 0.88)} ${p(b, r * 0.76)}Z`;
}
const D_GAJOS = Array.from({ length: GAJOS }, (_, i) => gajo(i, 100)).join("");

/** El pomelo cortado al medio, de radio 100 y centrado en 0. Es también el logo de la marca. */
export function Rodaja({ transform, plana = false }: { transform?: string; plana?: boolean }) {
  return (
    <g transform={transform}>
      <circle r={100} fill={plana ? "#ff5b45" : "#ff7a5e"} />
      <circle r={91} fill="#ffe6dc" />
      <path d={D_GAJOS} fill="#ff5b45" stroke="#ff5b45" strokeWidth={5} strokeLinejoin="round" />
      {!plana && <path d="M-62 -52A81 81 0 0 1 -8 -80" fill="none" stroke="#fff" strokeOpacity={0.75} strokeWidth={7} strokeLinecap="round" />}
    </g>
  );
}

export function LogoPomelo({ className }: { className?: string }) {
  return (
    <svg viewBox="-104 -104 208 208" className={className} aria-hidden>
      <Rodaja plana />
    </svg>
  );
}

type Props = {
  w: number;
  h: number;
  /** Centro y radio del pomelo. */
  x: number;
  y: number;
  r: number;
  giro?: number;
  nombre?: { x: number; y: number; t: number; ancla?: "start" | "middle" | "end" };
  bajada?: { x: number; y: number; t: number; ancla?: "start" | "middle" | "end"; texto?: string };
  /** Sin fondo: se ve lo que haya atrás. */
  recorte?: boolean;
  fondo?: string;
  className?: string;
  children?: React.ReactNode;
};

export function Pieza({ w, h, x, y, r, giro = 0, nombre, bajada, recorte = false, fondo = "#ffc4b5", className, children }: Props) {
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} preserveAspectRatio="xMidYMid slice" aria-hidden>
      {!recorte && <rect width={w} height={h} fill={fondo} />}
      <g transform={`translate(${x} ${y})`}>
        <g className="pieza-gira">
          <Rodaja transform={`rotate(${giro}) scale(${r / 100})`} />
        </g>
      </g>
      {nombre && (
        <text x={nombre.x} y={nombre.y} fontSize={nombre.t} textAnchor={nombre.ancla ?? "start"} className="pieza-nombre">
          pomelo
        </text>
      )}
      {bajada && (
        <text x={bajada.x} y={bajada.y} fontSize={bajada.t} textAnchor={bajada.ancla ?? "start"} className="pieza-bajada">
          {bajada.texto ?? "Agua con ganas."}
        </text>
      )}
      {children}
    </svg>
  );
}

/** El aviso en vertical (4:5), el que se repite en la tarea, la presentación y las historias. */
export const Aviso = ({ className, giro, recorte }: { className?: string; giro?: number; recorte?: boolean }) => (
  <Pieza w={400} h={500} x={212} y={348} r={204} giro={giro} recorte={recorte} nombre={{ x: 28, y: 88, t: 82 }} bajada={{ x: 32, y: 124, t: 24 }} className={className} />
);

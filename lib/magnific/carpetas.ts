import { MESES } from "@/lib/plani/config";

/** Una carpeta de Magnific con el camino desde su proyecto ("HUB / Persona / MARCA / Enero"). En los proyectos, `madre` es null. */
export type CarpetaMagnific = { id: string; ruta: string[]; madre: string | null };

type Item = { reference: string; name: string; parent?: { id?: string | null } | null };

/** Arma los caminos de las carpetas de un proyecto (Magnific las da sueltas, cada una con su madre). */
export function rutas(proyecto: Item, carpetas: Item[]): CarpetaMagnific[] {
  const porId = new Map(carpetas.map((c) => [c.reference, c]));
  const camino = (c: Item): string[] => {
    const out = [c.name];
    let madre = c.parent?.id;
    for (let i = 0; madre && madre !== proyecto.reference && i < 12; i++) {
      const m = porId.get(madre);
      if (!m) break;
      out.unshift(m.name);
      madre = m.parent?.id;
    }
    return [proyecto.name, ...out];
  };
  return [{ id: proyecto.reference, ruta: [proyecto.name], madre: null }, ...carpetas.map((c) => ({ id: c.reference, ruta: camino(c), madre: c.parent?.id ?? proyecto.reference }))];
}

/** La carpeta y las que la contienen, desde el proyecto. */
export function caminoDe(carpetas: CarpetaMagnific[], id: string | null): CarpetaMagnific[] {
  const porId = new Map(carpetas.map((c) => [c.id, c]));
  const camino: CarpetaMagnific[] = [];
  for (let c = porId.get(id ?? ""); c && !camino.includes(c); c = porId.get(c.madre ?? "")) camino.unshift(c);
  return camino;
}

const limpio = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const MESES_LIMPIOS = MESES.map(limpio);

const esMes = (p: string) => MESES_LIMPIOS.findIndex((m) => p === m || p.endsWith(` ${m}`));
const esAnio = (p: string) => /^20\d\d$/.test(p);

/**
 * La carpeta donde conviene crear el Space, para proponerla (la persona la puede cambiar). Si la marca ya tiene una
 * elegida (`deMarca`), se busca adentro de esa; si no, entre las que se llaman como la marca. Cada una las ordena
 * distinto (MARCA / Plani, MARCA / PLANIS / Enero, MARCA / 2027 / Enero): suman el mes, el año y el tipo de trabajo
 * (`palabras`: cómo se lo nombra), y quedan afuera las de otro mes, otro año u otra cosa.
 */
export function sugerirCarpeta(
  carpetas: CarpetaMagnific[],
  o: { marca: string; anio: number; mes: number; palabras: string[]; deMarca: string | null; otrosTipos: string[] }
): string | null {
  const buscada = limpio(o.marca);
  const delTipo = o.palabras.map(limpio).filter(Boolean);
  const deTodos = [...delTipo, ...o.otrosTipos.map(limpio).filter(Boolean)];
  const esMarca = (p: string) => Boolean(buscada) && (p === buscada || (p.length > 3 && (` ${buscada} `.includes(` ${p} `) || ` ${p} `.includes(` ${buscada} `))));

  // La de la marca se guarda tal cual se eligió: si era la de un mes o la de un tipo de trabajo, vale la de más arriba.
  const camino = caminoDe(carpetas, o.deMarca);
  while (camino.length > 1) {
    const p = limpio(camino[camino.length - 1].ruta.slice(-1)[0]);
    if (esMes(p) < 0 && !esAnio(p) && !deTodos.some((t) => p.startsWith(t))) break;
    camino.pop();
  }
  const base = camino.pop();

  let mejor: { id: string; puntos: number } | null = null;
  for (const c of carpetas) {
    const partes = c.ruta.map(limpio);
    // Desde qué parte del camino se puntúa: lo que sigue a la carpeta de la marca.
    const desde = base ? (caminoDe(carpetas, c.id).includes(base) ? base.ruta.length : 0) : partes.findIndex(esMarca) + 1;
    if (!desde) continue;
    let puntos = 1;
    for (const p of partes.slice(desde)) {
      const mes = esMes(p);
      if (mes >= 0) puntos += mes === o.mes - 1 ? 4 : -100;
      else if (esAnio(p)) puntos += Number(p) === o.anio ? 2 : -100;
      else if (esMarca(p)) puntos += 3;
      else puntos += delTipo.some((t) => p.startsWith(t)) ? 1 : -100;
    }
    if (puntos > 0 && (!mejor || puntos > mejor.puntos)) mejor = { id: c.id, puntos };
  }
  return mejor?.id ?? null;
}

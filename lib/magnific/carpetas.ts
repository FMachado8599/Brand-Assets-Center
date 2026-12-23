import { MESES } from "@/lib/plani/config";

/** Una carpeta de Magnific con el camino desde su proyecto ("HUB / Persona / MARCA / Enero"). */
export type CarpetaMagnific = { id: string; ruta: string[] };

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
  return [{ id: proyecto.reference, ruta: [proyecto.name] }, ...carpetas.map((c) => ({ id: c.reference, ruta: camino(c) }))];
}

const limpio = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const MESES_LIMPIOS = MESES.map(limpio);

/**
 * La carpeta que parece ser la de esa marca y ese mes, para proponerla (la persona elige igual). Cada marca las
 * ordena distinto (MARCA / Plani, MARCA / PLANIS / Enero, MARCA / 2027 / Enero): suman el mes, el año y "plani",
 * y quedan afuera las de otro mes u otro año.
 */
export function sugerirCarpeta(carpetas: CarpetaMagnific[], marca: string, anio: number, mes: number): string | null {
  const buscada = limpio(marca);
  if (!buscada) return null;
  let mejor: { id: string; puntos: number } | null = null;
  for (const c of carpetas) {
    const partes = c.ruta.map(limpio);
    const i = partes.findIndex((p) => p === buscada || (p.length > 3 && (` ${buscada} `.includes(` ${p} `) || ` ${p} `.includes(` ${buscada} `))));
    if (i < 0) continue;
    let puntos = 1;
    for (const p of partes.slice(i + 1)) {
      const suMes = MESES_LIMPIOS.findIndex((m) => p === m || p.endsWith(` ${m}`));
      if (suMes >= 0) puntos += suMes === mes - 1 ? 4 : -100;
      else if (/^20\d\d$/.test(p)) puntos += Number(p) === anio ? 2 : -100;
      else puntos += p.startsWith("plani") ? 1 : -100;
    }
    if (puntos > 0 && (!mejor || puntos > mejor.puntos)) mejor = { id: c.id, puntos };
  }
  return mejor?.id ?? null;
}

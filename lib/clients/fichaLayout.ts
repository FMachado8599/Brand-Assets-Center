/**
 * Cómo se acomoda la ficha de un cliente: filas de secciones, cada una con su ancho en columnas
 * (de 12). Es de cada persona, no del cliente: un redactor pone la voz de marca arriba, un
 * diseñador los colores. Se guarda en sus preferencias (useStoredState), así que pesa lo que
 * pesa un JSON de unas pocas filas (menos de 1 KB) y la sigue en cualquier computadora.
 *
 * Acá está todo lo que no es pantalla: qué secciones hay, cuánto pueden achicarse, cómo se
 * normaliza lo guardado y qué pasa al mover, dividir, achicar u ocultar una.
 */

export const COLS = 12;
/** Más de cuatro secciones lado a lado no entran ni en una pantalla ancha. */
export const MAX_PER_ROW = 4;
/** El alto fijo de una fila, en px (sin alto fijo, la fila mide lo que su contenido). */
export const MIN_H = 160;
export const MAX_H = 1600;
export const H_STEP = 20;

export type SectionId =
  | "notas"
  | "logos"
  | "presentaciones"
  | "basecamp"
  | "fechas"
  | "correo"
  | "colores"
  | "voz"
  | "tipografias"
  | "influencers"
  | "material"
  | "tarjetas"
  | "redacciones"
  | "productos"
  | "kit";

type SectionInfo = {
  title: string;
  /** Lo mínimo que ocupa, en columnas: menos y su contenido no entra. */
  min: number;
};

export const SECTIONS: Record<SectionId, SectionInfo> = {
  notas: { title: "Notas", min: 3 },
  logos: { title: "Logos", min: 5 },
  presentaciones: { title: "Presentaciones", min: 4 },
  basecamp: { title: "Basecamp", min: 4 },
  fechas: { title: "Fechas", min: 4 },
  correo: { title: "Correo", min: 5 },
  colores: { title: "Colores", min: 3 },
  voz: { title: "Voz de marca", min: 4 },
  tipografias: { title: "Tipografías", min: 4 },
  influencers: { title: "Influencers", min: 5 },
  material: { title: "Material de marca", min: 4 },
  tarjetas: { title: "Tarjetas", min: 4 },
  redacciones: { title: "Redacciones", min: 4 },
  productos: { title: "Productos", min: 3 },
  kit: { title: "Emojis y hashtags", min: 3 },
};

export const SECTION_IDS = Object.keys(SECTIONS) as SectionId[];

export const isSectionId = (value: unknown): value is SectionId => typeof value === "string" && value in SECTIONS;

export const minOf = (id: SectionId) => SECTIONS[id].min;

/**
 * Lo mínimo que ocupa en pantalla, en px. Con esto la ficha es responsive sin reglas aparte: en
 * una pantalla ancha cualquier fila válida entra entera (12 columnas de mínimos suman menos que
 * el ancho de la ficha); en una más angosta, lo que no entra baja a otra línea.
 */
export const minPx = (id: SectionId) => minOf(id) * 76 - 16;

export type FichaCell = { id: SectionId; w: number };
export type FichaRow = { cells: FichaCell[]; h?: number };
export type FichaLayout = { rows: FichaRow[]; hidden: SectionId[] };

const row = (...cells: [SectionId, number][]): FichaRow => ({ cells: cells.map(([id, w]) => ({ id, w })) });

/** Como era la ficha antes de poder ordenarla (con las notas, que estaban arriba, primero). */
export const DEFAULT_LAYOUT: FichaLayout = {
  rows: [
    row(["notas", 12]),
    row(["logos", 12]),
    row(["presentaciones", 6], ["basecamp", 6]),
    row(["fechas", 12]),
    row(["correo", 12]),
    row(["colores", 12]),
    row(["voz", 12]),
    row(["tipografias", 12]),
    row(["influencers", 12]),
    row(["material", 12]),
    row(["tarjetas", 6], ["redacciones", 6]),
    row(["productos", 6], ["kit", 6]),
  ],
  hidden: [],
};

const sum = (cells: FichaCell[]) => cells.reduce((n, c) => n + c.w, 0);
const sumMins = (ids: SectionId[]) => ids.reduce((n, id) => n + minOf(id), 0);
const clone = (layout: FichaLayout): FichaLayout => ({
  rows: layout.rows.map((r) => ({ ...r, cells: r.cells.map((c) => ({ ...c })) })),
  hidden: [...layout.hidden],
});

/** Todos con el mismo ancho (lo que pasa en una fila que nadie achicó a mano). */
const isEven = (cells: FichaCell[]) => cells.every((c) => c.w === cells[0].w);

/** Reparte las 12 columnas en partes iguales (si sobra, a los primeros). */
function even(cells: FichaCell[]): FichaCell[] {
  const base = Math.floor(COLS / cells.length);
  const rest = COLS - base * cells.length;
  return cells.map((c, i) => ({ ...c, w: base + (i < rest ? 1 : 0) }));
}

/**
 * Deja la fila en 12 columnas justas sin que ninguna quede por debajo de su mínimo. Si sobra, va
 * al más angosto; si falta, sale del que más margen tiene. Se asume que los mínimos entran.
 */
export function fit(cells: FichaCell[]): FichaCell[] {
  if (!cells.length) return cells;
  const out = cells.map((c) => ({ ...c, w: Math.max(minOf(c.id), Math.round(c.w) || 0) }));
  let diff = COLS - sum(out);
  while (diff > 0) {
    let k = 0;
    out.forEach((c, i) => c.w < out[k].w && (k = i));
    out[k].w++;
    diff--;
  }
  while (diff < 0) {
    let k = -1;
    out.forEach((c, i) => {
      const slack = c.w - minOf(c.id);
      if (slack > 0 && (k < 0 || slack > out[k].w - minOf(out[k].id))) k = i;
    });
    if (k < 0) break;
    out[k].w--;
    diff++;
  }
  return out;
}

/** Si esa sección entra en la fila (por cantidad y por los mínimos de todas). */
export function canJoin(r: FichaRow, id: SectionId) {
  const ids = r.cells.map((c) => c.id).filter((x) => x !== id);
  return ids.length < MAX_PER_ROW && sumMins([...ids, id]) <= COLS;
}

const validH = (h: unknown): h is number => typeof h === "number" && Number.isFinite(h) && h >= MIN_H && h <= MAX_H;

/** Parte una fila que no entra (guardada con otros mínimos, o a mano) en varias que sí. */
function chunks(cells: FichaCell[]): FichaCell[][] {
  const out: FichaCell[][] = [];
  let current: FichaCell[] = [];
  for (const cell of cells) {
    const ids = [...current.map((c) => c.id), cell.id];
    if (current.length && (ids.length > MAX_PER_ROW || sumMins(ids) > COLS)) {
      out.push(current);
      current = [];
    }
    current.push(cell);
  }
  if (current.length) out.push(current);
  return out;
}

/**
 * Lo guardado, sin nada raro: secciones que ya no existen o repetidas afuera, filas que vuelven a
 * sumar 12 y las secciones nuevas (o que faltan) donde van por defecto, al final.
 */
export function normalizeLayout(raw: unknown): FichaLayout {
  const src = (raw && typeof raw === "object" ? raw : {}) as { rows?: unknown; hidden?: unknown };
  const seen = new Set<SectionId>();
  const rows: FichaRow[] = [];

  for (const r of Array.isArray(src.rows) ? src.rows : []) {
    const rawCells = (r as { cells?: unknown })?.cells;
    const cells: FichaCell[] = [];
    for (const c of Array.isArray(rawCells) ? rawCells : []) {
      const id = (c as FichaCell)?.id;
      if (!isSectionId(id) || seen.has(id)) continue;
      seen.add(id);
      const w = Number((c as FichaCell).w);
      cells.push({ id, w: Number.isFinite(w) ? w : 0 });
    }
    const h = (r as FichaRow).h;
    for (const part of chunks(cells)) rows.push({ cells: fit(part), ...(validH(h) ? { h } : {}) });
  }

  const hidden: SectionId[] = [];
  for (const id of Array.isArray(src.hidden) ? src.hidden : []) {
    if (!isSectionId(id) || seen.has(id)) continue;
    seen.add(id);
    hidden.push(id);
  }

  for (const r of DEFAULT_LAYOUT.rows) {
    const missing = r.cells.filter((c) => !seen.has(c.id));
    missing.forEach((c) => seen.add(c.id));
    if (missing.length) rows.push({ cells: missing.length === r.cells.length ? r.cells.map((c) => ({ ...c })) : even(missing) });
  }
  return { rows, hidden };
}

/** En qué fila y lugar está. null: está oculta. */
export function locate(layout: FichaLayout, id: SectionId) {
  for (let r = 0; r < layout.rows.length; r++) {
    const c = layout.rows[r].cells.findIndex((x) => x.id === id);
    if (c >= 0) return { row: r, col: c };
  }
  return null;
}

/**
 * La fila sin esa sección. Lo que deja libre vuelve a repartirse: en partes iguales si la fila
 * estaba pareja, o al de al lado si alguien la había acomodado a mano. null si queda vacía.
 */
function rowWithout(r: FichaRow, id: SectionId): FichaRow | null {
  const col = r.cells.findIndex((c) => c.id === id);
  if (col < 0) return r;
  const rest = r.cells.filter((c) => c.id !== id);
  if (!rest.length) return null;
  if (isEven(r.cells)) return { ...r, cells: fit(even(rest)) };
  const cells = rest.map((c) => ({ ...c }));
  cells[Math.max(0, col - 1)].w += r.cells[col].w;
  return { ...r, cells: fit(cells) };
}

function without(layout: FichaLayout, id: SectionId): FichaLayout {
  return {
    rows: layout.rows.flatMap((r) => {
      const next = rowWithout(r, id);
      return next ? [next] : [];
    }),
    hidden: layout.hidden.filter((x) => x !== id),
  };
}

/** Adónde se suelta una sección que se arrastra. */
export type DropTarget =
  /** En una fila nueva, antes de la fila `index` (rows.length: al final). */
  | { kind: "row"; index: number }
  /** Al lado de otra: el espacio de la fila se divide para que entren las dos. */
  | { kind: "beside"; of: SectionId; side: "before" | "after" }
  | { kind: "hide" };

/**
 * Mover una sección. Al lado de otra de su misma fila solo cambia el orden (cada una sigue con su
 * ancho). Al lado de una de otra fila, se divide: en partes iguales si la fila estaba pareja; si
 * no, a la mitad lo que ocupaba aquella. Nunca por debajo de los mínimos.
 */
export function moveSection(layout: FichaLayout, id: SectionId, target: DropTarget): FichaLayout {
  if (target.kind === "hide") return hideSection(layout, id);

  if (target.kind === "row") {
    const fresh: FichaRow = { cells: [{ id, w: COLS }] };
    const rows: FichaRow[] = [];
    layout.rows.forEach((r, i) => {
      if (i === target.index) rows.push(fresh);
      const next = rowWithout(r, id);
      if (next) rows.push(next);
    });
    if (target.index >= layout.rows.length) rows.push(fresh);
    return { rows, hidden: layout.hidden.filter((x) => x !== id) };
  }

  if (target.of === id) return layout;
  const from = locate(layout, id);
  const to = locate(layout, target.of);
  if (!to) return layout;

  if (from && from.row === to.row) {
    const next = clone(layout);
    const cells = next.rows[to.row].cells;
    const [cell] = cells.splice(from.col, 1);
    const at = cells.findIndex((c) => c.id === target.of) + (target.side === "after" ? 1 : 0);
    cells.splice(at, 0, cell);
    return next;
  }

  if (!canJoin(layout.rows[to.row], id)) return layout;
  const next = without(layout, id);
  const t = locate(next, target.of)!;
  const r = next.rows[t.row];
  const cells = r.cells.map((c) => ({ ...c }));
  const cell: FichaCell = { id, w: 0 };
  cells.splice(t.col + (target.side === "after" ? 1 : 0), 0, cell);
  if (isEven(r.cells)) {
    next.rows[t.row] = { ...r, cells: fit(even(cells)) };
  } else {
    const host = cells.find((c) => c.id === target.of)!;
    cell.w = Math.round(host.w / 2);
    host.w -= cell.w;
    next.rows[t.row] = { ...r, cells: fit(cells) };
  }
  return next;
}

export function hideSection(layout: FichaLayout, id: SectionId): FichaLayout {
  const next = without(layout, id);
  return { ...next, hidden: [...next.hidden, id] };
}

/** Vuelve a mostrarla, en una fila nueva al final. */
export const showSection = (layout: FichaLayout, id: SectionId) => moveSection(layout, id, { kind: "row", index: layout.rows.length });

/**
 * Corre el borde entre la sección `k` y la siguiente de la fila: la de la izquierda queda con
 * `left` columnas (lo que se puede sin pasar los mínimos) y la otra con el resto de las dos.
 */
export function resizeBoundary(layout: FichaLayout, rowIndex: number, k: number, left: number): FichaLayout {
  const r = layout.rows[rowIndex];
  const a = r?.cells[k];
  const b = r?.cells[k + 1];
  if (!a || !b) return layout;
  const total = a.w + b.w;
  const w = Math.min(Math.max(Math.round(left), minOf(a.id)), total - minOf(b.id));
  if (w === a.w) return layout;
  const next = clone(layout);
  next.rows[rowIndex].cells[k].w = w;
  next.rows[rowIndex].cells[k + 1].w = total - w;
  return next;
}

/** El alto fijo de una fila (undefined: el de su contenido). */
export function setRowHeight(layout: FichaLayout, rowIndex: number, h: number | undefined): FichaLayout {
  const r = layout.rows[rowIndex];
  if (!r) return layout;
  const next = clone(layout);
  if (h === undefined) delete next.rows[rowIndex].h;
  else next.rows[rowIndex].h = Math.min(Math.max(Math.round(h / H_STEP) * H_STEP, MIN_H), MAX_H);
  return next;
}

export const sameLayout = (a: FichaLayout, b: FichaLayout) => JSON.stringify(a) === JSON.stringify(b);

/** "67 %": lo que ocupa una sección de su fila. */
export const widthLabel = (w: number) => `${Math.round((w / COLS) * 100)} %`;

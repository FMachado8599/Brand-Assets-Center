"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, EyeOff, GripVertical, Plus, RotateCcw } from "lucide-react";
import { Hint } from "@/components/ui/tooltip";
import {
  canJoin,
  COLS,
  H_STEP,
  hideSection,
  minOf,
  minPx,
  moveSection,
  resizeBoundary,
  sameLayout,
  SECTIONS,
  setRowHeight,
  showSection,
  widthLabel,
  type DropTarget,
  type FichaLayout,
  type SectionId,
} from "@/lib/clients/fichaLayout";
import { cn } from "@/lib/utils";
import { SectionFrame } from "./Section";

/** El espacio entre secciones (gap-x-4 / mb-4). */
const GAP = 16;
/** Al ordenar, cada sección se ve hasta este alto (si su fila no tiene uno fijo): así entra todo en pocas pantallas. */
const PREVIEW_H = 320;

type Rect = { left: number; top: number; width: number; height: number };
type Drag = {
  id: SectionId;
  x: number;
  y: number;
  target: DropTarget | null;
  /** La fila de abajo no tenía lugar: va en una nueva. */
  full: boolean;
  /** La línea que muestra dónde cae, relativa al lienzo. */
  bar: (Rect & { label: string }) | null;
};

const inside = (r: DOMRect, x: number, y: number) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

/**
 * La ficha como lienzo: filas de secciones, cada una con su ancho (en columnas de 12) y, si se
 * quiere, un alto fijo. Mirando, es una grilla responsive: en una pantalla angosta lo que no entra
 * baja solo (cada sección tiene un ancho mínimo en px) y en el celular queda todo apilado.
 *
 * Ordenando (`editing`) cada sección se arrastra por su nombre: al lado de otra, se dividen el
 * espacio; arriba o abajo de una fila, va en una fila nueva; a «Ocultas», deja de verse. Los bordes
 * entre secciones cambian el ancho y el de abajo el alto de la fila (doble click: automático).
 *
 * Todas las secciones son hijas del mismo contenedor (las filas se cortan con un salto de línea de
 * flex): al moverlas no se vuelven a montar y no pierden lo que tenían abierto.
 */
export function FichaCanvas({
  layout,
  editing,
  onChange,
  onDone,
  onReset,
  render,
}: {
  layout: FichaLayout;
  editing: boolean;
  onChange: (next: FichaLayout) => void;
  onDone: () => void;
  onReset: () => void;
  render: (id: SectionId) => ReactNode;
}) {
  /** Mientras se cambia un ancho o un alto: se ve en vivo y se guarda al soltar. */
  const [draft, setDraft] = useState<FichaLayout | null>(null);
  const shown = draft ?? layout;
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef(drag);
  dragRef.current = drag;
  const [resizing, setResizing] = useState<{ row: number; kind: "w" | "h"; k?: number } | null>(null);
  /** Lo que se mide después de pintar: filas que bajaron a otra línea y secciones cortadas. */
  const [measured, setMeasured] = useState({ wrapped: "", clipped: "" });

  const canvas = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const cells = useRef(new Map<SectionId, HTMLDivElement>());
  const contents = useRef(new Map<SectionId, HTMLDivElement>());
  const refs = useRef(new Map<string, (el: HTMLDivElement | null) => void>());
  const refFor = (map: Map<SectionId, HTMLDivElement>, kind: string, id: SectionId) => {
    const key = `${kind}:${id}`;
    let fn = refs.current.get(key);
    if (!fn) {
      fn = (el) => (el ? map.set(id, el) : map.delete(id));
      refs.current.set(key, fn);
    }
    return fn;
  };
  /** Lo que haya que soltar si la ficha se cierra en medio de un arrastre. */
  const cleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanup.current?.(), []);

  const commit = useCallback(
    (next: FichaLayout | null) => {
      setDraft(null);
      if (next && !sameLayout(next, layout)) onChange(next);
    },
    [layout, onChange]
  );

  // Ordenando, lo de adentro de cada sección no se toca ni se enfoca: se arrastra la sección entera.
  useLayoutEffect(() => {
    contents.current.forEach((el) => (el.inert = editing));
  }, [editing, shown]);

  /* ───────── medir ───────── */

  useLayoutEffect(() => {
    if (!editing) return;
    const check = () => {
      const wrapped: number[] = [];
      const clipped: string[] = [];
      shownRef.current.rows.forEach((r, i) => {
        const tops = r.cells.map((c) => cells.current.get(c.id)?.offsetTop ?? 0);
        if (tops.some((t) => Math.abs(t - tops[0]) > 2)) wrapped.push(i);
        for (const c of r.cells) {
          const el = contents.current.get(c.id);
          if (el && el.scrollHeight > el.clientHeight + 2) clipped.push(c.id);
        }
      });
      const next = { wrapped: wrapped.join(","), clipped: clipped.join(",") };
      setMeasured((prev) => (prev.wrapped === next.wrapped && prev.clipped === next.clipped ? prev : next));
    };
    check();
    const ro = new ResizeObserver(check);
    if (canvas.current) ro.observe(canvas.current);
    contents.current.forEach((el) => el.firstElementChild && ro.observe(el.firstElementChild));
    return () => ro.disconnect();
  }, [editing, shown]);

  const wrapped = new Set(measured.wrapped ? measured.wrapped.split(",").map(Number) : []);
  const clipped = new Set(measured.clipped ? measured.clipped.split(",") : []);

  /* ───────── arrastrar ───────── */

  const rowsNow = () =>
    shownRef.current.rows
      .map((r, index) => {
        const list = r.cells.flatMap((c) => {
          const rect = cells.current.get(c.id)?.getBoundingClientRect();
          return rect && rect.height > 0 ? [{ id: c.id, rect }] : [];
        });
        if (!list.length) return null;
        return {
          index,
          cells: list,
          top: Math.min(...list.map((c) => c.rect.top)),
          bottom: Math.max(...list.map((c) => c.rect.bottom)),
        };
      })
      .filter((r): r is NonNullable<typeof r> => !!r);

  /** Dónde cae lo que se arrastra si se suelta en (x, y), y la línea que lo muestra. */
  const locateDrop = (id: SectionId, x: number, y: number): Pick<Drag, "target" | "full" | "bar"> => {
    const layoutNow = shownRef.current;
    const box = canvas.current?.getBoundingClientRect();
    const trayBox = tray.current?.getBoundingClientRect();
    const isHidden = layoutNow.hidden.includes(id);
    if (trayBox && inside(trayBox, x, y)) return { target: isHidden ? null : { kind: "hide" }, full: false, bar: null };
    if (!box) return { target: null, full: false, bar: null };

    const rows = rowsNow();
    let target: DropTarget | null = null;
    let full = false;
    if (!rows.length) target = { kind: "row", index: 0 };
    else {
      const band = rows.find((r) => y >= r.top && y <= r.bottom);
      if (!band) {
        if (y < rows[0].top) target = { kind: "row", index: rows[0].index };
        else if (y > rows[rows.length - 1].bottom) target = { kind: "row", index: layoutNow.rows.length };
        else target = { kind: "row", index: rows.find((r) => r.top > y)!.index };
      } else {
        const edge = Math.min(44, (band.bottom - band.top) * 0.22);
        if (y < band.top + edge) target = { kind: "row", index: band.index };
        else if (y > band.bottom - edge) target = { kind: "row", index: band.index + 1 };
        else {
          const line = band.cells.filter((c) => y >= c.rect.top && y <= c.rect.bottom);
          const pool = line.length ? line : band.cells;
          const away = (r: DOMRect) => (x < r.left ? r.left - x : x > r.right ? x - r.right : 0);
          const cell = pool.reduce((best, c) => (away(c.rect) < away(best.rect) ? c : best));
          const side = x < cell.rect.left + cell.rect.width / 2 ? "before" : "after";
          const row = layoutNow.rows[band.index];
          if (cell.id !== id) {
            if (row.cells.some((c) => c.id === id) || canJoin(row, id)) target = { kind: "beside", of: cell.id, side };
            else {
              full = true;
              target = { kind: "row", index: y < (band.top + band.bottom) / 2 ? band.index : band.index + 1 };
            }
          }
        }
      }
    }
    // Soltarla donde ya está no es un cambio: no se marca nada.
    if (target && sameLayout(moveSection(layoutNow, id, target), layoutNow)) target = null;

    let bar: Drag["bar"] = null;
    if (target?.kind === "row") {
      const index = target.index;
      const prev = rows.find((r) => r.index === index - 1) ?? (index >= layoutNow.rows.length ? rows[rows.length - 1] : undefined);
      const next = rows.find((r) => r.index === index);
      const at = prev && next ? (prev.bottom + next.top) / 2 : next ? next.top - GAP / 2 : (prev?.bottom ?? box.top) + GAP / 2;
      bar = {
        left: 0,
        top: at - box.top - 2,
        width: box.width,
        height: 4,
        label: full ? "Esa fila ya está llena: va en una nueva" : "Fila nueva",
      };
    } else if (target?.kind === "beside") {
      const of = target.of;
      const rect = rows.flatMap((r) => r.cells).find((c) => c.id === of)?.rect;
      if (rect) {
        const at = target.side === "before" ? rect.left - GAP / 2 : rect.right + GAP / 2;
        bar = {
          left: at - box.left - 2,
          top: rect.top - box.top,
          width: 4,
          height: rect.height,
          label: `Al lado de ${SECTIONS[of].title}`,
        };
      }
    }
    return { target, full, bar };
  };

  const startDrag = (id: SectionId, e: ReactPointerEvent) => {
    if (e.button !== 0 || cleanup.current) return;
    // Con el mouse, que no empiece a seleccionar texto (con el dedo, el navegador decide si es scroll: touch-action).
    if (e.pointerType === "mouse") e.preventDefault();
    const sx = e.clientX;
    const sy = e.clientY;
    let started = false;
    let raf = 0;
    const pointer = { x: sx, y: sy };

    const update = () => {
      const drop = locateDrop(id, pointer.x, pointer.y);
      setDrag({ id, x: pointer.x, y: pointer.y, ...drop });
    };
    // Cerca del borde de la pantalla, la página se mueve sola.
    const tick = () => {
      const edge = 90;
      const { y } = pointer;
      const dy = y < edge ? -((edge - y) / edge) * 22 : y > window.innerHeight - edge ? ((y - (window.innerHeight - edge)) / edge) * 22 : 0;
      if (dy) {
        window.scrollBy(0, Math.round(dy));
        update();
      }
      raf = requestAnimationFrame(tick);
    };
    const move = (ev: PointerEvent) => {
      pointer.x = ev.clientX;
      pointer.y = ev.clientY;
      if (!started) {
        if (Math.hypot(pointer.x - sx, pointer.y - sy) < 6) return;
        started = true;
        document.body.style.cursor = "grabbing";
        document.body.style.userSelect = "none";
        raf = requestAnimationFrame(tick);
      }
      ev.preventDefault();
      update();
    };
    const finish = (apply: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      cancelAnimationFrame(raf);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      cleanup.current = null;
      const last = dragRef.current;
      setDrag(null);
      if (apply && started && last?.target) onChange(moveSection(shownRef.current, id, last.target));
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.stopPropagation();
      finish(false);
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
    cleanup.current = () => finish(false);
  };

  /** Con el teclado, desde el nombre: ↑ ↓ cambian de fila, ← → de lugar en la fila. */
  const moveByKey = (id: SectionId, e: ReactKeyboardEvent) => {
    const rows = layout.rows;
    const r = rows.findIndex((row) => row.cells.some((c) => c.id === id));
    if (r < 0) return;
    const cellsOf = rows[r].cells;
    const c = cellsOf.findIndex((x) => x.id === id);
    let target: DropTarget | null = null;
    if (e.key === "ArrowUp") target = cellsOf.length > 1 ? { kind: "row", index: r } : r > 0 ? { kind: "row", index: r - 1 } : null;
    if (e.key === "ArrowDown") target = cellsOf.length > 1 ? { kind: "row", index: r + 1 } : r < rows.length - 1 ? { kind: "row", index: r + 2 } : null;
    if (e.key === "ArrowLeft" && c > 0) target = { kind: "beside", of: cellsOf[c - 1].id, side: "before" };
    if (e.key === "ArrowRight" && c < cellsOf.length - 1) target = { kind: "beside", of: cellsOf[c + 1].id, side: "after" };
    if (!target) return;
    e.preventDefault();
    onChange(moveSection(layout, id, target));
  };

  /* ───────── ancho y alto ───────── */

  const startResize = (e: ReactPointerEvent, row: number, kind: "w" | "h", k = 0) => {
    if (e.button !== 0 || cleanup.current) return;
    e.preventDefault();
    e.stopPropagation();
    const base = shownRef.current;
    const r = base.rows[row];
    const sx = e.clientX;
    const sy = e.clientY;
    const width = canvas.current?.getBoundingClientRect().width ?? 1;
    const colPx = (width - (r.cells.length - 1) * GAP) / COLS;
    const startW = r.cells[k].w;
    const startH = r.h ?? Math.max(...r.cells.map((c) => cells.current.get(c.id)?.getBoundingClientRect().height ?? 0));
    setResizing({ row, kind, k });
    document.body.style.cursor = kind === "w" ? "ew-resize" : "ns-resize";
    document.body.style.userSelect = "none";

    const move = (ev: PointerEvent) => {
      if (kind === "w") setDraft(resizeBoundary(base, row, k, startW + Math.round((ev.clientX - sx) / colPx)));
      else setDraft(setRowHeight(base, row, startH + ev.clientY - sy));
    };
    const finish = (apply: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      cleanup.current = null;
      setResizing(null);
      if (apply) commit(draftRef.current);
      else setDraft(null);
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    cleanup.current = () => finish(false);
  };

  const widthByKey = (e: ReactKeyboardEvent, row: number, k: number) => {
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    onChange(resizeBoundary(layout, row, k, layout.rows[row].cells[k].w + step));
  };

  const heightByKey = (e: ReactKeyboardEvent, row: number) => {
    const r = layout.rows[row];
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      return onChange(setRowHeight(layout, row, undefined));
    }
    const step = e.key === "ArrowUp" ? -H_STEP : e.key === "ArrowDown" ? H_STEP : 0;
    if (!step) return;
    e.preventDefault();
    const now = r.h ?? Math.max(...r.cells.map((c) => cells.current.get(c.id)?.getBoundingClientRect().height ?? 0));
    onChange(setRowHeight(layout, row, now + step));
  };

  // Esc termina de ordenar (si no se está arrastrando: ahí cancela el arrastre).
  useEffect(() => {
    if (!editing) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !cleanup.current && !document.querySelector("[role=dialog],[role=alertdialog]")) onDone();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [editing, onDone]);

  /* ───────── pintar ───────── */

  const stop = (e: ReactPointerEvent) => e.stopPropagation();
  const overTray = drag?.target?.kind === "hide";

  return (
    <>
      {editing && (
        <p className="mb-4 rounded-2xl bg-secondary/70 px-4 py-3 text-sm text-muted-foreground">
          <strong className="font-semibold text-foreground">Arrastrá cada sección desde su nombre.</strong> Soltala al lado de otra y se dividen
          el espacio; arriba o abajo de una fila, va en una fila nueva. Los bordes cambian el ancho y el alto (doble click: vuelve a lo
          automático). Este orden es tuyo: el resto ve el suyo.
        </p>
      )}

      <div ref={canvas} className={cn("relative -mb-4 flex flex-wrap gap-x-4", editing && "pt-2")}>
        {shown.rows.flatMap((row, r) => {
          const rowWrapped = wrapped.has(r);
          const items = row.cells.map((cell, k) => {
            const info = SECTIONS[cell.id];
            const next = row.cells[k + 1];
            const isDragged = drag?.id === cell.id;
            const showW = resizing?.kind === "w" && resizing.row === r && (resizing.k === k || resizing.k === k - 1);
            const showH = resizing?.kind === "h" && resizing.row === r;
            const fixed = !!row.h;
            return (
              <div
                key={cell.id}
                ref={refFor(cells.current, "celda", cell.id)}
                className={cn(
                  "group/celda relative mb-4 min-w-0",
                  // Mirando, la que no tiene nada que mostrar (ej: Basecamp sin conectar) no ocupa lugar.
                  !editing && "[&:has(>.ficha-contenido:empty)]:hidden",
                  !editing && fixed && "md:h-[var(--fila-h)]",
                  isDragged && "opacity-40"
                )}
                style={
                  {
                    flex: `${cell.w} 1 0%`,
                    minWidth: `min(100%, ${minPx(cell.id)}px)`,
                    // Lo de adentro se acomoda al ancho de su lugar, no al de la pantalla (variantes ficha-*).
                    containerType: "inline-size",
                    containerName: "ficha",
                    "--fila-h": fixed ? `${row.h}px` : undefined,
                  } as React.CSSProperties
                }
              >
                <SectionFrame.Provider value={{ fixed }}>
                  <div
                    ref={refFor(contents.current, "contenido", cell.id)}
                    className={cn(
                      "ficha-contenido peer h-full empty:hidden",
                      editing && "pointer-events-none select-none overflow-hidden rounded-[1.75rem]",
                      editing && fixed && "h-[var(--fila-h)]"
                    )}
                    style={editing && !fixed ? { maxHeight: PREVIEW_H } : undefined}
                  >
                    {render(cell.id)}
                  </div>
                </SectionFrame.Provider>

                {editing && (
                  <>
                    {/* Vacía: igual se puede mover (cuando tenga algo, aparece donde la dejaste). */}
                    <div className="hidden h-40 flex-col items-center justify-center gap-1 rounded-[1.75rem] border-2 border-dashed border-foreground/15 px-6 text-center peer-empty:flex">
                      <span className="font-display text-2xl leading-none">{info.title}</span>
                      <span className="text-xs text-muted-foreground">Con este cliente no tiene nada para mostrar, así que no se ve.</span>
                    </div>
                    {clipped.has(cell.id) && (
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 rounded-b-[1.75rem] bg-gradient-to-t from-background via-background/70 to-transparent"
                      />
                    )}

                    <div
                      onPointerDown={(e) => startDrag(cell.id, e)}
                      className={cn(
                        "absolute inset-0 z-10 cursor-grab touch-pan-y rounded-[1.75rem] ring-2 ring-inset transition-[box-shadow,background-color]",
                        drag && !isDragged ? "ring-foreground/10" : "ring-foreground/20 hover:bg-foreground/[0.03] hover:ring-foreground/45"
                      )}
                    >
                      {/* Sobre el borde de arriba, como una pestaña: no tapa el título ni las acciones de la sección. */}
                      <div className="absolute inset-x-4 top-0 flex -translate-y-1/2 items-center gap-1.5">
                        <button
                          type="button"
                          onKeyDown={(e) => moveByKey(cell.id, e)}
                          aria-label={`${info.title}: arrastrala para moverla, o usá las flechas`}
                          className="flex h-8 min-w-0 cursor-grab touch-none items-center gap-1 rounded-full bg-foreground pl-1.5 pr-3 text-[13px] font-semibold text-background shadow-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        >
                          <GripVertical className="h-4 w-4 shrink-0 opacity-70" />
                          <span className="truncate">{info.title}</span>
                        </button>
                        <span
                          className={cn(
                            "hidden h-6 shrink-0 items-center rounded-full bg-card px-2 text-[11px] font-semibold tabular-nums text-muted-foreground shadow-sm ring-1 ring-foreground/10 sm:flex",
                            showW && "flex bg-foreground text-background ring-0"
                          )}
                        >
                          {widthLabel(cell.w)}
                        </span>
                        <span className="flex-1" />
                        <Hint label={`Ocultar ${info.title}`}>
                          <button
                            type="button"
                            onPointerDown={stop}
                            onClick={() => onChange(hideSection(layout, cell.id))}
                            aria-label={`Ocultar ${info.title}`}
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-card text-muted-foreground shadow-sm ring-1 ring-foreground/10 transition-colors hover:bg-foreground hover:text-background"
                          >
                            <EyeOff className="h-4 w-4" />
                          </button>
                        </Hint>
                      </div>
                      {(showH || fixed) && (
                        <span
                          className={cn(
                            "absolute bottom-3 left-3 flex h-6 items-center rounded-full bg-card/90 px-2 text-[11px] font-semibold tabular-nums text-muted-foreground shadow-sm ring-1 ring-foreground/10",
                            showH && "bg-foreground text-background ring-0"
                          )}
                        >
                          {fixed ? `Alto fijo · ${row.h} px` : "Alto automático"}
                        </span>
                      )}
                    </div>

                    {/* El borde con la de al lado: cambia cuánto ocupa cada una. */}
                    {next && !rowWrapped && (
                      <div
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`Ancho de ${info.title} y ${SECTIONS[next.id].title}`}
                        aria-valuenow={cell.w}
                        aria-valuemin={minOf(cell.id)}
                        aria-valuemax={cell.w + next.w - minOf(next.id)}
                        aria-valuetext={`${widthLabel(cell.w)} y ${widthLabel(next.w)}`}
                        tabIndex={0}
                        onPointerDown={(e) => startResize(e, r, "w", k)}
                        onDoubleClick={() => onChange(resizeBoundary(layout, r, k, (cell.w + next.w) / 2))}
                        onKeyDown={(e) => widthByKey(e, r, k)}
                        title="Arrastrá para cambiar el ancho · doble click: mitad y mitad"
                        className="group/borde absolute -right-4 top-0 z-20 flex h-full w-4 cursor-ew-resize touch-none items-center justify-center outline-none"
                      >
                        <span
                          className={cn(
                            "h-14 w-1.5 rounded-full bg-foreground/25 transition-colors group-hover/borde:bg-foreground group-focus-visible/borde:bg-foreground",
                            resizing?.kind === "w" && resizing.row === r && resizing.k === k && "bg-foreground"
                          )}
                        />
                      </div>
                    )}

                    {/* El borde de abajo: el alto de toda la fila. */}
                    <div
                      role="separator"
                      aria-orientation="horizontal"
                      aria-label={`Alto de la fila de ${info.title}`}
                      aria-valuetext={fixed ? `${row.h} px` : "automático"}
                      tabIndex={0}
                      onPointerDown={(e) => startResize(e, r, "h", k)}
                      onDoubleClick={() => onChange(setRowHeight(layout, r, undefined))}
                      onKeyDown={(e) => heightByKey(e, r)}
                      title="Arrastrá para cambiar el alto · doble click: automático"
                      className="group/alto absolute -bottom-4 left-1/2 z-20 flex h-4 w-28 -translate-x-1/2 cursor-ns-resize touch-none items-center justify-center outline-none"
                    >
                      <span
                        className={cn(
                          "h-1.5 w-14 rounded-full bg-foreground/25 opacity-0 transition group-hover/alto:bg-foreground group-hover/celda:opacity-100 group-focus-visible/alto:bg-foreground group-focus-visible/alto:opacity-100 [@media(hover:none)]:opacity-100",
                          showH && "bg-foreground opacity-100"
                        )}
                      />
                    </div>
                  </>
                )}
              </div>
            );
          });
          // Cada fila empieza en una línea nueva.
          return r ? [<div key={`corte-${r}`} aria-hidden className="h-0 basis-full" />, ...items] : items;
        })}

        {drag?.bar && (
          <div
            aria-hidden
            className="pointer-events-none absolute z-30 rounded-full bg-foreground shadow-[0_0_0_4px_hsl(var(--background))]"
            style={{ left: drag.bar.left, top: drag.bar.top, width: drag.bar.width, height: drag.bar.height }}
          >
            <span
              className={cn(
                "absolute whitespace-nowrap rounded-full bg-foreground px-2.5 py-1 text-[11px] font-semibold text-background",
                drag.bar.width > drag.bar.height ? "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" : "left-1/2 top-3 -translate-x-1/2"
              )}
            >
              {drag.bar.label}
            </span>
          </div>
        )}
      </div>

      {editing && (
        <div
          ref={tray}
          className={cn(
            "mt-8 rounded-[1.75rem] border-2 border-dashed p-4 transition-colors sm:p-5",
            overTray ? "border-foreground bg-secondary" : "border-foreground/15"
          )}
        >
          <p className="eyebrow mb-2">Ocultas</p>
          {shown.hidden.length ? (
            <ul className="flex flex-wrap gap-2">
              {shown.hidden.map((id) => (
                <li
                  key={id}
                  onPointerDown={(e) => startDrag(id, e)}
                  className={cn(
                    "inline-flex h-10 cursor-grab touch-none items-center gap-1.5 rounded-full border bg-card pl-2 pr-1 text-sm font-medium shadow-sm",
                    drag?.id === id && "opacity-40"
                  )}
                >
                  <GripVertical className="h-4 w-4 text-muted-foreground" />
                  {SECTIONS[id].title}
                  <button
                    type="button"
                    onPointerDown={stop}
                    onClick={() => onChange(showSection(layout, id))}
                    aria-label={`Mostrar ${SECTIONS[id].title} (va al final)`}
                    className="ml-1 inline-flex h-8 items-center gap-1 rounded-full bg-secondary px-2.5 text-xs font-semibold transition-colors hover:bg-foreground hover:text-background"
                  >
                    <Plus className="h-3.5 w-3.5" /> Mostrar
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Arrastrá acá lo que no usás y deja de verse. Siempre la podés volver a traer.</p>
          )}
        </div>
      )}

      {editing &&
        createPortal(
          <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
            <div className="floating-ink pointer-events-auto flex max-w-full items-center gap-1 rounded-full p-1.5 shadow-2xl">
              <span className="hidden truncate px-3 text-sm sm:inline">Ordenando tu ficha</span>
              <button
                type="button"
                onClick={onReset}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-cream/80 transition-colors hover:bg-cream/10 hover:text-cream"
              >
                <RotateCcw className="h-4 w-4" /> Restablecer
              </button>
              <button
                type="button"
                onClick={onDone}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:brightness-95"
              >
                <Check className="h-4 w-4" /> Listo
              </button>
            </div>
          </div>,
          document.body
        )}

      {drag &&
        createPortal(
          <div className="pointer-events-none fixed left-0 top-0 z-[70]" style={{ transform: `translate(${drag.x + 14}px, ${drag.y + 10}px)` }}>
            <div className="flex -rotate-2 items-center gap-1.5 rounded-full bg-foreground py-2 pl-2 pr-3.5 text-sm font-semibold text-background shadow-2xl">
              <GripVertical className="h-4 w-4 opacity-70" />
              {SECTIONS[drag.id].title}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

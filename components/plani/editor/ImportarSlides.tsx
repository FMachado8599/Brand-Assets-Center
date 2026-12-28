"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { FileUp, Loader2, TriangleAlert } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { useEquipo } from "@/hooks/useEquipo";
import { conectarUrl, useIntegraciones } from "@/hooks/useIntegraciones";
import { FORMATOS, formatosDe } from "@/lib/plani/config";
import { etiquetaDia, nombreMes } from "@/lib/plani/fechas";
import { armarImportacion, emparejar, leerPlani, loQueSuma, textoDe, type PiezaLeida } from "@/lib/plani/importar/piezas";
import type { ComentariosSlides } from "@/lib/integraciones/slides";
import { leerPptx, type SlideLeida } from "@/lib/plani/importar/pptx";
import type { Formato, Pieza, PiezaNueva, PiezaPatch, Plani, Proporcion } from "@/lib/plani/types";
import { cn } from "@/lib/utils";
import { FormatIcon } from "../bits";
import { useHerramientas } from "../herramientas";
import { PlatformIcon } from "../PlatformIcon";

/** `comentarios`: qué se pudo leer de ellos, para decirlo en la revisión. */
type Leida = { nombre: string; slides: SlideLeida[]; comentarios: { texto: string; falta: boolean } };

const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * El PowerPoint trae solo los comentarios abiertos. Por el link se le piden todos a Google, también los resueltos: si se
 * puede, reemplazan a los del archivo.
 */
function sumarComentarios(slides: SlideLeida[], todos: ComentariosSlides | null, porLink: boolean): Pick<Leida, "slides" | "comentarios"> {
  const abiertos = slides.reduce((n, s) => n + s.comentarios.length, 0);
  if (todos && !todos.sinPermiso && todos.porSlide.length === slides.length) {
    return {
      slides: slides.map((s, i) => ({ ...s, comentarios: todos.porSlide[i] })),
      comentarios: {
        texto: todos.total
          ? `${contar(todos.total, "comentario", "comentarios")}${todos.resueltos ? `, ${contar(todos.resueltos, "resuelto", "resueltos")}` : ""}`
          : "sin comentarios",
        falta: false,
      },
    };
  }
  const leidos = abiertos ? `Leí ${contar(abiertos, "comentario abierto", "comentarios abiertos")}` : "No hay comentarios abiertos";
  const porQue = todos?.sinPermiso
    ? "la cuenta de Google del estudio necesita permiso para comentar en esa presentación."
    : porLink
      ? "Google no los dio esta vez. Probá leerla de nuevo."
      : "para traerlos, leé la presentación por el link.";
  return {
    slides,
    comentarios: {
      texto: `${leidos}. Los resueltos no: ${porQue}`,
      falta: true,
    },
  };
}

const cuantas = (n: number) => `${n} ${n === 1 ? "pieza" : "piezas"}`;
const enumerar = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}` : (l[0] ?? ""));

/**
 * Trae una plani armada en Google Slides: se lee por su link o del PowerPoint que se baja de ahí, se revisa qué
 * entendió la app de cada slide y recién ahí se guarda. Lo que ya está en la presentación no se repite ni se pisa:
 * a esas piezas solo se les suma lo que les falta (lib/plani/importar/piezas.ts).
 */
export function ImportarSlides({
  open,
  onOpenChange,
  plani,
  piezas,
  onCrear,
  onCambiar,
  onListo,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  plani: Plani;
  piezas: Pieza[];
  /** Crea las piezas nuevas; false si no se pudo. */
  onCrear: (lista: PiezaNueva[]) => Promise<boolean>;
  onCambiar: (id: string, patch: PiezaPatch) => void;
  /** Con el primer día que cambió. */
  onListo: (fecha: string) => void;
}) {
  const [leida, setLeida] = useState<Leida | null>(null);
  const cerrar = (o: boolean) => {
    onOpenChange(o);
    if (!o) setLeida(null);
  };
  return (
    <Dialog open={open} onOpenChange={cerrar}>
      <DialogContent className={leida ? "max-w-3xl" : "max-w-lg"}>
        <DialogHeader>
          <DialogTitle>Traer de Google Slides</DialogTitle>
          <DialogDescription>
            {leida
              ? "Así entendí cada slide. Revisalo y corregí lo que haga falta: todavía no se guardó nada."
              : "Lee el día, el formato, el copy, la hora y los comentarios de cada slide. Antes de guardar lo revisás."}
          </DialogDescription>
        </DialogHeader>
        {leida ? (
          <Revisar
            leida={leida}
            plani={plani}
            piezas={piezas}
            onOtra={() => setLeida(null)}
            onTraer={async ({ nuevas, cambios }) => {
              if (!(await onCrear(nuevas))) return;
              cambios.forEach((c) => onCambiar(c.id, c.patch));
              const fechas = [...nuevas.map((n) => n.fecha), ...cambios.map((c) => piezas.find((p) => p.id === c.id)?.fecha ?? "")].filter(Boolean).sort();
              toast(
                [nuevas.length && `${cuantas(nuevas.length)} ${nuevas.length === 1 ? "nueva" : "nuevas"}`, cambios.length && `${cuantas(cambios.length)} al día`]
                  .filter(Boolean)
                  .join(" y ")
              );
              cerrar(false);
              onListo(fechas[0]);
            }}
          />
        ) : (
          <Elegir onLeida={setLeida} />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** De dónde sale: el link (con el Drive del estudio) o el PowerPoint bajado de Google Slides. */
function Elegir({ onLeida }: { onLeida: (l: Leida) => void }) {
  const { loaded, driveOk, data } = useIntegraciones();
  const { admin } = useEquipo();
  const archivo = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState("");
  const [leyendo, setLeyendo] = useState<"link" | "archivo" | null>(null);
  const [encima, setEncima] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const leer = async (de: "link" | "archivo", traer: () => Promise<{ nombre: string; pptx: ArrayBuffer; todos: ComentariosSlides | null }>) => {
    if (leyendo) return;
    setError(null);
    setLeyendo(de);
    try {
      const { nombre, pptx, todos } = await traer();
      onLeida({ nombre: nombre.replace(/\.pptx$/i, ""), ...sumarComentarios(await leerPptx(pptx), todos, de === "link") });
    } catch (e) {
      setError((e as Error).message);
      setLeyendo(null);
    }
  };

  const delArchivo = (f: File | undefined) => {
    if (!f) return;
    if (!/\.pptx$/i.test(f.name)) return setError("Tiene que ser un PowerPoint .pptx. En Google Slides: Archivo → Descargar → Microsoft PowerPoint.");
    void leer("archivo", async () => ({ nombre: f.name, pptx: await f.arrayBuffer(), todos: null }));
  };

  const delLink = () =>
    leer("link", async () => {
      const query = `link=${encodeURIComponent(link.trim())}`;
      // Si los comentarios fallan, la plani se trae igual: en la revisión dice que faltan.
      const comentarios = fetch(`/api/plani/slides/comentarios?${query}`)
        .then((x) => (x.ok ? (x.json() as Promise<ComentariosSlides>) : null))
        .catch(() => null);
      const r = await fetch(`/api/plani/slides?${query}`);
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? "No se pudo abrir la presentación. Probá de nuevo o subí el PowerPoint.");
      return { nombre: decodeURIComponent(r.headers.get("X-Titulo") ?? "Google Slides"), pptx: await r.arrayBuffer(), todos: await comentarios };
    });

  return (
    <div className="space-y-4">
      <form
        className="space-y-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (link.trim()) void delLink();
        }}
      >
        <label htmlFor="link-slides" className="block text-sm font-medium">
          El link de la presentación
        </label>
        <div className="flex gap-2">
          <input
            id="link-slides"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            disabled={!driveOk}
            placeholder="https://docs.google.com/presentation/…"
            className="h-10 min-w-0 flex-1 rounded-xl border border-foreground/[0.08] bg-background/60 px-3 text-sm outline-none focus:border-foreground/25 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!driveOk || !link.trim() || !!leyendo}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-foreground px-4 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {leyendo === "link" && <Loader2 className="h-4 w-4 animate-spin" />} Leer
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          {!loaded || driveOk ? (
            "Tiene que estar compartida con la cuenta de Google del estudio."
          ) : admin && data?.listo.google && data.listo.secreto ? (
            <>
              Para leerla por el link, primero hay que{" "}
              <a href={conectarUrl("google")} className="font-medium text-foreground underline underline-offset-4">
                conectar el Drive del estudio
              </a>
              . Mientras, subí el PowerPoint.
            </>
          ) : (
            "Para leerla por el link, un admin tiene que conectar el Drive del estudio. Mientras, subí el PowerPoint."
          )}
        </p>
      </form>

      <input
        ref={archivo}
        type="file"
        accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        className="hidden"
        onChange={(e) => {
          delArchivo(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={!!leyendo}
        onClick={() => archivo.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setEncima(true);
        }}
        onDragLeave={() => setEncima(false)}
        onDrop={(e) => {
          e.preventDefault();
          setEncima(false);
          delArchivo(e.dataTransfer.files[0]);
        }}
        className={cn(
          "flex w-full items-center gap-3 rounded-2xl border border-dashed px-4 py-4 text-left transition-colors disabled:opacity-60",
          encima ? "border-foreground/50 bg-secondary" : "border-foreground/20 hover:border-foreground/40"
        )}
      >
        {leyendo === "archivo" ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" /> : <FileUp className="h-5 w-5 shrink-0 text-foreground/70" />}
        <span>
          <span className="block text-sm font-medium">{leyendo === "archivo" ? "Leyendo la presentación…" : "O subí el PowerPoint (.pptx)"}</span>
          <span className="block text-xs text-muted-foreground">En Google Slides: Archivo → Descargar → Microsoft PowerPoint. Trae solo los comentarios abiertos: con el link vienen también los resueltos.</span>
        </span>
      </button>

      {error && (
        <p role="alert" className="rounded-xl bg-primary/20 p-3 text-sm">
          {error}
        </p>
      )}
    </div>
  );
}

/** Formato y proporción en una sola lista ("Post 4:5", "Reel"…). */
const opcionesDe = (conGif: boolean) =>
  formatosDe(conGif).flatMap((f) =>
    FORMATOS[f].proporciones.map((p) => ({ valor: `${f}|${p}`, label: FORMATOS[f].proporciones.length > 1 ? `${FORMATOS[f].label} ${p}` : FORMATOS[f].label }))
  );

function Revisar({
  leida,
  plani,
  piezas,
  onOtra,
  onTraer,
}: {
  leida: Leida;
  plani: Plani;
  piezas: Pieza[];
  onOtra: () => void;
  onTraer: (que: ReturnType<typeof armarImportacion>) => Promise<void>;
}) {
  const primera = useMemo(() => leerPlani(leida.slides), [leida]);
  const otroMes = primera.periodo && (primera.periodo.anio !== plani.anio || primera.periodo.mes !== plani.mes) ? primera.periodo : null;
  /** Si la de Slides es de otro mes: sus días van en ese mes (como dice) o en el de esta presentación. */
  const [enEste, setEnEste] = useState(!otroMes);
  const [cambios, setCambios] = useState<Record<string, Partial<PiezaLeida>>>({});
  const [aparte, setAparte] = useState<Set<string>>(new Set());
  const [marcas, setMarcas] = useState<Record<string, boolean>>({});
  const [guardando, setGuardando] = useState(false);

  const lectura = useMemo(() => leerPlani(leida.slides, enEste || !otroMes ? { anio: plani.anio, mes: plani.mes } : otroMes), [leida, enEste, plani.anio, plani.mes]); // eslint-disable-line react-hooks/exhaustive-deps
  const leidas = useMemo(() => lectura.piezas.map((l) => ({ ...l, ...cambios[l.clave] })), [lectura, cambios]);
  const pares = useMemo(() => emparejar(leidas.filter((l) => !aparte.has(l.clave)), piezas), [leidas, piezas, aparte]);

  const filas = leidas.map((l) => {
    const par = pares.get(l.clave);
    const suma = par ? loQueSuma(l, par) : null;
    const puede = !!l.fecha && (!suma || suma.que.length > 0);
    // Si ese día ya hay una con otro copy, puede ser otra pieza: que lo decida quien importa.
    const dudosa = !!suma?.copyDistinto && !l.origen;
    return { l, suma, dudosa, puede, va: puede && (marcas[l.clave] ?? !dudosa) };
  });
  const dias = [...new Set(filas.map((f) => f.l.fecha))].sort((a, b) => (a ?? "").localeCompare(b ?? ""));
  const van = filas.filter((f) => f.va);
  const nuevas = van.filter((f) => !f.suma).length;
  const seSuman = van.length - nuevas;

  const cambiar = (clave: string, patch: Partial<PiezaLeida>) => setCambios((c) => ({ ...c, [clave]: { ...c[clave], ...patch } }));

  const traer = async () => {
    setGuardando(true);
    await onTraer(armarImportacion({ presentacionId: plani.id, leidas, elegidas: new Set(van.map((f) => f.l.clave)), pares, piezas }));
    setGuardando(false);
  };

  return (
    <>
      <p className="-mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="min-w-0 truncate font-medium">{leida.nombre}</span>
        <span className="text-muted-foreground">
          {cuantas(leidas.length)} en {leida.slides.length} slides
          {!leida.comentarios.falta && ` · ${leida.comentarios.texto}`}
        </span>
        <button type="button" onClick={onOtra} disabled={guardando} className="text-xs font-medium underline underline-offset-4">
          Elegir otra
        </button>
      </p>

      {leida.comentarios.falta && <p className="rounded-xl bg-primary/20 p-3 text-sm">{leida.comentarios.texto}</p>}

      {otroMes && (
        <div className="rounded-xl bg-primary/20 p-3 text-sm">
          <p>
            La de Slides es de <b className="font-semibold">{nombreMes(otroMes.anio, otroMes.mes)}</b> y esta presentación, de {nombreMes(plani.anio, plani.mes)}.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[
              { este: false, texto: `Dejar los días en ${nombreMes(otroMes.anio, otroMes.mes)}` },
              { este: true, texto: `Pasarlos a ${nombreMes(plani.anio, plani.mes)}` },
            ].map((o) => (
              <button
                key={o.texto}
                type="button"
                aria-pressed={enEste === o.este}
                onClick={() => {
                  setEnEste(o.este);
                  setCambios({});
                }}
                className={cn("h-8 rounded-full border px-3 text-xs font-medium", enEste === o.este ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-secondary")}
              >
                {o.texto}
              </button>
            ))}
          </div>
        </div>
      )}

      {leidas.length === 0 ? (
        <p className="rounded-xl bg-secondary/55 p-3 text-sm">
          No encontré piezas en la presentación. Cada slide tiene que decir el día (“Jueves 8”) y el formato (“Feed”, “Carrusel”, “Reel”, “Historia”) o el copy.
        </p>
      ) : (
        <div className="-mx-2 min-h-0 flex-1 space-y-4 overflow-y-auto px-2">
          {dias.map((d) => (
            <section key={d ?? "sin-dia"} aria-label={d ? etiquetaDia(d) : "Sin día"}>
              <h3 className="sticky top-0 z-10 bg-card pb-1 font-display text-2xl leading-tight">
                {d ? etiquetaDia(d) : "Sin día"}
                {d && !d.startsWith(`${plani.anio}-${String(plani.mes).padStart(2, "0")}`) && (
                  <span className="ml-2 font-sans text-xs text-muted-foreground">{nombreMes(Number(d.slice(0, 4)), Number(d.slice(5, 7)))}</span>
                )}
              </h3>
              <ul className="divide-y divide-foreground/[0.06] rounded-2xl border border-foreground/[0.06]">
                {filas
                  .filter((f) => f.l.fecha === d)
                  .map((f) => (
                    <Fila
                      key={f.l.clave}
                      {...f}
                      base={leidas.find((x) => x.clave === f.l.adaptaDe)}
                      onMarcar={(si) => setMarcas((m) => ({ ...m, [f.l.clave]: si }))}
                      onCambiar={(patch) => cambiar(f.l.clave, patch)}
                      onAparte={() => {
                        setAparte((a) => new Set(a).add(f.l.clave));
                        setMarcas((m) => ({ ...m, [f.l.clave]: true }));
                      }}
                    />
                  ))}
              </ul>
            </section>
          ))}
          {lectura.otros.length > 0 && (
            <p className="text-xs text-muted-foreground">
              No son piezas: {lectura.otros.map((o) => `${o.n} (${o.que})`).join(" · ")}.
            </p>
          )}
        </div>
      )}

      {leidas.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-foreground/[0.06] pt-4">
          <button
            type="button"
            onClick={traer}
            disabled={guardando || !van.length}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-foreground px-5 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
            {!van.length ? "Nada para traer" : nuevas && seSuman ? `Traer ${nuevas} y completar ${seSuman}` : nuevas ? `Traer ${cuantas(nuevas)}` : `Completar ${cuantas(seSuman)}`}
          </button>
          <span className="min-w-[12rem] flex-1 text-xs text-muted-foreground">Las imágenes de los slides no se traen: el material final se sube en cada pieza.</span>
        </div>
      )}
    </>
  );
}

/** Lo que se entendió de una pieza. El formato y el día se corrigen acá; lo demás, después en la pieza. */
function Fila({
  l,
  suma,
  dudosa,
  puede,
  va,
  base,
  onMarcar,
  onCambiar,
  onAparte,
}: {
  l: PiezaLeida;
  suma: ReturnType<typeof loQueSuma> | null;
  dudosa: boolean;
  puede: boolean;
  va: boolean;
  base?: PiezaLeida;
  onMarcar: (si: boolean) => void;
  onCambiar: (patch: Partial<PiezaLeida>) => void;
  onAparte: () => void;
}) {
  const herramientas = useHerramientas();
  const [entera, setEntera] = useState(false);
  const actual = `${l.formato}|${l.proporcion}`;
  const opciones = opcionesDe(herramientas.gif || l.formato === "banner");
  const indicaciones = textoDe(l);
  // Si no hay nada para traer, alcanza con decirlo.
  const nada = !!suma && !suma.que.length;
  const larga = l.copy.length + indicaciones.length > 220 || (l.copy + indicaciones).split("\n").length > 4;
  const nombre = `${FORMATOS[l.formato].label}${l.fecha ? ` del ${etiquetaDia(l.fecha).toLowerCase()}` : ""}`;

  return (
    <li className={cn("flex gap-3 p-3", !va && "bg-secondary/30")}>
      <input
        type="checkbox"
        checked={va}
        disabled={!puede}
        onChange={(e) => onMarcar(e.target.checked)}
        aria-label={`Traer ${nombre}`}
        className="mt-2 h-4 w-4 shrink-0 accent-foreground"
      />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="relative inline-flex items-center">
            <FormatIcon formato={l.formato} className="pointer-events-none absolute left-2.5 h-3.5 w-3.5" />
            <select
              value={actual}
              aria-label={`Formato: ${nombre}`}
              onChange={(e) => {
                const [formato, proporcion] = e.target.value.split("|") as [Formato, Proporcion];
                onCambiar({ formato, proporcion });
              }}
              className="h-8 rounded-full border border-foreground/[0.08] bg-card pl-8 pr-2 text-xs font-semibold"
            >
              {opciones.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.label}
                </option>
              ))}
            </select>
          </span>
          <input
            type="date"
            value={l.fecha ?? ""}
            aria-label={`Fecha: ${nombre}`}
            onChange={(e) => e.target.value && onCambiar({ fecha: e.target.value })}
            className={cn("h-8 rounded-full border bg-card px-2.5 text-xs", l.fecha ? "border-foreground/[0.08]" : "border-destructive")}
          />
          {l.hora && <span className="text-xs tabular-nums text-muted-foreground">{l.hora}</span>}
          {l.programada && <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Programada</span>}
          <span className="flex items-center gap-1 text-foreground/60">
            {l.plataformas.map((p) => (
              <PlatformIcon key={p} platform={p} className="h-3.5 w-3.5" />
            ))}
          </span>
          {base && base.fecha === l.fecha && l.formato === "historia" && (
            <span className="text-xs text-muted-foreground">Adapta {base.formato === "banner" || base.formato === "historia" ? "la pieza" : `el ${FORMATOS[base.formato].label.toLowerCase()}`} de ese día</span>
          )}
          <span className="ml-auto text-xs text-muted-foreground">
            {l.slides.length > 1 ? `Slides ${l.slides[0]} a ${l.slides[l.slides.length - 1]}` : `Slide ${l.slides[0]}`}
          </span>
        </div>

        {suma && (
          <p className="text-xs">
            {suma.que.length ? (
              <>
                <b className="font-semibold">Ya está en la app.</b> Le suma {enumerar(suma.que)}, sin tocar lo que tiene.
              </>
            ) : (
              <>
                <b className="font-semibold">Ya está en la app</b> y no hay nada nuevo.
              </>
            )}
            {suma.copyDistinto && " El copy es distinto: queda el de la app."}{" "}
            {!l.origen && (
              <button type="button" onClick={onAparte} className="font-medium underline underline-offset-4">
                {dudosa ? "Es otra pieza: crearla aparte" : "Crearla aparte"}
              </button>
            )}
          </p>
        )}

        {!nada && (
          <>
            <div className={cn("space-y-1.5 text-sm", !entera && larga && "max-h-[6.5rem] overflow-hidden [mask-image:linear-gradient(#000_60%,transparent)]")}>
              {l.copy ? <Dato que="Copy">{l.copy}</Dato> : !base && <p className="text-xs italic text-muted-foreground">Sin copy</p>}
              {indicaciones && <Dato que="Indicaciones">{indicaciones}</Dato>}
            </div>
            {larga && (
              <button type="button" onClick={() => setEntera(!entera)} aria-expanded={entera} className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                {entera ? "Ver menos" : "Ver todo"}
              </button>
            )}

            <Links que="Referencias" urls={l.referencias} />
            <Links que="Assets" urls={l.assets} />
          </>
        )}

        {(nada ? [] : l.avisos).map((a) => (
          <p key={a} className="flex gap-1.5 text-xs text-muted-foreground">
            <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0" /> <span className="min-w-0 break-words">{a}</span>
          </p>
        ))}
      </div>
    </li>
  );
}

const Dato = ({ que, children }: { que: string; children: ReactNode }) => (
  <p className="whitespace-pre-line break-words">
    <span className="text-xs font-medium text-muted-foreground">{que}: </span>
    {children}
  </p>
);

function Links({ que, urls }: { que: string; urls: string[] }) {
  if (!urls.length) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      <span className="font-medium text-muted-foreground">{que}:</span>
      {urls.map((u) => (
        <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="max-w-[16rem] truncate underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground">
          {u.replace(/^https?:\/\/(www\.)?/, "")}
        </a>
      ))}
    </p>
  );
}

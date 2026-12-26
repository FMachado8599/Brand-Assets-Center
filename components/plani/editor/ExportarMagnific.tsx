"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Check, ChevronRight, Circle, FileDown, Folder, Loader2, Search, TriangleAlert } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { useEquipo } from "@/hooks/useEquipo";
import { conectarUrl, refreshIntegraciones, useIntegraciones } from "@/hooks/useIntegraciones";
import { caminoDe, type CarpetaMagnific } from "@/lib/magnific/carpetas";
import {
  armarPlanMagnific,
  gruposDe,
  limpiarNodos,
  necesitaTexto,
  NODOS,
  nombrePlanMagnific,
  nombreSpace,
  resolverReferencias,
  type Grupo,
  type NodoId,
} from "@/lib/plani/magnific-space";
import type { Pieza, Plani } from "@/lib/plani/types";
import { fold } from "@/lib/redaccion/text";
import { anotarUso } from "@/lib/uso/registrar";
import { cn } from "@/lib/utils";
import { BotonMagnific } from "../BotonMagnific";

type Space = { id: string; url: string };
/** Lo que contesta GET /api/magnific/space. */
type Estado = {
  space: Space | null;
  /** Tenía Space, pero ya no se puede abrir. */
  perdido?: boolean;
  /** Las piezas que ya están en el Space. */
  hechas: string[];
  nodos: NodoId[];
  /** Lo elegido para la marca. */
  marca: { carpeta: string | null; nodos: NodoId[] } | null;
  /** Solo si todavía no hay Space. */
  carpetas?: CarpetaMagnific[];
  carpeta?: string | null;
};
type Fila = { pieza: string; dia: string; nombre: string; estado: "espera" | "armando" | "listo" | "error"; avisos: string[] };

const cuantas = (n: number) => `${n} ${n === 1 ? "pieza" : "piezas"}`;

async function pedir<T>(url: string, cuerpo?: unknown, method = "POST"): Promise<T> {
  const r = await fetch(url, cuerpo ? { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) } : { cache: "no-store" });
  const body = await r.json().catch(() => null);
  if (r.ok && body) return body as T;
  if (body?.sinConexion) refreshIntegraciones();
  throw new Error(body?.error ?? (r.status === 504 ? "Tardó demasiado" : `Error ${r.status}`));
}

/**
 * Pasa la presentación a Magnific. Cada una tiene su Space, siempre el mismo: la primera vez se crea y después se le
 * van sumando los días que se elijan, cada uno en su grupo. Las piezas van de a una, mostrando cómo sale cada una.
 * La plantilla (qué se crea por pieza) y la carpeta de Magnific se eligen una vez por marca y se pueden cambiar en
 * cada presentación. No genera nada: no gasta créditos.
 */
export function ExportarMagnific({
  open,
  onOpenChange,
  plani,
  cliente,
  tipo,
  piezas,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  plani: Plani;
  cliente: string;
  /** El nombre del tipo de presentación ("Planificación", "Leads / Ads"…). */
  tipo: string;
  piezas: Pieza[];
}) {
  const { data, loaded, magnificOk } = useIntegraciones();
  const { admin } = useEquipo();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [carpeta, setCarpeta] = useState<string | null>(null);
  const [nodos, setNodos] = useState<NodoId[]>([]);
  const [elegidas, setElegidas] = useState<Set<string>>(new Set());
  /** Las que se están pasando (o se pasaron recién); null mientras se elige. */
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  const grupos = useMemo(() => gruposDe(piezas), [piezas]);

  const cargar = useCallback(async () => {
    setError(null);
    setEstado(null);
    try {
      const r = await pedir<Estado>(`/api/magnific/space?plani=${plani.id}`);
      setEstado(r);
      setCarpeta(r.carpeta ?? null);
      setNodos(r.nodos);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [plani.id]);

  // Cada vez que se abre: en el medio pudo pasar piezas otra persona, o alguien borrarlas en Magnific.
  useEffect(() => {
    if (!open || !magnificOk || trabajando) return;
    setFilas(null);
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- al terminar de pasar no se recarga: se ve cómo salió.
  }, [open, magnificOk, cargar]);

  // De entrada van las que faltan.
  const hechas = useMemo(() => new Set(estado?.hechas), [estado?.hechas]);
  useEffect(() => {
    setElegidas(new Set(grupos.flatMap((g) => g.piezas.map((p) => p.pieza.id)).filter((id) => !hechas.has(id))));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- si alguien edita una pieza en el medio, no se pisa lo elegido.
  }, [hechas]);

  // Si cierran la pestaña a mitad de camino, el Space queda con las piezas que se llegaron a pasar.
  useEffect(() => {
    if (!trabajando) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [trabajando]);

  /** Pasa las que no estén listas, de a una: cada una se acomoda según dónde quedó la anterior. */
  const pasar = async (lista: Fila[], abrir: boolean) => {
    if (!estado || trabajando || !lista.length) return;
    // El Space se abre ahora, con el clic: más tarde el navegador lo bloquea. Si todavía no existe, la pestaña lo espera.
    if (abrir && estado.space) window.open(estado.space.url, "_blank", "noopener");
    const pestana = abrir && !estado.space ? window.open("", "_blank") : null;
    if (pestana) {
      pestana.opener = null;
      pestana.document.title = "Magnific";
      pestana.document.body.textContent = "Creando el Space en Magnific…";
    }
    setTrabajando(true);
    const actual = lista.map((f) => ({ ...f }));
    const mostrar = () => setFilas(actual.map((f) => ({ ...f })));
    const nuevas: string[] = [];
    try {
      const { space } = await pedir<{ space: Space }>("/api/magnific/space", { plani: plani.id, carpeta, nodos });
      pestana?.location.replace(space.url);
      const base: Estado = { space, hechas: estado.hechas, nodos, marca: estado.marca ?? { carpeta, nodos } };
      setEstado(base);
      for (const f of actual.filter((x) => x.estado !== "listo")) {
        f.estado = "armando";
        f.avisos = [];
        mostrar();
        try {
          const r = await pedir<{ hecha: boolean; avisos: string[] }>("/api/magnific/space/pieza", { pieza: f.pieza, nodos });
          if (r.hecha) nuevas.push(f.pieza);
          f.estado = "listo";
          f.avisos = r.avisos;
        } catch (e) {
          f.estado = "error";
          f.avisos = [(e as Error).message];
        }
        mostrar();
      }
      const fallas = actual.filter((f) => f.estado === "error").length;
      toast(fallas ? `No se ${fallas === 1 ? "pudo pasar 1 pieza" : `pudieron pasar ${fallas} piezas`} a Magnific` : "Ya está en Magnific", fallas ? "error" : "ok");
      setEstado({ ...base, hechas: [...new Set([...estado.hechas, ...nuevas])] });
    } catch (e) {
      pestana?.close();
      toast((e as Error).message, "error");
    } finally {
      setTrabajando(false);
    }
  };

  /** Guarda la plantilla y la carpeta sin pasar nada: para esta presentación o, con `marca`, para todas las de la marca. */
  const guardar = async (marca: boolean) => {
    if (!estado) return;
    try {
      await pedir("/api/magnific/space", { plani: plani.id, nodos, carpeta: space ? null : carpeta, marca }, "PUT");
      setEstado({ ...estado, nodos, carpeta, marca: marca ? { nodos, carpeta: space ? (estado.marca?.carpeta ?? null) : carpeta } : estado.marca });
      toast(marca ? `Guardado para ${cliente}` : "Guardado para esta presentación");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const aPasar = grupos.flatMap((g) => g.piezas.filter((p) => elegidas.has(p.pieza.id)).map((p): Fila => ({ pieza: p.pieza.id, dia: g.nombre, nombre: p.nombre, estado: "espera", avisos: [] })));

  const cambiarNodo = (id: NodoId) => setNodos(limpiarNodos(nodos.includes(id) ? nodos.filter((n) => n !== id) : [...nodos, id]));

  const repetidas = aPasar.filter((f) => hechas.has(f.pieza)).length;
  const space = estado?.space;
  const otraCarpeta = !space && carpeta !== (estado?.carpeta ?? null);
  const cambioAca = otraCarpeta || estado?.nodos.join() !== nodos.join();
  const cambioMarca = (otraCarpeta && carpeta !== estado?.marca?.carpeta) || estado?.marca?.nodos.join() !== nodos.join();
  const botonGuardar = (texto: string, marca: boolean) => (
    <button type="button" onClick={() => guardar(marca)} className="font-medium text-foreground underline underline-offset-4">
      {texto}
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{loaded && !magnificOk ? "Conectar a Magnific" : "Pasar a Magnific"}</DialogTitle>
          <DialogDescription>
            {space ? "Suma lo que elijas al" : "Crea el"} Space “{nombreSpace(plani, cliente, tipo)}”, con un grupo por día. No genera nada: no gasta créditos.
          </DialogDescription>
        </DialogHeader>

        {space && (
          <a href={space.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 self-start rounded-full border bg-card px-3 text-xs font-medium hover:bg-secondary">
            Abrir el Space <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        )}

        {!loaded ? (
          <div className="skeleton h-28 rounded-xl" />
        ) : filas ? (
          <Progreso filas={filas} trabajando={trabajando} onReintentar={() => pasar(filas, false)} onSeguir={() => setFilas(null)} />
        ) : !magnificOk ? (
          <div className="rounded-xl bg-secondary/55 p-3 text-sm">
            <p className="font-medium">Magnific todavía no está conectado.</p>
            {admin && data?.listo.secreto ? (
              <BotonMagnific href={conectarUrl("magnific")} label="Conectar a Magnific" className="mt-3" />
            ) : (
              <p className="mt-0.5 text-xs text-muted-foreground">{admin ? "Falta configurar INTEGRACIONES_SECRET en el servidor." : "Lo conecta un admin de la app, en Presentaciones → Conexiones."}</p>
            )}
          </div>
        ) : error ? (
          <div className="rounded-xl bg-primary/20 p-3 text-sm">
            {error}{" "}
            <button type="button" onClick={cargar} className="font-medium underline underline-offset-4">
              Reintentar
            </button>
          </div>
        ) : !estado ? (
          <div className="skeleton h-64 rounded-xl" />
        ) : (
          <>
            {estado.perdido && <p className="rounded-xl bg-[#8A6A3B]/[0.09] p-3 text-xs">El Space que tenía ya no se puede abrir en Magnific (lo borraron o es de otra cuenta). Se crea uno nuevo.</p>}
            <ElegirPiezas grupos={grupos} hechas={hechas} elegidas={elegidas} onCambio={setElegidas} />

            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">Qué se crea por pieza</p>
              <div className="flex flex-wrap gap-1.5">
                {NODOS.map((n) => {
                  const va = nodos.includes(n.id);
                  const fijo = n.id === "texto" && necesitaTexto(nodos);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      aria-pressed={va}
                      disabled={fijo}
                      title={fijo ? "El Assistant y los generadores trabajan a partir del texto" : n.detalle}
                      onClick={() => cambiarNodo(n.id)}
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium",
                        va ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-secondary"
                      )}
                    >
                      {va && <Check className="h-3.5 w-3.5" />}
                      {n.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                {nodos.length ? "Quedan conectados entre sí. Si unas piezas llevan otra cosa, pasalas aparte." : "Elegí al menos uno."}
              </p>
            </div>

            {estado.carpetas && <ElegirCarpeta carpetas={estado.carpetas} valor={carpeta} onCambio={setCarpeta} />}

            {nodos.length > 0 && (space || carpeta) && (cambioAca || cambioMarca) && (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {estado.marca ? (
                  <>
                    Guardar el cambio: {cambioAca && botonGuardar("solo en esta presentación", false)}
                    {cambioMarca && botonGuardar(`en todas las de ${cliente}`, true)}
                  </>
                ) : (
                  <>Al pasarla queda así para todas las de {cliente}. {botonGuardar("Guardarlo sin pasar nada", true)}</>
                )}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => pasar(aPasar, true)}
                disabled={trabajando || !aPasar.length || !nodos.length || !(space || carpeta)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {trabajando && <Loader2 className="h-4 w-4 animate-spin" />}
                {trabajando ? "Creando el Space…" : `${space ? "Pasar" : "Crear el Space con"} ${cuantas(aPasar.length)}`}
              </button>
              {repetidas > 0 && (
                <span className="flex-1 text-xs text-muted-foreground">
                  {repetidas === 1 ? "1 ya está en el Space: se agrega otra vez, en una fila nueva." : `${repetidas} ya están en el Space: se agregan otra vez, en filas nuevas.`}
                </span>
              )}
            </div>
          </>
        )}

        <BajarPlan plani={plani} cliente={cliente} tipo={tipo} piezas={piezas} />
      </DialogContent>
    </Dialog>
  );
}

/** Los días y sus piezas, para elegir cuáles van. */
function ElegirPiezas({ grupos, hechas, elegidas, onCambio }: { grupos: Grupo<Pieza>[]; hechas: Set<string>; elegidas: Set<string>; onCambio: (e: Set<string>) => void }) {
  const todas = grupos.flatMap((g) => g.piezas.map((p) => p.pieza.id));
  const faltan = todas.filter((id) => !hechas.has(id));
  const cambiar = (ids: string[], van: boolean) => {
    const nuevas = new Set(elegidas);
    ids.forEach((id) => (van ? nuevas.add(id) : nuevas.delete(id)));
    onCambio(nuevas);
  };
  const atajo = (texto: string, ids: string[]) => (
    <button type="button" onClick={() => onCambio(new Set(ids))} className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
      {texto}
    </button>
  );
  return (
    <div className="flex min-h-[9rem] flex-1 flex-col gap-1.5">
      <div className="flex items-center gap-3">
        <p className="flex-1 text-sm font-medium">Qué días van</p>
        {faltan.length > 0 && faltan.length < todas.length && atajo("Lo que falta", faltan)}
        {atajo("Todo", todas)}
        {atajo("Nada", [])}
      </div>
      <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto rounded-xl bg-secondary/40 px-3 py-2">
        {!grupos.length && <li className="py-1 text-sm text-muted-foreground">La presentación todavía no tiene piezas.</li>}
        {grupos.map((g) => {
          const ids = g.piezas.map((p) => p.pieza.id);
          const van = ids.filter((id) => elegidas.has(id)).length;
          return (
            <li key={g.fecha} className="py-1">
              <label className="flex cursor-pointer items-center gap-2 py-0.5 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={van === ids.length}
                  ref={(el) => {
                    if (el) el.indeterminate = van > 0 && van < ids.length;
                  }}
                  onChange={() => cambiar(ids, van < ids.length)}
                  className="h-4 w-4 accent-foreground"
                />
                {g.nombre}
              </label>
              <ul className="pl-6">
                {g.piezas.map(({ nombre, pieza }) => (
                  <li key={pieza.id}>
                    <label className="flex cursor-pointer items-center gap-2 py-0.5 text-sm">
                      <input type="checkbox" checked={elegidas.has(pieza.id)} onChange={(e) => cambiar([pieza.id], e.target.checked)} className="h-3.5 w-3.5 shrink-0 accent-foreground" />
                      <span className="min-w-0 flex-1 truncate">{nombre}</span>
                      {hechas.has(pieza.id) && (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                          <Check className="h-3 w-3" /> Ya está
                        </span>
                      )}
                    </label>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Cómo va cada pieza, y qué hacer cuando terminan. */
function Progreso({ filas, trabajando, onReintentar, onSeguir }: { filas: Fila[]; trabajando: boolean; onReintentar: () => void; onSeguir: () => void }) {
  const listas = filas.filter((f) => f.estado === "listo").length;
  const conError = filas.some((f) => f.estado === "error");
  return (
    <>
      <p className="text-sm text-muted-foreground">
        <b className="font-semibold tabular-nums text-foreground">{listas}</b> de {cuantas(filas.length)}
        {trabajando && " · podés seguir trabajando, pero no cierres la pestaña"}
      </p>
      <ul className="-mx-1 min-h-0 flex-1 divide-y divide-foreground/[0.06] overflow-y-auto px-1">
        {filas.map((p) => (
          <li key={p.pieza} className="flex gap-2.5 py-2 text-sm">
            <span className="mt-0.5 shrink-0" aria-hidden>
              {p.estado === "listo" ? (
                <Check className="h-4 w-4" />
              ) : p.estado === "armando" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : p.estado === "error" ? (
                <TriangleAlert className="h-4 w-4 text-destructive" />
              ) : (
                <Circle className="h-4 w-4 text-muted-foreground/40" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn("block", p.estado === "espera" && "text-muted-foreground")}>
                <span className="text-muted-foreground">{p.dia} ·</span> {p.nombre}
              </span>
              {p.avisos.map((a, i) => (
                <span key={i} className={cn("block break-words text-xs", p.estado === "error" ? "text-destructive" : "text-muted-foreground")}>
                  {a}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {!trabajando && (
        <div className="flex flex-wrap items-center gap-2">
          {conError && (
            <button type="button" onClick={onReintentar} className="inline-flex h-9 items-center rounded-full bg-foreground px-4 text-sm font-semibold text-background hover:opacity-90">
              Reintentar las que fallaron
            </button>
          )}
          <button type="button" onClick={onSeguir} className="inline-flex h-9 items-center rounded-full border bg-card px-4 text-sm font-medium hover:bg-secondary">
            Pasar más
          </button>
          {conError && <span className="flex-1 text-xs text-muted-foreground">Si en el Space quedó una pieza a medias, borrala: el reintento la arma de nuevo.</span>}
        </div>
      )}
    </>
  );
}

/**
 * Dónde se crea el Space, recorriendo la ruta de Magnific: hub (un proyecto), persona, marca. Entrar a una carpeta es
 * elegirla. También se puede buscar por el nombre.
 */
function ElegirCarpeta({ carpetas, valor, onCambio }: { carpetas: CarpetaMagnific[]; valor: string | null; onCambio: (id: string | null) => void }) {
  const [abierta, setAbierta] = useState(!valor);
  const [q, setQ] = useState("");
  const camino = useMemo(() => caminoDe(carpetas, valor), [carpetas, valor]);
  const lista = useMemo(() => {
    const palabras = fold(q.trim()).split(/\s+/).filter(Boolean);
    if (!palabras.length) return carpetas.filter((c) => c.madre === valor).sort((a, b) => a.ruta[a.ruta.length - 1].localeCompare(b.ruta[b.ruta.length - 1], "es"));
    return carpetas.filter((c) => palabras.every((p) => fold(c.ruta.join(" ")).includes(p))).slice(0, 100);
  }, [carpetas, q, valor]);
  const ir = (id: string | null) => {
    setQ("");
    onCambio(id);
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <p className="flex-1 text-sm font-medium">En qué carpeta se crea</p>
        {valor && (
          <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            {abierta ? "Listo" : "Cambiar"}
          </button>
        )}
      </div>
      <nav aria-label="Carpeta elegida" className="flex flex-wrap items-center gap-1 text-sm">
        <Folder className="mr-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
        {abierta && (
          <button type="button" onClick={() => ir(null)} className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Magnific
          </button>
        )}
        {camino.map((c, i) => (
          <span key={c.id} className="inline-flex items-center gap-1">
            {(i > 0 || abierta) && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" aria-hidden />}
            {i === camino.length - 1 || !abierta ? (
              <span className={cn(i === camino.length - 1 && "font-semibold")}>{c.ruta[c.ruta.length - 1]}</span>
            ) : (
              <button type="button" onClick={() => ir(c.id)} className="underline-offset-4 hover:underline">
                {c.ruta[c.ruta.length - 1]}
              </button>
            )}
          </span>
        ))}
      </nav>
      {abierta && (
        <>
          <label className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar una carpeta por el nombre…"
              className="h-9 w-full rounded-xl border border-foreground/[0.08] bg-background/60 pl-8 pr-3 text-sm outline-none focus:border-foreground/25"
            />
          </label>
          <ul aria-label="Carpetas de Magnific" className="max-h-36 overflow-y-auto">
            {lista.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => ir(c.id)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-secondary">
                  <Folder className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden />
                  <span className="min-w-0 flex-1 break-words">{q ? c.ruta.join(" / ") : c.ruta[c.ruta.length - 1]}</span>
                </button>
              </li>
            ))}
            {!lista.length && <li className="px-2.5 py-1.5 text-sm text-muted-foreground">{q ? "Ninguna carpeta con ese nombre." : "No tiene carpetas adentro: se crea acá."}</li>}
          </ul>
        </>
      )}
    </div>
  );
}

/** Lo mismo en un archivo, por si la app no está conectada: se le da a Claude con la conexión de Magnific. */
function BajarPlan({ plani, cliente, tipo, piezas }: { plani: Plani; cliente: string; tipo: string; piezas: Pieza[] }) {
  const [bajando, setBajando] = useState(false);
  const bajar = async () => {
    if (bajando) return;
    setBajando(true);
    try {
      // Los links de Pinterest e Instagram se leen con lo mismo que Descargas: el plan lleva las imágenes ya resueltas.
      const plan = await resolverReferencias(armarPlanMagnific(plani, cliente, tipo, piezas), async (url) => {
        const r = await fetch(`/api/descargas/info?url=${encodeURIComponent(url)}`);
        const data = await r.json().catch(() => null);
        if (!r.ok) throw new Error(data?.error ?? "No se pudo leer el link");
        return data;
      });
      const fallas = plan.grupos.flatMap((g) => g.piezas).flatMap((p) => p.referencias.filter((r) => r.error)).length;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(plan, null, 2)], { type: "application/json;charset=utf-8" }));
      a.download = nombrePlanMagnific(plani, cliente);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      anotarUso({ accion: "descarga", tipo: "archivo", formato: "json", item: cliente });
      toast(fallas ? `Plan descargado · ${fallas} link${fallas === 1 ? "" : "s"} no se pudieron leer (figuran con su error)` : "Plan para Magnific descargado");
    } finally {
      setBajando(false);
    }
  };
  return (
    <button type="button" onClick={bajar} className="inline-flex items-center gap-1.5 self-start text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
      {bajando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
      {bajando ? "Leyendo las referencias…" : "Bajar el plan en un archivo (.json)"}
    </button>
  );
}

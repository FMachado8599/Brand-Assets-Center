"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Loader2, MoreHorizontal, Presentation, RefreshCw, TriangleAlert } from "lucide-react";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toaster";
import { useEquipo } from "@/hooks/useEquipo";
import { conectarUrl, useIntegraciones } from "@/hooks/useIntegraciones";
import { refreshTipos } from "@/hooks/useTipos";
import { MESES } from "@/lib/plani/config";
import type { TipoPresentacion } from "@/lib/plani/tipos";
import type { Pieza, Plani } from "@/lib/plani/types";

/** Después del último cambio en la plani, cuánto esperar para actualizar la de Slides sola. */
const ESPERA = 15_000;

type Resultado = { hechos: number; pendientes: number; errores: { bloque: string; error: string }[]; avisos: string[]; esperar?: number; url: string };
type Estado = { fase: "quieto" } | { fase: "actualizando"; hechos: number; total: number | null; esperando?: boolean } | { fase: "error"; mensaje: string };

const linkSlides = (id: string) => `https://docs.google.com/presentation/d/${id}/edit`;
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

function hace(iso: string | null | undefined) {
  if (!iso) return null;
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  return new Date(iso).toLocaleDateString("es-UY", { day: "numeric", month: "short" });
}

/** Lo de cada pieza que se ve en los slides: si cambia, toca actualizar. */
function firmaDe(piezas: Pieza[]) {
  return JSON.stringify(
    piezas.map((p) => [
      p.id,
      p.fecha,
      p.hora,
      p.orden,
      p.formato,
      p.proporcion,
      p.plataformas,
      p.titulo,
      p.copys?.todas ?? p.copys,
      p.estado_agencia,
      p.estado_cliente,
      p.programada,
      p.adapta_de,
      p.slides?.length ?? 0,
      p.anuncio,
      (p.medios ?? []).filter((m) => m.rol !== "referencia").map((m) => m.drive_id),
    ])
  );
}

/**
 * La presentación en Google Slides, en una fila debajo de la carpeta de Drive: crearla (se copia la
 * plantilla del tipo), abrirla y tenerla al día. Se actualiza sola un rato después de cada cambio en
 * la plani, y con el botón. En un solo sentido: lo que se toque en Slides no vuelve a la app (y si
 * cambia una pieza, sus slides se rehacen).
 */
export function GoogleSlides({
  plani,
  tipo,
  marca,
  piezas,
  onCambio,
}: {
  plani: Plani;
  tipo: TipoPresentacion;
  marca: string;
  piezas: Pieza[];
  /** Para releer la presentación (quedó vinculada, se actualizó). */
  onCambio: () => void;
}) {
  const { driveOk, loaded, data } = useIntegraciones();
  const { admin } = useEquipo();
  const confirm = useConfirm();
  const [estado, setEstado] = useState<Estado>({ fase: "quieto" });
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [crearAbierto, setCrearAbierto] = useState(false);
  const [plantillaAbierta, setPlantillaAbierta] = useState(false);
  const corriendo = useRef(false);
  const otraVez = useRef(false);

  const slidesId = plani.slides_id ?? null;
  // onCambio cambia en cada render (es de usePlani): se lee de acá para no rehacer actualizar.
  const onCambioRef = useRef(onCambio);
  onCambioRef.current = onCambio;

  const actualizar = useCallback(
    async (rehacer = false) => {
      if (corriendo.current) {
        otraVez.current = true;
        return;
      }
      corriendo.current = true;
      let hechos = 0;
      setEstado({ fase: "actualizando", hechos: 0, total: null });
      try {
        let r: Resultado | null = null;
        for (let vuelta = 0; vuelta < 30; vuelta++) {
          const res = await fetch(`/api/slides/presentacion/${plani.id}/actualizar`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ rehacer: rehacer && vuelta === 0 }),
          });
          const body = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(body.error ?? "No se pudo actualizar la de Google Slides");
          r = body as Resultado;
          hechos += r.hechos;
          setEstado({ fase: "actualizando", hechos, total: hechos + r.pendientes, esperando: Boolean(r.esperar) });
          if (r.esperar) await dormir(r.esperar * 1000);
          else if (!r.pendientes) break;
        }
        setResultado(r);
        setEstado({ fase: "quieto" });
        if (r?.errores.length) toast(`Google Slides: ${r.errores.length === 1 ? "una pieza tuvo" : `${r.errores.length} piezas tuvieron`} problemas. Mirá el detalle en la fila de Slides.`, "error");
        onCambioRef.current();
      } catch (e) {
        setEstado({ fase: "error", mensaje: (e as Error).message });
      } finally {
        corriendo.current = false;
        if (otraVez.current) {
          otraVez.current = false;
          actualizar();
        }
      }
    },
    [plani.id]
  );
  const actualizarRef = useRef(actualizar);
  actualizarRef.current = actualizar;

  // Sola, un rato después del último cambio en las piezas (si siguen cambiando, se espera más).
  const firma = useMemo(() => firmaDe(piezas), [piezas]);
  const anterior = useRef<string | null>(null);
  useEffect(() => {
    if (!slidesId) return;
    if (anterior.current === null || anterior.current === firma) {
      anterior.current = firma;
      return;
    }
    anterior.current = firma;
    const t = setTimeout(() => actualizarRef.current(), ESPERA);
    return () => clearTimeout(t);
  }, [firma, slidesId]);

  const desvincular = async () => {
    const ok = await confirm({
      title: "¿Desvincular la de Google Slides?",
      description: "Deja de actualizarse sola. El archivo queda en el Drive, como está.",
      confirmLabel: "Desvincular",
      destructive: true,
    });
    if (!ok) return;
    const r = await fetch(`/api/slides/presentacion/${plani.id}`, { method: "DELETE" });
    if (!r.ok) return toast("No se pudo desvincular", "error");
    setResultado(null);
    onCambio();
  };

  if (!loaded || !data) return null;
  // Lo que falta para poder usarla se dice acá: si la fila no apareciera, nadie sabría que existe.
  const sinMigracion = plani.slides_id === undefined;
  if (!driveOk || sinMigracion) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border border-foreground/[0.06] bg-card px-3.5 py-2.5 text-sm">
        <Presentation className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">
          <b className="font-semibold">Google Slides.</b>{" "}
          <span className="text-muted-foreground">
            {sinMigracion
              ? "Falta correr supabase/migracion-presentaciones-slides.sql en Supabase."
              : !data.listo.google
                ? "Falta configurar Google en el servidor."
                : `Arma la presentación con las piezas y su material. Primero hay que conectar el Drive del estudio${admin ? "." : ": lo hace un admin de la app."}`}
          </span>
        </span>
        {!sinMigracion && data.listo.google && admin && (
          <a href={conectarUrl("google")} className="inline-flex h-8 items-center rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground hover:brightness-95">
            Conectar el Drive
          </a>
        )}
      </div>
    );
  }

  const problemas = [...(resultado?.errores.map((e) => `${e.bloque}: ${e.error}`) ?? []), ...(resultado?.avisos ?? [])];
  const plantilla = tipo.slides_plantilla;

  return (
    <>
      <div className="rounded-2xl border border-foreground/[0.06] bg-card px-3.5 py-2.5 text-sm">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Presentation className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">
            {slidesId ? (
              <span className="flex flex-wrap items-center gap-x-1.5">
                <b className="font-semibold">Google Slides</b>
                <span className="text-muted-foreground">
                  ·{" "}
                  {estado.fase === "actualizando"
                    ? estado.esperando
                      ? "Google pidió esperar un poco: sigue en un minuto…"
                      : estado.total
                        ? `Armando slides… ${estado.hechos} de ${estado.total}`
                        : "Actualizando…"
                    : estado.fase === "error"
                      ? null
                      : plani.slides_actualizada
                        ? `Al día ${hace(plani.slides_actualizada)}. Se actualiza sola con cada cambio.`
                        : "Todavía sin armar."}
                </span>
                {estado.fase === "error" && <span className="text-destructive">{estado.mensaje}</span>}
              </span>
            ) : plantilla ? (
              <span>
                <b className="font-semibold">Google Slides.</b>{" "}
                <span className="text-muted-foreground">Se copia la plantilla de {tipo.nombre} y cada pieza suma sus slides, con su material.</span>
              </span>
            ) : (
              <span>
                <b className="font-semibold">Google Slides.</b>{" "}
                <span className="text-muted-foreground">Para armarla sola, {tipo.nombre} necesita su plantilla de Slides.</span>
              </span>
            )}
          </span>
          {slidesId ? (
            <>
              <a
                href={linkSlides(slidesId)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-xs font-medium hover:bg-secondary"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Abrir
              </a>
              <button
                type="button"
                onClick={() => actualizar()}
                disabled={estado.fase === "actualizando"}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-xs font-medium hover:bg-secondary disabled:opacity-50"
              >
                {estado.fase === "actualizando" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Actualizar
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" aria-label="Más opciones de Google Slides" className="grid h-8 w-8 place-items-center rounded-full border bg-card hover:bg-secondary">
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    disabled={estado.fase === "actualizando"}
                    onSelect={async () => {
                      const ok = await confirm({
                        title: "¿Rehacer todos los slides de las piezas?",
                        description: "Se borran los slides de las piezas y se arman de nuevo desde los modelos (sirve si cambiaron los modelos). Lo que se haya retocado a mano en esos slides se pierde.",
                        confirmLabel: "Rehacer",
                      });
                      if (ok) actualizar(true);
                    }}
                  >
                    Rehacer todos los slides
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setPlantillaAbierta(true)}>Plantilla de {tipo.nombre}</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={desvincular} className="text-destructive">
                    Desvincular
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <button
              type="button"
              onClick={() => (plantilla ? setCrearAbierto(true) : setPlantillaAbierta(true))}
              className="inline-flex h-8 items-center rounded-full bg-foreground px-3 text-xs font-semibold text-background hover:opacity-90"
            >
              {plantilla ? "Crear en Slides" : "Elegir plantilla"}
            </button>
          )}
        </div>
        {problemas.length > 0 && estado.fase !== "actualizando" && (
          <details className="mt-2 rounded-xl bg-[#8A6A3B]/[0.07] px-3 py-2 text-xs">
            <summary className="flex cursor-pointer items-center gap-1.5 font-medium text-[#8A6A3B] dark:text-[#D4B27E]">
              <TriangleAlert className="h-3.5 w-3.5" /> {problemas.length === 1 ? "Un detalle" : `${problemas.length} detalles`} de la última actualización
            </summary>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted-foreground">
              {problemas.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <CrearSlides
        open={crearAbierto}
        onOpenChange={setCrearAbierto}
        plani={plani}
        sugerido={`${marca} - ${tipo.nombre} ${MESES[plani.mes - 1]} ${plani.anio}`}
        tipoNombre={tipo.nombre}
        onCreada={() => {
          setCrearAbierto(false);
          onCambio();
          // Recién creada (o vinculada): se arman los slides con lo que ya hay.
          actualizar();
        }}
      />
      <PlantillaTipo open={plantillaAbierta} onOpenChange={setPlantillaAbierta} tipo={tipo} />
    </>
  );
}

function CrearSlides({
  open,
  onOpenChange,
  plani,
  sugerido,
  tipoNombre,
  onCreada,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  plani: Plani;
  sugerido: string;
  tipoNombre: string;
  onCreada: () => void;
}) {
  const [nombre, setNombre] = useState("");
  const [otra, setOtra] = useState(false);
  const [carpeta, setCarpeta] = useState("");
  const [deOtra, setDeOtra] = useState(false);
  const [desde, setDesde] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (open) {
      setNombre(sugerido);
      setOtra(!plani.drive_carpeta_id);
      setCarpeta("");
      setDeOtra(false);
      setDesde("");
    }
  }, [open, sugerido, plani.drive_carpeta_id]);

  const enviar = async (cuerpo: Record<string, string>) => {
    setEnviando(true);
    const r = await fetch(`/api/slides/presentacion/${plani.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    const body = await r.json().catch(() => ({}));
    setEnviando(false);
    if (!r.ok) return toast(body.error ?? "No se pudo crear", "error");
    toast("Listo: la copia está en el Drive. Ahora se arman los slides de las piezas.");
    onCreada();
  };

  const input = "h-9 w-full rounded-full border border-foreground/[0.08] bg-card px-3.5 text-sm outline-none focus:border-foreground/25";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Crear en Google Slides</DialogTitle>
          <DialogDescription>Se hace una copia en el Drive y cada pieza suma sus slides, con su material. La app solo cambia la copia: la plantilla queda como está.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <label className="block space-y-1.5">
            <span className="eyebrow">Nombre</span>
            <input value={nombre} onChange={(e) => setNombre(e.target.value.slice(0, 150))} className={input} />
          </label>
          <fieldset className="space-y-2">
            <legend className="eyebrow mb-1.5">Dónde va</legend>
            {plani.drive_carpeta_id && (
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" checked={!otra} onChange={() => setOtra(false)} /> En la carpeta de la presentación
              </label>
            )}
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" checked={otra} onChange={() => setOtra(true)} /> En otra carpeta
            </label>
            {otra && <input value={carpeta} onChange={(e) => setCarpeta(e.target.value)} placeholder="Pegá el link de la carpeta: https://drive.google.com/drive/folders/…" className={input} />}
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="eyebrow mb-1.5">Copia de</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" checked={!deOtra} onChange={() => setDeOtra(false)} /> La plantilla de {tipoNombre}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" checked={deOtra} onChange={() => setDeOtra(true)} /> Otra presentación
            </label>
            {deOtra && (
              <>
                <input value={desde} onChange={(e) => setDesde(e.target.value)} placeholder="https://docs.google.com/presentation/d/…" className={input} />
                <p className="text-xs text-muted-foreground">Tiene que tener los slides modelo (al final, ocultos). Se copia: esa presentación no se toca.</p>
              </>
            )}
          </fieldset>
          <button
            type="button"
            disabled={enviando || !nombre.trim() || (otra && !carpeta.trim()) || (deOtra && !desde.trim())}
            onClick={() => enviar({ nombre: nombre.trim(), ...(otra ? { carpeta: carpeta.trim() } : {}), ...(deOtra ? { desde: desde.trim() } : {}) })}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-semibold text-background disabled:opacity-45"
          >
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />} Crear
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** "a, b y c" con lo que haya. */
const lista = (partes: (string | false | undefined)[]) => {
  const p = partes.filter((x): x is string => !!x);
  return p.length > 1 ? `${p.slice(0, -1).join(", ")} y ${p[p.length - 1]}` : (p[0] ?? "");
};

type InfoPlantilla = { id: string; nombre: string; url: string; modelos: string[]; cierre: boolean; calendario?: boolean; feed?: boolean; logo?: boolean; avisos: string[] };

/** La plantilla de Google Slides de un tipo: verla, cambiarla o sacarla (quien creó el tipo o un admin). */
function PlantillaTipo({ open, onOpenChange, tipo }: { open: boolean; onOpenChange: (o: boolean) => void; tipo: TipoPresentacion }) {
  const [info, setInfo] = useState<InfoPlantilla | null>(null);
  const [cargando, setCargando] = useState(false);
  const [link, setLink] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLink("");
    setInfo(null);
    if (!tipo.slides_plantilla) return;
    setCargando(true);
    fetch(`/api/slides/plantilla?tipo=${encodeURIComponent(tipo.id)}`)
      .then((r) => r.json())
      .then((b) => setInfo(b.plantilla ?? null))
      .catch(() => null)
      .finally(() => setCargando(false));
  }, [open, tipo.id, tipo.slides_plantilla]);

  const guardar = async (valor: string) => {
    setGuardando(true);
    const r = await fetch("/api/slides/plantilla", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo: tipo.id, link: valor }),
    });
    const body = await r.json().catch(() => ({}));
    setGuardando(false);
    if (!r.ok) return toast(body.error ?? "No se pudo guardar la plantilla", "error");
    await refreshTipos();
    setInfo(body.plantilla ?? null);
    setLink("");
    toast(valor ? `Listo: ${tipo.nombre} usa esa plantilla` : `${tipo.nombre} quedó sin plantilla`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Plantilla de Slides · {tipo.nombre}</DialogTitle>
          <DialogDescription>La presentación de Google Slides que se copia para cada {tipo.nombre.toLowerCase()}. Es la misma para todo el estudio.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          {cargando ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Leyendo la plantilla…
            </p>
          ) : info ? (
            <div className="space-y-1.5 rounded-xl bg-secondary/60 p-3">
              <a href={info.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold hover:underline">
                {info.nombre} <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <p className="text-xs text-muted-foreground">Modelos: {info.modelos.join(", ")}.</p>
              {(info.calendario || info.feed || info.logo) && (
                <p className="text-xs text-muted-foreground">
                  También {lista([info.calendario && "tiene al día el calendario", info.feed && (info.calendario ? "el feed" : "tiene al día el feed"), info.logo && "pone el logo de la marca"])}.
                </p>
              )}
              {!info.cierre && <p className="text-xs text-muted-foreground">Sin slide de cierre marcado: los de las piezas van antes de los modelos.</p>}
              {info.avisos.map((a, i) => (
                <p key={i} className="text-xs text-[#8A6A3B] dark:text-[#D4B27E]">
                  {a}
                </p>
              ))}
            </div>
          ) : tipo.slides_plantilla ? (
            <p className="text-xs text-destructive">No se pudo leer la plantilla guardada: puede que la hayan borrado.</p>
          ) : null}

          <details className="rounded-xl border border-foreground/[0.06] px-3 py-2 text-xs text-muted-foreground" open={!tipo.slides_plantilla}>
            <summary className="cursor-pointer font-medium text-foreground">Cómo se marca una plantilla</summary>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              <li>
                Cada slide modelo lleva en las notas del orador <code>app: post 4:5</code>, <code>app: post 1:1</code>, <code>app: carrusel</code>,{" "}
                <code>app: carrusel slides</code>, <code>app: reel</code>, <code>app: historia</code> o <code>app: historias</code>. Van al final, ocultos.
              </li>
              <li>
                El slide de cierre lleva <code>app: cierre</code>: los de las piezas van justo antes.
              </li>
              <li>
                En el texto: <code>{"{{fecha}}"}</code>, <code>{"{{copy}}"}</code>, <code>{"{{hora}}"}</code>, <code>{"{{enlace}}"}</code>, <code>{"{{estado agencia}}"}</code>,{" "}
                <code>{"{{estado cliente}}"}</code>, <code>{"{{titulo}}"}</code>, <code>{"{{redes}}"}</code>, <code>{"{{cta}}"}</code>. En la portada: <code>{"{{mes}}"}</code>,{" "}
                <code>{"{{año}}"}</code>, <code>{"{{marca}}"}</code>.
              </li>
              <li>
                Los estados van resaltados solo cuando corresponde: el de la agencia si la pieza está programada, el del cliente si la aprobó. Se usa el color
                de resaltado que tenga alguno de los dos en el modelo (si ninguno tiene, verde).
              </li>
              <li>
                En el texto alternativo de cada lugar: <code>app: imagen 1</code>, <code>app: imagen 2</code>…, <code>app: portada</code> (la tapa del reel) y{" "}
                <code>app: redes</code> en cada ícono de red.
              </li>
              <li>
                El calendario lleva <code>app: calendario</code> en las notas: la grilla dibujada con líneas y un número por día (<code>01</code> a <code>31</code>). En la
                leyenda, el punto de los posteos lleva <code>app: punto post</code> y el de las historias <code>app: punto historia</code> en el texto alternativo.
              </li>
              <li>
                El feed lleva <code>app: feed</code> en las notas, y cada lugar (una imagen) <code>app: feed 1</code>, <code>app: feed 2</code>… en el texto
                alternativo. Van solo los posteos, el más nuevo primero, como en el perfil.
              </li>
              <li>
                El lugar del logo de la marca (en la portada, por ejemplo la caja con la cruz) lleva <code>app: logo</code> en el texto alternativo. Va el
                primer logo de la ficha que tenga PNG o JPG, entero y centrado en ese lugar.
              </li>
            </ul>
          </details>

          <div className="space-y-1.5">
            <p className="eyebrow">{tipo.slides_plantilla ? "Cambiarla" : "Pegá el link de la plantilla"}</p>
            <div className="flex gap-1.5">
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://docs.google.com/presentation/d/…"
                className="h-9 min-w-0 flex-1 rounded-full border border-foreground/[0.08] bg-card px-3.5 text-sm outline-none focus:border-foreground/25"
              />
              <button
                type="button"
                disabled={guardando || !link.trim()}
                onClick={() => guardar(link.trim())}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-40"
              >
                {guardando && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Usar
              </button>
            </div>
            <p className="text-xs text-muted-foreground">La cuenta del Drive del estudio la tiene que poder ver.</p>
          </div>
          {tipo.slides_plantilla && (
            <button type="button" disabled={guardando} onClick={() => guardar("")} className="text-xs font-medium text-destructive hover:underline">
              Sacar la plantilla de {tipo.nombre}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

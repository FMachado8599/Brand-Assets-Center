"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Check, Circle, FileDown, Folder, Loader2, Search, TriangleAlert } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { useEquipo } from "@/hooks/useEquipo";
import { conectarUrl, refreshIntegraciones, useIntegraciones } from "@/hooks/useIntegraciones";
import type { CarpetaMagnific } from "@/lib/magnific/carpetas";
import { armarPlanMagnific, nombrePlanMagnific, nombreSpace, panelesDe, resolverReferencias } from "@/lib/plani/magnific-space";
import type { Pieza, Plani } from "@/lib/plani/types";
import { fold } from "@/lib/redaccion/text";
import { anotarUso } from "@/lib/uso/registrar";
import { cn } from "@/lib/utils";

type Space = { id: string; url: string; bibliaId: string | null; bibliaDe: string | null };
type Panel = { pieza: string; nombre: string; estado: "espera" | "armando" | "listo" | "error"; avisos: string[] };

const PERSONAL = "";

async function pedir<T>(url: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(url, cuerpo ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) } : { cache: "no-store" });
  const body = await r.json().catch(() => null);
  if (r.ok && body) return body as T;
  if (body?.sinConexion) refreshIntegraciones();
  throw new Error(body?.error ?? (r.status === 504 ? "Tardó demasiado" : `Error ${r.status}`));
}

/**
 * Pasa la presentación a Magnific: crea el Space del mes y le arma un panel por pieza, de a uno, mostrando
 * cómo va. No genera imágenes (no gasta créditos): deja todo conectado para que quien diseña le dé a generar.
 * Siempre crea un Space nuevo; los que ya existen no se tocan.
 */
export function ExportarMagnific({
  open,
  onOpenChange,
  plani,
  cliente,
  piezas,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  plani: Plani;
  cliente: string;
  piezas: Pieza[];
}) {
  const { data, loaded, magnificOk } = useIntegraciones();
  const { admin } = useEquipo();
  const [carpetas, setCarpetas] = useState<CarpetaMagnific[] | null>(null);
  const [errorCarpetas, setErrorCarpetas] = useState<string | null>(null);
  const [carpeta, setCarpeta] = useState<string>(PERSONAL);
  const [space, setSpace] = useState<Space | null>(null);
  const [paneles, setPaneles] = useState<Panel[]>([]);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  const aArmar = useMemo(() => panelesDe(piezas), [piezas]);

  const cargarCarpetas = useCallback(async () => {
    setErrorCarpetas(null);
    try {
      const r = await pedir<{ carpetas: CarpetaMagnific[]; sugerida: string | null }>(`/api/magnific/space?plani=${plani.id}`);
      setCarpetas(r.carpetas);
      setCarpeta(r.sugerida ?? PERSONAL);
    } catch (e) {
      setErrorCarpetas((e as Error).message);
    }
  }, [plani.id]);

  useEffect(() => {
    if (open && magnificOk && !carpetas) cargarCarpetas();
  }, [open, magnificOk, carpetas, cargarCarpetas]);

  // Si cierran la pestaña a mitad de camino, el Space queda con los paneles que se llegaron a armar.
  useEffect(() => {
    if (!trabajando) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [trabajando]);

  /** Arma los paneles que faltan, de a uno: cada uno va abajo del anterior. */
  const armar = async (s: Space, lista: Panel[], desde: string | null) => {
    const actual = lista.map((p) => ({ ...p }));
    let anterior = desde;
    let fallas = 0;
    for (const p of actual) {
      if (p.estado === "listo") continue;
      p.estado = "armando";
      p.avisos = [];
      setPaneles(actual.map((x) => ({ ...x })));
      try {
        const r = await pedir<{ panelId: string; avisos: string[] }>("/api/magnific/space/panel", {
          space: s.id,
          biblia: s.bibliaId,
          anterior,
          carpeta: carpeta || null,
          pieza: p.pieza,
        });
        anterior = r.panelId;
        setUltimo(anterior);
        p.estado = "listo";
        p.avisos = r.avisos;
      } catch (e) {
        fallas++;
        p.estado = "error";
        p.avisos = [(e as Error).message];
      }
      setPaneles(actual.map((x) => ({ ...x })));
    }
    toast(fallas ? `El Space quedó armado, pero ${fallas === 1 ? "falló 1 panel" : `fallaron ${fallas} paneles`}` : "El Space de Magnific está listo", fallas ? "error" : "ok");
  };

  const exportar = async () => {
    if (trabajando) return;
    setTrabajando(true);
    try {
      const r = await pedir<{ space: Space; paneles: { nombre: string; pieza: string }[] }>("/api/magnific/space", { plani: plani.id, carpeta: carpeta || null });
      const lista: Panel[] = r.paneles.map((p) => ({ ...p, estado: "espera", avisos: [] }));
      setSpace(r.space);
      setPaneles(lista);
      setUltimo(null);
      await armar(r.space, lista, null);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setTrabajando(false);
    }
  };

  const reintentar = async () => {
    if (!space || trabajando) return;
    setTrabajando(true);
    try {
      await armar(space, paneles, ultimo);
    } finally {
      setTrabajando(false);
    }
  };

  const listos = paneles.filter((p) => p.estado === "listo").length;
  const conError = paneles.some((p) => p.estado === "error");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Pasar a Magnific</DialogTitle>
          <DialogDescription>
            Crea el Space “{nombreSpace(plani, cliente)}” con un panel por pieza: las referencias, el producto, las indicaciones, el Assistant y el generador, todo conectado. No genera imágenes ni gasta créditos.
          </DialogDescription>
        </DialogHeader>

        {!loaded ? (
          <div className="skeleton h-28 rounded-xl" />
        ) : space ? (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="flex-1 text-muted-foreground">
                <b className="font-semibold tabular-nums text-foreground">{listos}</b> de {paneles.length} paneles
                {trabajando && " · podés seguir trabajando, pero no cierres la pestaña"}
              </span>
              <a href={space.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-xs font-medium hover:bg-secondary">
                Abrir el Space <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
            {!space.bibliaId && (
              <p className="rounded-xl bg-[#8A6A3B]/[0.09] p-3 text-xs">
                No se encontró la BIBLIA en ningún Space de planificaciones: los paneles van sin esa guía. Sumala a mano y conectala a los Assistant.
              </p>
            )}
            <ul className="-mx-1 min-h-0 flex-1 divide-y divide-foreground/[0.06] overflow-y-auto px-1">
              {paneles.map((p) => (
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
                    <span className={cn("block", p.estado === "espera" && "text-muted-foreground")}>{p.nombre}</span>
                    {p.avisos.map((a, i) => (
                      <span key={i} className={cn("block break-words text-xs", p.estado === "error" ? "text-destructive" : "text-muted-foreground")}>
                        {a}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
            {!trabajando && conError && (
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={reintentar} className="inline-flex h-9 items-center rounded-full bg-foreground px-4 text-sm font-semibold text-background hover:opacity-90">
                  Reintentar los que fallaron
                </button>
                <span className="flex-1 text-xs text-muted-foreground">Si en el Space quedó un panel a medias, borralo: el reintento lo arma de nuevo abajo.</span>
              </div>
            )}
          </>
        ) : magnificOk ? (
          <>
            {errorCarpetas ? (
              <div className="rounded-xl bg-primary/20 p-3 text-sm">
                {errorCarpetas}{" "}
                <button type="button" onClick={cargarCarpetas} className="font-medium underline underline-offset-4">
                  Reintentar
                </button>
              </div>
            ) : !carpetas ? (
              <div className="skeleton h-40 rounded-xl" />
            ) : (
              <ElegirCarpeta carpetas={carpetas} valor={carpeta} onCambio={setCarpeta} />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={exportar}
                disabled={!carpetas || trabajando || !aArmar.length}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {trabajando && <Loader2 className="h-4 w-4 animate-spin" />}
                {trabajando ? "Creando el Space…" : `Crear el Space · ${aArmar.length} ${aArmar.length === 1 ? "panel" : "paneles"}`}
              </button>
              <span className="flex-1 text-xs text-muted-foreground">Siempre crea uno nuevo: los Spaces que ya tenés no se tocan.</span>
            </div>
          </>
        ) : (
          <div className="rounded-xl bg-secondary/55 p-3 text-sm">
            <p className="font-medium">Magnific todavía no está conectado.</p>
            {admin && data?.listo.secreto ? (
              <a href={conectarUrl("magnific")} className="mt-2.5 inline-flex h-8 items-center rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground hover:brightness-95">
                Conectar Magnific
              </a>
            ) : (
              <p className="mt-0.5 text-xs text-muted-foreground">{admin ? "Falta configurar INTEGRACIONES_SECRET en el servidor." : "Lo conecta un admin de la app, en Presentaciones → Conexiones."}</p>
            )}
          </div>
        )}

        <BajarPlan plani={plani} cliente={cliente} piezas={piezas} />
      </DialogContent>
    </Dialog>
  );
}

function ElegirCarpeta({ carpetas, valor, onCambio }: { carpetas: CarpetaMagnific[]; valor: string; onCambio: (id: string) => void }) {
  const [q, setQ] = useState("");
  const elegida = carpetas.find((c) => c.id === valor);
  const lista = useMemo(() => {
    const palabras = fold(q.trim()).split(/\s+/).filter(Boolean);
    return carpetas.filter((c) => {
      const ruta = fold(c.ruta.join(" "));
      return palabras.every((p) => ruta.includes(p));
    });
  }, [carpetas, q]);
  const fila = (id: string, texto: string) => (
    <li key={id || "personal"}>
      <button
        type="button"
        role="radio"
        aria-checked={valor === id}
        onClick={() => onCambio(id)}
        className={cn("flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm", valor === id ? "bg-foreground text-background" : "hover:bg-secondary")}
      >
        <Folder className="h-3.5 w-3.5 shrink-0 opacity-60" />
        <span className="min-w-0 flex-1 break-words">{texto}</span>
        {valor === id && <Check className="h-3.5 w-3.5 shrink-0" />}
      </button>
    </li>
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <p className="text-sm">
        Se guarda en <b className="font-semibold">{elegida ? elegida.ruta.join(" / ") : "Personal"}</b>
      </p>
      <label className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar otra carpeta de Magnific…"
          className="h-9 w-full rounded-xl border border-foreground/[0.08] bg-background/60 pl-8 pr-3 text-sm outline-none focus:border-foreground/25"
        />
      </label>
      <ul role="radiogroup" aria-label="Carpeta de Magnific" className="max-h-56 min-h-0 flex-1 overflow-y-auto">
        {!q && fila(PERSONAL, "Personal (sin carpeta)")}
        {lista.slice(0, 200).map((c) => fila(c.id, c.ruta.join(" / ")))}
        {!lista.length && <li className="py-4 text-center text-sm text-muted-foreground">Ninguna carpeta con ese nombre.</li>}
      </ul>
    </div>
  );
}

/** Lo mismo en un archivo, por si la app no está conectada: se le da a Claude con la conexión de Magnific. */
function BajarPlan({ plani, cliente, piezas }: { plani: Plani; cliente: string; piezas: Pieza[] }) {
  const [bajando, setBajando] = useState(false);
  const bajar = async () => {
    if (bajando) return;
    setBajando(true);
    try {
      // Los links de Pinterest e Instagram se leen con lo mismo que Descargas: el plan lleva las imágenes ya resueltas.
      const plan = await resolverReferencias(armarPlanMagnific(plani, cliente, piezas), async (url) => {
        const r = await fetch(`/api/descargas/info?url=${encodeURIComponent(url)}`);
        const data = await r.json().catch(() => null);
        if (!r.ok) throw new Error(data?.error ?? "No se pudo leer el link");
        return data;
      });
      const fallas = plan.paneles.flatMap((p) => p.referencias.filter((r) => r.error)).length;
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

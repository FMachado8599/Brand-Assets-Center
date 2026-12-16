"use client";

import { useMemo, useState, type ComponentType } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowDownWideNarrow, ArrowRightLeft, ArrowUpRight, AtSign, Bell, BellOff, CalendarClock, CheckCheck, Clock, Columns3, FileText, Hand, Hash, Loader2, Mail, MessageCircle, Paperclip, Plus, RefreshCw, RotateCcw, Slack as SlackIcon, UserPlus } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Hint } from "@/components/ui/tooltip";
import { Avatar, BasecampGlyph, hace } from "@/components/tareas/comun";
import { marcarLeidas, refreshNotificaciones, useEstadoNotificaciones, useNotificaciones } from "@/hooks/useNotificaciones";
import { ponerPreferencia, usePreferenciasTareas } from "@/hooks/usePreferenciasTareas";
import { toast } from "@/components/ui/toaster";
import { useStoredState } from "@/hooks/useStoredState";
import { ROJO_VENCIDA, TONO } from "@/lib/board/flujo";
import { hasSupabase } from "@/lib/supabase";
import type { MensajeResumen } from "@/lib/correo/types";
import { refrescarFuentes, useFuentes, type MensajeSlack } from "@/lib/notificaciones/fuentes";
import {
  ABRIR_TAREA,
  etiqueta,
  NIVEL_LABEL,
  pasaFiltro,
  secciones,
  type Filtro,
  type Grupo,
  type Nivel,
  type Orden,
} from "@/lib/notificaciones/prioridad";
import { cn } from "@/lib/utils";
import { useAccount } from "./AccountProvider";

/** El rojo de lo urgente (el mismo de "Vencida" en el Board). Va de fondo con texto blanco: no se aclara de noche. */
const ROJO = ROJO_VENCIDA;

const FILTROS: { value: Filtro; label: string }[] = [
  { value: "para-mi", label: "Para mí" },
  { value: "menciones", label: "Menciones" },
  { value: "todo", label: "Todo" },
];

/**
 * De dónde: todo junto, o cada herramienta por separado. Cada pestaña aparece solo si esa herramienta
 * está conectada (Basecamp y la app, si hay avisos suyos; el correo, si tenés casilla; Slack, si el
 * estudio lo conectó).
 */
type Origen = "todo" | "basecamp" | "app" | "correo" | "slack";

/** Cuántas filas de correo y de Slack se ven en "Todo" (el resto, en su pestaña). */
const EN_TODO = 3;

/** Cuántas filas se ven de una sección que arranca cerrada (tus marcas, anteriores). */
const PLEGADA = 3;

/** La campanita se muestra con sesión y con la migración corrida (no carga nada: lo hace la campanita). */
export function useNotificacionesVisibles() {
  const account = useAccount();
  const n = useEstadoNotificaciones();
  return Boolean(account?.user) && hasSupabase && n.loaded && !n.sinMigracion;
}

export function NotificacionesPill() {
  const account = useAccount();
  const activo = Boolean(account?.user) && hasSupabase;
  const n = useNotificaciones({ activo });
  const visible = activo && n.loaded && !n.sinMigracion;
  const router = useRouter();
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useStoredState<Filtro>("notificaciones:filtro", "para-mi");
  const [orden, setOrden] = useStoredState<Orden>("notificaciones:orden", "prioridad");
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set());
  const [origenGuardado, setOrigen] = useStoredState<Origen>("notificaciones:origen", "todo");
  const yo = account?.user?.id ?? null;
  const fuentes = useFuentes(yo, abierto && visible);

  const hayBasecamp = n.grupos.some((g) => g.principal.origen === "basecamp");
  const hayApp = n.grupos.some((g) => g.principal.origen === "app");
  const correo = fuentes.correo.estado === "sin" || fuentes.correo.estado === "nada" ? null : fuentes.correo;
  const slack = fuentes.slack.estado === "sin" || fuentes.slack.estado === "nada" ? null : fuentes.slack;
  const mails = correo?.datos ?? [];
  const mailsSinLeer = mails.filter((m) => !m.leido).length;
  const slackMensajes = slack?.datos && "mensajes" in slack.datos ? slack.datos.mensajes : [];
  const slackMenciones = slackMensajes.filter((m) => m.mencion).length;

  const origenes: { id: Origen; label: string; cuenta?: number }[] = [
    { id: "todo", label: "Todo" },
    ...(hayBasecamp ? [{ id: "basecamp" as const, label: "Basecamp" }] : []),
    ...(hayApp ? [{ id: "app" as const, label: "App" }] : []),
    ...(correo ? [{ id: "correo" as const, label: "Correo", cuenta: mailsSinLeer }] : []),
    ...(slack ? [{ id: "slack" as const, label: "Slack", cuenta: slackMenciones }] : []),
  ];
  // Si la pestaña guardada ya no está (se desconectó algo), se ve todo.
  const origen: Origen = origenes.some((o) => o.id === origenGuardado) ? origenGuardado : "todo";
  const deAvisos = origen === "todo" || origen === "basecamp" || origen === "app";

  const grupos = useMemo(
    () => (origen === "basecamp" || origen === "app" ? n.grupos.filter((g) => g.principal.origen === origen) : n.grupos),
    [n.grupos, origen]
  );
  const lista = useMemo(() => secciones(grupos, filtro, orden), [grupos, filtro, orden]);
  const noLeidasVisibles = useMemo(
    () => (deAvisos ? grupos.filter((g) => pasaFiltro(g, filtro)).flatMap((g) => g.idsNoLeidas) : []),
    [grupos, filtro, deAvisos]
  );
  const marcasSinLeer = grupos.filter((g) => g.nivel === "marcas").length;
  const mencionesSinLeer = grupos.filter((g) => g.menciones > 0 && g.noLeidas > 0).length;

  if (!visible) return null;
  const { total, urgentes } = n.contador;

  const verEnBoard = (tareaId: number) => {
    setAbierto(false);
    if (pathname === "/board") window.dispatchEvent(new CustomEvent(ABRIR_TAREA, { detail: tareaId }));
    else router.push(`/board?tarea=${tareaId}`);
  };

  const abrirMail = (m: MensajeResumen) => {
    setAbierto(false);
    router.push(`/correo?carpeta=INBOX&uid=${m.uid}`);
  };

  const abrir = (g: Grupo) => {
    marcarLeidas(g.idsNoLeidas);
    const url = g.principal.app_url;
    // Lo que pasa adentro de la app (un comentario en una presentación) lleva ahí mismo.
    if (g.principal.enlace?.startsWith("/")) {
      setAbierto(false);
      router.push(g.principal.enlace);
    } else if (url && g.principal.origen === "basecamp") window.open(url, "_blank", "noopener,noreferrer");
    else if (g.principal.tarea_id != null) verEnBoard(g.principal.tarea_id);
  };

  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <Hint label={urgentes ? `${urgentes} para vos, ahora` : "Notificaciones"}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={total ? `Notificaciones: ${total} sin leer${urgentes ? `, ${urgentes} urgentes` : ""}` : "Notificaciones"}
            className="floating-ink pointer-events-auto relative grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full transition-transform hover:scale-[1.02] active:scale-[0.98] data-[state=open]:scale-100"
          >
            <Bell className="h-5 w-5" />
            {total > 0 && (
              <span
                className={cn(
                  "absolute right-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-bold leading-none ring-2 ring-ink",
                  urgentes ? "text-white" : "bg-primary text-primary-foreground"
                )}
                style={urgentes ? { background: ROJO } : undefined}
              >
                {total > 9 ? "9+" : total}
              </span>
            )}
          </button>
        </PopoverTrigger>
      </Hint>
      <PopoverContent align="end" className="w-[26rem] p-0">
        <div className="flex items-center gap-2 px-4 pb-2 pt-3.5">
          <h2 className="flex-1 text-sm font-semibold">Notificaciones</h2>
          {noLeidasVisibles.length > 0 && (
            <button
              type="button"
              onClick={() => marcarLeidas(noLeidasVisibles)}
              className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              Marcar todo leído
            </button>
          )}
        </div>

        {origenes.length > 1 && (
          <div role="tablist" aria-label="De dónde" className="flex gap-1 overflow-x-auto px-4 pb-2 no-scrollbar">
            {origenes.map((o) => (
              <button
                key={o.id}
                type="button"
                role="tab"
                aria-selected={origen === o.id}
                onClick={() => setOrigen(o.id)}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-semibold transition-colors",
                  origen === o.id ? "bg-ink text-cream" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <IconoOrigen origen={o.id} className="h-3.5 w-3.5" />
                {o.label}
                {Boolean(o.cuenta) && (
                  <span className={cn("rounded-full px-1.5 text-[10.5px] tabular-nums", origen === o.id ? "bg-cream/15" : "bg-secondary")}>{o.cuenta}</span>
                )}
              </button>
            ))}
          </div>
        )}

        {deAvisos && (
        <div className="flex items-center gap-1.5 px-4 pb-2">
          <div role="tablist" aria-label="Qué notificaciones ver" className="flex flex-1 gap-1">
            {FILTROS.map((f) => {
              const cuenta = f.value === "para-mi" ? total : f.value === "menciones" ? mencionesSinLeer : 0;
              return (
                <button
                  key={f.value}
                  type="button"
                  role="tab"
                  aria-selected={filtro === f.value}
                  onClick={() => setFiltro(f.value)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition-colors",
                    filtro === f.value ? "bg-foreground text-background" : "bg-secondary/70 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {f.label}
                  {cuenta > 0 && <span className="tabular-nums opacity-70">{cuenta}</span>}
                </button>
              );
            })}
          </div>
          <Hint label={orden === "prioridad" ? "Lo urgente y lo tuyo primero. Tocá para ver por fecha." : "Por fecha. Tocá para ver lo urgente primero."}>
            <button
              type="button"
              onClick={() => setOrden(orden === "prioridad" ? "recientes" : "prioridad")}
              className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              {orden === "prioridad" ? <ArrowDownWideNarrow className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
              {orden === "prioridad" ? "Prioridad" : "Recientes"}
            </button>
          </Hint>
        </div>
        )}

        <div className="max-h-[min(68vh,34rem)] overflow-y-auto border-t pb-2">
          {origen === "correo" && correo && (
            <ListaCorreo fuente={correo} mails={mails} onAbrir={abrirMail} onRefrescar={() => refrescarFuentes(yo, true)} onTodo={() => (setAbierto(false), router.push("/correo"))} />
          )}
          {origen === "slack" && slack && <ListaSlack fuente={slack} mensajes={slackMensajes} />}
          {deAvisos && n.error && <p className="m-3 rounded-xl bg-primary/20 p-3 text-xs">{n.error}</p>}
          {deAvisos && !lista.length && !n.error && (
            <p className="px-6 py-10 text-center text-sm text-muted-foreground">
              {filtro === "menciones"
                ? "Nadie te nombró en las últimas semanas."
                : filtro === "todo"
                  ? origen === "app"
                    ? "Todavía no pasó nada en la app."
                    : "Todavía no llegó nada de Basecamp."
                  : "Nada nuevo para vos. Lo que te nombren, te asignen o pase en tus tareas aparece acá primero."}
            </p>
          )}
          {deAvisos && lista.map((s) => {
            const plegable = (s.nivel === "sin-apuro" || s.nivel === "marcas" || s.nivel === "leidas") && s.grupos.length > PLEGADA;
            const abierta = abiertas.has(s.nivel);
            const filas = plegable && !abierta ? s.grupos.slice(0, PLEGADA) : s.grupos;
            return (
              <section key={s.nivel}>
                <h3 className="eyebrow flex items-center gap-1.5 px-4 pb-1 pt-3 text-muted-foreground">
                  {s.nivel === "ahora" && <span className="h-1.5 w-1.5 rounded-full" style={{ background: ROJO }} />}
                  {s.nivel === "nuevas" ? "Sin leer" : NIVEL_LABEL[s.nivel as Nivel]}
                </h3>
                <ul>
                  {filas.map((g) => (
                    <Fila key={g.clave} g={g} onAbrir={() => abrir(g)} onBoard={g.principal.tarea_id != null ? () => verEnBoard(g.principal.tarea_id!) : undefined} />
                  ))}
                </ul>
                {plegable && (
                  <button
                    type="button"
                    onClick={() =>
                      setAbiertas((prev) => {
                        const next = new Set(prev);
                        if (next.has(s.nivel)) next.delete(s.nivel);
                        else next.add(s.nivel);
                        return next;
                      })
                    }
                    className="mx-4 mt-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    {abierta ? "Ver menos" : `Ver ${s.grupos.length - PLEGADA} más`}
                  </button>
                )}
              </section>
            );
          })}
          {deAvisos && filtro === "para-mi" && marcasSinLeer > 0 && (
            <button
              type="button"
              onClick={() => setFiltro("todo")}
              className="mx-4 mt-3 block w-[calc(100%-2rem)] rounded-xl bg-secondary/55 px-3 py-2 text-left text-xs text-muted-foreground hover:text-foreground"
            >
              {marcasSinLeer === 1 ? "Hay 1 novedad" : `Hay ${marcasSinLeer} novedades`} en tus marcas que no son para vos.{" "}
              <span className="font-medium text-foreground">Ver en Todo</span>
            </button>
          )}
          {origen === "todo" && correo && mailsSinLeer > 0 && (
            <section>
              <TituloSeccion icono={Mail} texto={`Correo · ${mailsSinLeer} sin leer`} onVer={() => setOrigen("correo")} />
              <ul>
                {mails
                  .filter((m) => !m.leido)
                  .slice(0, EN_TODO)
                  .map((m) => (
                    <FilaCorreo key={m.uid} m={m} onAbrir={() => abrirMail(m)} />
                  ))}
              </ul>
            </section>
          )}
          {origen === "todo" && slackMensajes.length > 0 && (
            <section>
              <TituloSeccion icono={SlackIcon} texto={slackMenciones ? `Slack · ${slackMenciones} ${slackMenciones === 1 ? "te nombra" : "te nombran"}` : "Slack · tus marcas"} onVer={() => setOrigen("slack")} />
              <ul>
                {(slackMenciones ? slackMensajes.filter((m) => m.mencion) : slackMensajes).slice(0, EN_TODO).map((m) => (
                  <FilaSlack key={`${m.canal_id}-${m.ts}`} m={m} />
                ))}
              </ul>
            </section>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** El ícono chico sobre la foto: qué pasó. */
const ICONO: Partial<Record<Grupo["tipo"], ComponentType<{ className?: string }>>> = {
  mencion: AtSign,
  asignacion: UserPlus,
  te_toca: Hand,
  comentario: MessageCircle,
  respuesta: MessageCircle,
  fecha: CalendarClock,
  reabierta: RotateCcw,
  nueva: Plus,
  movida: ArrowRightLeft,
  terminada: CheckCheck,
  publicada: FileText,
};

function iconoDe(g: Grupo): ComponentType<{ className?: string }> {
  return ICONO[g.tipo] ?? (g.principal.origen === "basecamp" ? BasecampGlyph : Columns3);
}

function Fila({ g, onAbrir, onBoard }: { g: Grupo; onAbrir: () => void; onBoard?: () => void }) {
  const n = g.principal;
  const Icono = iconoDe(g);
  const nueva = g.noLeidas > 0;
  const fuerte = g.nivel === "ahora";
  const tono = g.urgente && g.tono ? TONO[g.tono] : null;
  const titulo = n.titulo ?? n.proyecto ?? "Basecamp";
  const esRespuesta = n.kind === "comment_created";
  const otros = g.autores.length > 1 ? ` y ${g.autores.length - 1} más` : "";
  // La tarea (o la conversación) de la fila: se puede silenciar para que solo avise si te citan.
  const hilo = n.hilo_id ?? n.tarea_id;
  const { de } = usePreferenciasTareas();
  const silenciada = hilo != null && de(hilo).avisos === "citas";
  async function silenciar() {
    if (hilo == null) return;
    try {
      await ponerPreferencia(hilo, { avisos: "citas" });
      marcarLeidas(g.motivo === "mencion" || g.motivo === "asignacion" ? [] : g.idsNoLeidas);
      refreshNotificaciones();
      toast("De esta tarea solo te llega si te citan o te la pasan");
    } catch (e) {
      toast(e instanceof Error ? e.message : "No se pudo guardar", "error");
    }
  }

  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        onClick={onAbrir}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onAbrir();
          }
        }}
        className={cn(
          "group/fila relative flex cursor-pointer gap-3 px-4 py-2.5 outline-none transition-colors hover:bg-secondary/60 focus-visible:bg-secondary/60",
          !nueva && "opacity-70"
        )}
      >
        {fuerte && <span aria-hidden className="absolute inset-y-2 left-0 w-1 rounded-r-full" style={{ background: ROJO }} />}
        <span className="relative mt-0.5 shrink-0">
          <Avatar nombre={n.autor ?? "Basecamp"} url={n.autor_avatar} className="h-9 w-9 text-[11px]" />
          <span
            className={cn("absolute -bottom-1 -right-1 grid h-[18px] w-[18px] place-items-center rounded-full ring-2 ring-[hsl(var(--card))]", !fuerte && "bg-ink text-cream")}
            style={fuerte ? { background: ROJO, color: "#fff" } : undefined}
          >
            <Icono className="h-2.5 w-2.5" />
          </span>
        </span>

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold">
            <span style={fuerte ? { color: TONO.vencida.fg } : undefined} className={cn(!fuerte && "text-muted-foreground")}>
              {etiqueta(g)}
            </span>
            {tono && (
              <span className="rounded-full px-1.5 py-px text-[10px]" style={{ color: tono.fg, background: tono.bg }}>
                {tono.label}
              </span>
            )}
          </p>
          <p className={cn("truncate text-sm leading-snug", nueva ? "font-semibold" : "font-medium")}>
            {esRespuesta ? `Re: ${titulo}` : titulo}
          </p>
          {n.texto && <p className="line-clamp-2 text-xs leading-snug text-muted-foreground">{n.texto}</p>}
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {hace(g.fecha)}
            {n.autor ? ` · ${n.autor}${otros}` : ""}
            {n.brand_name || n.proyecto ? ` · ${n.brand_name ?? n.proyecto}` : ""}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end justify-between gap-1">
          {g.noLeidas > 0 ? (
            <span
              className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[10px] font-bold tabular-nums", !fuerte && "bg-secondary text-foreground")}
              style={fuerte ? { background: ROJO, color: "#fff" } : undefined}
              aria-label={`${g.noLeidas} sin leer`}
            >
              {g.noLeidas}
            </span>
          ) : (
            <span />
          )}
          {hilo != null && !silenciada && (
            <Hint label="Solo avisarme si me citan">
              <button
                type="button"
                aria-label="Solo avisarme si me citan"
                onClick={(e) => {
                  e.stopPropagation();
                  silenciar();
                }}
                className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-secondary hover:text-foreground focus:opacity-100 group-hover/fila:opacity-100"
              >
                <BellOff className="h-3.5 w-3.5" />
              </button>
            </Hint>
          )}
          {onBoard && n.origen === "basecamp" && (
            <Hint label="Ver en Status">
              <button
                type="button"
                aria-label="Ver en Status"
                onClick={(e) => {
                  e.stopPropagation();
                  marcarLeidas(g.idsNoLeidas);
                  onBoard();
                }}
                className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-secondary hover:text-foreground focus:opacity-100 group-hover/fila:opacity-100"
              >
                <Columns3 className="h-3.5 w-3.5" />
              </button>
            </Hint>
          )}
        </div>
      </div>
    </li>
  );
}

/* ───────────── Por origen: correo y Slack ───────────── */

function IconoOrigen({ origen, className }: { origen: Origen; className?: string }) {
  if (origen === "basecamp") return <BasecampGlyph className={className} />;
  if (origen === "app") return <Columns3 className={className} />;
  if (origen === "correo") return <Mail className={className} />;
  if (origen === "slack") return <SlackIcon className={className} />;
  return <Bell className={className} />;
}

function TituloSeccion({ icono: Icono, texto, onVer }: { icono: ComponentType<{ className?: string }>; texto: string; onVer: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-3">
      <h3 className="eyebrow flex items-center gap-1.5 text-muted-foreground">
        <Icono className="h-3 w-3" /> {texto}
      </h3>
      <button type="button" onClick={onVer} className="text-[11px] font-medium text-muted-foreground hover:text-foreground">
        Ver todo
      </button>
    </div>
  );
}

function Cargando() {
  return (
    <div className="space-y-2 p-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="skeleton h-12 rounded-xl" />
      ))}
    </div>
  );
}

function FilaCorreo({ m, onAbrir }: { m: MensajeResumen; onAbrir: () => void }) {
  const de = m.de[0];
  const nombre = de?.nombre || de?.email || "Sin remitente";
  return (
    <li>
      <button type="button" onClick={onAbrir} className={cn("flex w-full gap-3 px-4 py-2.5 text-left transition-colors hover:bg-secondary/60", m.leido && "opacity-70")}>
        <span className="relative mt-0.5 shrink-0">
          <Avatar nombre={nombre} className="h-9 w-9 text-[11px]" />
          <span className="absolute -bottom-1 -right-1 grid h-[18px] w-[18px] place-items-center rounded-full bg-ink text-cream ring-2 ring-[hsl(var(--card))]">
            <Mail className="h-2.5 w-2.5" />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] font-semibold text-muted-foreground">{nombre}</span>
          <span className={cn("block truncate text-sm leading-snug", m.leido ? "font-medium" : "font-semibold")}>{m.asunto || "(sin asunto)"}</span>
          <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
            {hace(m.fecha)}
            {m.adjuntos && <Paperclip className="h-3 w-3" />}
          </span>
        </span>
        {!m.leido && <span aria-label="Sin leer" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" />}
      </button>
    </li>
  );
}

function ListaCorreo({
  fuente,
  mails,
  onAbrir,
  onRefrescar,
  onTodo,
}: {
  fuente: { estado: string; error?: string };
  mails: MensajeResumen[];
  onAbrir: (m: MensajeResumen) => void;
  onRefrescar: () => void;
  onTodo: () => void;
}) {
  return (
    <section>
      <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-3">
        <h3 className="eyebrow text-muted-foreground">Recibidos</h3>
        <div className="flex items-center gap-1">
          <button type="button" onClick={onRefrescar} aria-label="Actualizar" className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground">
            {fuente.estado === "cargando" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          </button>
          <button type="button" onClick={onTodo} className="inline-flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground">
            Abrir Correo <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>
      </div>
      {fuente.estado === "error" && <p className="m-3 rounded-xl bg-primary/20 p-3 text-xs">{fuente.error ?? "No se pudo leer el correo."}</p>}
      {fuente.estado === "cargando" && !mails.length ? (
        <Cargando />
      ) : !mails.length && fuente.estado !== "error" ? (
        <p className="px-6 py-10 text-center text-sm text-muted-foreground">Recibidos está vacío.</p>
      ) : (
        <ul>
          {mails.map((m) => (
            <FilaCorreo key={m.uid} m={m} onAbrir={() => onAbrir(m)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function FilaSlack({ m }: { m: MensajeSlack }) {
  const cuando = new Date(Number(m.ts) * 1000).toISOString();
  const cuerpo = (
    <>
      <span className="relative mt-0.5 shrink-0">
        <Avatar nombre={m.autor} className="h-9 w-9 text-[11px]" />
        <span className="absolute -bottom-1 -right-1 grid h-[18px] w-[18px] place-items-center rounded-full bg-ink text-cream ring-2 ring-[hsl(var(--card))]">
          <SlackIcon className="h-2.5 w-2.5" />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold">
          {m.mencion && (
            <span className="inline-flex items-center gap-0.5" style={{ color: TONO.vencida.fg }}>
              <AtSign className="h-3 w-3" /> Te nombran
            </span>
          )}
          <span className="inline-flex items-center text-muted-foreground">
            <Hash className="h-3 w-3" />
            {m.canal}
          </span>
        </span>
        <span className="line-clamp-2 text-sm leading-snug">
          <span className="font-semibold">{m.autor}:</span> {m.texto || "(un archivo o un mensaje sin texto)"}
        </span>
        <span className="mt-0.5 block text-[11px] text-muted-foreground">{hace(cuando)}</span>
      </span>
    </>
  );
  return (
    <li>
      {m.link ? (
        <a href={m.link} target="_blank" rel="noopener noreferrer" className="flex gap-3 px-4 py-2.5 transition-colors hover:bg-secondary/60">
          {cuerpo}
        </a>
      ) : (
        <div className="flex gap-3 px-4 py-2.5">{cuerpo}</div>
      )}
    </li>
  );
}

function ListaSlack({ fuente, mensajes }: { fuente: { estado: string; error?: string; datos: { sinPermiso?: boolean; vinculado?: boolean } | null }; mensajes: MensajeSlack[] }) {
  const [soloMenciones, setSoloMenciones] = useState(false);
  if (fuente.estado === "cargando" && !fuente.datos) return <Cargando />;
  if (fuente.estado === "error" && !fuente.datos) return <p className="m-3 rounded-xl bg-primary/20 p-3 text-xs">{fuente.error ?? "No se pudo leer Slack."}</p>;
  if (fuente.datos?.sinPermiso)
    return (
      <p className="m-4 rounded-xl bg-secondary/60 p-3 text-xs leading-relaxed text-muted-foreground">
        Para ver acá lo que se habla en los canales de tus marcas, el bot de Slack necesita un permiso nuevo (leer los canales). Lo da un admin volviendo a
        conectar Slack en <span className="font-medium text-foreground">Ajustes → Slack</span>.
      </p>
    );
  const visibles = soloMenciones ? mensajes.filter((m) => m.mencion) : mensajes;
  return (
    <section>
      <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-3">
        <h3 className="eyebrow text-muted-foreground">Los canales de tus marcas</h3>
        {mensajes.some((m) => m.mencion) && (
          <button
            type="button"
            onClick={() => setSoloMenciones(!soloMenciones)}
            className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", soloMenciones ? "bg-foreground text-background" : "text-muted-foreground hover:bg-secondary")}
          >
            Solo donde te nombran
          </button>
        )}
      </div>
      {fuente.datos && fuente.datos.vinculado === false && (
        <p className="mx-4 mb-1 text-[11px] text-muted-foreground">Tu cuenta de Slack no está vinculada a la tuya: no se marca cuándo te nombran.</p>
      )}
      {!visibles.length ? (
        <p className="px-6 py-10 text-center text-sm text-muted-foreground">
          {soloMenciones ? "Nadie te nombró en los canales de tus marcas." : "Tus marcas todavía no tienen canal de Slack, o no se escribió nada."}
        </p>
      ) : (
        <ul>
          {visibles.map((m) => (
            <FilaSlack key={`${m.canal_id}-${m.ts}`} m={m} />
          ))}
        </ul>
      )}
    </section>
  );
}

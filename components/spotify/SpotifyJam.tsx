"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Download, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toaster";
import { useAccount } from "@/components/shell/AccountProvider";
import { useConfirm } from "@/components/ui/confirm";
import { useSpotifyJam } from "@/hooks/useSpotifyJam";
import { useStoredState } from "@/hooks/useStoredState";
import { ARCHIVO_EXTENSION } from "@/lib/spotify/extension";
import type { EstadoJam } from "@/lib/spotify/types";
import { cn } from "@/lib/utils";
import { avisarBurbuja, BURBUJA_KEY } from "./jam/JamBurbuja";
import { JamAhora } from "./jam/JamAhora";
import { JamCola } from "./jam/JamCola";
import { JamQr } from "./jam/JamQr";
import { apagado, pildoraVerde, resplandor } from "./jam/estilo";
import { useTic } from "./jam/piezas";

const CONECTAR = "/api/spotify/conectar?volver=/spotify";

/** El Jam entero en una página: lo que suena, la cola con el buscador, el QR y lo del DJ. */
export function SpotifyJam({ configurado }: { configurado: boolean }) {
  const account = useAccount();
  const { estado, error, posicion, sumar, refrescar } = useSpotifyJam(configurado, 8_000);
  const [burbuja, setBurbuja] = useStoredState<boolean>(BURBUJA_KEY, true);
  const [errorConexion, setErrorConexion] = useState<string | null>(null);
  useTic(Boolean(estado?.sonando));

  useEffect(() => {
    // Vuelta de /api/spotify/callback: ?spotify=conectado o ?spotify=error&motivo=…
    const params = new URLSearchParams(window.location.search);
    const resultado = params.get("spotify");
    if (!resultado) return;
    if (resultado === "conectado") toast("Listo: sos el DJ del Jam");
    else setErrorConexion(params.get("motivo") ?? "No se pudo conectar Spotify");
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const soyDJ = Boolean(estado?.dj && account?.user?.id === estado.dj.usuario);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      {/* Arriba del fold: todo el Jam entra en la pantalla (en compu); abajo, la explicación y lo del DJ. */}
      <section aria-label="El Jam" className="flex flex-col gap-4 pb-5 pt-20 lg:h-dvh">
        {errorConexion && <Aviso>{errorConexion}</Aviso>}
        {!configurado && (
          <Aviso>
            Faltan <code>SPOTIFY_CLIENT_ID</code>, <code>SPOTIFY_CLIENT_SECRET</code> o <code>INTEGRACIONES_SECRET</code> en las
            variables del servidor (ver README → Spotify).
          </Aviso>
        )}

        {/* El escenario: oscuro, con la luz verde de Spotify detrás. */}
        <div className="relative isolate overflow-clip rounded-[36px] bg-[#0a0a0a] p-3 shadow-[0_40px_100px_-40px_rgba(0,0,0,0.8)] sm:p-4 lg:min-h-0 lg:flex-1">
          <span aria-hidden className={cn(resplandor, "-left-24 -top-24 h-72 w-72 bg-[#1ed760]/20")} />
          <span aria-hidden className={cn(resplandor, "-bottom-32 right-0 h-80 w-[28rem] bg-[#1ed760]/10")} />
          {!estado ? (
            <Escenario>{error ?? (configurado ? "Leyendo el Jam…" : "Spotify no está configurado.")}</Escenario>
          ) : !estado.dj ? (
            <Escenario>
              <p className="text-2xl font-bold text-white">Todavía no hay Jam</p>
              <p className={cn("mx-auto mt-2 max-w-md text-sm", apagado)}>
                Quien lo arme tiene que tener Spotify Premium: arrancá un Jam en tu Spotify y conectá tu cuenta acá para ser el DJ.
              </p>
              <a href={CONECTAR} aria-disabled={!configurado} className={cn(pildoraVerde, "mt-6")}>
                Conectar Spotify y ser el DJ
              </a>
            </Escenario>
          ) : (
            // En compu: la cola a la izquierda, de punta a punta; a la derecha lo que suena y abajo el QR.
            // En el celular quedan en el orden del código: lo que suena, la cola y el QR.
            <div className="grid gap-3 sm:gap-4 lg:h-full lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_minmax(0,1fr)]">
              <JamAhora
                estado={estado}
                posicion={posicion()}
                className="lg:col-start-2 lg:row-start-1"
                acciones={
                  estado.link ? (
                    <a href={estado.link} target="_blank" rel="noopener noreferrer" className={cn(pildoraVerde, "flex-1")}>
                      Unirse al Jam
                      <ExternalLink className="h-4 w-4" aria-hidden />
                    </a>
                  ) : (
                    <span aria-disabled className={cn(pildoraVerde, "flex-1")} title="Todavía no llegó el link del Jam">
                      Unirse al Jam
                    </span>
                  )
                }
              />
              <JamCola
                estado={estado}
                sumar={sumar}
                className="lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:h-full"
                listaClassName="max-h-[28rem] lg:max-h-none"
              />
              <JamQr link={estado.link} ajustar className="lg:col-start-2 lg:row-start-2 lg:min-h-0" />
            </div>
          )}
        </div>
      </section>

      <div className="mt-10 text-center">
        <p className="eyebrow">Spotify</p>
        <h1 className="mt-2 font-display text-4xl leading-none tracking-[-0.01em] sm:text-5xl">El Jam del estudio</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">
          Una sola música para todos: el DJ la pone desde su Spotify y cualquiera suma canciones desde acá o desde la burbuja,
          en cualquier parte de la app. Para escucharla, unite al Jam desde Spotify.
        </p>
      </div>

      {estado?.dj && (
        <PanelDJ
          estado={{ dj: estado.dj, link: estado.link, extension: estado.extension ?? null }}
          soyDJ={soyDJ}
          configurado={configurado}
          alCambiar={refrescar}
        />
      )}

      <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
        <div>
          <p className="text-sm font-medium">Burbuja del Jam en toda la app</p>
          <p className="text-xs text-muted-foreground">Abajo a la derecha, en cualquier módulo. Ocultarla no cambia nada del Jam.</p>
        </div>
        <Switch
          checked={burbuja}
          onCheckedChange={(v) => {
            setBurbuja(v);
            avisarBurbuja(v);
          }}
          aria-label="Mostrar la burbuja del Jam en toda la app"
        />
      </div>
    </main>
  );
}

function PanelDJ({
  estado,
  soyDJ,
  configurado,
  alCambiar,
}: {
  estado: { dj: { nombre: string; spotify: string }; link: string | null; extension: EstadoJam["extension"] };
  soyDJ: boolean;
  configurado: boolean;
  alCambiar: () => void;
}) {
  const confirm = useConfirm();
  const [link, setLink] = useState(estado.link ?? "");
  const [guardando, setGuardando] = useState(false);
  useEffect(() => setLink(estado.link ?? ""), [estado.link]);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    const res = await fetch("/api/spotify/jam", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ link }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setGuardando(false);
    if (!res.ok) return toast(data.error ?? "No se pudo guardar el link", "error");
    toast(link.trim() ? "Link del Jam guardado" : "Link del Jam borrado");
    alCambiar();
  };

  const terminar = async () => {
    const ok = await confirm({
      title: "¿Terminar el Jam en la app?",
      description: "La burbuja desaparece para todos. Tu Spotify sigue igual: el Jam lo cerrás desde ahí.",
      confirmLabel: "Terminar",
      destructive: true,
    });
    if (!ok) return;
    const res = await fetch("/api/spotify/jam", { method: "DELETE" });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) return toast(data.error ?? "No se pudo terminar el Jam", "error");
    toast("Jam terminado");
    alCambiar();
  };

  return (
    <section aria-label="El DJ" className="mt-6 rounded-xl border bg-card p-4 sm:p-5">
      <p className="eyebrow">El DJ</p>
      {soyDJ ? (
        <>
          <p className="mt-2 text-sm">
            Sos vos, con tu cuenta de Spotify <strong className="font-semibold">{estado.dj.spotify}</strong>. Lo que suene en tu
            Spotify es lo que suena en el Jam.
          </p>
          <LinkAutomatico extension={estado.extension} hayLink={Boolean(estado.link)} alCambiar={alCambiar} />
          <p className="mt-5 text-sm font-medium">El link a mano</p>
          <form onSubmit={guardar} className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://spotify.link/…"
              aria-label="Link del Jam"
              inputMode="url"
            />
            <Button type="submit" disabled={guardando || link.trim() === (estado.link ?? "")}>
              Guardar link
            </Button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">
            Sin la extensión, o si deja de andar: en Spotify, Jam → Invitar → Copiar link, y pegalo acá. Con el link, la gente
            se une desde la burbuja o con el QR.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <a href={CONECTAR}>Volver a conectar Spotify</a>
            </Button>
            <Button variant="ghost" size="sm" onClick={terminar}>
              Terminar el Jam
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm">
            <strong className="font-semibold">{estado.dj.nombre}</strong> (en Spotify, {estado.dj.spotify}).
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            ¿Armás vos el Jam? Conectá tu Spotify y pasás a ser el DJ, en lugar de {estado.dj.nombre}.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <a href={CONECTAR} aria-disabled={!configurado}>
              Ser el DJ
            </a>
          </Button>
        </>
      )}
    </section>
  );
}

/**
 * La extensión del Spotify de escritorio del DJ (lib/spotify/extension.ts): manda el link sola cuando
 * arranca el Jam y lo saca cuando termina.
 */
function LinkAutomatico({
  extension,
  hayLink,
  alCambiar,
}: {
  extension: EstadoJam["extension"];
  hayLink: boolean;
  alCambiar: () => void;
}) {
  const confirm = useConfirm();
  const [descargando, setDescargando] = useState(false);

  const descargar = async () => {
    if (extension) {
      const ok = await confirm({
        title: "¿Descargar una extensión nueva?",
        description: "La que ya instalaste deja de andar: reemplazá el archivo en la carpeta de Spicetify y corré spicetify apply.",
        confirmLabel: "Descargar",
      });
      if (!ok) return;
    }
    setDescargando(true);
    const res = await fetch("/api/spotify/extension", { method: "POST" }).catch(() => null);
    setDescargando(false);
    if (!res) return toast("No se pudo armar la extensión", "error");
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      return toast(data.error ?? "No se pudo armar la extensión", "error");
    }
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = ARCHIVO_EXTENSION;
    a.click();
    // Se libera un rato después: si se libera enseguida, Safari pierde la descarga.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    toast("Extensión descargada: instalala con los pasos de abajo");
    alCambiar();
  };

  const estadoExtension = !extension
    ? "Con una extensión en tu Spotify de escritorio, el link aparece solo cuando armás el Jam y se va cuando termina."
    : !extension.visto
      ? "Descargada, todavía no avisó: instalala y dejá Spotify abierto (avisa en menos de un minuto)."
      : Date.now() - new Date(extension.visto).getTime() > 15 * 60_000
        ? `No avisa desde ${hace(extension.visto)}: ¿está cerrado Spotify en tu compu?`
        : `Andando: avisó ${hace(extension.visto)}${hayLink ? "" : ", sin Jam en tu Spotify"}.`;

  return (
    <div className="mt-4 rounded-lg border p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium">Link automático</p>
          <p className="mt-1 text-xs text-muted-foreground">{estadoExtension}</p>
        </div>
        <Button size="sm" variant={extension ? "outline" : "default"} onClick={descargar} disabled={descargando} className="shrink-0">
          <Download className="h-4 w-4" aria-hidden />
          {extension ? "Descargar de nuevo" : "Descargar la extensión"}
        </Button>
      </div>
      <details className="mt-3 text-xs text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">Cómo instalarla (una sola vez)</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-4">
          <li>
            En la compu donde ponés la música, instalá{" "}
            <a href="https://spicetify.app/docs/getting-started" target="_blank" rel="noopener noreferrer" className="underline">
              Spicetify
            </a>{" "}
            (le suma extensiones a la app de Spotify).
          </li>
          <li>
            Copiá <code>{ARCHIVO_EXTENSION}</code> a la carpeta <code>Extensions</code> de Spicetify (la abre{" "}
            <code>spicetify config-dir</code>).
          </li>
          <li>
            En la terminal: <code>spicetify config extensions {ARCHIVO_EXTENSION}</code> y después <code>spicetify apply</code>.
          </li>
          <li>Arrancá un Jam en ese Spotify: en unos segundos el link aparece acá y Spotify avisa que lo mandó.</li>
        </ol>
        <p className="mt-2">
          Si Spotify se actualiza y la extensión deja de andar, corré <code>spicetify backup apply</code>. Usa una parte de Spotify
          que no es pública: si Spotify la cambia, el link se pega a mano hasta que se arregle.
        </p>
      </details>
    </div>
  );
}

/** "recién", "hace 5 min", "hace 2 h" o la fecha. */
function hace(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `el ${new Date(iso).toLocaleDateString("es-UY", { day: "numeric", month: "short" })}`;
}

function Escenario({ children }: { children: ReactNode }) {
  return <div className={cn("flex h-full flex-col items-center justify-center px-4 py-16 text-center text-sm", apagado)}>{children}</div>;
}

function Aviso({ children }: { children: ReactNode }) {
  return <div className="shrink-0 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">{children}</div>;
}

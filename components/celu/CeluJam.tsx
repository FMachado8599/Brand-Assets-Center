"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { useAccount } from "@/components/shell/AccountProvider";
import { JamAhora } from "@/components/spotify/jam/JamAhora";
import { JamCola } from "@/components/spotify/jam/JamCola";
import { apagado, pildoraVerde, resplandor } from "@/components/spotify/jam/estilo";
import { useTic } from "@/components/spotify/jam/piezas";
import { conectarSpotify, PanelDJ } from "@/components/spotify/SpotifyJam";
import { toast } from "@/components/ui/toaster";
import { useEsAdmin } from "@/hooks/useEsAdmin";
import { useSpotifyJam } from "@/hooks/useSpotifyJam";
import { cn } from "@/lib/utils";
import { CeluTitulo } from "./CeluTitulo";

const CONECTAR = conectarSpotify("/celu/jam");

/**
 * El Jam en el celu: lo que suena, unirse desde Spotify y sumar canciones (todos). Armarlo y ser el
 * DJ es solo de los admins (el servidor también lo frena, ver /api/spotify/conectar).
 */
export function CeluJam({ configurado }: { configurado: boolean }) {
  const account = useAccount();
  const admin = useEsAdmin();
  const { estado, error, posicion, sumar, refrescar } = useSpotifyJam(configurado, 8_000);
  const [errorConexion, setErrorConexion] = useState<string | null>(null);
  useTic(Boolean(estado?.sonando));

  useEffect(() => {
    // Vuelta de /api/spotify/conectar o /callback: ?spotify=conectado o ?spotify=error&motivo=…
    const params = new URLSearchParams(window.location.search);
    const resultado = params.get("spotify");
    if (!resultado) return;
    if (resultado === "conectado") toast("Listo: sos el DJ del Jam");
    else setErrorConexion(params.get("motivo") ?? "No se pudo conectar Spotify");
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const soyDJ = Boolean(estado?.dj && account?.user?.id === estado.dj.usuario);

  return (
    <main className="mx-auto max-w-md px-4 pt-[5.5rem]">
      <CeluTitulo titulo="Jam" bajada="La música del estudio. Sumá canciones desde acá." />

      {errorConexion && <p className="mb-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-sm">{errorConexion}</p>}

      <div className="relative isolate overflow-clip rounded-[32px] bg-[#0a0a0a] p-3 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.8)]">
        <span aria-hidden className={cn(resplandor, "-left-24 -top-24 h-72 w-72 bg-[#1ed760]/20")} />
        <span aria-hidden className={cn(resplandor, "-bottom-32 right-0 h-80 w-80 bg-[#1ed760]/10")} />
        {!estado ? (
          <Vacio>{error ?? (configurado ? "Leyendo el Jam…" : "Spotify no está configurado.")}</Vacio>
        ) : !estado.dj ? (
          <Vacio>
            <p className="text-2xl font-bold text-white">Todavía no hay Jam</p>
            {admin ? (
              <>
                <p className={cn("mx-auto mt-2 max-w-xs text-sm", apagado)}>
                  Arrancá un Jam en tu Spotify (hace falta Premium) y conectá tu cuenta para ser el DJ.
                </p>
                <a href={CONECTAR} aria-disabled={!configurado} className={cn(pildoraVerde, "mt-6")}>
                  Conectar Spotify y ser el DJ
                </a>
              </>
            ) : (
              <p className={cn("mx-auto mt-2 max-w-xs text-sm", apagado)}>Lo arma un admin. Cuando arranque, acá vas a poder sumar canciones.</p>
            )}
          </Vacio>
        ) : (
          <div className="grid gap-3">
            <JamAhora
              estado={estado}
              posicion={posicion()}
              acciones={
                estado.link ? (
                  <a href={estado.link} target="_blank" rel="noopener noreferrer" className={cn(pildoraVerde, "flex-1")}>
                    Unirse al Jam
                    <ExternalLink className="h-4 w-4" aria-hidden />
                  </a>
                ) : (
                  <span aria-disabled className={cn(pildoraVerde, "flex-1")} title="El DJ todavía no pegó el link del Jam">
                    Unirse al Jam
                  </span>
                )
              }
            />
            <JamCola estado={estado} sumar={sumar} listaClassName="max-h-[26rem]" />
          </div>
        )}
      </div>

      {/* Lo del DJ: si sos vos, el link y terminarlo; si no, quién es (y, si sos admin, pasar a serlo). */}
      {estado?.dj && (
        <PanelDJ
          estado={{ dj: estado.dj, link: estado.link }}
          soyDJ={soyDJ}
          admin={admin}
          configurado={configurado}
          alCambiar={refrescar}
          conectar={CONECTAR}
        />
      )}
    </main>
  );
}

function Vacio({ children }: { children: React.ReactNode }) {
  return <div className={cn("flex flex-col items-center justify-center px-4 py-14 text-center text-sm", apagado)}>{children}</div>;
}

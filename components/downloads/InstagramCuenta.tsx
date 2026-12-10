"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, KeyRound, Loader2, Unplug } from "lucide-react";
import { PanelTitle } from "@/components/shell/ContextBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import type { InstagramCuenta } from "@/lib/downloads/types";
import { timeAgo } from "@/lib/redaccion/text";
import { PlatformIcon } from "./PlatformIcon";

/** GET /api/descargas/instagram: si el servidor puede guardar la cuenta, si quien entra es admin y la cuenta. */
export type InstagramEstado = { listo: boolean; admin: boolean; cuenta: InstagramCuenta | null };

export function useInstagramCuenta() {
  const [estado, setEstado] = useState<InstagramEstado | null>(null);
  const cargar = useCallback(async () => {
    try {
      const res = await fetch("/api/descargas/instagram", { cache: "no-store" });
      if (res.ok) setEstado(await res.json());
    } catch {}
  }, []);
  useEffect(() => {
    cargar();
  }, [cargar]);
  return { estado, cargar };
}

/** Lo que tiene que hacer un admin cuando la cuenta dejó de andar. */
export function avisoCuenta(cuenta: InstagramCuenta) {
  const usuario = cuenta.usuario ? `@${cuenta.usuario}` : "la cuenta";
  if (cuenta.estado === "verificar") {
    return `Instagram pidió confirmar que es la cuenta. Entrá a ${usuario} desde la app de Instagram, confirmá que fuiste vos y volvé a probar el link.`;
  }
  if (cuenta.estado === "vencida") return "Instagram cerró la sesión. Volvé a conectarla con una cookie nueva.";
  return null;
}

/**
 * El panel de admins para conectar la cuenta de Instagram del estudio. No se entra con usuario y contraseña
 * (Instagram frena los ingresos que llegan de un servidor): se pega la cookie sessionid de un navegador
 * donde se entró a la cuenta.
 */
export function InstagramCuentaPanel({ estado, onCambio }: { estado: InstagramEstado; onCambio: () => void }) {
  const cuenta = estado.cuenta;
  const [cambiando, setCambiando] = useState(false);
  const [sesion, setSesion] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const aviso = cuenta && avisoCuenta(cuenta);

  const conectar = async () => {
    if (!sesion.trim() || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/descargas/instagram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sesion }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? `El servidor respondió ${res.status}.`);
      toast(data.usuario ? `Cuenta @${data.usuario} conectada` : (data.aviso ?? "Cuenta guardada: se prueba con el primer posteo."));
      setSesion("");
      setCambiando(false);
      onCambio();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const desconectar = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/descargas/instagram", { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? `El servidor respondió ${res.status}.`);
      toast("Cuenta de Instagram desconectada");
      setConfirmar(false);
      onCambio();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="text-sm">
      <PanelTitle
        title="Cuenta de Instagram"
        hint="Para los posteos que Instagram solo muestra a una cuenta mayor de edad, como los de marcas de bebidas con alcohol. Se usa solo cuando el posteo no se ve sin ella, desde la PC de la oficina (la misma de YouTube)."
      />

      {!estado.listo ? (
        <p className="rounded-xl bg-primary/20 p-3 text-xs">Falta INTEGRACIONES_SECRET en las variables del servidor (al menos 32 caracteres).</p>
      ) : cuenta && !cambiando ? (
        <>
          <div className="flex items-center gap-2.5 rounded-2xl bg-secondary/55 p-3">
            <PlatformIcon platform="instagram" className="h-5 w-5" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{cuenta.usuario ? `@${cuenta.usuario}` : "Cuenta conectada"}</p>
              <p className="text-xs text-muted-foreground">
                Conectada {timeAgo(cuenta.conectada, Date.now())}
                {cuenta.conectada_por && ` por ${cuenta.conectada_por}`}
              </p>
            </div>
          </div>
          {!aviso && cuenta.sin_confirmar && (
            <p className="mt-2 text-xs text-muted-foreground">
              Instagram no dejó confirmar cuál es al conectarla. Se prueba con el primer posteo que la necesite.
            </p>
          )}
          {aviso && (
            <p className="mt-2 flex gap-2 rounded-xl bg-amber-100 p-2.5 text-xs text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
              <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
              {aviso}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {confirmar ? (
              <>
                <span className="mr-auto text-xs text-muted-foreground">¿Desconectarla?</span>
                <Button variant="ghost" size="sm" className="rounded-full" onClick={() => setConfirmar(false)} disabled={busy}>
                  Cancelar
                </Button>
                <Button variant="destructive" size="sm" className="rounded-full" onClick={desconectar} disabled={busy}>
                  {busy && <Loader2 className="animate-spin" />}
                  Desconectar
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" size="sm" className="rounded-full" onClick={() => setCambiando(true)}>
                  {cuenta.estado === "vencida" ? "Volver a conectar" : "Cambiar"}
                </Button>
                <Button variant="ghost" size="sm" className="rounded-full text-muted-foreground" onClick={() => setConfirmar(true)}>
                  <Unplug /> Desconectar
                </Button>
              </>
            )}
          </div>
        </>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            conectar();
          }}
        >
          <ol className="list-decimal space-y-1 pl-4 text-xs text-muted-foreground">
            <li>
              Abrí una ventana de incógnito y entrá a instagram.com con la cuenta. Tiene que tener cargada una fecha de nacimiento de mayor de
              edad.
            </li>
            <li>
              Apretá F12 (en Mac, Cmd + Opción + I) y andá a <b className="text-foreground">Application</b> →{" "}
              <b className="text-foreground">Cookies</b> → https://www.instagram.com.
            </li>
            <li>
              Copiá el valor de <b className="text-foreground">sessionid</b> y pegalo acá.
            </li>
            <li>Cerrá la ventana sin cerrar sesión: si cerrás sesión, deja de andar.</li>
          </ol>
          <label className="relative block">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="password"
              value={sesion}
              autoComplete="off"
              spellCheck={false}
              placeholder="sessionid"
              aria-label="La cookie sessionid de la cuenta de Instagram"
              className="pl-9 font-mono"
              onChange={(e) => setSesion(e.target.value)}
            />
          </label>
          <div className="flex items-center gap-2">
            <Button type="submit" size="sm" disabled={!sesion.trim() || busy} className="rounded-full">
              {busy && <Loader2 className="animate-spin" />}
              Conectar
            </Button>
            {cuenta && (
              <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={() => setCambiando(false)}>
                Cancelar
              </Button>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Mejor una cuenta del estudio que una personal: si baja mucho, Instagram la puede frenar. Se prueba antes de guardarla y queda
            cifrada: nadie la puede ver desde la app.
          </p>
        </form>
      )}
    </div>
  );
}

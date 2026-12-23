"use client";

import { Bell, BellOff, BellRing, Loader2 } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import { useAvisos } from "./useAvisos";

const TEXTO: Record<string, string> = {
  "instalar-primero": "En iPhone llegan solo con la app agregada a la pantalla de inicio. Agregala y abrila desde el ícono.",
  "no-soportado": "Este navegador no recibe avisos. En iPhone hace falta iOS 16.4 o más nuevo.",
  "sin-config": "Los avisos todavía no están listos en el servidor.",
  bloqueado: "Los bloqueaste. Para volver a activarlos: Ajustes del iPhone → Notificaciones → Herramientas.",
  apagado: "Te llega una notificación cuando alguien pide entrar. La tocás y caés acá.",
  activo: "Activados en este celu: cuando alguien pida entrar, te llega la notificación.",
};

/** La tarjeta de Acceso para prender o apagar los avisos de pedidos en este celu. */
export function CeluAvisos() {
  const { estado, ocupado, activar, desactivar, probar } = useAvisos();
  if (estado === "cargando") return <div className="skeleton mb-4 h-24 rounded-3xl" />;

  const activo = estado === "activo";
  const Icono = activo ? BellRing : estado === "bloqueado" ? BellOff : Bell;
  const boton = "inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold outline-none transition active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

  return (
    <section className="mb-4 rounded-3xl border bg-card p-4">
      <div className="flex gap-3">
        <span className={activo ? "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground" : "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary"}>
          <Icono className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="font-semibold">Avisos en este celu</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{TEXTO[estado]}</p>
        </div>
      </div>
      {(estado === "apagado" || activo) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {activo ? (
            <>
              <button
                type="button"
                className={`${boton} bg-foreground text-background`}
                onClick={async () => {
                  const e = await probar();
                  toast(e ?? "Listo: fijate si te llegó", e ? "error" : undefined);
                }}
              >
                Mandarme uno de prueba
              </button>
              <button
                type="button"
                disabled={ocupado}
                className={`${boton} border bg-background`}
                onClick={async () => {
                  const e = await desactivar();
                  toast(e ?? "Avisos apagados en este celu", e ? "error" : undefined);
                }}
              >
                Apagar
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={ocupado}
              className={`${boton} bg-foreground text-background`}
              onClick={async () => {
                const e = await activar();
                toast(e ?? "Avisos activados", e ? "error" : undefined);
              }}
            >
              {ocupado ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Bell className="h-4 w-4" aria-hidden />}
              Activar avisos
            </button>
          )}
        </div>
      )}
    </section>
  );
}

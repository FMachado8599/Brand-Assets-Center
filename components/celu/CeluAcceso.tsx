"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Inbox, Loader2, RotateCw, ShieldAlert, X } from "lucide-react";
import { pedirAuth } from "@/components/auth/piezas";
import { useConfirm } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toaster";
import { useEsAdminCargado } from "@/hooks/useEsAdmin";
import { quitarPedido, recargarPedidos, usePedidosAcceso, type PedidoAcceso } from "@/hooks/usePedidosAcceso";
import { cn } from "@/lib/utils";
import { CeluAvisos } from "./CeluAvisos";
import { CeluTitulo } from "./CeluTitulo";

/** "hace 5 min", "hace 3 h", "hace 2 días". */
function haceCuanto(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return `hace ${d} ${d === 1 ? "día" : "días"}`;
}

/**
 * Acceso en el celu: la gente que pidió entrar y espera que un admin la apruebe (lo mismo que los
 * pedidos de Ajustes → Accesos, que usa la misma API). Un toque para aprobar o rechazar; los dominios,
 * los mails sueltos y los links siguen en la compu.
 */
export function CeluAcceso() {
  const admin = useEsAdminCargado();
  const { pedidos, error } = usePedidosAcceso(admin === true);
  const confirm = useConfirm();
  const [resolviendo, setResolviendo] = useState<string | null>(null);
  const [recargando, setRecargando] = useState(false);

  if (admin === false) {
    return (
      <main className="mx-auto max-w-md px-4 pt-[5.5rem]">
        <section className="rounded-3xl border bg-card p-6 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
          <h1 className="mt-3 font-display text-3xl leading-none">Solo admins</h1>
          <p className="mt-2 text-sm text-muted-foreground">Acceso es para quienes aprueban a la gente nueva.</p>
          <Link href="/celu/jam" className="mt-4 inline-block text-sm font-semibold underline underline-offset-2">
            Ir al Jam
          </Link>
        </section>
      </main>
    );
  }

  const resolver = async (p: PedidoAcceso, accion: "aprobar" | "rechazar") => {
    const ok = await confirm(
      accion === "aprobar"
        ? {
            title: `¿Aprobar a ${p.nombre}?`,
            description: p.ya_tiene_cuenta
              ? `${p.email} ya tiene cuenta${p.ya_tiene_contrasena ? " con contraseña" : " (entra con Google)"}: si aprobás, la contraseña de este pedido pasa a valer para esa cuenta. Aprobá solo si te lo pidió esa persona.`
              : `Va a poder entrar con ${p.email} y la contraseña que eligió. Aprobá solo si sabés que el pedido es de esa persona.`,
            confirmLabel: "Aprobar",
          }
        : { title: `¿Rechazar a ${p.nombre}?`, description: "Se descarta el pedido y su contraseña.", confirmLabel: "Rechazar", destructive: true }
    );
    if (!ok) return;
    setResolviendo(p.id);
    const r = await pedirAuth<{ ok?: boolean }>("solicitudes", { id: p.id, accion });
    setResolviendo(null);
    if (!r.ok) {
      toast(r.error ?? "No se pudo", "error");
    } else {
      quitarPedido(p.id);
      toast(accion === "aprobar" ? `${p.nombre} ya puede entrar: avisale` : "Pedido rechazado");
    }
    void recargarPedidos();
  };

  const recargar = async () => {
    setRecargando(true);
    await recargarPedidos();
    setRecargando(false);
  };

  return (
    <main className="mx-auto max-w-md px-4 pt-[5.5rem]">
      <CeluTitulo
        titulo="Acceso"
        bajada="Gente que pidió entrar. Confirmá que es quien dice ser."
        accion={
          <button
            type="button"
            onClick={recargar}
            aria-label="Actualizar"
            className="grid h-11 w-11 place-items-center rounded-full border bg-card text-foreground outline-none transition active:scale-95 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RotateCw className={cn("h-[18px] w-[18px]", recargando && "animate-spin")} aria-hidden />
          </button>
        }
      />

      <CeluAvisos />

      {error && <p className="mb-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-sm">{error}</p>}

      {pedidos === null ? (
        <div className="space-y-3">
          <div className="skeleton h-36 rounded-3xl" />
          <div className="skeleton h-36 rounded-3xl" />
        </div>
      ) : pedidos.length === 0 ? (
        <section className="rounded-3xl border bg-card px-6 py-10 text-center">
          <Inbox className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="mt-3 font-display text-3xl leading-none">Nadie esperando</p>
          <p className="mt-2 text-sm text-muted-foreground">Cuando alguien pida entrar, aparece acá con el número en la pestaña.</p>
        </section>
      ) : (
        <ul className="space-y-3">
          {pedidos.map((p) => {
            const ocupado = resolviendo === p.id;
            return (
              <li key={p.id} className="rounded-3xl border bg-card p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold">{p.nombre}</p>
                    <p className="truncate text-sm text-muted-foreground">{p.email}</p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">{haceCuanto(p.created_at)}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {p.permitido && <Etiqueta>Su mail ya está habilitado</Etiqueta>}
                  {p.ya_tiene_cuenta && <Etiqueta>Ya tiene cuenta{p.ya_tiene_contrasena ? " con contraseña" : ""}</Etiqueta>}
                </div>
                <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => resolver(p, "aprobar")}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-foreground text-sm font-semibold text-background outline-none transition active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    {ocupado ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />}
                    Aprobar
                  </button>
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => resolver(p, "rechazar")}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full border bg-background px-5 text-sm font-semibold outline-none transition active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    <X className="h-4 w-4" aria-hidden />
                    Rechazar
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Dominios, mails sueltos y links para crear contraseña: en la compu, en Ajustes → Accesos.
      </p>
    </main>
  );
}

function Etiqueta({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">{children}</span>;
}

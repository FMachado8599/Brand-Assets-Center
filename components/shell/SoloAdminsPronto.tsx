"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Hourglass } from "lucide-react";
import { useEsAdminCargado } from "@/hooks/useEsAdmin";

/**
 * Una herramienta que todavía está en preparación (AppModule.soloAdmins): la ven solo los admins de
 * la app. Al resto, si llega con el link, le dice que viene pronto. La base igual protege los datos.
 */
export function SoloAdminsPronto({ titulo, children }: { titulo: string; children: ReactNode }) {
  const admin = useEsAdminCargado();
  if (admin) return <>{children}</>;
  return (
    <main className="mx-auto max-w-lg px-4 pb-16 pt-[6.5rem] text-center">
      {admin === null ? (
        <div className="skeleton mx-auto h-40 rounded-3xl" />
      ) : (
        <section className="rounded-3xl border bg-card p-6 shadow-sm">
          <Hourglass className="mx-auto h-8 w-8 text-muted-foreground" />
          <h1 className="mt-3 font-display text-3xl leading-none">{titulo}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Viene pronto: todavía la estamos preparando.</p>
          <Link href="/" className="mt-4 inline-block text-sm font-medium underline-offset-2 hover:underline">
            Volver al Inicio
          </Link>
        </section>
      )}
    </main>
  );
}

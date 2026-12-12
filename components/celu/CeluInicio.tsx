"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useEsAdminCargado } from "@/hooks/useEsAdmin";

/** Al abrir la app desde el ícono: los admins caen en Acceso (lo que suele estar esperando); el resto, en el Jam. */
export function CeluInicio() {
  const router = useRouter();
  const admin = useEsAdminCargado();
  useEffect(() => {
    if (admin !== null) router.replace(admin ? "/celu/acceso" : "/celu/jam");
  }, [admin, router]);
  return (
    <main className="mx-auto max-w-md px-4 pt-[5.5rem]">
      <div className="skeleton h-12 w-40 rounded-2xl" />
      <div className="skeleton mt-5 h-40 rounded-3xl" />
    </main>
  );
}

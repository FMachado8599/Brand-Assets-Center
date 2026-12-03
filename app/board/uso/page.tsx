import type { Metadata } from "next";
import { SoloAdmins } from "@/components/tareas/comun";
import { UsoView } from "@/components/uso/UsoView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Uso · Ajustes",
  description: "Quién usa cada herramienta, cuándo y qué copia o baja.",
};

/** Solo admins: el registro de uso (supabase/migracion-uso.sql). */
export default function UsoPage() {
  return (
    <SoloAdmins titulo="Uso">
      <UsoView />
    </SoloAdmins>
  );
}

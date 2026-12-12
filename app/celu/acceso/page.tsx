import type { Metadata } from "next";
import { CeluAcceso } from "@/components/celu/CeluAcceso";

export const metadata: Metadata = { title: "Acceso" };

export default function CeluAccesoPage() {
  return <CeluAcceso />;
}

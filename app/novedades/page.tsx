import type { Metadata } from "next";
import { NovedadesView } from "@/components/novedades/NovedadesView";

export const metadata: Metadata = {
  title: "Novedades",
  description: "Lo que se sumó, se mejoró y se arregló en Herramientas, a medida que llega al estudio.",
};

export default function NovedadesPage() {
  return <NovedadesView />;
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MagnificMetrics } from "@/components/magnific/MagnificMetrics";
import { downloadsAdmin } from "@/lib/downloads/admin.server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Métricas de Magnific",
  description: "Qué se generó en Magnific, con qué modelos y cuántos créditos costó.",
};

export default async function MetricasMagnificPage() {
  if ((await downloadsAdmin()) !== "si") notFound();
  return <MagnificMetrics />;
}

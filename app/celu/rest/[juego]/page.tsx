import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BuscaminasPagina } from "@/components/rest/buscaminas/BuscaminasPagina";
import { DinoPagina } from "@/components/rest/dino/DinoPagina";
import { FusionPagina } from "@/components/rest/fusion/FusionPagina";
import { PaletaPagina } from "@/components/rest/paleta/PaletaPagina";
import { ViboritaPagina } from "@/components/rest/viborita/ViboritaPagina";
import { JUEGOS, type JuegoId } from "@/lib/rest/juegos";

/** Cada juego, el mismo que en /rest/<juego>, pero con las pestañas de la app del celu. */
const PAGINAS: Record<JuegoId, () => JSX.Element> = {
  dino: DinoPagina,
  buscaminas: BuscaminasPagina,
  viborita: ViboritaPagina,
  fusion: FusionPagina,
  paleta: PaletaPagina,
};

const deUrl = (id: string) => JUEGOS.find((j) => j.id === id);

export function generateStaticParams() {
  return JUEGOS.map((j) => ({ juego: j.id }));
}

export function generateMetadata({ params }: { params: { juego: string } }): Metadata {
  const juego = deUrl(params.juego);
  return juego ? { title: `${juego.nombre} · Rest` } : {};
}

export default function CeluJuegoPage({ params }: { params: { juego: string } }) {
  const juego = deUrl(params.juego);
  if (!juego) notFound();
  const Pagina = PAGINAS[juego.id];
  return <Pagina />;
}

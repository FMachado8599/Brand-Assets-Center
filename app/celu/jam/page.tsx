import type { Metadata } from "next";
import { CeluJam } from "@/components/celu/CeluJam";
import { hasSpotifyEnv } from "@/lib/spotify/auth";

// Las variables se pueden cargar sin recompilar.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Jam" };

export default function CeluJamPage() {
  return <CeluJam configurado={hasSpotifyEnv()} />;
}

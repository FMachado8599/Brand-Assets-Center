import type { Metadata } from "next";
import { RestHub } from "@/components/rest/RestHub";

export const metadata: Metadata = { title: "Rest" };

/** Los mismos juegos de /rest; los links se quedan en /celu/rest (ver hrefJuego). */
export default function CeluRestPage() {
  return <RestHub />;
}

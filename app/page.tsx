import type { Metadata } from "next";
import { Portada } from "@/components/portada/Portada";
import { PanelInicio } from "@/components/site/PanelInicio";
import { studioSession } from "@/lib/access";
import { APP_NAME } from "@/lib/site";
import { createSupabaseServer, hasSupabaseEnv } from "@/lib/supabase-server";

export const metadata: Metadata = {
  title: { absolute: `${APP_NAME} · Menos vueltas, más diseño` },
  description: `${APP_NAME} junta en un solo lugar las herramientas de un equipo de diseño: tareas, marcas, presentaciones para clientes, textos, piezas y archivos.`,
};

export default async function InicioPage() {
  // Con sesión del estudio, Inicio es el panel con las herramientas: la portada es para quien llega sin entrar.
  const session = hasSupabaseEnv ? await studioSession(createSupabaseServer()) : null;
  return session?.allowed ? <PanelInicio name={session.name} /> : <Portada />;
}

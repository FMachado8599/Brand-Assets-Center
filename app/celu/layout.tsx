import type { Metadata, Viewport } from "next";
import { CeluInstalar } from "@/components/celu/CeluInstalar";
import { ConfirmProvider } from "@/components/ui/confirm";

export const metadata: Metadata = {
  title: { default: "Celu", template: "%s · Herramientas" },
  description: "Acceso, el Jam y Rest, en el celular.",
};

// viewport-fit=cover: la app instalada llega hasta abajo de la pantalla del iPhone y las pestañas se
// corren lo que pida la rayita (env(safe-area-inset-bottom), ver CeluPestanas).
export const viewport: Viewport = {
  themeColor: "#ebe7dd",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * La app del celu (la que se agrega a la pantalla de inicio, ver app/manifest.ts): Acceso para los
 * admins, el Jam y Rest para todos. El marco (components/shell/AppFrame.tsx) le pone las pestañas de
 * abajo en lugar de la sidebar; acá se deja lugar para ellas.
 */
export default function CeluLayout({ children }: { children: React.ReactNode }) {
  return (
    <ConfirmProvider>
      <div className="pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))]">{children}</div>
      <CeluInstalar />
    </ConfirmProvider>
  );
}

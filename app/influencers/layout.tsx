import type { ReactNode } from "react";
import { SoloAdminsPronto } from "@/components/shell/SoloAdminsPronto";
import { ConfirmProvider } from "@/components/ui/confirm";

/** Influencers todavía está en preparación: por ahora solo la ven los admins (lib/modules.ts, soloAdmins). */
export default function InfluencersLayout({ children }: { children: ReactNode }) {
  return (
    <ConfirmProvider>
      <SoloAdminsPronto titulo="Influencers">{children}</SoloAdminsPronto>
    </ConfirmProvider>
  );
}

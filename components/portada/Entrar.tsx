"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { useAccount } from "@/components/shell/AccountProvider";

/** El botón de entrar: con Google directo o, si este entorno no tiene login, a /ingresar. */
export function Entrar() {
  const account = useAccount();
  const [ocupado, setOcupado] = useState(false);

  if (account?.available && account.ready && account.user) {
    return (
      <p className="flex items-center gap-2 text-sm">
        <Check className="h-4 w-4" /> Entraste como {account.user.email}
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      {account?.available ? (
        <>
          <button
            type="button"
            disabled={ocupado || !account.ready}
            onClick={async () => {
              setOcupado(true);
              try {
                await account.signIn();
              } finally {
                setOcupado(false);
              }
            }}
            className="boton-flip"
          >
            Entrar con Google
            {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          </button>
          <Link href="/ingresar" className="text-[15px] font-medium underline decoration-current/30 underline-offset-4 hover:decoration-current">
            Entrar con tu mail
          </Link>
        </>
      ) : (
        <Link href="/ingresar" className="boton-flip">
          Entrar <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Loader2 } from "lucide-react";
import { GoogleMark } from "@/components/shell/AccountPill";
import { useAccount } from "@/components/shell/AccountProvider";

/**
 * Entrar: con Google o con la cuenta (mail y contraseña). Hoy el botón fuerte es el de Google; cuando cada persona
 * tenga su cuenta asociada a su empresa, se da vuelta: `boton-flip` pasa al del mail.
 * Si este entorno no tiene login (una vista previa), los dos llevan a /ingresar.
 */
export function Entrar() {
  const account = useAccount();
  const [ocupado, setOcupado] = useState(false);

  if (account?.available && account.ready && account.user) {
    return (
      <p className="flex items-center gap-2 px-3 text-[15px] font-medium">
        <Check className="h-4 w-4" /> Entraste como {account.user.email}
      </p>
    );
  }

  const google = (
    <>
      <span className="boton-google">{ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleMark />}</span>
      Entrar con Google
    </>
  );
  return (
    <div className="entrar">
      {account?.available ? (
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
          {google}
        </button>
      ) : (
        <Link href="/ingresar" className="boton-flip">
          {google}
        </Link>
      )}
      <Link href="/ingresar" className="boton-vidrio">
        Con mi mail
      </Link>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useAccount } from "@/components/shell/AccountProvider";
import { supabase } from "@/lib/supabase";

/**
 * Si quien entró es admin de la app (es_admin, de migracion-equipo.sql). Para mostrar lo que es solo
 * de admins fuera del Board (los Ajustes de la sidebar) sin leer todo el equipo en cada página: se
 * pregunta una vez por cuenta y se recuerda mientras la pestaña está abierta. La base igual protege
 * cada cosa; esto solo decide qué se muestra.
 */
const cache = new Map<string, Promise<boolean>>();

function preguntar(userId: string) {
  let p = cache.get(userId);
  if (!p) {
    p = Promise.resolve(supabase.rpc("es_admin")).then(
      ({ data, error }) => !error && data === true,
      () => false
    );
    cache.set(userId, p);
  }
  return p;
}

/** Lo mismo, pero null mientras no se sabe (para no mostrar un "solo admins" por un instante). */
export function useEsAdminCargado(): boolean | null {
  const account = useAccount();
  const userId = account?.user?.id ?? null;
  // Fuera del provider no hay cuenta: no es admin.
  const listo = account ? account.ready : true;
  const [admin, setAdmin] = useState<boolean | null>(null);
  useEffect(() => {
    if (!userId) {
      // Sin sesión: hasta saber si hay una, se espera.
      setAdmin(listo ? false : null);
      return;
    }
    let vivo = true;
    setAdmin(null);
    preguntar(userId).then((v) => vivo && setAdmin(v));
    return () => {
      vivo = false;
    };
  }, [userId, listo]);
  return admin;
}

export function useEsAdmin() {
  return useEsAdminCargado() === true;
}

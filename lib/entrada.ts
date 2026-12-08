/**
 * La entrada del día, del lado del navegador. Con cada página que se abre, /api/visits anota que la
 * persona está hoy en la app (tabla entradas) y contesta si es la primera vez en el día, sea recién
 * logueada o con la sesión abierta de antes. VisitTracker se lo pasa a avisarEntrada() y el panel de
 * Novedades (components/shell/Novedades.tsx) la usa para abrirse una vez con lo que la persona no vio.
 *
 * Queda guardada en este navegador hasta que el panel la usa (por si la pestaña se cierra antes de que
 * cargue la cuenta) y vence en unas horas: al otro día cuenta la entrada nueva.
 */

/** anterior: el último día (AAAA-MM-DD) en que había entrado; null si es la primera vez o no se sabe. */
export type EntradaDelDia = { anterior: string | null; cuando: number };

const CLAVE = "novedades:entrada";
const VENCE_MS = 12 * 60 * 60 * 1000;
export const EVENTO_ENTRADA = "app:entrada";

/** Lo que contestó /api/visits: { entrada: { primera, anterior } } o { entrada: null } si no se pudo saber. */
export function avisarEntrada(respuesta: unknown) {
  if (!respuesta || typeof respuesta !== "object" || !("entrada" in respuesta)) return;
  const entrada = (respuesta as { entrada: unknown }).entrada;
  let nueva: EntradaDelDia | null = null;
  if (entrada && typeof entrada === "object" && (entrada as { primera?: unknown }).primera === true) {
    const anterior = (entrada as { anterior?: unknown }).anterior;
    nueva = { anterior: typeof anterior === "string" ? anterior : null, cuando: Date.now() };
  } else if (entrada === null) {
    // La base no lo pudo decir (falta la migración): cuenta como entrada la primera página de la pestaña.
    try {
      if (!sessionStorage.getItem(CLAVE)) {
        sessionStorage.setItem(CLAVE, "1");
        nueva = { anterior: null, cuando: Date.now() };
      }
    } catch {
      /* sin almacenamiento: no se avisa */
    }
  }
  if (!nueva) return;
  try {
    localStorage.setItem(CLAVE, JSON.stringify(nueva));
  } catch {
    /* sin almacenamiento: alcanza con el evento */
  }
  window.dispatchEvent(new CustomEvent<EntradaDelDia>(EVENTO_ENTRADA, { detail: nueva }));
}

/** La entrada del día que el panel todavía no usó, si hay una y no venció. */
export function entradaPendiente(): EntradaDelDia | null {
  try {
    const raw = localStorage.getItem(CLAVE);
    if (!raw) return null;
    const e = JSON.parse(raw) as Partial<EntradaDelDia> | null;
    if (typeof e?.cuando === "number" && Date.now() - e.cuando < VENCE_MS) {
      return { anterior: typeof e.anterior === "string" ? e.anterior : null, cuando: e.cuando };
    }
    localStorage.removeItem(CLAVE);
  } catch {
    /* sin almacenamiento o algo roto: no hay */
  }
  return null;
}

/** El panel ya la usó (se abrió, o no había nada nuevo). */
export function entradaUsada() {
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    /* nada */
  }
}

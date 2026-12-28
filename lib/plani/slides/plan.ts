import { createHash } from "crypto";
import type { Bloque } from "./bloques";
import type { Plantilla } from "./plantilla";

/**
 * Qué hay que hacer para que la presentación quede como la plani, comparando lo que ya armó la app
 * con lo que tendría que haber. Cada slide de una pieza se llama "app_<pieza>_<versión>_<página>":
 * la versión sale de todo lo que se ve en el slide, así que si nada cambió, el slide se queda (y lo
 * que alguien haya retocado a mano en él, también); si algo cambió, el bloque se rehace entero.
 *
 * Como los ids salen de los datos, dos actualizaciones a la vez no duplican nada: la segunda choca
 * con los ids que ya creó la primera.
 */

/** Si cambia cómo se arman los slides, sube y se rehacen todos. */
const VERSION_MOTOR = "1";

const sha1 = (s: string) => createHash("sha1").update(s).digest("hex");

export type BloqueConId = Bloque & { k: string; h: string; slides: string[] };

export function conIds(b: Bloque): BloqueConId {
  const k = sha1(b.clave).slice(0, 8);
  const h = sha1(VERSION_MOTOR + JSON.stringify(b.paginas)).slice(0, 6);
  return { ...b, k, h, slides: b.paginas.map((_, i) => `app_${k}_${h}_${i}`) };
}

export type Plan = {
  /** Todos los bloques, en orden, con sus ids. */
  bloques: BloqueConId[];
  /** Slides de la app que sobran (de piezas que ya no están, o de una versión vieja). */
  borrar: string[];
  /** Bloques que hay que armar, en orden. */
  crear: BloqueConId[];
  /** Cómo tienen que quedar los slides de la app, en orden. */
  deseados: string[];
};

export function planear(plantilla: Plantilla, bloques: Bloque[], rehacerTodo = false): Plan {
  const con = bloques.map(conIds);
  const existentes = new Set(plantilla.generadas.map((g) => g.id));
  const quedan = new Set<string>();
  const crear: BloqueConId[] = [];
  for (const b of con) {
    // Un bloque está si están todas sus páginas (alguien pudo borrar una a mano: se rehace).
    if (!rehacerTodo && b.slides.every((id) => existentes.has(id))) b.slides.forEach((id) => quedan.add(id));
    else crear.push(b);
  }
  return {
    bloques: con,
    borrar: plantilla.generadas.filter((g) => !quedan.has(g.id)).map((g) => g.id),
    crear,
    deseados: con.flatMap((b) => b.slides),
  };
}

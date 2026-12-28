import { fold } from "@/lib/redaccion/text";

/**
 * Los links adentro de un texto de indicaciones: lo que se pega de un comentario de Google Slides ("Titular: … Refe:
 * https://pin.it/…") y lo que trae el importador. Los de inspiración van a referencias y los de material, a assets.
 */

const LINK = /(?:https?:\/\/|www\.|pin\.it\/|(?:instagram|pinterest|behance|tiktok)\.(?:com|net)\/|drive\.google\.com\/)[^\s<>"]+/gi;
/** Donde se guarda material, no inspiración. */
const DE_MATERIAL = /(^|\.)(drive\.google\.com|docs\.google\.com|dropbox\.com|wetransfer\.com|we\.tl|figma\.com|sharepoint\.com|onedrive\.live\.com|1drv\.ms)$/;
/** "Adaptar a historia", con los errores de tipeo de siempre ("Adpatar a historias"). */
const ADAPTAR = /\bad[apt]{3,6}(?:r|cion)\s+(?:a|para)\s+(?:la\s+)?(?:historias?|stor(?:y|ies))\b[ .!]*/;
/** Lo que anuncia un link ("Refe:"): sin el link no dice nada. */
const ANUNCIO = /^(refes?|refs?|referencias?|inspo|inspiracion|links?|enlaces?)\s*:?$/;
/** A quién va el comentario ("@ana@ejemplo.com sacar el logo"): no es parte de la indicación. */
const MENCION = /@[\w.+-]+@[\w-]+(?:\.[\w-]+)+[ \t]*/g;

const plano = (s: string) => fold(s).replace(/\s+/g, " ").trim();
const unicos = (l: string[]) => [...new Set(l)];

export const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

const NOMBRES: [RegExp, string][] = [
  [/^pin\.it$|(^|\.)pinterest\./, "Pinterest"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)behance\.net$/, "Behance"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "YouTube"],
  [/^drive\.google\.com$/, "Drive"],
  [/(^|\.)figma\.com$/, "Figma"],
  [/(^|\.)dropbox\.com$/, "Dropbox"],
  [/(^|\.)wetransfer\.com$|^we\.tl$/, "WeTransfer"],
];

/** Cómo se llama un link en la app: "Pinterest", "Carpeta de Drive"… o su dominio. */
export function nombreDeLink(url: string) {
  const h = host(url);
  const nombre = NOMBRES.find(([r]) => r.test(h))?.[1];
  if (nombre === "Drive" && /\/folders\//.test(url)) return "Carpeta de Drive";
  return nombre ?? (h || url);
}

const limpiarLink = (m: string) => m.replace(/[.,;:!?)\]}'»”]+$/, "");
const conProtocolo = (l: string) => (/^https?:/i.test(l) ? l : `https://${l}`);

export function separarLinks(texto: string) {
  const links: string[] = [];
  const resto = texto.replace(LINK, (m) => {
    const limpio = limpiarLink(m);
    links.push(conProtocolo(limpio));
    return m.slice(limpio.length);
  });
  return { links, resto };
}

/** Los de material (Drive, Dropbox, Figma…) son assets; el resto, referencias. */
export const repartirLinks = (links: string[]) => ({
  referencias: unicos(links.filter((l) => !DE_MATERIAL.test(host(l)))),
  assets: unicos(links.filter((l) => DE_MATERIAL.test(host(l)))),
});

/** El texto partido en pedazos, con los links aparte, para mostrarlos como links. */
export function partesConLinks(texto: string): { texto: string; url?: string }[] {
  const partes: { texto: string; url?: string }[] = [];
  let desde = 0;
  for (const m of texto.matchAll(LINK)) {
    const link = limpiarLink(m[0]);
    if (m.index > desde) partes.push({ texto: texto.slice(desde, m.index) });
    partes.push({ texto: link, url: conProtocolo(link) });
    desde = m.index + link.length;
  }
  if (desde < texto.length) partes.push({ texto: texto.slice(desde) });
  return partes;
}

/**
 * Lo que se pega en Indicaciones, con sus links aparte. El renglón que era solo un link ("Refe: https://…") se va; el
 * que además dice algo queda entero. null si no hay ningún link.
 */
export function separarPegado(texto: string) {
  if (!separarLinks(texto).links.length) return null;
  const links: string[] = [];
  const lineas = texto.split(/\r?\n/).filter((l) => {
    const { links: suyos, resto } = separarLinks(l);
    links.push(...suyos);
    const queda = plano(resto);
    return !suyos.length || (!!queda && !ANUNCIO.test(queda));
  });
  return { texto: lineas.join("\n").replace(/\n{3,}/g, "\n\n").trim(), ...repartirLinks(links) };
}

/** Los comentarios de un slide: los links por un lado, las indicaciones por el otro y si pide adaptarla a historia. */
export function leerComentarios(comentarios: string[]) {
  const links: string[] = [];
  const textos: string[] = [];
  let adapta = false;
  for (const c of comentarios) {
    const { links: suyos, resto } = separarLinks(c.replace(MENCION, ""));
    links.push(...suyos);
    const lineas = resto.split("\n").flatMap((l) => {
      const t = plano(l);
      if (ADAPTAR.test(t)) {
        adapta = true;
        // Lo que siga en la misma línea ("Adaptar a historia, con encuesta") sí es una indicación.
        const queda = t.replace(ADAPTAR, "").replace(/^[\s,:;.-]+/, "");
        return queda ? [l.trim()] : [];
      }
      return ANUNCIO.test(t) ? [] : [l.trim()];
    });
    const t = lineas.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    if (t) textos.push(t);
  }
  return { ...repartirLinks(links), indicaciones: textos.join("\n\n"), adapta };
}

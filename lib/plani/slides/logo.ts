import { createHash } from "crypto";
import type { Brand } from "@/lib/types";
import { textoDe, transformDe, type Page, type PageElement, type Pedido, type Transform } from "./api";
import { cajaDe, type Caja } from "./calendario";
import { etiquetaApp } from "./plantilla";

/**
 * El logo de la marca en los slides fijos (la portada): va donde haya un elemento con "app: logo"
 * en el texto alternativo. Puede ser una imagen, una forma o un grupo, como la caja con la cruz de la
 * plantilla. Si la marca quedó en una parte de esa caja (el rectángulo de adentro), el lugar es la
 * caja entera. La app pone el logo entero y centrado en esa caja.
 *
 * La primera vez cambia el lugar por una imagen. Esa imagen se queda con la marca y, en el título,
 * con qué logo tiene y la caja original: "app-logo: <logo> <x> <y> <ancho> <alto>". Así, si cambia
 * el logo de la marca, se vuelve a poner en la misma caja (y no en la del logo anterior, que ya se
 * achicó a su forma).
 *
 * Google solo toma PNG, JPG o GIF (no SVG): se usa el primer logo de la ficha que tenga uno.
 */

export type LogoElegido = { url: string; clave: string };

const sha1 = (s: string) => createHash("sha1").update(s).digest("hex");

/** Lo que Google acepta: hasta 50 MB y 25 megapíxeles. */
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_PX = 25_000_000;

/** La dirección tal cual la pide Google (con los espacios y tildes escapados). */
const aGoogle = (url: string) => new URL(url).href;

/** El logo para Slides: de los que se ven sobre papel primero, un PNG (o un JPG o GIF). */
export function logoParaSlides(b: Pick<Brand, "name" | "logo_url" | "logo_path" | "logos">): { logo: LogoElegido | null; aviso: string | null } {
  const logos = b.logos ?? [];
  const orden = [...logos.filter((l) => l.bg === "light"), ...logos.filter((l) => l.bg !== "light")];
  for (const l of orden) {
    for (const formato of ["png", "jpg", "gif"] as const) {
      const f = l.files.find((x) => x.format === formato && x.url && (x.size ?? 0) <= MAX_BYTES && !(x.w && x.h && x.w * x.h > MAX_PX));
      if (f) return { logo: { url: aGoogle(f.url), clave: f.path || f.url }, aviso: null };
    }
  }
  const ext = (b.logo_path ?? b.logo_url ?? "").split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (b.logo_url && ["png", "jpg", "jpeg", "gif"].includes(ext)) return { logo: { url: aGoogle(b.logo_url), clave: b.logo_path ?? b.logo_url }, aviso: null };
  return {
    logo: null,
    aviso:
      logos.length || b.logo_url
        ? `El logo de ${b.name} no va en Slides: Google solo toma PNG, JPG o GIF. Subile uno en su ficha.`
        : `${b.name} no tiene logo en su ficha: el lugar del logo queda como está.`,
  };
}

/** a después de b: la de un elemento dentro de un grupo, llevada a la página. */
function componer(a: Transform | undefined, b: Transform | undefined): Transform {
  const A = transformDe(a);
  const B = transformDe(b);
  return {
    scaleX: A.scaleX * B.scaleX + A.shearX * B.shearY,
    shearX: A.scaleX * B.shearX + A.shearX * B.scaleY,
    shearY: A.shearY * B.scaleX + A.scaleY * B.shearY,
    scaleY: A.shearY * B.shearX + A.scaleY * B.scaleY,
    translateX: A.scaleX * B.translateX + A.shearX * B.translateY + A.translateX,
    translateY: A.shearY * B.translateX + A.scaleY * B.translateY + A.translateY,
    unit: "EMU",
  };
}

/** Dónde está un elemento en la página, aunque esté adentro de grupos (o sea un grupo). */
function cajaEnPagina(el: PageElement, padre?: Transform): Caja | null {
  const t = padre ? componer(padre, el.transform) : el.transform;
  if (el.elementGroup) {
    const cajas = (el.elementGroup.children ?? []).map((h) => cajaEnPagina(h, t ?? undefined)).filter((c): c is Caja => !!c);
    if (!cajas.length) return null;
    const x = Math.min(...cajas.map((c) => c.x));
    const y = Math.min(...cajas.map((c) => c.y));
    return { x, y, w: Math.max(...cajas.map((c) => c.x + c.w)) - x, h: Math.max(...cajas.map((c) => c.y + c.h)) - y };
  }
  if (!el.size) return null;
  return cajaDe({ ...el, transform: t });
}

export type LugarLogo = { slide: string; el: PageElement; caja: Caja };

/** Sin texto ni imágenes: un rectángulo, líneas o formas vacías (como la caja con la cruz). */
function vacio(el: PageElement): boolean {
  if (el.elementGroup) return (el.elementGroup.children ?? []).every(vacio);
  if (el.image || el.video || el.table) return false;
  return !textoDe(el.shape?.text).trim();
}

type EnPagina = { el: PageElement; padre: Transform | undefined };

/** Los lugares del logo ("app: logo") de esos slides. */
export function leerLogos(slides: Page[]): LugarLogo[] {
  const lugares: LugarLogo[] = [];
  const vistos = new Set<string>();
  // `grupos`: los grupos donde está el elemento, de afuera hacia adentro, con la transformación de su padre.
  const visitar = (slide: string, el: PageElement, padre: Transform | undefined, grupos: EnPagina[]) => {
    if ((etiquetaApp(el.description) ?? etiquetaApp(el.title)) === "logo") {
      // La marca en una parte de una caja vacía: el lugar es la caja entera (si no, quedaría la cruz).
      let lugar: EnPagina = { el, padre };
      for (let i = grupos.length - 1; i >= 0 && vacio(grupos[i].el); i--) lugar = grupos[i];
      const caja = cajaEnPagina(lugar.el, lugar.padre);
      if (caja && caja.w > 0 && caja.h > 0 && !vistos.has(lugar.el.objectId)) {
        vistos.add(lugar.el.objectId);
        lugares.push({ slide, el: lugar.el, caja });
      }
      return;
    }
    if (el.elementGroup) {
      const t = padre ? componer(padre, el.transform) : el.transform;
      for (const h of el.elementGroup.children ?? []) visitar(slide, h, t, [...grupos, { el, padre }]);
    }
  };
  for (const s of slides) for (const el of s.pageElements ?? []) visitar(s.objectId, el, undefined, []);
  return lugares;
}

const ESTADO = /^app-logo:\s*([0-9a-f]{8})\s+(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/;

/** Lo que hay que pedirle a Google para que cada lugar tenga este logo (nada si ya lo tiene). */
export function pedidosLogo(lugares: LugarLogo[], logo: LogoElegido, rehacer?: boolean): Pedido[][] {
  const quiere = sha1(logo.clave).slice(0, 8);
  return lugares.flatMap(({ slide, el, caja }) => {
    const estado = el.title?.match(ESTADO);
    if (estado && estado[1] === quiere && !rehacer) return [];
    const c = estado ? { x: Number(estado[2]), y: Number(estado[3]), w: Number(estado[4]), h: Number(estado[5]) } : caja;
    const [x, y, w, h] = [c.x, c.y, c.w, c.h].map(Math.round);
    const id = `applogo_${sha1(`${slide}:${el.objectId}:${quiere}:${Date.now()}`).slice(0, 12)}`;
    return [
      [
        // Google achica el logo a su forma y lo centra en la caja.
        {
          createImage: {
            objectId: id,
            url: logo.url,
            elementProperties: {
              pageObjectId: slide,
              size: { width: { magnitude: w, unit: "EMU" }, height: { magnitude: h, unit: "EMU" } },
              transform: { scaleX: 1, scaleY: 1, shearX: 0, shearY: 0, translateX: x, translateY: y, unit: "EMU" },
            },
          },
        },
        { updatePageElementAltText: { objectId: id, title: `app-logo: ${quiere} ${x} ${y} ${w} ${h}`, description: "app: logo" } },
        { deleteObject: { objectId: el.objectId } },
      ],
    ];
  });
}

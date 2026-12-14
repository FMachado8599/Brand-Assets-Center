import type { SupabaseClient } from "@supabase/supabase-js";
import type { Drive } from "@/lib/integraciones/google";
import { linkSlides, Slides, SlidesError } from "@/lib/integraciones/slides";
import { MESES } from "../config";
import type { Brand } from "@/lib/types";
import type { Pieza } from "../types";
import { armarBloques, type Bloque } from "./bloques";
import { diasConPiezas, leerCalendario, pedidosCalendario } from "./calendario";
import { leerFeed, pedidosFeed, posteosFeed } from "./feed";
import { avisoImagenes, urlImagenFirmada, urlParaGoogle } from "./imagen.server";
import { leerLogos, logoParaSlides, pedidosLogo } from "./logo";
import { movimientos, pedidosFijas, pedidosPagina, type ContextoPedidos } from "./pedidos";
import { conIds, planear, type BloqueConId } from "./plan";
import { leerPlantilla, nombresModelos, sinModelos, type Marca } from "./plantilla";

/**
 * Deja la presentación de Google Slides al día con la plani (en un solo sentido: lo que se toque en
 * Slides no vuelve a la app). Lee la presentación, ve qué bloques faltan o cambiaron, borra los que
 * sobran, arma los nuevos y los pone en orden antes del cierre. Al final, el calendario, el feed y
 * el logo de la marca.
 *
 * Cada bloque va en su propio pedido a Google: si uno falla, los demás siguen. Si falla por una
 * imagen, se arma igual con los lugares vacíos y se vuelve a probar en la próxima vuelta. Si se
 * acaba el tiempo (las rutas tienen un límite), devuelve cuántos quedan y quien llamó vuelve a
 * pedir: lo que ya está no se rehace.
 */

export type ResultadoSlides = {
  /** Quedó todo al día (y en orden). */
  listo: boolean;
  hechos: number;
  pendientes: number;
  errores: { bloque: string; error: string }[];
  avisos: string[];
  /** Google pidió esperar: volver a pedir en tantos segundos. */
  esperar?: number;
  url: string;
};

type PresentacionSlides = {
  id: string;
  anio: number;
  mes: number;
  slides_id: string | null;
  brand_id: string | null;
  brands: { name: string } | null;
  presentacion_tipos: { nombre: string } | null;
};

const SELECT = "id, anio, mes, slides_id, brand_id, brands(name), presentacion_tipos(nombre)";

/** Las marcas de la presentación entera ({{mes}}, {{marca}}…). */
export function marcasFijas(p: Pick<PresentacionSlides, "anio" | "mes" | "brands" | "presentacion_tipos">): Partial<Record<Marca, string>> {
  return { tipo: p.presentacion_tipos?.nombre ?? "", mes: MESES[p.mes - 1] ?? "", año: String(p.anio), marca: p.brands?.name ?? "" };
}

/** El mismo bloque con los lugares vacíos (para cuando Google no pudo bajar alguna imagen). */
function sinImagenes(b: BloqueConId): BloqueConId {
  const vacio = (h: unknown) => (h ? null : h) as null | undefined;
  return conIds({
    clave: b.clave,
    nombre: b.nombre,
    paginas: b.paginas.map((p) => ({ ...p, imagenes: p.imagenes.map(vacio), portada: vacio(p.portada) })),
  } as Bloque);
}

const yaExiste = (e: unknown) => /unique|already exists|ya existe/i.test((e as Error).message);

export async function actualizarSlides(opts: {
  db: SupabaseClient;
  drive: Drive;
  presentacionId: string;
  origin: string;
  rehacer?: boolean;
  /** Hasta cuándo se puede seguir armando (ms). */
  hasta: number;
}): Promise<ResultadoSlides> {
  const { db, drive, origin } = opts;
  const { data: p, error } = await db.from("presentaciones").select(SELECT).eq("id", opts.presentacionId).maybeSingle<PresentacionSlides>();
  if (error) throw new Error(error.message);
  if (!p) throw new Error("No existe esa presentación");
  if (!p.slides_id) throw new Error("La presentación todavía no tiene su Google Slides");
  const slidesId = p.slides_id;
  // La app nunca cambia una plantilla. Si una plani quedó vinculada a una (antes se podía), se frena.
  const { data: plantillaDe } = await db.from("presentacion_tipos").select("nombre").eq("slides_plantilla", slidesId).limit(1);
  if (plantillaDe?.length) {
    throw new Error(
      `Esta plani está vinculada a la plantilla misma de ${plantillaDe[0].nombre} y la app no cambia plantillas. Desvinculala (⋯ → Desvincular) y creala de nuevo: se hace una copia.`
    );
  }

  const [{ data: piezas, error: e2 }, { data: dias }] = await Promise.all([
    db.from("presentacion_piezas").select("*").eq("presentacion_id", p.id).returns<Pieza[]>(),
    db.from("drive_carpetas").select("clave, drive_id").like("clave", `dia:${p.id}:%`),
  ]);
  if (e2) throw new Error(e2.message);
  const carpetasDia = new Map((dias ?? []).map((d) => [String(d.clave).split(":").pop()!, d.drive_id as string]));

  const slides = new Slides(drive);
  const deck = await slides.leer(slidesId);
  const plantilla = leerPlantilla(deck);
  if (!plantilla.modelos.size) throw new Error(sinModelos(plantilla, deck.title));

  const modelos = new Map([...plantilla.modelos].map(([k, m]) => [k, { imagenes: m.imagenes }]));
  const { bloques, sinModelo } = armarBloques(piezas ?? [], { modelos, carpetasDia });
  const plan = planear(plantilla, bloques, opts.rehacer);
  const avisos = [...plantilla.avisos];
  if (sinModelo.length) {
    avisos.push(
      `${sinModelo.length === 1 ? "Una pieza no tiene" : `${sinModelo.length} piezas no tienen`} modelo en la plantilla (tiene: ${nombresModelos(plantilla.modelos.keys()).join(", ")}).`
    );
  }

  // 1. Lo que sobra. Si otro ya borró alguno a la vez, se sigue con los demás.
  if (plan.borrar.length) {
    try {
      await slides.cambiar(slidesId, plan.borrar.map((objectId) => ({ deleteObject: { objectId } })));
    } catch (e) {
      if (e instanceof SlidesError && e.esperar) return { listo: false, hechos: 0, pendientes: plan.crear.length, errores: [], avisos, esperar: 60, url: linkSlides(slidesId) };
      for (const objectId of plan.borrar) await slides.cambiar(slidesId, [{ deleteObject: { objectId } }]).catch(() => undefined);
    }
  }

  // 2. Lo que falta, bloque por bloque.
  const ctx: ContextoPedidos = {
    urlImagen: (m) => urlImagenFirmada(origin, m.drive_id),
    urlRed: (r) => urlParaGoogle(origin, `/slides/redes/${r}.png`),
    fijas: marcasFijas(p),
  };
  const armar = (b: BloqueConId) => b.paginas.flatMap((pg, i) => pedidosPagina(plantilla.modelos.get(pg.modelo)!, pg, b.slides[i], ctx));
  const hechosIds = new Map<string, string[]>();
  const errores: ResultadoSlides["errores"] = [];
  let hechos = 0;
  let esperar: number | undefined;
  let i = 0;
  for (; i < plan.crear.length; i++) {
    if (Date.now() > opts.hasta) break;
    const b = plan.crear[i];
    try {
      await slides.cambiar(slidesId, armar(b));
      hechosIds.set(b.clave, b.slides);
      hechos++;
    } catch (e) {
      if (e instanceof SlidesError && e.esperar) {
        esperar = 60;
        break;
      }
      if (yaExiste(e)) {
        hechosIds.set(b.clave, b.slides);
        hechos++;
        continue;
      }
      // Casi siempre es una imagen que Google no pudo bajar: va con los lugares vacíos.
      const vacio = sinImagenes(b);
      try {
        await slides.cambiar(slidesId, armar(vacio));
        hechosIds.set(b.clave, vacio.slides);
        hechos++;
        errores.push({ bloque: b.nombre, error: `Quedó sin imágenes: ${(e as Error).message}` });
      } catch (e2) {
        if (yaExiste(e2)) hechosIds.set(b.clave, vacio.slides);
        else errores.push({ bloque: b.nombre, error: (e2 as Error).message });
      }
    }
  }
  const pendientes = plan.crear.length - i;

  // 3. En orden, antes del cierre (o de los modelos), y las marcas de la portada.
  if (!pendientes && !esperar) {
    const orden = await slides.orden(slidesId);
    const enDeck = new Set(orden);
    const deseados = plan.bloques.flatMap((b) => hechosIds.get(b.clave) ?? b.slides).filter((id) => enDeck.has(id));
    const primerModelo = orden.find((id) => [...plantilla.modelos.values()].some((m) => m.id === id)) ?? null;
    await slides.cambiar(slidesId, [
      ...movimientos(orden, deseados, plantilla.cierre ?? primerModelo),
      ...pedidosFijas(plantilla.fijas, plantilla.marcasFijas, ctx.fijas),
    ]);

    // 4. El calendario y el feed, cada uno por su lado: si uno falla, lo demás queda.
    if (plantilla.calendario) {
      const cal = leerCalendario(plantilla.calendario);
      if ("error" in cal) avisos.push(cal.error);
      else {
        const r = pedidosCalendario(cal, p.anio, p.mes, diasConPiezas(piezas ?? [], p.anio, p.mes), opts.rehacer);
        avisos.push(...r.avisos);
        // Si choca con los ids, otra actualización a la vez ya lo dibujó.
        await slides.cambiar(slidesId, r.pedidos).catch((e) => yaExiste(e) || errores.push({ bloque: "Calendario", error: (e as Error).message }));
      }
    }
    if (plantilla.feed) {
      const f = leerFeed(plantilla.feed);
      const r = pedidosFeed(f.lugares, posteosFeed(piezas ?? []), { urlImagen: ctx.urlImagen, urlVacio: urlParaGoogle(origin, "/slides/feed-vacio.png") }, opts.rehacer);
      avisos.push(...f.avisos, ...r.avisos);
      const todos = r.cambios.flatMap((c) => c.pedidos);
      const juntos = await slides.cambiar(slidesId, todos).then(() => true, () => false);
      // Si alguno falló (casi siempre, una imagen que Google no pudo bajar), de a uno.
      if (!juntos) {
        for (const c of r.cambios) {
          await slides.cambiar(slidesId, c.pedidos).catch((e) => errores.push({ bloque: `Feed, lugar ${c.lugar}`, error: (e as Error).message }));
        }
      }
    }

    // 5. El logo de la marca, donde los fijos (la portada) digan "app: logo".
    const lugaresLogo = leerLogos((deck.slides ?? []).filter((s) => plantilla.fijas.includes(s.objectId)));
    if (lugaresLogo.length && p.brand_id) {
      type Ficha = Pick<Brand, "name" | "logo_url" | "logo_path" | "logos">;
      const ficha = await db.from("brands").select("name, logo_url, logo_path, logos").eq("id", p.brand_id).maybeSingle<Ficha>();
      // Sin migracion-logos.sql no está la columna logos: queda el logo de siempre.
      const marca = ficha.error ? (await db.from("brands").select("name, logo_url, logo_path").eq("id", p.brand_id).maybeSingle<Ficha>()).data : ficha.data;
      const { logo, aviso } = marca ? logoParaSlides(marca) : { logo: null, aviso: null };
      if (aviso) avisos.push(aviso);
      if (logo) {
        for (const pedidos of pedidosLogo(lugaresLogo, logo, opts.rehacer)) {
          await slides.cambiar(slidesId, pedidos).catch((e) => errores.push({ bloque: "Logo", error: (e as Error).message }));
        }
      }
    }
    await db.from("presentaciones").update({ slides_actualizada: new Date().toISOString() }).eq("id", p.id);
  }

  // Si Google no pudo bajar imágenes y se sabe por qué, se dice una vez, arriba de todo.
  const porQue = errores.some((e) => /bajar una imagen/.test(e.error)) ? avisoImagenes(origin) : null;
  if (porQue) avisos.unshift(porQue);
  return { listo: !pendientes && !esperar && !errores.length, hechos, pendientes, errores, avisos, esperar, url: linkSlides(slidesId) };
}

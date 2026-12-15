import type { Medio, Plataforma } from "../types";
import { transformDe, type PageElement, type Pedido } from "./api";
import type { Pagina } from "./bloques";
import { TEXTO_ENLACE, type Lugar, type Marca, type Modelo, type TextoEnlace } from "./plantilla";

/**
 * Los pedidos a la API de Slides (batchUpdate) para armar una página: copiar el slide modelo con ids
 * propios, cambiar las marcas por los datos, poner las imágenes y los videos en sus lugares y los
 * íconos de las redes. Sin hablar con Google: se prueba con una plantilla de mentira.
 */

export type ContextoPedidos = {
  /** Una URL que Google pueda bajar (el material del Drive es privado: la app la firma por un rato). */
  urlImagen: (m: Medio) => string;
  /** El ícono de una red, con el estilo de la plantilla. */
  urlRed: (r: Plataforma) => string;
  /** Las marcas de la presentación entera ({{mes}}, {{marca}}…). */
  fijas: Partial<Record<Marca, string>>;
};

const esVideo = (m: Medio) => m.mime.startsWith("video/");

/** El id del elemento `indice` del modelo, en la copia. */
const idElemento = (slideId: string, indice: number) => `${slideId}_${indice}`;

/** Las propiedades para crear algo en el lugar de otro elemento (mismo tamaño y posición). */
function enLugarDe(slideId: string, el: PageElement, dx = 0) {
  const t = transformDe(el.transform);
  return {
    pageObjectId: slideId,
    ...(el.size ? { size: el.size } : {}),
    transform: { ...t, translateX: t.translateX + dx },
  };
}

function reemplazarTodo(texto: string, buscado: string, por: string) {
  const re = new RegExp(buscado.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
  return texto.replace(re, () => por);
}

/**
 * Dónde queda el texto del link después de cambiar las marcas: se aplican los mismos reemplazos que
 * Google, en el mismo orden (el de {{enlace}} al final), y se ve dónde cayó cada "Ver en Drive".
 */
export function rangosEnlace(texto: string, reemplazos: [string, string][], literalEnlace: string[]) {
  let t = texto;
  for (const [buscado, por] of reemplazos) t = reemplazarTodo(t, buscado, por);
  const rangos: { inicio: number; fin: number }[] = [];
  const re = new RegExp(literalEnlace.map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "gi");
  let corrido = 0;
  for (const m of t.matchAll(re)) {
    const inicio = m.index! + corrido;
    rangos.push({ inicio, fin: inicio + TEXTO_ENLACE.length });
    corrido += TEXTO_ENLACE.length - m[0].length;
  }
  return rangos;
}

const INICIO = "\uE000";
const FIN = "\uE001";

/**
 * Dónde queda el valor de una marca (`objetivo`) después de todos los reemplazos, en el orden en que
 * los hace Google. El valor se marca con dos caracteres que no aparecen en el texto y después se
 * cuentan las posiciones sin ellos.
 */
export function rangosValor(texto: string, orden: [string, string][], objetivo: string) {
  let t = texto;
  for (const [buscado, por] of orden) t = reemplazarTodo(t, buscado, buscado === objetivo ? INICIO + por + FIN : por);
  const rangos: { inicio: number; fin: number }[] = [];
  let quitados = 0;
  let inicio = 0;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === INICIO) inicio = i - quitados++;
    else if (t[i] === FIN) rangos.push({ inicio, fin: i - quitados++ });
  }
  return rangos;
}

function pedidoLugar(slideId: string, lugar: Lugar, hueco: Medio | null | undefined, ctx: ContextoPedidos, sufijo: string): Pedido[] {
  const id = idElemento(slideId, lugar.indice);
  if (hueco === undefined) return [{ deleteObject: { objectId: id } }];
  if (hueco === null) return [];
  if (esVideo(hueco)) {
    return [
      { createVideo: { objectId: `${slideId}_v${sufijo}`, source: "DRIVE", id: hueco.drive_id, elementProperties: enLugarDe(slideId, lugar.el) } },
      { deleteObject: { objectId: id } },
    ];
  }
  const url = ctx.urlImagen(hueco);
  // Una imagen de la plantilla se cambia en su lugar (queda en la misma capa: importa en el carrusel
  // simulado, donde una tapa a la otra). Una forma se tapa con la imagen nueva.
  if (lugar.el.image) return [{ replaceImage: { imageObjectId: id, url, imageReplaceMethod: "CENTER_INSIDE" } }];
  return [
    { createImage: { objectId: `${slideId}_i${sufijo}`, url, elementProperties: enLugarDe(slideId, lugar.el) } },
    { deleteObject: { objectId: id } },
  ];
}

/**
 * Los íconos de las redes, alineados a la derecha como en la plantilla: el de más a la derecha es el
 * modelo y los demás van a su izquierda, a la misma distancia que los íconos de la plantilla.
 */
function pedidosRedes(slideId: string, lugares: Lugar[], redes: Plataforma[], ctx: ContextoPedidos): Pedido[] {
  if (!lugares.length) return [];
  const xs = lugares.map((l) => ({ l, x: l.el.transform?.translateX ?? 0 })).sort((a, b) => a.x - b.x);
  const ultimo = xs[xs.length - 1];
  const ancho = (ultimo.l.el.size?.width?.magnitude ?? 0) * transformDe(ultimo.l.el.transform).scaleX;
  const paso = xs.length >= 2 ? ultimo.x - xs[xs.length - 2].x : ancho * 1.1;
  const pedidos: Pedido[] = redes.map((red, i) => ({
    createImage: {
      objectId: `${slideId}_r${i}`,
      url: ctx.urlRed(red),
      elementProperties: enLugarDe(slideId, ultimo.l.el, -(redes.length - 1 - i) * paso),
    },
  }));
  for (const l of lugares) pedidos.push({ deleteObject: { objectId: idElemento(slideId, l.indice) } });
  return pedidos;
}

/** Los pedidos para armar una página de un bloque, como slide `slideId`, copiando el modelo. */
export function pedidosPagina(modelo: Modelo, pagina: Pagina, slideId: string, ctx: ContextoPedidos): Pedido[] {
  const objectIds: Record<string, string> = { [modelo.id]: slideId };
  modelo.elementos.forEach((el, i) => (objectIds[el.objectId] = idElemento(slideId, i)));
  const pedidos: Pedido[] = [{ duplicateObject: { objectId: modelo.id, objectIds } }];
  if (modelo.oculto) pedidos.push({ updateSlideProperties: { objectId: slideId, slideProperties: { isSkipped: false }, fields: "isSkipped" } });

  // Las marcas: {{enlace}} al final, para saber dónde queda el texto del link.
  const valores: Partial<Record<Marca, string>> = { ...ctx.fijas, ...pagina.marcas, enlace: pagina.enlace ? TEXTO_ENLACE : "" };
  const literales = [...modelo.marcas.entries()].sort(([, a], [, b]) => Number(a === "enlace") - Number(b === "enlace"));
  const reemplazos: [string, string][] = [];
  const literalEnlace: string[] = [];
  const orden: [string, string][] = [];
  for (const [literal, marca] of literales) {
    const valor = valores[marca];
    if (valor === undefined) continue;
    if (marca === "enlace") literalEnlace.push(literal);
    else reemplazos.push([literal, valor]);
    orden.push([literal, valor]);
    pedidos.push({ replaceAllText: { containsText: { text: literal, matchCase: false }, replaceText: valor, pageObjectIds: [slideId] } });
  }
  if (pagina.enlace && literalEnlace.length) pedidos.push(...pedidosEnlace(slideId, modelo.enlaces, reemplazos, literalEnlace, pagina.enlace));
  pedidos.push(...pedidosEstados(slideId, modelo, orden, pagina.resaltar));

  // Los lugares.
  for (const lugar of modelo.lugares) {
    if (lugar.tipo === "imagen") pedidos.push(...pedidoLugar(slideId, lugar, pagina.imagenes[lugar.n - 1], ctx, String(lugar.n)));
    else if (lugar.tipo === "portada") pedidos.push(...pedidoLugar(slideId, lugar, pagina.portada, ctx, "p"));
  }
  pedidos.push(...pedidosRedes(slideId, modelo.lugares.filter((l) => l.tipo === "redes"), pagina.redes, ctx));
  return pedidos;
}

function pedidosEnlace(slideId: string, enlaces: TextoEnlace[], reemplazos: [string, string][], literalEnlace: string[], url: string): Pedido[] {
  return enlaces.flatMap((e) =>
    rangosEnlace(e.texto, reemplazos, literalEnlace).map((r) => ({
      updateTextStyle: {
        objectId: idElemento(slideId, e.indice),
        ...(e.celda ? { cellLocation: { rowIndex: e.celda.fila, columnIndex: e.celda.columna } } : {}),
        textRange: { type: "FIXED_RANGE", startIndex: r.inicio, endIndex: r.fin },
        style: { link: { url } },
        fields: "link",
      },
    }))
  );
}

/** Los estados resaltados o no: el reemplazo se queda con el formato de la marca, resaltado incluido. */
function pedidosEstados(slideId: string, modelo: Modelo, orden: [string, string][], resaltar: Pagina["resaltar"] | undefined): Pedido[] {
  return modelo.estados.flatMap((e) =>
    rangosValor(e.texto, orden, e.literal)
      .filter((r) => r.fin > r.inicio)
      .map((r) => ({
        updateTextStyle: {
          objectId: idElemento(slideId, e.indice),
          ...(e.celda ? { cellLocation: { rowIndex: e.celda.fila, columnIndex: e.celda.columna } } : {}),
          textRange: { type: "FIXED_RANGE", startIndex: r.inicio, endIndex: r.fin },
          // Sin opaqueColor, Google lo deja transparente: sin resaltar.
          style: { backgroundColor: resaltar?.[e.marca] ? modelo.resaltado : {} },
          fields: "backgroundColor",
        },
      }))
  );
}

/** Las marcas de los slides fijos (la portada: {{mes}}, {{año}}…). Si ya se cambiaron, no hacen nada. */
export function pedidosFijas(fijas: string[], marcas: Map<string, Marca>, valores: Partial<Record<Marca, string>>): Pedido[] {
  if (!fijas.length) return [];
  return [...marcas.entries()]
    .filter(([, m]) => valores[m] !== undefined && m !== "enlace")
    .map(([literal, m]) => ({ replaceAllText: { containsText: { text: literal, matchCase: false }, replaceText: valores[m]!, pageObjectIds: fijas } }));
}

/**
 * Los movimientos para que los slides `deseados` queden juntos y en ese orden, justo antes de
 * `antesDe` (o al final, si es null). Google mueve de a uno: "insertionIndex" se cuenta con los
 * slides como están antes de cada movimiento.
 */
export function movimientos(orden: string[], deseados: string[], antesDe: string | null): Pedido[] {
  const arr = [...orden];
  const pedidos: Pedido[] = [];
  const set = new Set(deseados);
  let previo: string | null = null;
  for (const id of deseados) {
    const actual = arr.indexOf(id);
    if (actual < 0) continue;
    const sin = arr.filter((x) => x !== id);
    let destino: number;
    if (previo) destino = sin.indexOf(previo) + 1;
    else {
      // El primero va antes del cierre, pero detrás del último slide que no es de la app: si los de la
      // app ya están ahí, no se mueve nada.
      destino = antesDe && sin.includes(antesDe) ? sin.indexOf(antesDe) : sin.length;
      while (destino > 0 && set.has(sin[destino - 1])) destino--;
    }
    previo = id;
    if (destino === actual) continue;
    pedidos.push({ updateSlidesPosition: { slideObjectIds: [id], insertionIndex: destino < actual ? destino : destino + 1 } });
    sin.splice(destino, 0, id);
    arr.splice(0, arr.length, ...sin);
  }
  return pedidos;
}

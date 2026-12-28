/**
 * Lo que la app usa de la API de Google Slides (presentations.get y batchUpdate), con los nombres de
 * Google. Solo los campos que se leen: el resto de la respuesta se ignora.
 * https://developers.google.com/workspace/slides/api/reference/rest
 */

export type Dimension = { magnitude?: number; unit?: "EMU" | "PT" };
export type Size = { width?: Dimension; height?: Dimension };
export type Transform = {
  scaleX?: number;
  scaleY?: number;
  shearX?: number;
  shearY?: number;
  translateX?: number;
  translateY?: number;
  unit?: "EMU" | "PT";
};

/**
 * La transformación con todos sus campos. Google no manda los que valen 0: una línea horizontal
 * llega sin scaleY y algo girado 90° sin scaleX ni scaleY. Lo que falta es 0, no 1. Sin
 * transformación (o sin ninguna escala ni giro, que no se vería) es la identidad.
 */
export function transformDe(t: Transform | undefined): Required<Transform> {
  const sinMatriz = !t || [t.scaleX, t.scaleY, t.shearX, t.shearY].every((v) => v === undefined);
  return {
    scaleX: t?.scaleX ?? (sinMatriz ? 1 : 0),
    scaleY: t?.scaleY ?? (sinMatriz ? 1 : 0),
    shearX: t?.shearX ?? 0,
    shearY: t?.shearY ?? 0,
    translateX: t?.translateX ?? 0,
    translateY: t?.translateY ?? 0,
    unit: t?.unit ?? "EMU",
  };
}

/** Un color de Google: sin opaqueColor es transparente (sacar el resaltado). */
export type OptionalColor = { opaqueColor?: { rgbColor?: { red?: number; green?: number; blue?: number }; themeColor?: string } };

export type TextContent = {
  textElements?: { startIndex?: number; endIndex?: number; textRun?: { content?: string; style?: { backgroundColor?: OptionalColor } }; autoText?: { content?: string } }[];
};

export type PageElement = {
  objectId: string;
  size?: Size;
  transform?: Transform;
  title?: string;
  /** El texto alternativo: ahí van las marcas de los lugares ("app: imagen 1"). */
  description?: string;
  shape?: { shapeType?: string; text?: TextContent };
  image?: { contentUrl?: string };
  video?: unknown;
  /** Las líneas (la grilla del calendario). */
  line?: { lineType?: string };
  table?: { rows?: number; columns?: number; tableRows?: { tableCells?: { text?: TextContent }[] }[] };
  elementGroup?: { children?: PageElement[] };
};

export type Page = {
  objectId: string;
  pageElements?: PageElement[];
  slideProperties?: { isSkipped?: boolean; notesPage?: { pageElements?: PageElement[] } };
};

export type Presentation = { presentationId: string; title?: string; slides?: Page[] };

/** Los campos que se piden al leer la presentación (lo justo para encontrar modelos, marcas y lugares). */
const TEXTO = "text(textElements(startIndex,endIndex,textRun(content,style(backgroundColor)),autoText(content)))";
const ELEMENTO = `objectId,size,transform,title,description,shape(shapeType,${TEXTO}),image(contentUrl),video(id),line(lineType,lineCategory),table(rows,columns,tableRows(tableCells(${TEXTO})))`;
export const CAMPOS_PRESENTACION =
  `presentationId,title,slides(objectId,slideProperties(isSkipped,notesPage(pageElements(objectId,shape(${TEXTO})))),` +
  `pageElements(${ELEMENTO},elementGroup(children(${ELEMENTO}))))`;

/** Los pedidos de batchUpdate que arma la app (ver lib/plani/slides/pedidos.ts). */
export type Pedido = Record<string, unknown>;

/** El texto entero de un shape o una celda, como lo cuenta Google (los índices son en UTF-16, como en JS). */
export function textoDe(t?: TextContent) {
  return (t?.textElements ?? []).map((e) => e.textRun?.content ?? e.autoText?.content ?? "").join("");
}

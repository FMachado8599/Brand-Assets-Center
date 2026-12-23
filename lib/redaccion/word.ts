import type { DocNode } from "./export";
import { fileSafe } from "./text";

/**
 * Word (.docx) para Redacción, en el navegador:
 *  - exportar: el texto con formato (el JSON del editor) a un .docx,
 *  - importar: un .docx a HTML para el editor, que se queda con lo que sabe mostrar
 *    (negrita, cursiva, subrayado, tachado, títulos y listas) y descarta el resto.
 *
 * Google Docs usa el mismo camino: el servidor convierte de/hacia .docx (app/api/redaccion/google).
 * Las librerías se cargan recién al usarlas: pesan y casi nadie importa o exporta en cada visita.
 */

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Lo que el .docx no puede llevar y se pierde al importar, para avisarlo una vez. */
export const AVISO_IMPORTAR = "Se mantienen negrita, cursiva, subrayado, tachado, títulos y listas. Colores, tipografías, tablas e imágenes no.";

export async function docToDocx(doc: DocNode): Promise<Blob> {
  const { AlignmentType, Document, HeadingLevel, LevelFormat, Packer, Paragraph, TextRun } = await import("docx");
  const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];

  /** Una lista numerada por instancia: así cada una vuelve a empezar en 1. */
  let instancias = 0;

  const runs = (nodes: DocNode[] = []) =>
    nodes.flatMap((n) => {
      if (n.type === "hardBreak") return [new TextRun({ break: 1 })];
      if (n.type !== "text") return [];
      const marks = new Set((n.marks ?? []).map((m) => m.type));
      return [
        new TextRun({
          text: n.text ?? "",
          bold: marks.has("bold"),
          italics: marks.has("italic"),
          underline: marks.has("underline") ? {} : undefined,
          strike: marks.has("strike"),
        }),
      ];
    });

  type Contexto = { nivel: number; lista?: { tipo: "bullet" | "orden"; instancia: number } };

  const bloques = (nodes: DocNode[] = [], ctx: Contexto = { nivel: 0 }): InstanceType<typeof Paragraph>[] => {
    const out: InstanceType<typeof Paragraph>[] = [];
    for (const node of nodes) {
      if (node.type === "paragraph" || node.type === "heading") {
        const nivel = Number(node.attrs?.level ?? 0);
        out.push(
          new Paragraph({
            children: runs(node.content),
            heading: node.type === "heading" ? HEADINGS[Math.min(Math.max(nivel, 1), 6) - 1] : undefined,
            ...(ctx.lista?.tipo === "bullet" ? { bullet: { level: Math.min(ctx.nivel - 1, 8) } } : {}),
            ...(ctx.lista?.tipo === "orden"
              ? { numbering: { reference: "orden", level: Math.min(ctx.nivel - 1, 8), instance: ctx.lista.instancia } }
              : {}),
          })
        );
      } else if (node.type === "bulletList" || node.type === "orderedList") {
        const lista = { tipo: node.type === "bulletList" ? ("bullet" as const) : ("orden" as const), instancia: ++instancias };
        for (const item of node.content ?? []) out.push(...bloques(item.content, { nivel: ctx.nivel + 1, lista }));
      } else if (node.content) {
        out.push(...bloques(node.content, ctx));
      }
    }
    return out;
  };

  const niveles = Array.from({ length: 9 }, (_, level) => ({
    level,
    format: LevelFormat.DECIMAL,
    text: `%${level + 1}.`,
    alignment: AlignmentType.START,
    style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
  }));

  const hijos = bloques(doc.content);
  const docx = new Document({
    numbering: { config: [{ reference: "orden", levels: niveles }] },
    sections: [{ children: hijos.length ? hijos : [new Paragraph({})] }],
  });
  return Packer.toBlob(docx);
}

/** Un .docx a HTML para el editor. `avisos` son los mensajes de Word que vale la pena mostrar (casi siempre ninguno). */
export async function docxToHtml(buffer: ArrayBuffer): Promise<{ html: string; avisos: string[] }> {
  const mammoth = await import("mammoth/mammoth.browser");
  const r = await mammoth.convertToHtml(
    { arrayBuffer: buffer },
    { styleMap: ["u => u", "strike => s", "p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh"] }
  );
  return { html: r.value, avisos: r.messages.filter((m) => m.type === "warning").map((m) => m.message) };
}

/** Descarga un archivo que ya está en memoria. */
export function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const nombreDocx = (titulo: string) => `${fileSafe(titulo)}.docx`;

/** Del nombre de un archivo, el título de la redacción ("Post marzo.docx" → "Post marzo"). */
export const tituloDeArchivo = (nombre: string) => nombre.replace(/\.(docx|doc)$/i, "").trim();

/** El texto plano del HTML importado (como el que arma el editor: una línea por párrafo, listas con "•" y "1."). */
export function htmlToPlain(html: string): string {
  const root = new DOMParser().parseFromString(html, "text/html").body;
  const out: string[] = [];
  const lista = (ul: Element, indent: string) => {
    let n = 1;
    for (const li of Array.from(ul.children)) {
      const marker = ul.tagName === "UL" ? "• " : `${n++}. `;
      const texto = Array.from(li.childNodes)
        .filter((c) => !(c instanceof Element && (c.tagName === "UL" || c.tagName === "OL")))
        .map((c) => c.textContent ?? "")
        .join("")
        .trim();
      out.push(indent + marker + texto);
      for (const sub of Array.from(li.children)) if (sub.tagName === "UL" || sub.tagName === "OL") lista(sub, indent + "  ");
    }
  };
  for (const el of Array.from(root.children)) {
    if (el.tagName === "UL" || el.tagName === "OL") lista(el, "");
    else out.push(el.textContent ?? "");
  }
  return out.join("\n").trim();
}

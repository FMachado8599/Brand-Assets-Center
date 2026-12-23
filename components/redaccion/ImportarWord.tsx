"use client";

import { useRef, useState } from "react";
import { FileUp, Link2, Loader2 } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import { AVISO_IMPORTAR, docxToHtml, htmlToPlain, tituloDeArchivo } from "@/lib/redaccion/word";

export type Importada = { title: string; html: string; body: string };

type Props = {
  /** Crea la redacción con lo importado. */
  onImport: (item: Importada) => void;
  /** Cierra el menú donde está. */
  onDone: () => void;
};

/**
 * Importar a Redacción: un Word (.docx) de la compu o un Google Doc por su link. Cualquiera de los dos
 * termina en una redacción nueva (nunca pisa el texto que estás escribiendo), con el cliente que tenía elegido.
 */
export function ImportarWord({ onImport, onDone }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState<"word" | "google" | null>(null);

  const convertir = async (buffer: ArrayBuffer, nombre: string) => {
    const { html, avisos } = await docxToHtml(buffer);
    const body = htmlToPlain(html);
    if (!body) throw new Error("El documento está vacío o solo tiene imágenes.");
    onImport({ title: tituloDeArchivo(nombre), html, body });
    toast(avisos.length ? `Importado. ${AVISO_IMPORTAR}` : "Importado como redacción nueva");
    onDone();
  };

  const delWord = async (file: File) => {
    if (!/\.docx$/i.test(file.name)) return toast("Tiene que ser un Word .docx (si es .doc, guardalo como .docx).", "error");
    setBusy("word");
    try {
      await convertir(await file.arrayBuffer(), file.name);
    } catch (e) {
      toast((e as Error).message || "No se pudo leer el Word", "error");
    } finally {
      setBusy(null);
    }
  };

  const deGoogle = async () => {
    if (!link.trim()) return;
    setBusy("google");
    try {
      const r = await fetch(`/api/redaccion/google?link=${encodeURIComponent(link.trim())}`);
      if (!r.ok) {
        const d = (await r.json().catch(() => ({}))) as { error?: string };
        throw new Error(d.error ?? "No se pudo abrir el documento");
      }
      await convertir(await r.arrayBuffer(), decodeURIComponent(r.headers.get("X-Titulo") ?? "Importado de Google Docs"));
      setLink("");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2 p-1">
      <input
        ref={input}
        type="file"
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void delWord(f);
        }}
      />
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => input.current?.click()}
        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-secondary disabled:opacity-60"
      >
        {busy === "word" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4 shrink-0 text-foreground/70" />}
        <span className="flex-1">Subir un Word (.docx)</span>
      </button>
      <div className="h-px bg-border" />
      <form
        className="space-y-1.5 px-1 pb-1"
        onSubmit={(e) => {
          e.preventDefault();
          void deGoogle();
        }}
      >
        <label className="flex items-center gap-2 text-sm">
          <Link2 className="h-4 w-4 shrink-0 text-foreground/70" />
          Desde un Google Doc
        </label>
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Pegá el link del documento"
          className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-foreground/30"
        />
        <button
          type="submit"
          disabled={busy !== null || !link.trim()}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-foreground text-sm font-medium text-background disabled:opacity-50"
        >
          {busy === "google" && <Loader2 className="h-4 w-4 animate-spin" />}
          Importar
        </button>
        <p className="text-[11px] leading-snug text-muted-foreground">
          El documento tiene que estar compartido con la cuenta de Google del estudio. {AVISO_IMPORTAR}
        </p>
      </form>
    </div>
  );
}

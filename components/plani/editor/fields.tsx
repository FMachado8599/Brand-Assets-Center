"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Link2, Plus, X } from "lucide-react";
import { BotonPegar, pegarEn } from "@/components/ui/pegar";
import { host, nombreDeLink, partesConLinks, separarLinks } from "@/lib/plani/indicaciones";
import type { Link } from "@/lib/plani/types";
import { cn } from "@/lib/utils";

/** Etiqueta chica en mayúsculas sobre cada campo, como en el resto de la app. */
export function Field({ label, hint, children, action, className }: { label: string; hint?: ReactNode; children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="mb-1.5 flex items-end justify-between gap-2">
        <span className="eyebrow">{label}</span>
        {action}
      </div>
      {children}
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

/**
 * Un textarea que crece con lo que se escribe (sin barra de scroll adentro), con un botón de Pegar
 * arriba a la derecha (aparece al pasar o al escribir). `alPegar` recibe lo pegado y devuelve lo que queda en el
 * texto (ej: los links se van a Referencias).
 */
export function AutoText({
  className,
  value,
  alPegar,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string; alPegar?: (texto: string) => string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  const editable = !props.disabled && !props.readOnly;
  const pegar = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const texto = e.clipboardData.getData("text/plain");
    const queda = alPegar?.(texto);
    // Sin cambios lo pega el navegador, que además lo puede deshacer.
    if (queda === undefined || queda === texto) return;
    e.preventDefault();
    if (queda) pegarEn(e.currentTarget, queda);
  };
  return (
    <div className="group/texto relative">
      <textarea
        ref={ref}
        value={value}
        rows={2}
        onPaste={alPegar ? pegar : undefined}
        className={cn(
          "block w-full resize-none overflow-hidden rounded-xl border border-foreground/[0.08] bg-background/60 px-3 py-2 text-sm leading-relaxed outline-none transition-colors placeholder:text-muted-foreground/70 hover:border-foreground/15 focus:border-foreground/25 focus:bg-card",
          editable && "pr-[4.5rem]",
          className
        )}
        {...props}
      />
      {editable && (
        <BotonPegar
          onTexto={(t) => {
            const queda = alPegar ? alPegar(t) : t;
            if (ref.current && queda) pegarEn(ref.current, queda);
          }}
          className="absolute right-1.5 top-1.5 opacity-0 focus-visible:opacity-100 group-focus-within/texto:opacity-100 group-hover/texto:opacity-100"
        />
      )}
    </div>
  );
}

export const CAMPO =
  "h-9 w-full rounded-xl border border-foreground/[0.08] bg-background/60 px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground/70 hover:border-foreground/15 focus:border-foreground/25 focus:bg-card";

export function TextInput({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(CAMPO, className)}
      {...props}
    />
  );
}

/**
 * La fecha de una pieza. Elegida en el calendario del navegador vale ya; escrita con el teclado, recién al terminar
 * (Enter o salir del campo): mientras se escribe va pasando por otras fechas (con el "1" de diciembre ya es enero) y la
 * pieza se iría a ese día, con el campo y todo. Esc deja la que estaba.
 */
export function FechaInput({ value, onFecha, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & { value: string; onFecha: (fecha: string) => void }) {
  const [escrita, setEscrita] = useState<string | null>(null);
  const tecleando = useRef(false);
  const terminar = (fecha: string | null) => {
    tecleando.current = false;
    setEscrita(null);
    // Solo una completa: 0002 o 0020 son un año a medio escribir.
    if (fecha && fecha !== value && Number(fecha.slice(0, 4)) >= 2000) onFecha(fecha);
  };
  // Si el campo se va con algo escrito (se cierra el menú), también vale.
  const alIrse = useRef(() => {});
  alIrse.current = () => tecleando.current && terminar(escrita);
  useEffect(() => () => alIrse.current(), []);
  return (
    <input
      {...props}
      type="date"
      value={escrita ?? value}
      onKeyDown={(e) => {
        if (e.key === "Enter") terminar(escrita);
        else if (e.key === "Escape") terminar(null);
        else if (/^(\d|Arrow(Up|Down)|Backspace|Delete)$/.test(e.key)) tecleando.current = true;
      }}
      onChange={(e) => (tecleando.current ? setEscrita(e.target.value) : terminar(e.target.value))}
      onBlur={() => alIrse.current()}
    />
  );
}

/** Selector de pocas opciones, chico, para adentro de las tarjetas (el de la barra es negro). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = "md",
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; title?: string }[];
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <div role="radiogroup" className={cn("inline-flex shrink-0 items-center gap-0.5 rounded-full bg-secondary p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex items-center gap-1.5 rounded-full font-medium text-muted-foreground transition-colors hover:text-foreground",
            size === "sm" ? "h-6 px-2.5 text-[11px]" : "h-8 px-3 text-xs",
            value === o.value && "bg-card text-foreground shadow-sm"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Un texto para leer, con sus links para abrirlos. */
export function TextoConLinks({ texto }: { texto: string }) {
  return (
    <>
      {partesConLinks(texto).map((p, i) =>
        p.url ? (
          <a key={i} href={p.url} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2 hover:no-underline">
            {p.texto}
          </a>
        ) : (
          p.texto
        )
      )}
    </>
  );
}

/** Los links de lo que se pegó: "Refe: https://…", varios juntos o uno sin https ("pinterest.com/pin/123"). */
function linksDe(texto: string) {
  const { links, resto } = separarLinks(texto);
  const sueltos = resto.split(/\s+/).filter((t) => /^[\w-]+(\.[\w-]+)*\.[a-z]{2,}([/?#]\S*)?$/i.test(t));
  return [...new Set([...links, ...sueltos.map((t) => `https://${t}`)])];
}

export const linkNuevo = (url: string): Link => ({ id: crypto.randomUUID(), url, label: host(url) || url });

/**
 * Una lista de links (referencias o assets): se pega un link y Enter. Sin `onChange`, solo se
 * muestran, para abrirlos.
 */
export function LinkList({
  items,
  onChange,
  placeholder = "Pegá un link y Enter",
  empty = "Sin links",
}: {
  items: Link[];
  onChange?: (next: Link[]) => void;
  placeholder?: string;
  empty?: string;
}) {
  const [draft, setDraft] = useState("");
  const [sinLink, setSinLink] = useState(false);
  const add = () => {
    if (!draft.trim() || !onChange) return;
    const links = linksDe(draft);
    if (!links.length) return setSinLink(true);
    const urls = links.filter((u) => !items.some((i) => i.url === u));
    if (urls.length) onChange([...items, ...urls.map(linkNuevo)]);
    setDraft("");
  };
  /** Sin un nombre propio, el de la página ("Pinterest", "Carpeta de Drive"). */
  const nombre = (l: Link) => (l.label && l.label !== host(l.url) ? l.label : nombreDeLink(l.url));

  return (
    <div className="space-y-1.5">
      {items.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {items.map((l) => (
            <li key={l.id} className="group flex max-w-full items-center rounded-full border border-foreground/[0.08] bg-card pl-2.5 text-xs shadow-sm">
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center gap-1.5 py-1.5 pr-2 hover:underline" title={l.url}>
                <Link2 className="h-3 w-3 shrink-0 text-muted-foreground" />
                <span className="truncate">{nombre(l)}</span>
              </a>
              {onChange && (
                <button
                  type="button"
                  aria-label={`Sacar ${nombre(l)}`}
                  onClick={() => onChange(items.filter((i) => i.id !== l.id))}
                  className="mr-1 grid h-5 w-5 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        !onChange && <p className="text-xs italic text-muted-foreground">{empty}</p>
      )}
      {onChange && (
        <div className="relative">
          <TextInput
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setSinLink(false);
            }}
            aria-invalid={sinLink || undefined}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            onBlur={add}
            placeholder={placeholder}
            className="pr-9"
          />
          <button
            type="button"
            aria-label="Agregar link"
            onMouseDown={(e) => e.preventDefault()}
            onClick={add}
            className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          {sinLink && <p className="mt-1 text-[11px] text-destructive">Eso no es un link: tiene que empezar con https://</p>}
        </div>
      )}
    </div>
  );
}

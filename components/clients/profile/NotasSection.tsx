"use client";

import { useEffect, useRef, useState } from "react";
import { Section } from "./Section";

/**
 * Notas libres: tono, contactos, links, lo que haga falta tener a mano. Se guardan solas. Es una
 * sección más de la ficha: cada uno la pone donde le sirve (arriba de todo, al lado de los colores…).
 */
export function NotasSection({ value, onChange }: { value: string; onChange: (notes: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);

  // Si cambian desde otro lado (ej: se volvió a leer la lista), se toman solo cuando no se está escribiendo.
  useEffect(() => {
    if (!focused) setDraft(value);
  }, [value, focused]);

  // Crece con el texto.
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 96)}px`;
  }, [draft]);

  return (
    <Section id="notas" title="Notas" hint="Contactos, links al drive, lo que no hay que olvidar. Se guardan solas, y la IA de Redacción las lee al escribir.">
      <textarea
        ref={area}
        value={draft}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          setDraft(e.target.value);
          onChange(e.target.value);
        }}
        maxLength={20000}
        aria-label="Notas"
        placeholder="Tono de voz, contactos, links al drive, lo que no hay que olvidar…"
        className="block w-full resize-none rounded-2xl border border-foreground/[0.06] bg-background/60 px-4 py-3 text-[15px] leading-relaxed outline-none transition-colors placeholder:text-muted-foreground focus:bg-background focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-0"
      />
    </Section>
  );
}

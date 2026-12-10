"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert, Copy, Loader2, Pencil, Plus, X } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import { Hint } from "@/components/ui/tooltip";
import {
  parseSocial,
  SOCIAL_NETWORKS,
  socialKey,
  socialLabel,
  socialName,
  socialUrl,
  type BrandSocial,
  type SocialNetwork,
} from "@/lib/clients/socials";
import type { BrandPatch } from "@/lib/repos/brands";
import type { Brand } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SocialIcon } from "../SocialIcon";
import { copyWithToast } from "./Section";

/** La foto de perfil de una cuenta, a través de la app (las redes no dejan pedirla desde el navegador). */
export const profilePhotoUrl = ({ network, handle }: BrandSocial) =>
  `/api/clientes/foto?red=${network}&cuenta=${encodeURIComponent(handle)}`;

/** Baja la foto de perfil como archivo, lista para subirla como logo. Si no se puede, el error dice por qué. */
export async function fetchProfilePhoto(account: BrandSocial): Promise<File> {
  const res = await fetch(profilePhotoUrl(account));
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `No se pudo traer la foto de ${socialName(account.network)}.`);
  }
  const blob = await res.blob();
  const ext = blob.type === "image/jpeg" ? "jpg" : blob.type.split("/")[1] || "jpg";
  return new File([blob], `${account.network}-${account.handle.replace(/[^a-z0-9._-]+/gi, "-")}.${ext}`, { type: blob.type });
}

/* ───────── las cuentas ───────── */

/** El color de cada red, para su ícono (Instagram, su degradé). */
const NETWORK_BG: Record<SocialNetwork, string> = {
  instagram: "radial-gradient(circle at 30% 107%, #fdf497 0%, #fd5949 45%, #d6249f 60%, #285AEB 90%)",
  tiktok: "#000000",
  facebook: "#1877F2",
  youtube: "#FF0000",
  x: "#000000",
  linkedin: "#0A66C2",
};

/**
 * Las redes del cliente: el ícono de cada una, con su color, abre el perfil; al pasar el mouse se
 * desliza al costado el botón que copia el link. Con el lápiz se suman (pegando el link al perfil
 * o escribiendo el usuario) y se quitan. Se guardan al toque.
 */
export function SocialsField({
  brand,
  save,
  missing,
}: {
  brand: Brand;
  save: (patch: BrandPatch, done?: string) => Promise<boolean>;
  /** La base todavía no tiene las redes (falta migracion-redes.sql). */
  missing: boolean;
}) {
  const socials = brand.socials ?? [];
  const [editing, setEditing] = useState(false);

  const add = async (account: BrandSocial) => {
    if (socials.some((s) => socialKey(s) === socialKey(account))) {
      toast(`${socialLabel(account)} ya está en sus redes`);
      return true;
    }
    return save({ socials: [...socials, account] }, `${socialName(account.network)}: ${socialLabel(account)}`);
  };

  const remove = (account: BrandSocial) =>
    save({ socials: socials.filter((s) => socialKey(s) !== socialKey(account)) }, `${socialLabel(account)} quitada de sus redes`);

  if (missing) {
    return (
      <div className="mt-6">
        <p className="eyebrow mb-2">Redes</p>
        <p className="text-sm text-muted-foreground">
          Para guardar sus redes falta correr <code className="rounded bg-foreground/10 px-1 text-[13px]">supabase/migracion-redes.sql</code> en Supabase.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <p className="eyebrow mb-2">Redes</p>
      {editing ? (
        <div className="rounded-2xl border border-foreground/[0.06] bg-card/80 p-2">
          {socials.length > 0 && (
            <ul className="mb-2 flex flex-wrap items-center gap-1.5 px-1 pt-1" aria-label="Sus redes">
              {socials.map((s) => (
                <li
                  key={socialKey(s)}
                  className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border border-foreground/[0.06] bg-card pl-2.5 pr-1 text-sm shadow-sm"
                >
                  <SocialIcon network={s.network} className="h-3.5 w-3.5" />
                  <span className="min-w-0 truncate">
                    {socialLabel(s)}
                    <span className="sr-only"> en {socialName(s.network)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => remove(s)}
                    aria-label={`Quitar ${socialLabel(s)} de ${socialName(s.network)}`}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <AddSocial onAdd={add} onClose={() => setEditing(false)} />
        </div>
      ) : (
        <ul className="flex flex-wrap items-center gap-2" aria-label="Sus redes">
          {socials.map((s) => (
            <SocialLink key={socialKey(s)} account={s} />
          ))}
          <li>
            {socials.length ? (
              <Hint label="Sumar o quitar redes">
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  aria-label="Sumar o quitar redes"
                  className="grid h-9 w-9 place-items-center rounded-full border border-dashed border-foreground/20 text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </Hint>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex h-9 items-center gap-1 rounded-full border border-dashed border-foreground/20 px-3 text-sm text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
              >
                <Plus className="h-3.5 w-3.5" /> Sumar una red
              </button>
            )}
          </li>
        </ul>
      )}
    </div>
  );
}

/** Una cuenta: su ícono abre el perfil y, al costado, se desliza el botón que copia el link. */
function SocialLink({ account }: { account: BrandSocial }) {
  const url = socialUrl(account);
  const label = socialLabel(account);
  const name = socialName(account.network);
  return (
    <li className="group/red flex items-center rounded-full bg-card shadow-sm ring-1 ring-foreground/[0.08]">
      <Hint label={`${label} en ${name}`}>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Abrir ${label} en ${name}`}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white ring-1 ring-inset ring-white/10 transition-transform hover:scale-105"
          style={{ background: NETWORK_BG[account.network] }}
        >
          <SocialIcon network={account.network} className="h-[18px] w-[18px]" />
        </a>
      </Hint>
      <span className="grid w-0 overflow-hidden opacity-0 transition-[width,opacity] duration-200 ease-smooth group-focus-within/red:w-9 group-focus-within/red:opacity-100 group-hover/red:w-9 group-hover/red:opacity-100 [@media(hover:none)]:w-9 [@media(hover:none)]:opacity-100">
        <button
          type="button"
          onClick={() => copyWithToast(url, `Link copiado: ${url}`)}
          aria-label={`Copiar el link de ${label} en ${name}`}
          title="Copiar el link"
          className="grid h-9 w-9 -translate-x-3 place-items-center rounded-full text-muted-foreground transition-[transform,color] duration-200 ease-smooth hover:text-foreground group-focus-within/red:translate-x-0 group-hover/red:translate-x-0 [@media(hover:none)]:translate-x-0"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
      </span>
    </li>
  );
}

function AddSocial({ onAdd, onClose }: { onAdd: (account: BrandSocial) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState("");
  const [network, setNetwork] = useState<SocialNetwork>("instagram");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);

  // Un link dice de qué red es: se marca solo.
  const detected = parseSocial(text, network);
  const shown = detected?.network ?? network;

  const submit = async () => {
    const account = parseSocial(text, network);
    if (!account) {
      setProblem(
        text.trim()
          ? `No entendí esa cuenta. Pegá el link al perfil o escribí el usuario de ${socialName(network)}.`
          : "Pegá el link al perfil o escribí el usuario."
      );
      input.current?.focus();
      return;
    }
    setBusy(true);
    const sent = text;
    const ok = await onAdd(account);
    setBusy(false);
    if (!ok) return;
    // Si mientras se guardaba se escribió otra, queda.
    setText((now) => (now === sent ? "" : now));
    setProblem(null);
    input.current?.focus();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
      className="rounded-2xl border border-foreground/[0.06] bg-card/80 p-2"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <div role="radiogroup" aria-label="Red" className="flex items-center gap-0.5 rounded-full bg-secondary/70 p-0.5">
          {SOCIAL_NETWORKS.map((n) => (
            <Hint key={n.id} label={n.name}>
              <button
                type="button"
                role="radio"
                aria-checked={shown === n.id}
                aria-label={n.name}
                onClick={() => {
                  setNetwork(n.id);
                  setProblem(null);
                  input.current?.focus();
                }}
                className={cn(
                  "grid h-7 w-7 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground",
                  shown === n.id && "bg-card text-foreground shadow-sm"
                )}
              >
                <SocialIcon network={n.id} className="h-3.5 w-3.5" />
              </button>
            </Hint>
          ))}
        </div>
        <input
          ref={input}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setProblem(null);
          }}
          aria-label={`Link o usuario de ${socialName(shown)}`}
          aria-invalid={!!problem}
          aria-describedby={problem ? "redes-problema" : undefined}
          placeholder={`@usuario o link de ${socialName(shown)}`}
          className="h-8 min-w-[10rem] flex-1 rounded-full bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-8 items-center gap-1 rounded-full bg-primary px-3 text-sm font-semibold text-primary-foreground transition hover:brightness-95 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} Sumar
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {problem && (
        <p id="redes-problema" role="alert" className="px-2 pb-1 pt-1.5 text-xs text-destructive">
          {problem}
        </p>
      )}
    </form>
  );
}

/* ───────── la foto de perfil como logo ───────── */

/** Menos que esto se ve borroso en la ficha. */
const SMALL = 200;

/** Una cuenta con su foto de perfil, para usarla como logo (en el selector del logo de la ficha). */
export function PhotoOption({
  account,
  checked,
  busy,
  disabled,
  onToggle,
}: {
  account: BrandSocial;
  checked: boolean;
  busy: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const [state, setState] = useState<"loading" | "error" | number>("loading");
  const src = profilePhotoUrl(account);
  const label = socialLabel(account);
  const name = socialName(account.network);

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={`Foto de perfil de ${label} en ${name}`}
      onClick={onToggle}
      disabled={disabled}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl border bg-card/80 py-1.5 pl-1.5 pr-3 text-left transition-colors hover:bg-card disabled:cursor-wait",
        checked ? "border-foreground/50" : "border-foreground/[0.06]"
      )}
    >
      <span className="relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary">
        {state === "error" ? (
          <CircleAlert className="h-4 w-4 text-muted-foreground" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            onLoad={(e) => setState(e.currentTarget.naturalWidth)}
            onError={() => setState("error")}
            className={cn("h-full w-full object-cover transition-opacity", state === "loading" && "opacity-0")}
          />
        )}
        {state === "loading" && <span className="skeleton absolute inset-0" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <SocialIcon network={account.network} className="h-3.5 w-3.5" />
          <span className="truncate">{label}</span>
        </span>
        <span className={cn("block text-xs", typeof state === "number" && state < SMALL ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
          {state === "loading"
            ? `Buscando en ${name}…`
            : state === "error"
              ? "No se pudo leer: tocá para ver por qué"
              : state < SMALL
                ? `${state} px: ${name} la da chica, se puede ver borrosa`
                : `${state} px`}
        </span>
      </span>
      <span
        aria-hidden
        className={cn(
          "grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition-colors",
          checked ? "border-foreground bg-foreground text-background" : "border-foreground/25"
        )}
      >
        {busy ? <Loader2 className="h-3 w-3 animate-spin text-foreground" /> : checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
    </button>
  );
}

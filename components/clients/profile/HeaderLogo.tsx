"use client";

import { useRef, useState } from "react";
import { Check, Download, Pencil, RotateCcw, Upload, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/components/ui/toaster";
import { Hint } from "@/components/ui/tooltip";
import { getClient } from "@/hooks/useClients";
import { LOGO_ACCEPT, logoProblem } from "@/lib/clients/logo";
import { inLibrary, orphanedPaths, previewOf } from "@/lib/clients/logos";
import { socialKey, socialLabel, socialName, type BrandSocial } from "@/lib/clients/socials";
import { brandsRepo, clientErrorMessage, type BrandPatch } from "@/lib/repos/brands";
import { anotarUso } from "@/lib/uso/registrar";
import type { Brand, BrandLogo, LogoBg } from "@/lib/types";
import { cn } from "@/lib/utils";
import { isSvgUrl, logoBackground } from "../ClientMark";
import { LogoDrop } from "../LogoDrop";
import { fetchProfilePhoto, PhotoOption } from "./Socials";

const BACKGROUNDS: { value: LogoBg; label: string }[] = [
  { value: "light", label: "Fondo claro" },
  { value: "dark", label: "Fondo oscuro" },
  { value: "brand", label: "Fondo de su color" },
];

/**
 * El logo de arriba de la ficha (su cara en toda la app). Al pasar el mouse aparecen dos botones:
 * Subir (un archivo nuevo) y Editar, que deja elegir uno de los logos que ya tiene subidos o la
 * foto de perfil de una de sus redes, y cambiar el fondo, descargarlo o quitarlo.
 */
export function HeaderLogo({
  brand,
  save,
  socialsMissing,
}: {
  brand: Brand;
  save: (patch: BrandPatch, done?: string) => Promise<boolean>;
  socialsMissing: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  /** La cuenta cuya foto de perfil se está subiendo como logo. */
  const [picking, setPicking] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const logos = (brand.logos ?? []).filter((l) => previewOf(l));
  const socials = socialsMissing ? [] : (brand.socials ?? []);
  const isFace = (logo: BrandLogo) => !!brand.logo_path && logo.files.some((f) => f.path === brand.logo_path);
  /** El de arriba no es ninguno de sus logos ni una foto de perfil (se subió suelto). */
  const loose = !!brand.logo_url && !brand.logo_from && !inLibrary(brand, brand.logo_path);
  const hasOptions = logos.length > 0 || socials.length > 0;

  /** logo_from solo viaja si hay algo que anotar o borrar: sin migracion-redes.sql la columna no existe. */
  const fromPatch = (from: string | null): BrandPatch => (from || brand.logo_from ? { logo_from: from } : {});

  /** `from`: la cuenta de la que salió (si es una foto de perfil). */
  const upload = async (file: File, from: BrandSocial | null = null) => {
    setBusy(true);
    const up = await brandsRepo.uploadLogo(file);
    if (up.error) {
      toast(clientErrorMessage(up.error), "error");
      setBusy(false);
      return false;
    }
    const old = brand.logo_path;
    const done = from
      ? `Logo: la foto de perfil de ${socialLabel(from)} en ${socialName(from.network)}`
      : brand.logo_url
        ? "Logo cambiado"
        : "Logo agregado";
    const ok = await save({ logo_url: up.url, logo_path: up.path, ...fromPatch(from && socialKey(from)) }, done);
    // El de antes se borra, salvo que sea uno de sus logos (sigue en la lista).
    brandsRepo.removeLogoFile(ok ? (inLibrary(getClient(brand.id) ?? brand, old) ? null : old) : up.path);
    setBusy(false);
    return ok;
  };

  /** Uno de sus logos pasa a ser el de arriba (con su fondo). */
  const pickLogo = async (logo: BrandLogo) => {
    const file = previewOf(logo);
    const before = getClient(brand.id);
    if (!file || !before || before.logo_path === file.path) return;
    const patch: BrandPatch = { logo_url: file.url, logo_path: file.path, logo_bg: logo.bg, ...fromPatch(null) };
    setOpen(false);
    if (await save(patch, `«${logo.name}» es el logo de ${brand.name}`)) brandsRepo.removeLogoFiles(orphanedPaths(before, { ...before, ...patch }));
  };

  const pickPhoto = async (account: BrandSocial) => {
    if (brand.logo_from === socialKey(account)) return;
    setPicking(socialKey(account));
    try {
      const file = await fetchProfilePhoto(account);
      const problem = logoProblem(file);
      if (problem) toast(problem, "error");
      else if (await upload(file, account)) setOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : "No se pudo traer la foto", "error");
    } finally {
      setPicking(null);
    }
  };

  const remove = async () => {
    const old = brand.logo_path;
    setOpen(false);
    if ((await save({ logo_url: null, logo_path: null, ...fromPatch(null) }, "Logo quitado")) && !inLibrary(getClient(brand.id) ?? brand, old))
      brandsRepo.removeLogoFile(old);
  };

  const download = async () => {
    if (!brand.logo_url) return;
    const ext = brand.logo_url.split("?")[0].split(".").pop() ?? "png";
    anotarUso({ accion: "descarga", tipo: "logo", formato: ext.toLowerCase(), item: brand.name });
    try {
      const blob = await (await fetch(brand.logo_url)).blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${brand.name} logo.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      window.open(brand.logo_url, "_blank", "noopener");
    }
  };

  const pill =
    "pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-card/95 px-3.5 text-sm font-semibold text-foreground shadow-lg ring-1 ring-foreground/10 backdrop-blur transition hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const tool =
    "grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* El logo va cuadrado (como casi todos los logos y las fotos de perfil); en el celular, sin ocupar todo el ancho. */}
      <div className="w-full max-w-[17rem] md:max-w-none">
        <LogoDrop
          preview={brand.logo_url ?? null}
          photo={!!brand.logo_from}
          background={logoBackground(brand)}
          tint={isSvgUrl(brand.logo_url) ? brand.logo_tint : null}
          margin={brand.logo_margin}
          onFile={(file) => upload(file)}
          busy={busy}
          pickOnClick={false}
          hint="Soltá el logo acá o hacé click · SVG, PNG o JPG"
          className="aspect-square w-full rounded-[1.75rem]"
        >
          {brand.logo_url && (
            <div
              className={cn(
                // Abajo, sobre un degradé suave: el logo se sigue viendo. En pantallas táctiles (sin hover) están siempre.
                "pointer-events-none absolute inset-0 flex items-end justify-center gap-2 rounded-[1.75rem] bg-gradient-to-t from-black/25 via-black/5 to-transparent pb-4 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:pb-3 [@media(hover:none)]:opacity-100",
                (open || busy) && "opacity-100"
              )}
            >
              <button type="button" onClick={() => fileInput.current?.click()} disabled={busy} className={pill}>
                <Upload className="h-4 w-4" /> Subir
              </button>
              <PopoverTrigger asChild>
                <button type="button" disabled={busy} className={pill}>
                  <Pencil className="h-4 w-4" /> Editar
                </button>
              </PopoverTrigger>
            </div>
          )}
        </LogoDrop>
        {/* Con su foto de perfil como logo y logos ya subidos: se sugieren, a un click. */}
        {!!brand.logo_from && logos.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground">¿Uno de sus logos?</span>
            {logos.slice(0, 4).map((logo) => (
              <Hint key={logo.id} label={`Usar ${logo.name}`}>
                <button
                  type="button"
                  onClick={() => pickLogo(logo)}
                  aria-label={`Usar ${logo.name} como logo`}
                  className="grid h-8 w-8 place-items-center overflow-hidden rounded-lg ring-1 ring-inset ring-foreground/10 transition hover:scale-110"
                  style={{ background: logoBackground(brand, logo.bg) }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewOf(logo)!.url} alt="" className="h-full w-full object-contain p-1" draggable={false} />
                </button>
              </Hint>
            ))}
          </div>
        )}
        {!brand.logo_url && hasOptions && (
          <PopoverTrigger asChild>
            <button
              type="button"
              className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <Pencil className="h-3.5 w-3.5" />
              {logos.length ? "Elegir uno de sus logos" : "Usar su foto de perfil"}
            </button>
          </PopoverTrigger>
        )}
        <input
          ref={fileInput}
          type="file"
          accept={LOGO_ACCEPT}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const problem = logoProblem(file);
            if (problem) toast(problem, "error");
            else upload(file);
          }}
        />
      </div>

      <PopoverContent align="start" side="bottom" className="w-[22rem] p-4">
        <p className="eyebrow mb-2">Sus logos</p>
        {logos.length || loose ? (
          <ul className="grid grid-cols-4 gap-2">
            {loose && (
              <li>
                <Hint label="El de ahora (no está en Logos)">
                  <span
                    className="relative grid aspect-square place-items-center overflow-hidden rounded-xl ring-2 ring-foreground"
                    style={{ background: logoBackground(brand) }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={brand.logo_url!} alt="El logo de ahora" className="h-full w-full object-contain p-2" />
                    <Selected />
                  </span>
                </Hint>
              </li>
            )}
            {logos.map((logo) => {
              const face = isFace(logo);
              return (
                <li key={logo.id}>
                  <Hint label={face ? `${logo.name} · es el de ahora` : `Usar ${logo.name}`}>
                    <button
                      type="button"
                      onClick={() => pickLogo(logo)}
                      aria-pressed={face}
                      aria-label={`Usar ${logo.name} como logo`}
                      className={cn(
                        "relative grid aspect-square w-full place-items-center overflow-hidden rounded-xl ring-1 ring-inset ring-foreground/10 transition hover:scale-[1.04]",
                        face && "ring-2 ring-foreground"
                      )}
                      style={{ background: logoBackground(brand, logo.bg) }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={previewOf(logo)!.url} alt="" className="h-full w-full object-contain p-2" draggable={false} />
                      {face && <Selected />}
                    </button>
                  </Hint>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">Los logos que subas en la sección Logos aparecen acá para elegir.</p>
        )}

        {!socialsMissing && (
          <>
            <p className="eyebrow mb-2 mt-4">O su foto de perfil</p>
            {socials.length ? (
              <ul className="grid gap-1.5">
                {socials.map((s) => {
                  const key = socialKey(s);
                  return (
                    <li key={key}>
                      <PhotoOption
                        account={s}
                        checked={brand.logo_from === key}
                        busy={picking === key}
                        disabled={!!picking || busy}
                        onToggle={() => pickPhoto(s)}
                      />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">Sumá sus redes (abajo del nombre) y elegí su foto de perfil acá.</p>
            )}
          </>
        )}

        {brand.logo_url && (
          <div className="mt-4 flex items-center gap-1 border-t border-foreground/10 pt-3">
            <div role="radiogroup" aria-label="Fondo del logo" className="flex items-center gap-1 rounded-full bg-secondary/70 p-1">
              {BACKGROUNDS.map((b) => (
                <Hint key={b.value} label={b.label}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!brand.logo_bg_color && (brand.logo_bg ?? "light") === b.value}
                    aria-label={b.label}
                    onClick={() => save({ logo_bg: b.value, ...(brand.logo_bg_color ? { logo_bg_color: null } : {}) })}
                    className={cn(
                      "h-6 w-6 rounded-full ring-1 ring-inset ring-foreground/15 ring-offset-2 ring-offset-secondary transition-transform hover:scale-110",
                      !brand.logo_bg_color && (brand.logo_bg ?? "light") === b.value && "ring-2 ring-foreground"
                    )}
                    style={{ background: logoBackground(brand, b.value) }}
                  />
                </Hint>
              ))}
            </div>
            <span className="flex-1" />
            <Hint label="Descargar el logo">
              <button type="button" onClick={download} aria-label="Descargar el logo" className={tool}>
                <Download className="h-4 w-4" />
              </button>
            </Hint>
            <Hint label="Quitar el logo">
              <button type="button" onClick={remove} aria-label="Quitar el logo" className={tool}>
                <X className="h-4 w-4" />
              </button>
            </Hint>
          </div>
        )}

        {brand.logo_url && !brand.logo_from && (
          <div className="mt-4 grid gap-3 border-t border-foreground/10 pt-3">
            <p className="eyebrow">Editar logo</p>
            <ColorRow
              label="Fondo"
              value={brand.logo_bg_color ?? null}
              colors={colorChoices(brand)}
              onChange={(hex) => save({ logo_bg_color: hex }, hex ? "Fondo cambiado" : "Fondo: el de siempre")}
            />
            <div className="flex items-center gap-2">
              <span className="w-10 shrink-0 text-xs font-medium text-muted-foreground">Margen</span>
              <div role="radiogroup" aria-label="Margen del logo" className="flex items-center gap-1 rounded-full bg-secondary/70 p-1">
                {([0, 8, 16, 32] as const).map((m) => {
                  const on = (brand.logo_margin ?? 0) === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => !on && save({ logo_margin: m || null }, m ? `Margen de ${m} px` : "Sin margen")}
                      className={cn(
                        "h-6 min-w-[2.5rem] rounded-full px-2 text-xs font-medium transition-colors",
                        on ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {m ? `${m} px` : "Sin"}
                    </button>
                  );
                })}
              </div>
            </div>
            {isSvgUrl(brand.logo_url) ? (
              <ColorRow
                label="Logo"
                value={brand.logo_tint ?? null}
                colors={colorChoices(brand)}
                onChange={(hex) => save({ logo_tint: hex }, hex ? "Color del logo cambiado" : "Logo: sus colores originales")}
              />
            ) : (
              <p className="text-xs text-muted-foreground">El color del logo se cambia solo en SVG: subí el logo en ese formato.</p>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function Selected() {
  return (
    <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-foreground text-background shadow">
      <Check className="h-3 w-3" strokeWidth={3} />
    </span>
  );
}

/** Colores para elegir: blanco, negro, el del cliente y los de su paleta (sin repetir). */
function colorChoices(brand: Brand) {
  const all = ["#ffffff", "#0b0b0e", brand.color, ...(brand.palette ?? []).map((c) => c.hex)];
  const seen = new Set<string>();
  return all.filter((hex) => /^#[0-9a-f]{6}$/i.test(hex) && !seen.has(hex.toLowerCase()) && seen.add(hex.toLowerCase())).slice(0, 10);
}

/** Una fila: qué se pinta, los colores a un click, uno a medida y volver al original. */
function ColorRow({
  label,
  value,
  colors,
  onChange,
}: {
  label: string;
  value: string | null;
  colors: string[];
  onChange: (hex: string | null) => void;
}) {
  const custom = !!value && !colors.some((c) => c.toLowerCase() === value.toLowerCase());
  return (
    <div className="flex items-center gap-2">
      <span className="w-10 shrink-0 text-xs font-medium text-muted-foreground">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex flex-1 flex-wrap items-center gap-1.5">
        {colors.map((hex) => {
          const on = value?.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${label} ${hex}`}
              onClick={() => onChange(hex)}
              className={cn("h-6 w-6 rounded-full ring-1 ring-inset ring-foreground/15 transition-transform hover:scale-110", on && "ring-2 ring-foreground ring-offset-2 ring-offset-card")}
              style={{ background: hex }}
            />
          );
        })}
        <Hint label="Otro color">
          <label
            className={cn(
              "relative h-6 w-6 cursor-pointer overflow-hidden rounded-full ring-1 ring-inset ring-foreground/15 transition-transform hover:scale-110",
              custom && "ring-2 ring-foreground ring-offset-2 ring-offset-card"
            )}
            style={{ background: custom ? value! : "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }}
          >
            <input
              type="color"
              aria-label={`${label}: otro color`}
              value={value && /^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff"}
              onChange={(e) => onChange(e.target.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        </Hint>
      </div>
      <Hint label="Volver al original">
        <button
          type="button"
          onClick={() => onChange(null)}
          disabled={!value}
          aria-label={`${label}: volver al original`}
          className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-30"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </Hint>
    </div>
  );
}

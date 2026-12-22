"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LayoutDashboard, Megaphone, PenLine, Star, StickyNote, Trash2 } from "lucide-react";
import { MissingConfig } from "@/components/board/MissingConfig";
import { InfluencersSection } from "@/components/influencers/InfluencersSection";
import { useData } from "@/components/data/DataProvider";
import { BarButton, BarDivider, BarMigas, ContextBar } from "@/components/shell/ContextBar";
import { useConfirm } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toaster";
import { useBrandKits } from "@/hooks/useBrandKits";
import { useBrandMaterials } from "@/hooks/useBrandMaterials";
import { invalidarMaterialMarca } from "@/hooks/useMaterialMarca";
import { forgetClient, getClient, refreshClients, rememberClient, useClients } from "@/hooks/useClients";
import { useEsAdmin } from "@/hooks/useEsAdmin";
import { useFavoriteClients } from "@/hooks/useFavoriteClients";
import { useRedacciones } from "@/hooks/useRedacciones";
import { useStoredState } from "@/hooks/useStoredState";
import { brandsRepo, clientErrorMessage, type BrandPatch } from "@/lib/repos/brands";
import { DEFAULT_LAYOUT, normalizeLayout, sameLayout, type FichaLayout, type SectionId } from "@/lib/clients/fichaLayout";
import { logoPaths } from "@/lib/clients/logos";
import { materialsRepo } from "@/lib/repos/materials";
import { hasSupabase } from "@/lib/supabase";
import type { Brand } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AvisarEquipo } from "./AvisarEquipo";
import { ClientMark } from "./ClientMark";
import { ColorChoice } from "./ColorChoice";
import { CorreoSection } from "./profile/CorreoSection";
import { FechasSection } from "./profile/FechasSection";
import { FichaCanvas } from "./profile/FichaCanvas";
import { FontsSection } from "./profile/FontsSection";
import { HeaderLogo } from "./profile/HeaderLogo";
import { LogosSection } from "./profile/LogosSection";
import { MaterialSection } from "./profile/MaterialSection";
import { NotasSection } from "./profile/NotasSection";
import { PaletteSection } from "./profile/PaletteSection";
import { BasecampSection, PlanisSection, useTrabajoDelMes } from "./profile/PlaniSections";
import { MigrationNotice } from "./profile/Section";
import { SocialsField } from "./profile/Socials";
import { VozMarcaSection } from "./profile/VozMarca";
import { CardsSection, KitSection, ProductsSection, RedaccionesSection } from "./profile/WorkSections";

const SAVE_DELAY = 600;

/**
 * La ficha de un cliente: todo lo suyo en un solo lugar. Lo que es de la
 * marca (logo, colores, tipografías, notas, productos) se edita acá mismo;
 * lo que se hace para ella (tarjetas, redacciones, emojis y hashtags) se ve
 * acá y se abre en su módulo.
 */
export function ClientProfile({ id }: { id: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { clients, loading, hasProfile, hasSocials, hasVozMarca, hasLogos } = useClients();
  const { cards, products, fonts, reload, loading: dataLoading } = useData();
  const redacciones = useRedacciones();
  const kits = useBrandKits();
  const favorites = useFavoriteClients();
  // Influencers todavía está en preparación: su sección la ven solo los admins.
  const admin = useEsAdmin();
  const materials = useBrandMaterials(id);
  const brand = clients.find((c) => c.id === id) ?? null;
  const leaving = useRef(false);
  const trabajo = useTrabajoDelMes(id);

  /* ───────── cómo se acomoda ─────────
     El orden y el tamaño de las secciones son de cada uno (sus preferencias: el navegador y, con
     sesión, la cuenta) y valen para todos los clientes. */
  const [storedLayout, setStoredLayout] = useStoredState<FichaLayout>("clientes:ficha", DEFAULT_LAYOUT);
  const layout = useMemo(() => normalizeLayout(storedLayout), [storedLayout]);
  const [arranging, setArranging] = useState(false);
  const stopArranging = useCallback(() => setArranging(false), []);
  const resetLayout = async () => {
    if (sameLayout(layout, DEFAULT_LAYOUT)) return toast("Ya está como viene");
    const sure = await confirm({
      title: "¿Volver al orden de siempre?",
      description: "Las secciones vuelven a su lugar y tamaño de fábrica, y se muestran las ocultas. Es solo tu ficha: el resto no ve el cambio.",
      confirmLabel: "Restablecer",
    });
    if (sure) setStoredLayout(DEFAULT_LAYOUT);
  };
  const [avisar, setAvisar] = useState(false);

  useEffect(() => {
    if (brand) document.title = `${brand.name} · Clientes · Herramientas`;
  }, [brand?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ───────── guardar ─────────
     Los cambios se ven al instante (en esta ficha y en el resto de la app) y
     se guardan atrás. Lo que se toca seguido (colores, notas) se agrupa en un
     solo pedido. Si la base dice que no, se vuelve a leer lo que hay. */

  const persist = useCallback(
    async (patch: BrandPatch, done?: string) => {
      const { error } = await brandsRepo.update(id, patch);
      if (error) {
        toast(clientErrorMessage(error), "error");
        await refreshClients();
        return false;
      }
      // Por si en el medio se volvió a leer la lista (ej: al agregar un producto) y trajo lo de antes.
      const current = getClient(id);
      if (current) rememberClient({ ...current, ...patch });
      if (done) toast(done);
      return true;
    },
    [id]
  );

  const save = useCallback(
    async (patch: BrandPatch, done?: string) => {
      const current = getClient(id);
      if (!current) return false;
      rememberClient({ ...current, ...patch });
      return persist(patch, done);
    },
    [id, persist]
  );

  const pending = useRef<BrandPatch>({});
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const patch = pending.current;
    pending.current = {};
    if (Object.keys(patch).length) persist(patch);
  }, [persist]);

  const saveSoon = useCallback(
    (patch: BrandPatch) => {
      const current = getClient(id);
      if (!current) return;
      rememberClient({ ...current, ...patch });
      pending.current = { ...pending.current, ...patch };
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_DELAY);
    },
    [id, flush]
  );

  // Al irse de la ficha (o cerrar la pestaña) se guarda lo que quedaba pendiente.
  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  /* ───────── lo que tiene a su nombre ───────── */

  const own = useMemo(
    () => ({
      cards: cards.filter((c) => c.brand_id === id),
      products: products.filter((p) => p.brand_id === id),
      redacciones: redacciones.items.filter((r) => r.brandId === id),
    }),
    [cards, products, redacciones.items, id]
  );

  const remove = async () => {
    if (!brand) return;
    const sure = await confirm({
      title: `¿Eliminar ${brand.name}?`,
      description:
        "Se borran su ficha, sus logos y sus productos. Las tarjetas y las redacciones no se borran: quedan sin cliente. No se puede deshacer.",
      confirmLabel: "Eliminar",
      destructive: true,
    });
    if (!sure) return;
    // Los archivos del material hay que anotarlos antes: al borrar el cliente la base borra también sus filas.
    const materialFiles = await materialsRepo.filePaths(id);
    const { error } = await brandsRepo.remove(id);
    if (error) return toast(clientErrorMessage(error), "error");
    brandsRepo.removeLogoFiles([...logoPaths(brand)]);
    if (materialFiles.length) materialsRepo.removeFiles(materialFiles);
    invalidarMaterialMarca(id);
    leaving.current = true;
    pending.current = {};
    router.push("/clientes");
    forgetClient(id);
    reload();
    toast(`${brand.name} eliminado`);
  };

  if (!hasSupabase) return <MissingConfig />;

  const bar = (
    <ContextBar>
      <BarMigas migas={[{ href: "/clientes", titulo: "Clientes" }]} titulo={brand?.name}>
        {brand ? (
          <span className="flex max-w-[11rem] items-center gap-2 px-1.5 md:max-w-[16rem]">
            <ClientMark brand={brand} className="h-7 w-7 rounded-full text-xs" pad="p-[18%]" />
            <span className="hidden truncate text-sm font-semibold tracking-tight text-cream sm:inline">{brand.name}</span>
          </span>
        ) : (
          <span aria-hidden className="mx-1.5 h-7 w-7 rounded-full bg-cream/10" />
        )}
      </BarMigas>
      {brand && (
        <>
          <BarButton
            label={favorites.has(id) ? "Quitar de tus marcas" : "Sumar a tus marcas (va primero en Clientes y Presentaciones)"}
            icon={Star}
            glyph={<Star className={cn("h-[18px] w-[18px]", favorites.has(id) && "fill-current")} />}
            pressed={favorites.has(id)}
            onClick={() => {
              favorites.toggle(id, brand.name).then((r) => r === "principal" && toast(`${brand.name} es una de tus principales: se saca desde Mis marcas (en Clientes)`));
            }}
          />
          <BarButton
            label={arranging ? "Listo: dejar de ordenar" : "Ordenar la ficha (el orden es tuyo)"}
            icon={LayoutDashboard}
            pressed={arranging}
            onClick={() => setArranging((v) => !v)}
          />
          <BarDivider />
          <BarButton label="Nueva tarjeta" icon={StickyNote} onClick={() => router.push(`/tarjetas?nueva=${id}`)} />
          <BarButton label="Nueva redacción" icon={PenLine} onClick={() => router.push(`/redaccion?cliente=${id}`)} />
          <BarButton label="Avisar al equipo por Slack" icon={Megaphone} onClick={() => setAvisar(true)} />
        </>
      )}
    </ContextBar>
  );

  if (!brand) {
    if (leaving.current) return bar;
    return (
      <>
        {bar}
        <main className="mx-auto flex max-w-md flex-col items-center px-4 pb-16 pt-40 text-center">
          {loading ? (
            <span className="skeleton block h-10 w-48 rounded-full" />
          ) : (
            <>
              <p className="eyebrow">Clientes</p>
              <h1 className="mt-3 font-display text-4xl">No encontramos ese cliente</h1>
              <p className="mt-2 text-sm text-muted-foreground">Puede que lo hayan eliminado.</p>
              <Link
                href="/clientes"
                className="mt-6 inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-95"
              >
                <ArrowLeft className="h-4 w-4" /> Ver todos
              </Link>
            </>
          )}
        </main>
      </>
    );
  }

  return (
    <>
      {bar}
      <AvisarEquipo brand={brand} open={avisar} onClose={() => setAvisar(false)} />
      <main className={cn("mx-auto max-w-6xl px-4 pt-[5.5rem] sm:px-6", arranging ? "pb-32" : "pb-20")}>
        {hasProfile === false && <MigrationNotice className="mb-6" />}

        <ProfileHeader
          brand={brand}
          save={save}
          saveSoon={saveSoon}
          socialsMissing={hasSocials === false}
          stats={[
            ["#logos", brand.logos?.length ?? 0, "logo", "logos"],
            ["#tarjetas", own.cards.length, "tarjeta", "tarjetas"],
            ["#productos", own.products.length, "producto", "productos"],
            ["#tipografias", brand.font_families?.length ?? 0, "tipografía", "tipografías"],
            ["#redacciones", own.redacciones.length, "redacción tuya", "redacciones tuyas"],
            ...(materials.missing ? [] : ([["#material", materials.items.length, "archivo de marca", "archivos de marca"]] as [string, number, string, string][])),
          ]}
        />

        <div className="mt-8">
          <FichaCanvas
            layout={layout}
            editing={arranging}
            onChange={setStoredLayout}
            onDone={stopArranging}
            onReset={resetLayout}
            render={(section: SectionId) => {
              switch (section) {
                case "notas":
                  return <NotasSection key={`notas-${brand.id}`} value={brand.notes ?? ""} onChange={(notes) => saveSoon({ notes })} />;
                case "logos":
                  return <LogosSection brand={brand} save={save} missing={hasLogos === false} />;
                case "presentaciones":
                  return <PlanisSection brand={brand} planis={trabajo.planis} falta={trabajo.falta} onNueva={trabajo.onNueva} />;
                case "basecamp":
                  return <BasecampSection brand={brand} vinculadas={trabajo.vinculadas} onNueva={trabajo.onNueva} />;
                case "fechas":
                  return <FechasSection brand={brand} />;
                case "correo":
                  return <CorreoSection brand={brand} />;
                case "colores":
                  return <PaletteSection brand={brand} saveSoon={saveSoon} />;
                case "voz":
                  return <VozMarcaSection brand={brand} saveSoon={saveSoon} missing={hasVozMarca === false} />;
                case "tipografias":
                  return <FontsSection brand={brand} fonts={fonts} save={save} onUploaded={reload} />;
                case "influencers":
                  // Influencers todavía está en preparación: solo para admins. Sin nada, la celda no se ve.
                  return admin ? <InfluencersSection brand={brand} /> : null;
                case "material":
                  return <MaterialSection brand={brand} materials={materials} />;
                case "tarjetas":
                  return <CardsSection brand={brand} cards={own.cards} products={products} />;
                case "redacciones":
                  return <RedaccionesSection brand={brand} items={own.redacciones} />;
                case "productos":
                  return <ProductsSection brand={brand} products={own.products} cards={own.cards} reload={reload} />;
                case "kit":
                  return <KitSection brand={brand} kit={kits.kitOf(id)} />;
              }
            }}
          />
          {trabajo.dialog}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-foreground/10 pt-6">
          <p className="text-xs text-muted-foreground">
            {dataLoading ? "Cargando…" : `Cliente desde el ${new Date(brand.created_at).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" })}.`}
          </p>
          <button
            type="button"
            onClick={remove}
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
          >
            <Trash2 className="h-4 w-4" /> Eliminar cliente
          </button>
        </div>
      </main>
    </>
  );
}

/** Arriba de todo: el logo, el nombre, cuánto tiene a su nombre y sus redes. */
function ProfileHeader({
  brand,
  save,
  saveSoon,
  socialsMissing,
  stats,
}: {
  brand: Brand;
  save: (patch: BrandPatch, done?: string) => Promise<boolean>;
  saveSoon: (patch: BrandPatch) => void;
  socialsMissing: boolean;
  stats: [string, number, string, string][];
}) {
  // Con los colores de la marca cargados, su color sale de ahí (la estrella de Colores): no hay que elegirlo.
  const pickColor = !(brand.palette ?? []).length;

  return (
    <header className="grid gap-6 md:grid-cols-[minmax(0,17rem)_1fr] md:gap-10">
      <HeaderLogo brand={brand} save={save} socialsMissing={socialsMissing} />

      <div className="flex min-w-0 flex-col">
        <p className="eyebrow">
          Cliente <span className="text-primary">\</span>
        </p>
        <NameInput key={`nombre-${brand.id}`} name={brand.name} onSave={(name) => save({ name })} />

        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {stats.map(([href, n, one, many]) => (
            <a key={href} href={href} className={cn("transition-colors hover:text-foreground", !n && "opacity-60")}>
              <strong className="font-semibold tabular-nums text-foreground">{n}</strong> {n === 1 ? one : many}
            </a>
          ))}
        </p>

        <SocialsField brand={brand} save={save} missing={socialsMissing} />

        {pickColor && (
          <div className="mt-6">
            <p className="eyebrow mb-2">Su color</p>
            <ColorChoice value={brand.color} onChange={(color) => saveSoon({ color })} />
            <p className="mt-2 text-xs text-muted-foreground">
              Lo identifica en las listas y los filtros mientras no tenga colores de marca. Cuando cargues los suyos en Colores, toma el principal solo.
            </p>
          </div>
        )}
      </div>
    </header>
  );
}

/** El nombre, editable en el lugar: se guarda al salir o con Enter; Esc lo deja como estaba. */
function NameInput({ name, onSave }: { name: string; onSave: (name: string) => Promise<boolean> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);

  const commit = async () => {
    const next = draft?.trim() ?? "";
    setDraft(null);
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }
    if (next && next !== name) await onSave(next);
  };

  return (
    <input
      value={draft ?? name}
      onFocus={() => setDraft(name)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          cancelled.current = true;
          e.currentTarget.blur();
        }
      }}
      maxLength={80}
      aria-label="Nombre del cliente"
      className="-mx-2 mt-1 w-[calc(100%+1rem)] min-w-0 truncate rounded-2xl bg-transparent px-2 font-display text-[clamp(2.75rem,7vw,4.75rem)] leading-[1.05] tracking-[-0.015em] outline-none transition-colors hover:bg-secondary/50 focus:bg-secondary/70"
    />
  );
}

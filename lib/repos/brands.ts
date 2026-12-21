import { supabase } from "@/lib/supabase";
import type { Brand } from "@/lib/types";

const LOGOS = "logos";

/** Lo que se puede cambiar de un cliente desde su ficha. */
export type BrandPatch = Partial<
  Pick<
    Brand,
    | "name"
    | "color"
    | "logo_url"
    | "logo_path"
    | "logo_bg"
    | "logo_bg_color"
    | "logo_tint"
    | "logo_margin"
    | "palette"
    | "font_families"
    | "notes"
    | "socials"
    | "logo_from"
    | "voz_marca"
    | "logos"
    | "logo_groups"
  >
>;

export const brandsRepo = {
  list: () => supabase.from("brands").select("*").order("name"),
  /** Devuelve el cliente creado: quien lo pidió (ej: un selector) lo deja elegido al toque. */
  create: (name: string, color: string) =>
    supabase.from("brands").insert({ name: name.trim(), color }).select().single(),
  update: (id: string, patch: BrandPatch) => supabase.from("brands").update(patch).eq("id", id).select().single(),
  remove: (id: string) => supabase.from("brands").delete().eq("id", id),

  /**
   * Sube un logo y devuelve su ruta y su URL pública. `contentType`: con qué tipo se guarda (un .ai
   * o un .eps suele llegar sin tipo, y el bucket solo acepta los que conoce).
   */
  async uploadLogo(file: File, contentType?: string) {
    const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage
      .from(LOGOS)
      .upload(path, file, { contentType: contentType || file.type || undefined });
    if (error) return { error, path: "", url: "" };
    const { data } = supabase.storage.from(LOGOS).getPublicUrl(path);
    return { error: null, path, url: data.publicUrl };
  },

  /** Borra el archivo de un logo que ya no se usa. Si falla no pasa nada: queda un archivo huérfano. */
  removeLogoFile: (path: string | null | undefined) =>
    path ? supabase.storage.from(LOGOS).remove([path]) : Promise.resolve(null),

  /** Lo mismo con varios archivos de una vez. */
  removeLogoFiles: (paths: string[]) => (paths.length ? supabase.storage.from(LOGOS).remove(paths) : Promise.resolve(null)),
};

/** En la base el nombre del cliente es único. */
export const isDuplicateName = (message: string) => /duplicate|unique/i.test(message);

/** Falta correr supabase/migracion-clientes.sql: las columnas de la ficha o el bucket de logos no existen. */
export const isMissingClientsMigration = (message: string) =>
  /logo_url|logo_path|logo_bg|palette|font_families|notes|bucket not found|schema cache/i.test(message);

/** Falta correr supabase/migracion-logo-colores.sql: las columnas del fondo y el color del logo no existen. */
export const isMissingLogoColorsMigration = (message: string) => /logo_bg_color|logo_tint/i.test(message);

/** Falta correr supabase/migracion-logo-margen.sql: la columna del margen del logo no existe. */
export const isMissingLogoMarginMigration = (message: string) => /logo_margin/i.test(message);

/** Falta correr supabase/migracion-redes.sql: las columnas de las redes no existen. */
export const isMissingSocialsMigration = (message: string) => /socials|logo_from/i.test(message);

/**
 * Falta correr supabase/migracion-logos.sql: no existen las columnas de los logos, o el bucket
 * todavía no acepta PDF, AI ni EPS (o no los acepta de ese tamaño).
 */
export const isMissingLogosMigration = (message: string) =>
  /'logos'|"logos"|logo_groups|mime type|exceeded the maximum allowed size/i.test(message);

/** El error de guardar algo de un cliente, en palabras de la app. */
export function clientErrorMessage(error: { message: string }) {
  if (isDuplicateName(error.message)) return "Ya hay un cliente con ese nombre";
  if (isMissingLogoMarginMigration(error.message)) return "Falta correr supabase/migracion-logo-margen.sql en Supabase";
  if (isMissingLogoColorsMigration(error.message)) return "Falta correr supabase/migracion-logo-colores.sql en Supabase";
  if (isMissingSocialsMigration(error.message)) return "Falta correr supabase/migracion-redes.sql en Supabase";
  if (isMissingLogosMigration(error.message)) return "Falta correr supabase/migracion-logos.sql en Supabase";
  if (isMissingClientsMigration(error.message)) return "Falta correr supabase/migracion-clientes.sql en Supabase";
  return error.message;
}

export type { Brand };

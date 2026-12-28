-- ============================================================
-- Feature | Presentaciones slides (en el historial de migraciones: feature_presentaciones_slides)
-- La presentación en Google Slides, armada sola desde la plani (lib/plani/slides).
--
--   - Cada tipo de presentación (Planificación, Leads / Ads…) puede tener su plantilla de Google
--     Slides: presentacion_tipos.slides_plantilla, el id del archivo en el Drive del estudio.
--   - Al crear la de una presentación, se copia la plantilla a la carpeta que se elige y queda
--     anotada en presentaciones.slides_id. Cada pieza suma sus slides y, si cambia, se rehacen.
--   - presentaciones.slides_actualizada: la última vez que quedó al día (lo ve todo el equipo).
--
-- Correr DESPUÉS de migracion-presentaciones.sql.
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez: solo agrega columnas,
-- no toca datos.
-- ============================================================

do $$
begin
  if to_regclass('public.presentaciones') is null or to_regclass('public.presentacion_tipos') is null then
    raise exception 'Primero corré supabase/migracion-presentaciones.sql y volvé a correr esto.';
  end if;
end $$;

alter table public.presentacion_tipos add column if not exists slides_plantilla text;
alter table public.presentaciones add column if not exists slides_id text;
alter table public.presentaciones add column if not exists slides_actualizada timestamptz;

comment on column public.presentacion_tipos.slides_plantilla is 'La plantilla de Google Slides del tipo (id del archivo en el Drive del estudio).';
comment on column public.presentaciones.slides_id is 'Su presentación en Google Slides (id del archivo), copiada de la plantilla del tipo.';
comment on column public.presentaciones.slides_actualizada is 'La última vez que la de Google Slides quedó al día con la plani.';

-- Los permisos son los de cada tabla ("solo el estudio"; el tipo lo edita quien lo creó o un admin).
-- La página del cliente no ve estas columnas: presentacion_publica arma lo que manda campo por campo.

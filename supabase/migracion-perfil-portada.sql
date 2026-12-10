-- ============================================================
-- Feature | Perfil portada (en el historial de migraciones: feature_perfil_portada)
-- La portada del perfil, además de la del estudio y la de tu color, puede ser una imagen tuya: se
-- sube al bucket avatares, en tu carpeta, como la foto (la policy de migracion-perfil.sql ya lo cubre).
-- Correr DESPUÉS de migracion-perfil.sql.
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez: no mueve datos.
-- ============================================================

do $$
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'profiles' and column_name = 'portada'
  ) then
    raise exception 'Primero corré supabase/migracion-perfil.sql (crea la portada) y volvé a correr esto.';
  end if;
end $$;

-- Dónde quedó la imagen en el bucket avatares: '<tu id>/portada-<número>.jpg' (siempre en tu carpeta).
alter table public.profiles add column if not exists portada_path text;
alter table public.profiles drop constraint if exists profiles_portada_path_valida;
alter table public.profiles add constraint profiles_portada_path_valida
  check (portada_path ~ '^[0-9a-f-]{36}/portada-[0-9]+\.jpg$' and split_part(portada_path, '/', 1) = id::text);

-- null o 'estudio': la del estudio · 'color': su color de acento · 'imagen': la que subió.
alter table public.profiles drop constraint if exists profiles_portada_valida;
alter table public.profiles add constraint profiles_portada_valida check (portada in ('estudio', 'color', 'imagen'));

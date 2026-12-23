-- ============================================================
-- Feature | Colores de logo
-- Clientes: un color de fondo propio y, en logos SVG, un color para el logo
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez (no mueve datos).
-- Va después de migracion-clientes.sql (usa la tabla brands con su ficha).
-- ============================================================

-- El fondo a elegir a mano (#RRGGBB). Si está, manda sobre logo_bg (claro, oscuro, de su color).
alter table public.brands add column if not exists logo_bg_color text;
-- El color con el que se pinta el logo (#RRGGBB), solo si es un SVG. Sin esto se ve como se subió.
alter table public.brands add column if not exists logo_tint text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'brands_logo_bg_color_hex') then
    alter table public.brands add constraint brands_logo_bg_color_hex check (logo_bg_color is null or logo_bg_color ~ '^#[0-9a-fA-F]{6}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'brands_logo_tint_hex') then
    alter table public.brands add constraint brands_logo_tint_hex check (logo_tint is null or logo_tint ~ '^#[0-9a-fA-F]{6}$');
  end if;
end $$;

-- PostgREST lee las columnas nuevas recién al recargar su esquema.
notify pgrst, 'reload schema';

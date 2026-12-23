-- ============================================================
-- Feature | Margen de logo
-- Clientes: aire alrededor del logo (8, 16 o 32 px sobre un cuadro de 256 px)
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez (no mueve datos).
-- Va después de migracion-clientes.sql (usa la tabla brands con su ficha).
-- ============================================================

-- null o 0: sin margen, el logo ocupa todo el cuadro.
alter table public.brands add column if not exists logo_margin smallint;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'brands_logo_margin_valid') then
    alter table public.brands add constraint brands_logo_margin_valid check (logo_margin is null or logo_margin in (0, 8, 16, 32));
  end if;
end $$;

-- PostgREST lee las columnas nuevas recién al recargar su esquema.
notify pgrst, 'reload schema';

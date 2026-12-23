-- ============================================================
-- Feature | Magnific
--
-- Pasar una presentación a Magnific desde la app:
--   1. La conexión del estudio con Magnific (Presentaciones → Conexiones → Magnific). Se guarda en integraciones,
--      con los tokens cifrados, como la del Drive: la conecta un admin y la usa todo el estudio.
--   2. La carpeta y la plantilla (qué se crea por pieza) de cada marca: se eligen una vez.
--   3. Lo de cada presentación: su carpeta y su plantilla, si cambian, y su Space, que es uno solo aunque se vayan
--      pasando días sueltos.
--   4. Qué piezas ya se pasaron, para seguir en el grupo de su día y no repetirlas.
--
-- Correr DESPUÉS de migracion-presentaciones.sql y migracion-slack.sql.
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez: no mueve datos.
-- ============================================================

do $$
begin
  if to_regclass('public.integraciones') is null then
    raise exception 'Falta correr migracion-integraciones.sql. Correla y volvé a correr esto.';
  end if;
  if to_regclass('public.presentacion_piezas') is null then
    raise exception 'Falta correr migracion-presentaciones.sql. Correla y volvé a correr esto.';
  end if;
end $$;

-- 1. La conexión ------------------------------------------------------
alter table public.integraciones drop constraint if exists integraciones_proveedor;
alter table public.integraciones add constraint integraciones_proveedor
  check (proveedor in ('basecamp', 'google', 'influencity', 'instagram', 'slack', 'magnific'));

-- 2. Lo de cada marca --------------------------------------------------
create table if not exists public.marca_magnific (
  brand_id uuid primary key references public.brands(id) on delete cascade,
  -- La carpeta de Magnific (hub / persona / marca). Null: todavía no se eligió.
  carpeta_id text,
  -- La plantilla: qué se crea por pieza (los id de NODOS, en lib/plani/magnific-space.ts).
  nodos text[] not null,
  updated_at timestamptz not null default now()
);

drop trigger if exists marca_magnific_touch on public.marca_magnific;
create trigger marca_magnific_touch before update on public.marca_magnific
  for each row execute function public.touch_updated_at();

-- 3. Lo de cada presentación --------------------------------------------
create table if not exists public.presentacion_magnific (
  presentacion_id uuid primary key references public.presentaciones(id) on delete cascade,
  carpeta_id text,
  nodos text[] not null,
  -- Null mientras no se haya creado el Space.
  space_id text,
  url text,
  updated_at timestamptz not null default now()
);

drop trigger if exists presentacion_magnific_touch on public.presentacion_magnific;
create trigger presentacion_magnific_touch before update on public.presentacion_magnific
  for each row execute function public.touch_updated_at();

-- 4. Las piezas que ya se pasaron ---------------------------------------
create table if not exists public.presentacion_magnific_piezas (
  pieza_id uuid primary key references public.presentacion_piezas(id) on delete cascade,
  space_id text not null,
  -- El primer cuadro de la pieza en el Space: si lo borran en Magnific, se puede volver a pasar.
  nodo_id text not null,
  -- El día con el que se pasó (puede cambiar después en la app): dice qué grupo es el de ese día.
  fecha date not null,
  pasada_en timestamptz not null default now()
);

-- 5. Permisos: solo el estudio -------------------------------------------
alter table public.marca_magnific enable row level security;
alter table public.presentacion_magnific enable row level security;
alter table public.presentacion_magnific_piezas enable row level security;

drop policy if exists "solo el estudio" on public.marca_magnific;
create policy "solo el estudio" on public.marca_magnific
  for all to authenticated using ((select public.has_access())) with check ((select public.has_access()));

drop policy if exists "solo el estudio" on public.presentacion_magnific;
create policy "solo el estudio" on public.presentacion_magnific
  for all to authenticated using ((select public.has_access())) with check ((select public.has_access()));

drop policy if exists "solo el estudio" on public.presentacion_magnific_piezas;
create policy "solo el estudio" on public.presentacion_magnific_piezas
  for all to authenticated using ((select public.has_access())) with check ((select public.has_access()));

-- ============================================================
-- Feature | Magnific
--
-- La conexión del estudio con Magnific (Presentaciones → Conexiones → Magnific), para armar el Space de una
-- presentación desde la app. Se guarda en integraciones, con los tokens cifrados, como la del Drive: la conecta
-- un admin y la usa todo el estudio.
--
-- Lo único que cambia es qué proveedores acepta la tabla: suma 'magnific'.
--
-- Correr DESPUÉS de migracion-slack.sql.
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez: no mueve datos.
-- ============================================================

do $$
begin
  if to_regclass('public.integraciones') is null then
    raise exception 'Falta correr migracion-integraciones.sql. Correla y volvé a correr esto.';
  end if;
end $$;

alter table public.integraciones drop constraint if exists integraciones_proveedor;
alter table public.integraciones add constraint integraciones_proveedor
  check (proveedor in ('basecamp', 'google', 'influencity', 'instagram', 'slack', 'magnific'));

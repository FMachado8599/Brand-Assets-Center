-- ============================================================
-- Descargas: la cuenta de Instagram del estudio
-- Guardada en el SQL Editor como "Feature | Descargas Instagram" (en el historial de migraciones:
-- feature_descargas_instagram).
--  - Instagram no muestra sin sesión los posteos de marcas de bebidas con alcohol (piden una cuenta mayor
--    de edad). Para esos, Descargas usa una cuenta del estudio: un admin la conecta desde Descargas →
--    Cuenta de Instagram, pegando la cookie sessionid de un navegador donde entró a la cuenta.
--  - Se guarda en integraciones como las otras conexiones (la cookie cifrada con INTEGRACIONES_SECRET).
--    Esta migración solo suma "instagram" a las conexiones que acepta la tabla.
-- Correr DESPUÉS de migracion-integraciones.sql (y de migracion-slack.sql, si se usa Slack).
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez: no mueve datos.
-- ============================================================

do $$
begin
  if to_regclass('public.integraciones') is null then
    raise exception 'Primero corré supabase/migracion-integraciones.sql (crea integraciones) y volvé a correr esto.';
  end if;
end $$;

alter table public.integraciones drop constraint if exists integraciones_proveedor;
alter table public.integraciones add constraint integraciones_proveedor
  check (proveedor in ('basecamp', 'google', 'influencity', 'instagram', 'slack', 'magnific'));

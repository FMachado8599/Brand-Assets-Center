-- ============================================================
-- Logic | Acceso confirmar mail (en el historial de migraciones: logic_acceso_confirmar_mail)
-- Al pedir una cuenta en /ingresar, a la persona le llega un mail para confirmar que el mail es suyo.
-- Cuando lo confirma se guarda la fecha acá y les llega un mail a los admins para aprobarla.
-- El link del mail no se guarda: va firmado por el servidor (vence a las 48 horas).
-- Correr DESPUÉS de migracion-acceso-contrasena.sql.
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez: no mueve datos.
-- ============================================================

do $$
begin
  if to_regclass('public.credencial_solicitudes') is null then
    raise exception 'Falta migracion-acceso-contrasena.sql: corré esa primero.';
  end if;
end $$;

alter table public.credencial_solicitudes add column if not exists confirmada timestamptz;

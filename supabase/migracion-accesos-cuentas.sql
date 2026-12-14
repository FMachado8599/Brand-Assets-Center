-- ============================================================
-- Logic | Accesos cuentas (en el historial de migraciones: logic_accesos_cuentas)
-- Ajustes → Accesos muestra todas las cuentas de la app (las que ya entraron y las que todavía no), con
-- cómo entra cada una, y deja elegir a quién le llegan por mail los pedidos de cuenta.
--
-- Las cuentas son las de la app (auth.users), no la gente de Basecamp: están también los de afuera
-- (un freelance con Gmail, otra agencia). De Basecamp no se usa nada; el equipo (migracion-equipo.sql)
-- solo dice quién es admin.
--
-- accesos_avisos: a quién le llegan los pedidos de cuenta (cuando la persona confirma su mail). Solo
-- admins. Si no hay nadie elegido, el pedido no le llega a nadie por mail (se ve igual en Accesos).
-- No tiene políticas: se lee y se cambia con las funciones de abajo (y el servidor, con la clave de
-- servicio).
--
-- Correr DESPUÉS de migracion-usuarios.sql, migracion-equipo.sql y migracion-acceso-contrasena.sql.
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez: no mueve datos.
-- ============================================================

do $$
begin
  if to_regclass('public.profiles') is null or to_regclass('public.credenciales') is null
     or to_regprocedure('public.es_admin()') is null or to_regprocedure('public.email_allowed(text)') is null then
    raise exception 'Faltan migracion-usuarios.sql, migracion-equipo.sql o migracion-acceso-contrasena.sql: corré esas primero.';
  end if;
end $$;

-- 1. A quién le llegan los pedidos ----------------------------------------
create table if not exists public.accesos_avisos (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.accesos_avisos enable row level security;
revoke all on public.accesos_avisos from anon, authenticated;

-- 2. Las cuentas ------------------------------------------------------------
-- Una fila por cuenta: nombre y foto del perfil, cómo entra (Google, contraseña), cuándo entró por
-- última vez (null: todavía no entró), si es admin, si su mail sigue habilitado y si le llegan los pedidos.
create or replace function public.accesos_cuentas()
returns json language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede ver las cuentas';
  end if;
  return coalesce((
    select json_agg(json_build_object(
        'id', u.id,
        'email', lower(u.email),
        'nombre', coalesce(nullif(trim(p.nombre_visible), ''), nullif(trim(p.full_name), ''), nullif(trim(u.raw_user_meta_data ->> 'full_name'), '')),
        'foto', case when p.foto_origen = 'subida' then p.foto_url else coalesce(p.avatar_url, p.foto_url) end,
        'creada', u.created_at,
        'ultimo_ingreso', u.last_sign_in_at,
        'google', coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb) ? 'google',
        'contrasena', c.user_id is not null,
        'admin', e.email is not null,
        'acceso', public.email_allowed(lower(u.email)),
        'avisar', a.user_id is not null
      ) order by u.last_sign_in_at desc nulls last, u.created_at desc)
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.credenciales c on c.user_id = u.id
    left join lateral (
      select q.email from public.equipo q where q.email = lower(u.email) and q.rol = 'admin' and q.activo limit 1
    ) e on true
    left join public.accesos_avisos a on a.user_id = u.id
    where u.email is not null and u.deleted_at is null and not coalesce(u.is_anonymous, false)
  ), '[]'::json);
end;
$$;

-- 3. Elegir a quién le llegan -----------------------------------------------
create or replace function public.accesos_avisar(p_user uuid, p_avisar boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_admin() then
    raise exception 'Solo un admin puede cambiar los accesos';
  end if;
  if p_avisar then
    if not exists (
      select 1 from auth.users u
      join public.equipo q on q.email = lower(u.email) and q.rol = 'admin' and q.activo
      where u.id = p_user
    ) then
      raise exception 'Los pedidos solo les pueden llegar a admins';
    end if;
    insert into public.accesos_avisos (user_id) values (p_user) on conflict (user_id) do nothing;
  else
    delete from public.accesos_avisos where user_id = p_user;
  end if;
end;
$$;

revoke execute on function public.accesos_cuentas() from public, anon;
revoke execute on function public.accesos_avisar(uuid, boolean) from public, anon;
grant execute on function public.accesos_cuentas() to authenticated;
grant execute on function public.accesos_avisar(uuid, boolean) to authenticated;

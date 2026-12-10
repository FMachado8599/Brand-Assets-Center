-- ============================================================
-- Uso de la app (Ajustes → Uso)
-- Guardada en el SQL Editor como "Feature | Uso" (en el historial de migraciones: feature_uso).
--  - Una fila por cosa que alguien del estudio hace en una herramienta: entrar a una página (sin contar
--    las recargas), copiar algo al portapapeles o bajar algo. Quién (su cuenta), cuándo, en qué
--    herramienta, qué tipo de cosa (un emoji, un ícono, un texto…), cuántas y si fue desde la oficina.
--  - Lo que se copia no se guarda: solo que se copió (y, en algunas herramientas, el nombre de lo que
--    era: el emoji, el ícono, el cliente). La IP tampoco: la app la compara con la de la oficina y anota
--    solo sí o no.
--  - Las descargas de Descargas ya se anotan en descargas_registro: el resumen las suma de ahí (con su
--    historia), no se anotan dos veces.
--  - Las entradas (entradas): una fila por persona y por día en que entró a la app, sea recién logueada o
--    con la sesión abierta de antes. La primera del día la usa el panel de Novedades (se abre ahí con lo
--    que la persona no vio) y Uso cuenta con ellas los días que entró cada uno.
--  - Lo escribe la app con la sesión de cada uno (/api/uso y /api/visits). Lo leen solo los admins de la
--    app (es_admin()): la página /board/uso. Nadie lo edita ni lo borra desde la app.
-- Correr DESPUÉS de migracion-usuarios.sql, migracion-acceso.sql, migracion-equipo.sql y
-- migracion-descargas-registro.sql.
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez: no mueve datos.
-- ============================================================

do $$
begin
  if to_regprocedure('public.has_access()') is null then
    raise exception 'Primero corré supabase/migracion-acceso.sql (define has_access()) y volvé a correr esto.';
  end if;
  if to_regprocedure('public.es_admin()') is null then
    raise exception 'Primero corré supabase/migracion-equipo.sql (define es_admin()) y volvé a correr esto.';
  end if;
  if to_regclass('public.profiles') is null then
    raise exception 'Primero corré supabase/migracion-usuarios.sql (crea profiles) y volvé a correr esto.';
  end if;
  if to_regclass('public.descargas_registro') is null then
    raise exception 'Primero corré supabase/migracion-descargas-registro.sql y volvé a correr esto.';
  end if;
end $$;

-- 1. El registro ----------------------------------------------------
create table if not exists public.uso_eventos (
  id bigint generated always as identity primary key,
  creado timestamptz not null default now(),
  -- Si la cuenta se borra, lo que hizo queda en las estadísticas, sin nombre.
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  -- La herramienta, por la página donde pasó: emojis, tarjetas, clientes… (lib/modules.ts).
  herramienta text not null check (herramienta ~ '^[a-z][a-z0-9-]{0,39}$'),
  -- visita: entró a una página (desde otra página o desde afuera; las recargas no cuentan).
  accion text not null check (accion in ('visita', 'copia', 'descarga')),
  -- Qué: emoji, gif, icono, tarjeta, texto, logo, imagen… (lib/uso/catalogo.ts). null en las visitas.
  tipo text check (tipo ~ '^[a-z][a-z0-9-]{0,39}$'),
  -- Cómo: png, svg, texto, zip… si importa.
  formato text check (formato ~ '^[a-z0-9]{1,12}$'),
  -- Cuántas cosas de una vez (un ZIP de 10 emojis es una acción con cantidad 10).
  cantidad integer not null default 1 check (cantidad between 1 and 10000),
  -- El nombre de lo que era (el emoji, el ícono, el cliente), para "lo más usado". Nunca el contenido.
  item text check (char_length(item) between 1 and 200),
  -- La página donde pasó.
  ruta text check (ruta ~ '^/' and char_length(ruta) <= 200),
  -- En las visitas: de qué herramienta venía ('afuera' si llegó de otro sitio o abrió la pestaña).
  desde text check (desde ~ '^[a-z][a-z0-9-]{0,39}$'),
  -- Desde la red de la oficina. null = no se pudo saber.
  desde_oficina boolean
);
create index if not exists uso_eventos_creado_idx on public.uso_eventos (creado desc);
create index if not exists uso_eventos_user_idx on public.uso_eventos (user_id, creado desc);
create index if not exists uso_eventos_herramienta_idx on public.uso_eventos (herramienta, creado desc);

-- 2. Permisos -----------------------------------------------------------
alter table public.uso_eventos enable row level security;

-- Cada uno anota solo lo suyo (user_id lo pone la base).
drop policy if exists "uso: anotar lo propio" on public.uso_eventos;
create policy "uso: anotar lo propio" on public.uso_eventos
  for insert to authenticated
  with check ((select public.has_access()) and user_id = (select auth.uid()));

drop policy if exists "uso: leer si sos admin" on public.uso_eventos;
create policy "uso: leer si sos admin" on public.uso_eventos
  for select to authenticated
  using ((select public.es_admin()));

grant insert on public.uso_eventos to authenticated;
grant select on public.uso_eventos to authenticated;

-- 2b. Las entradas: un día por persona ------------------------------------------
-- La anota /api/visits con cada página que se abre (anotar_entrada()): la primera del día crea la fila,
-- las demás solo cuentan. El día es el de Uruguay. Se lee lo propio (o todo, si sos admin); nadie la
-- escribe directo.
create table if not exists public.entradas (
  user_id uuid not null references auth.users(id) on delete cascade,
  dia date not null,
  primera timestamptz not null default now(),
  ultima timestamptz not null default now(),
  visitas integer not null default 1 check (visitas >= 1),
  primary key (user_id, dia)
);
create index if not exists entradas_dia_idx on public.entradas (dia desc);

alter table public.entradas enable row level security;

drop policy if exists "entradas: leer lo propio o si sos admin" on public.entradas;
create policy "entradas: leer lo propio o si sos admin" on public.entradas
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.es_admin()));

revoke all on public.entradas from anon, authenticated;
grant select on public.entradas to authenticated;

-- Anota que la persona de la sesión está en la app hoy. Devuelve {primera: true, anterior: 'AAAA-MM-DD'}
-- si es la primera vez en el día (anterior: el último día que había entrado; null si nunca) y
-- {primera: false} si no. null si no hay sesión o la cuenta no tiene acceso.
create or replace function public.anotar_entrada()
returns json language plpgsql volatile security definer set search_path = '' as $$
declare
  yo uuid := auth.uid();
  hoy date := (now() at time zone 'America/Montevideo')::date;
  es_primera boolean;
  anterior date;
begin
  if yo is null or not public.has_access() then
    return null;
  end if;
  insert into public.entradas as e (user_id, dia) values (yo, hoy)
  on conflict (user_id, dia) do update set ultima = now(), visitas = least(e.visitas + 1, 1000000)
  returning (e.xmax = 0) into es_primera;
  if not es_primera then
    return json_build_object('primera', false);
  end if;
  select max(x.dia) into anterior from public.entradas x where x.user_id = yo and x.dia < hoy;
  return json_build_object('primera', true, 'anterior', anterior);
end $$;

revoke all on function public.anotar_entrada() from public, anon;
grant execute on function public.anotar_entrada() to authenticated;

-- 3. Todo junto: lo de uso_eventos y las descargas de Descargas -----------------
-- Para mirar en el SQL Editor (la app usa las funciones de abajo). En Descargas, formato es a dónde
-- fue (compu, drive o ambos) e item el título del posteo.
create or replace view public.uso with (security_invoker = true) as
select e.creado, e.user_id, e.herramienta, e.accion, e.tipo, null::text as plataforma, e.formato, e.cantidad,
       e.item, e.ruta, e.desde, e.desde_oficina
  from public.uso_eventos e
union all
select r.creado, r.user_id, 'descargas', 'descarga', r.tipo, r.plataforma, r.destino, 1,
       left(coalesce(nullif(r.titulo, ''), r.posteo_url), 200), '/descargas', null, r.desde_oficina
  from public.descargas_registro r;

-- El nombre y la foto de cada uno, como en el resto de la app (el de su perfil, si eligió uno).
-- to_jsonb: así anda aunque todavía no se haya corrido migracion-perfil.sql.
create or replace function public.uso_persona(p public.profiles)
returns json language sql stable set search_path = '' as $$
  select json_build_object(
    'id', p.id,
    'nombre', coalesce(nullif(to_jsonb(p) ->> 'nombre_visible', ''), nullif(p.full_name, ''), p.email),
    'email', p.email,
    'foto', case when to_jsonb(p) ->> 'foto_origen' in ('basecamp', 'subida') and to_jsonb(p) ->> 'foto_url' is not null
                 then to_jsonb(p) ->> 'foto_url' else p.avatar_url end
  );
$$;

-- Resúmenes para el SQL Editor:
--   select * from uso_por_persona where persona ilike 'naomi%';
--   select * from uso_por_dia;
-- (Zona horaria de Uruguay, como visitas_por_dia.)
create or replace view public.uso_por_persona with (security_invoker = true) as
select coalesce(nullif(to_jsonb(p) ->> 'nombre_visible', ''), nullif(p.full_name, ''), p.email, 'Cuenta borrada') as persona,
       p.email,
       u.herramienta,
       u.accion,
       u.tipo,
       u.plataforma,
       sum(u.cantidad) as cantidad,
       count(*) as veces,
       max(u.creado) as ultima_vez
  from public.uso u
  left join public.profiles p on p.id = u.user_id
 group by 1, 2, 3, 4, 5, 6
 order by 1, 3, 4, 7 desc;

create or replace view public.uso_por_dia with (security_invoker = true) as
select (creado at time zone 'America/Montevideo')::date as dia,
       count(distinct user_id) as personas,
       count(*) filter (where accion = 'visita') as visitas,
       coalesce(sum(cantidad) filter (where accion = 'descarga'), 0) as descargas,
       coalesce(sum(cantidad) filter (where accion = 'copia'), 0) as copias
  from public.uso
 group by 1
 order by 1 desc;

revoke all on public.uso from anon, authenticated;
revoke all on public.uso_por_persona from anon, authenticated;
revoke all on public.uso_por_dia from anon, authenticated;

-- 4. Lo que lee la página (solo admins) ------------------------------------------
-- Devuelve json (no filas): así no corta en 1000 y viaja compacto, en listas en vez de objetos.
--  personas: [{id, nombre, email, foto, ultima, dias}] (ultima: lo último que hizo en el período; dias:
--            en cuántos días del período entró a la app, de entradas)
--  filas:    [dia, user_id, herramienta, accion, tipo, plataforma, veces, cantidad, oficina, con_dato]
--            agrupado por día (o por semana, de lunes, con p_semanal)
--  horas:    [dia de la semana (1 = lunes), hora, user_id, herramienta, accion, veces]
create or replace function public.uso_resumen(p_desde timestamptz default null, p_semanal boolean default false)
returns json language plpgsql stable security definer set search_path = '' as $$
declare
  resultado json;
begin
  if not public.es_admin() then
    raise exception 'Solo los admins de la app pueden ver el uso' using errcode = '42501';
  end if;
  with u as (
    select x.*, x.creado at time zone 'America/Montevideo' as local
      from public.uso x
     where p_desde is null or x.creado >= p_desde
  ), filas as (
    select to_char(date_trunc(case when p_semanal then 'week' else 'day' end, local), 'YYYY-MM-DD') as dia,
           user_id, herramienta, accion, tipo, plataforma,
           count(*) as veces,
           sum(cantidad) as cantidad,
           count(*) filter (where desde_oficina) as oficina,
           count(*) filter (where desde_oficina is not null) as con_dato
      from u
     group by 1, 2, 3, 4, 5, 6
  ), horas as (
    select extract(isodow from local)::int as dow, extract(hour from local)::int as hora,
           user_id, herramienta, accion, count(*) as veces
      from u
     group by 1, 2, 3, 4, 5
  )
  select json_build_object(
    'personas', (select coalesce(json_agg(public.uso_persona(p)::jsonb || jsonb_build_object('ultima', m.ultima, 'dias', coalesce(d.dias, 0))), '[]'::json)
                   from (select user_id, max(creado) as ultima from u where user_id is not null group by user_id) m
                   join public.profiles p on p.id = m.user_id
                   left join (select e.user_id, count(*) as dias
                                from public.entradas e
                               where p_desde is null or e.dia >= (p_desde at time zone 'America/Montevideo')::date
                               group by e.user_id) d on d.user_id = m.user_id),
    'filas', (select coalesce(json_agg(json_build_array(dia, user_id, herramienta, accion, tipo, plataforma, veces, cantidad, oficina, con_dato)), '[]'::json)
                from filas),
    'horas', (select coalesce(json_agg(json_build_array(dow, hora, user_id, herramienta, accion, veces)), '[]'::json)
                from horas)
  ) into resultado;
  return resultado;
end $$;

-- Lo que cambia con los filtros (persona y herramienta):
--  recientes: [creado, user_id, herramienta, accion, tipo, plataforma, formato, item, cantidad, desde, desde_oficina]
--             lo último que pasó, hasta p_limite (con o sin las visitas)
--  items:     [herramienta, accion, tipo, plataforma, item, veces, cantidad, personas] lo más usado
create or replace function public.uso_detalle(
  p_desde timestamptz default null,
  p_user uuid default null,
  p_herramienta text default null,
  p_visitas boolean default true,
  p_limite integer default 100
)
returns json language plpgsql stable security definer set search_path = '' as $$
declare
  resultado json;
begin
  if not public.es_admin() then
    raise exception 'Solo los admins de la app pueden ver el uso' using errcode = '42501';
  end if;
  with u as (
    select x.*
      from public.uso x
     where (p_desde is null or x.creado >= p_desde)
       and (p_user is null or x.user_id = p_user)
       and (p_herramienta is null or x.herramienta = p_herramienta)
  ), recientes as (
    select * from u
     where p_visitas or accion <> 'visita'
     order by creado desc
     limit least(greatest(coalesce(p_limite, 100), 1), 1000)
  ), items as (
    select herramienta, accion, tipo, plataforma, item, count(*) as veces, sum(cantidad) as cantidad,
           count(distinct user_id) as personas
      from u
     where item is not null and accion <> 'visita'
     group by 1, 2, 3, 4, 5
     order by sum(cantidad) desc, count(distinct user_id) desc
     limit 30
  )
  select json_build_object(
    'recientes', (select coalesce(json_agg(json_build_array(creado, user_id, herramienta, accion, tipo, plataforma, formato, item, cantidad, desde, desde_oficina) order by creado desc), '[]'::json)
                    from recientes),
    'items', (select coalesce(json_agg(json_build_array(herramienta, accion, tipo, plataforma, item, veces, cantidad, personas) order by cantidad desc, personas desc), '[]'::json)
                from items)
  ) into resultado;
  return resultado;
end $$;

revoke all on function public.uso_persona(public.profiles) from public, anon, authenticated;
revoke all on function public.uso_resumen(timestamptz, boolean) from public, anon;
grant execute on function public.uso_resumen(timestamptz, boolean) to authenticated;
revoke all on function public.uso_detalle(timestamptz, uuid, text, boolean, integer) from public, anon;
grant execute on function public.uso_detalle(timestamptz, uuid, text, boolean, integer) to authenticated;

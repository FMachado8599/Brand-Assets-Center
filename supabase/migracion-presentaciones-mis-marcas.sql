-- Feature | Presentaciones: mis marcas primero  (en el historial de migraciones: feature_presentaciones_mis_marcas)
--
-- "Para arrancar" pone primero las tareas de las marcas que se le pasan (las principales y secundarias
-- de quien mira). El resto sigue como siempre: lo más reciente primero. Como "Para arrancar" se pide de
-- a pocas, el orden tiene que salir de la base: ordenar en la página solo movería lo ya traído.
-- No mueve datos. Se puede correr más de una vez. Mismo cuerpo que la de migracion-acceso-basecamp.sql,
-- más el parámetro p_marcas.

drop function if exists public.presentaciones_para_arrancar(int, int, text);
create or replace function public.presentaciones_para_arrancar(p_limite int default 6, p_desde int default 0, p_buscar text default null, p_marcas uuid[] default null)
returns table (
  id bigint, titulo text, app_url text, vence date, proyecto_id bigint, columna_id bigint, asignados bigint[],
  comentarios int, creada timestamptz, actualizada timestamptz, brand_id uuid, proyecto_nombre text, proyecto_url text,
  tablero_id bigint, columna_nombre text, columna_estado text, sector text, personas jsonb
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_access() then
    raise exception 'Solo el estudio' using errcode = '42501';
  end if;
  if not public.ve_basecamp() then
    return;
  end if;
  return query
  with rx as (
    select '\m(' || string_agg(regexp_replace(w, '([.*+?^${}()|\[\]\\])', '\\\1', 'g'), '|') || ')\M' as patron
      from public.presentacion_tipos t, unnest(t.palabras) w
     where length(btrim(w)) >= 2
  )
  select t.id, t.titulo, t.app_url, t.vence, t.proyecto_id, t.columna_id, t.asignados, t.comentarios, t.creada, t.actualizada,
         pr.brand_id, pr.nombre, pr.app_url, c.tablero_id, c.nombre, c.estado, tb.nombre,
         (select coalesce(jsonb_agg(jsonb_build_object('id', pe.id, 'nombre', pe.nombre, 'email', pe.email, 'avatar_url', pe.avatar_url, 'cargo', pe.cargo)), '[]'::jsonb)
            from public.bc_personas pe where pe.id = any(t.asignados))
    from public.bc_tareas t
    join public.bc_proyectos pr on pr.id = t.proyecto_id and not pr.ignorado
    left join public.bc_columnas c on c.id = t.columna_id
    left join public.bc_tableros tb on tb.id = c.tablero_id
    cross join rx
   where not t.completada
     and coalesce(c.estado, '') not in ('done', 'not_now')
     and rx.patron is not null
     and translate(lower(t.titulo), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc') ~ rx.patron
     and not exists (select 1 from public.presentaciones p where p.bc_tarea_id = t.id)
     and (
       nullif(btrim(p_buscar), '') is null
       or translate(lower(t.titulo || ' ' || pr.nombre), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc')
          like '%' || translate(lower(btrim(p_buscar)), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc') || '%'
     )
   order by (pr.brand_id is not null and pr.brand_id = any(coalesce(p_marcas, '{}'::uuid[]))) desc, t.actualizada desc nulls last, t.id desc
   limit greatest(1, least(coalesce(p_limite, 6), 100))
   offset greatest(0, coalesce(p_desde, 0));
end;
$$;
revoke execute on function public.presentaciones_para_arrancar(int, int, text, uuid[]) from public, anon;
grant execute on function public.presentaciones_para_arrancar(int, int, text, uuid[]) to authenticated;

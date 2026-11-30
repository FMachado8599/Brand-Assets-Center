-- ============================================================
-- Feature | Tiempo real
--
-- Los avisos de Basecamp ya llegan al instante a la base (bc_recibir_evento), pero la app no se
-- enteraba: las notificaciones se volvían a pedir cada minuto y el Status no se volvía a leer
-- nunca. Con esto la base le avisa a la app por Supabase Realtime (Broadcast) en el momento:
--
--   board            → cambió algo de las tareas (bc_tareas, tarea_flujo, bc_columnas). Un aviso por
--                      sentencia, no por fila: la sincronización toca cientos de cards de una vez.
--                      Lo escucha quien ve Basecamp (ve_basecamp).
--   notif:<persona>  → te llegó una notificación. Solo lo escucha esa persona.
--
-- Los avisos no llevan datos (solo qué pasó): la app vuelve a leer con sus permisos de siempre.
-- Los canales son privados: quién puede escuchar cada uno lo deciden las políticas de abajo.
--
-- Correr DESPUÉS de migracion-notificaciones y -flujo.
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez (no mueve datos).
-- ============================================================

-- 1. Mandar un aviso ------------------------------------------------------------
-- realtime.send corre con los permisos de quien hizo el cambio (alguien del estudio que mueve una
-- card no puede escribir en realtime.messages): esta la manda como dueña. Nunca hace fallar lo que
-- la llamó (realtime.send ya traga sus errores; esto también los de armar el aviso).
create or replace function public.rt_avisar(p_topic text, p_evento text, p_payload jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(coalesce(p_payload, '{}'::jsonb), p_evento, p_topic, true);
exception when others then
  raise warning 'rt_avisar(%): %', p_topic, sqlerrm;
end;
$$;

revoke execute on function public.rt_avisar(text, text, jsonb) from public, anon, authenticated;

-- 2. Cambió el Board --------------------------------------------------------------
create or replace function public.rt_board_cambio()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.rt_avisar('board', 'cambio', jsonb_build_object('tabla', tg_table_name, 'op', lower(tg_op)));
  return null;
end;
$$;

revoke execute on function public.rt_board_cambio() from public, anon, authenticated;

drop trigger if exists rt_board_cambio on public.bc_tareas;
create trigger rt_board_cambio after insert or update or delete on public.bc_tareas
  for each statement execute function public.rt_board_cambio();

drop trigger if exists rt_board_cambio on public.tarea_flujo;
create trigger rt_board_cambio after insert or update or delete on public.tarea_flujo
  for each statement execute function public.rt_board_cambio();

drop trigger if exists rt_board_cambio on public.bc_columnas;
create trigger rt_board_cambio after insert or update or delete on public.bc_columnas
  for each statement execute function public.rt_board_cambio();

-- 3. Te llegó una notificación ------------------------------------------------------
-- AFTER: las que notificaciones_silenciar descarta no avisan. Al marcarlas leídas también, así
-- las otras pestañas abiertas bajan el contador.
create or replace function public.rt_notificacion()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.rt_avisar('notif:' || new.persona_id::text, case when tg_op = 'INSERT' then 'nueva' else 'leida' end,
                           jsonb_build_object('notificacion_id', new.id));
  return null;
end;
$$;

revoke execute on function public.rt_notificacion() from public, anon, authenticated;

drop trigger if exists rt_notificacion on public.notificaciones;
create trigger rt_notificacion after insert on public.notificaciones
  for each row execute function public.rt_notificacion();

drop trigger if exists rt_notificacion_leida on public.notificaciones;
create trigger rt_notificacion_leida after update of leida on public.notificaciones
  for each row when (old.leida is distinct from new.leida) execute function public.rt_notificacion();

-- 4. Quién escucha qué ----------------------------------------------------------------
-- Al entrar a un canal privado, Realtime pregunta si quien entra puede leer sus mensajes.
drop policy if exists "tiempo real: escuchar lo propio" on realtime.messages;
create policy "tiempo real: escuchar lo propio" on realtime.messages for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and (
      ((select realtime.topic()) = 'board' and (select public.ve_basecamp()))
      or (select realtime.topic()) = 'notif:' || (select public.mi_equipo_id())::text
    )
  );

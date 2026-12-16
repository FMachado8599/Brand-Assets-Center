-- ============================================================
-- Feature | Notificaciones (en el historial de migraciones: feature_notificaciones)
-- Notificaciones de Basecamp (y del Board) con prioridad.
--
-- Basecamp avisa por webhook cada cosa que pasa en un proyecto (comentarios, cards, mensajes…).
-- Cada aviso se guarda una vez en bc_eventos, actualiza la copia de la card (o del to-do) y se
-- reparte SOLO a quien le importa, con el motivo (por qué te llega):
--   mencion    → te nombraron (@vos)                                        (lo más importante)
--   asignacion → te asignaron la card o el to-do en Basecamp, o te pasaron la tarea en el Board
--   tuya       → una tarea que tenés vos (asignada, tomada o sos el designado de esa etapa), o un to-do
--                asignado a vos
--   hilo       → una conversación en la que estás (la creaste, comentaste o te nombraron)
--   marca      → algo de una marca tuya, en tu sector (no aparece en "Para mí": solo en "Todo")
-- y el tipo (qué pasó), que decide la prioridad en la app (lib/notificaciones/prioridad.ts):
--   alta   mencion · asignacion · te_toca (la card llegó a la etapa en la que sos el designado)
--   media  comentario (en tu tarea) · respuesta (en tu conversación) · fecha (cambió la entrega) ·
--          reabierta · nueva (una tarea nueva que es tuya); pasan a alta si la tarea vence hoy o mañana
--   baja   movida (cambió de columna y no te toca) · terminada: se ven, pero no suman a la campanita
--   Lo de tus marcas (motivo marca) es solo una card nueva o un mensaje/documento publicado. Un
--   comentario, un to-do nuevo o una edición sin mención no avisan a la marca.
-- A quien no le corresponde nada de eso, no le llega nada: no hay notificaciones basura. Lo que se
-- borra en Basecamp (un comentario, una card) se lleva sus notificaciones.
-- La app ordena después por tipo y por lo urgente de la tarea (vencida, vence hoy o mañana).
--
-- Basecamp no firma los avisos: la URL lleva una llave secreta. La app guarda acá solo su hash
-- (bc_sync.webhook_hash) y cada aviso se valida contra él, así que la función pública de abajo no
-- sirve sin la llave.
--
-- Correr DESPUÉS de migracion-integraciones, -board, -equipo y -flujo.
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez.
-- MUEVE DATOS (sección 12, solo lo que falta): pone el tipo a las notificaciones que no lo tienen,
-- borra las de "tu marca" que ya no corresponden (comentarios, to-dos nuevos…) y las de lo que se
-- borró en Basecamp, y arma la copia de los to-dos con los avisos guardados.
-- ============================================================

-- 1. Lo que hace falta en las tablas de Basecamp ----------------------
alter table public.bc_sync add column if not exists webhook_hash text;
-- El "sgid" con el que Basecamp nombra a una persona en un texto (para reconocer las menciones).
alter table public.bc_personas add column if not exists attachable_sgid text;

-- 2. Los webhooks registrados (uno por proyecto) -----------------------
create table if not exists public.bc_webhooks (
  proyecto_id bigint primary key references public.bc_proyectos(id) on delete cascade,
  webhook_id bigint not null,
  activo boolean not null default true,
  -- La última vez que la sincronización miró que siguiera activo (Basecamp lo apaga si falla 10 veces).
  revisado timestamptz not null default now(),
  ultimo_evento timestamptz
);

-- 3. Lo que pasó en Basecamp ------------------------------------------
create table if not exists public.bc_eventos (
  -- El id del evento en Basecamp: un reintento trae el mismo y no se procesa dos veces.
  id bigint primary key,
  kind text not null,
  proyecto_id bigint,
  recording_id bigint,
  recording_tipo text,
  -- La conversación: lo comentado (card, mensaje, to-do…) o el propio recording.
  hilo_id bigint,
  hilo_tipo text,
  hilo_titulo text,
  -- La card del Board, si la conversación es una card.
  tarea_id bigint,
  autor_bc_id bigint,
  autor_nombre text,
  -- Un extracto sin HTML.
  texto text,
  app_url text,
  detalles jsonb not null default '{}'::jsonb,
  creado timestamptz not null default now(),
  recibido timestamptz not null default now()
);
create index if not exists bc_eventos_hilo_idx on public.bc_eventos (hilo_id, creado desc);
create index if not exists bc_eventos_recording_idx on public.bc_eventos (recording_id);
create index if not exists bc_eventos_creado_idx on public.bc_eventos (creado desc);

-- La copia de los to-dos: quién lo pidió (lo creó) y quién lo tiene. Basecamp no lo manda en cada
-- aviso (un comentario no dice de quién es el to-do), así que se arma con los avisos de ese to-do.
create table if not exists public.bc_todos (
  id bigint primary key,
  proyecto_id bigint,
  creador_id bigint,
  asignados bigint[] not null default '{}',
  completado boolean not null default false,
  actualizado timestamptz not null default now()
);

-- 4. Las notificaciones de cada uno -------------------------------------
create table if not exists public.notificaciones (
  id bigint generated always as identity primary key,
  persona_id uuid not null references public.equipo(id) on delete cascade,
  -- null en lo que pasa en el Board (no viene de Basecamp).
  evento_id bigint references public.bc_eventos(id) on delete cascade,
  origen text not null default 'basecamp' check (origen in ('basecamp', 'app')),
  motivo text not null check (motivo in ('mencion', 'asignacion', 'tuya', 'hilo', 'marca')),
  hilo_id bigint,
  tarea_id bigint,
  proyecto_id bigint,
  -- Solo las del Board: quién lo hizo y qué decir.
  autor_id uuid references public.equipo(id) on delete set null,
  texto text,
  creada timestamptz not null default now(),
  leida timestamptz
);
create unique index if not exists notificaciones_una_por_evento on public.notificaciones (persona_id, evento_id) where evento_id is not null;
-- Las que no vienen de una card (ej: un comentario en una presentación): su título, la marca, la
-- presentación (para juntarlas) y adónde lleva tocarla, adentro de la app.
alter table public.notificaciones add column if not exists titulo text;
alter table public.notificaciones add column if not exists brand_id uuid references public.brands(id) on delete set null;
alter table public.notificaciones add column if not exists presentacion_id uuid;
alter table public.notificaciones add column if not exists enlace text;
-- Qué pasó (ver arriba). Lo pone bc_recibir_evento; en lo que crea la app, notificaciones_tipo (sección 11).
alter table public.notificaciones add column if not exists tipo text;
alter table public.notificaciones drop constraint if exists notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check
  check (tipo in ('mencion', 'asignacion', 'te_toca', 'comentario', 'respuesta', 'fecha', 'reabierta', 'nueva',
                  'movida', 'terminada', 'publicada', 'otro'));
create index if not exists notificaciones_persona_idx on public.notificaciones (persona_id, creada desc);
create index if not exists notificaciones_no_leidas_idx on public.notificaciones (persona_id) where leida is null;

-- 5. Ayudas -------------------------------------------------------------

-- La etapa de una columna por su nombre (igual que etapaDeColumna en lib/integraciones/basecamp-sync.ts).
create or replace function public.bc_etapa_columna(p_nombre text, p_tipo text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_tipo = 'Kanban::Triage' then 'triage'
    when p_tipo = 'Kanban::DoneColumn' then 'done'
    when p_tipo = 'Kanban::NotNowColumn' then 'not_now'
    else (
      select case limpio
        when 'triage' then 'triage'
        when 'para hacer' then 'para_hacer'
        when 'asignada' then 'asignada'
        when 'en proceso' then 'en_proceso'
        when 'validacion interna' then 'validacion'
        when 'validacion' then 'validacion'
        when 'cliente' then 'cliente'
        when 'en cliente' then 'cliente'
        when 'implementacion' then 'implementacion'
        when 'implmentacion' then 'implementacion'
        when 'done' then 'done'
        when 'hecho' then 'done'
        when 'not now' then 'not_now'
        when 'stand by' then 'not_now'
        else null
      end
      from (
        select btrim(regexp_replace(regexp_replace(
                 lower(translate(coalesce(p_nombre, ''), 'ÁÀÄÂÉÈËÊÍÌÏÎÓÒÖÔÚÙÜÛÑáàäâéèëêíìïîóòöôúùüûñ', 'AAAAEEEEIIIIOOOOUUUUNaaaaeeeeiiiioooouuuun')),
                 '[^[:alnum:] ]', '', 'g'), '\s+', ' ', 'g')) as limpio
      ) x
    )
  end;
$$;

-- La persona de Basecamp que nombra un sgid. El sgid es base64 "para URLs" (con - y _ en vez de + y
-- /) de algo que adentro dice "gid://bc3/Person/<id>", más una firma ("--…"): se lee el id de ahí.
-- null si es otra cosa (una imagen adjunta) o no se puede leer.
create or replace function public.bc_persona_de_sgid(p_sgid text)
returns bigint language plpgsql immutable set search_path = '' as $$
declare
  crudo text := translate(split_part(coalesce(p_sgid, ''), '--', 1), '-_', '+/');
begin
  crudo := rpad(crudo, ((length(crudo) + 3) / 4) * 4, '=');
  return (regexp_match(encode(decode(crudo, 'base64'), 'escape'), 'gid://bc3/Person/([0-9]+)'))[1]::bigint;
exception when others then
  return null;
end;
$$;

-- Las personas de Basecamp nombradas en un texto. Cada mención es un <bc-attachment sgid="…">.
create or replace function public.bc_mencionados(p_html text)
returns bigint[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(distinct x.id) filter (where x.id is not null), '{}')
    from (select public.bc_persona_de_sgid(m[1]) as id
            from regexp_matches(coalesce(p_html, ''), 'sgid="([^"]+)"', 'g') m) x;
$$;

-- Las menciones, con el nombre. Basecamp manda cada una como un <bc-attachment sgid="…"> sin el
-- nombre a la vista, así que al sacar el HTML el texto quedaba "Gracias, !!! cuando puedas" y no se
-- veía a quién nombraban. Cada mención de alguien conocido pasa a ser "@Nombre" (el primer nombre,
-- como lo muestra Basecamp); lo que no es una persona queda como estaba.
create or replace function public.bc_con_nombres(p_html text)
returns text language plpgsql stable set search_path = '' as $$
declare
  m text[];
  v text := p_html;
  nombre text;
  patron text;
begin
  if v is null or position('<bc-attachment' in v) = 0 then
    return v;
  end if;
  for m in select distinct regexp_matches(p_html, 'sgid="([^"]+)"', 'g') loop
    select split_part(btrim(bp.nombre), ' ', 1) into nombre
      from public.bc_personas bp
     where bp.id = public.bc_persona_de_sgid(m[1]) or bp.attachable_sgid = m[1]
     limit 1;
    continue when nullif(nombre, '') is null;
    patron := '<bc-attachment[^>]*?sgid="' || regexp_replace(m[1], '([^[:alnum:]])', '\\\1', 'g') || '"[^>]*?>';
    nombre := '@' || replace(nombre, '\', '\\');
    -- Con lo que traiga adentro (la foto y el nombre, si vienen) o, si no se cierra, solo la etiqueta.
    v := regexp_replace(v, patron || '.*?</bc-attachment>', nombre, 'g');
    v := regexp_replace(v, patron, nombre, 'g');
  end loop;
  return v;
end;
$$;

revoke execute on function public.bc_con_nombres(text) from public, anon, authenticated;

-- El texto de Basecamp (HTML) en una línea corta.
create or replace function public.bc_extracto(p_html text)
returns text language sql immutable set search_path = '' as $$
  select nullif(left(btrim(regexp_replace(
           replace(replace(replace(replace(replace(replace(
             regexp_replace(coalesce(p_html, ''), '<[^>]+>', ' ', 'g'),
             '&nbsp;', ' '), '&quot;', '"'), '&#39;', ''''), '&lt;', '<'), '&gt;', '>'), '&amp;', '&'),
           '\s+', ' ', 'g')), 240), '');
$$;

-- Quiénes del equipo están nombrados en un texto: por el id que trae la mención o, si no se puede
-- leer, por su sgid de Basecamp.
create or replace function public.bc_nombrados(p_html text)
returns uuid[] language sql stable set search_path = '' as $$
  select coalesce(array_agg(e.id), '{}')
    from public.equipo e
    left join public.bc_personas bp on bp.id = e.bc_persona_id
   where p_html is not null and position('sgid' in p_html) > 0
     and (e.bc_persona_id = any(public.bc_mencionados(p_html))
          or (bp.attachable_sgid is not null and position(bp.attachable_sgid in p_html) > 0));
$$;

revoke execute on function public.bc_nombrados(text) from public, anon, authenticated;

-- 6. Recibir un aviso de Basecamp ---------------------------------------
-- La llama /api/basecamp/webhook (sin sesión: Basecamp no tiene una). Valida la llave, guarda el
-- evento, actualiza la card y reparte las notificaciones. Devuelve 'ok', 'repetido' o 'ignorado'.
create or replace function public.bc_recibir_evento(p_llave text, p_evento jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_hash text;
  v_ev_id bigint;
  v_kind text := p_evento ->> 'kind';
  v_rec jsonb := coalesce(p_evento -> 'recording', '{}'::jsonb);
  v_det jsonb := coalesce(p_evento -> 'details', '{}'::jsonb);
  v_padre jsonb := v_rec -> 'parent';
  v_rec_id bigint;
  v_rec_tipo text := v_rec ->> 'type';
  v_proyecto bigint;
  v_autor bigint;
  v_creado timestamptz;
  v_contenido text := v_rec ->> 'content';
  v_hilo bigint;
  v_hilo_tipo text;
  v_hilo_titulo text;
  v_tarea bigint;
  v_marca uuid;
  v_agregados bigint[];
  v_sacados bigint[];
  v_antes text;
  v_texto text;
  v_accion text;
  v_n integer;
begin
  select s.webhook_hash into v_hash from public.bc_sync s where s.id = 'basecamp';
  if v_hash is null or p_llave is null or encode(sha256(convert_to(p_llave, 'UTF8')), 'hex') <> v_hash then
    raise exception 'Llave de Basecamp inválida' using errcode = '28000';
  end if;

  begin
    v_ev_id := (p_evento ->> 'id')::bigint;
    v_rec_id := (v_rec ->> 'id')::bigint;
    v_proyecto := (v_rec -> 'bucket' ->> 'id')::bigint;
    v_autor := coalesce((p_evento -> 'creator' ->> 'id')::bigint, (v_rec -> 'creator' ->> 'id')::bigint);
    v_creado := coalesce((p_evento ->> 'created_at')::timestamptz, now());
  exception when others then
    return 'ignorado';
  end;
  if v_ev_id is null or v_kind is null or v_rec_id is null or v_proyecto is null then
    return 'ignorado';
  end if;

  -- La conversación: un comentario (o un paso de una card) es parte de lo que comenta.
  if v_rec_tipo in ('Comment', 'Kanban::Step') and v_padre is not null then
    v_hilo := (v_padre ->> 'id')::bigint;
    v_hilo_tipo := v_padre ->> 'type';
    v_hilo_titulo := v_padre ->> 'title';
  else
    v_hilo := v_rec_id;
    v_hilo_tipo := v_rec_tipo;
    v_hilo_titulo := v_rec ->> 'title';
  end if;
  if v_hilo_tipo = 'Kanban::Card' then
    v_tarea := v_hilo;
  end if;

  -- Lo que se ve en la notificación: el texto (con "@Nombre" en cada mención, para que se vea a quién
  -- nombran) o, si la movieron, la terminaron o le cambiaron la fecha, qué pasó. (Una card que cambia
  -- de columna llega como "adopted": la columna nueva la adopta; "moved_in", si vino de otro proyecto.
  -- El cambio de fecha no trae la fecha nueva.)
  v_texto := case
    when v_rec_tipo = 'Kanban::Card' and v_kind ~ '_(moved|adopted|moved_in)$' and nullif(btrim(v_padre ->> 'title'), '') is not null
      then 'Pasó a ' || btrim(v_padre ->> 'title')
    when v_kind ~ '_uncompleted$' then 'La volvieron a abrir'
    when v_kind ~ '_completed$' then 'La terminaron'
    when v_kind = 'kanban_card_due_on_changed' then 'Cambió la fecha de entrega'
    when v_kind in ('todo_rescheduled', 'todo_scheduled') then 'Cambió la fecha'
    else public.bc_extracto(public.bc_con_nombres(v_contenido))
  end;

  insert into public.bc_eventos (id, kind, proyecto_id, recording_id, recording_tipo, hilo_id, hilo_tipo, hilo_titulo, tarea_id,
                                 autor_bc_id, autor_nombre, texto, app_url, detalles, creado)
  values (v_ev_id, v_kind, v_proyecto, v_rec_id, v_rec_tipo, v_hilo, v_hilo_tipo, v_hilo_titulo, v_tarea,
          v_autor, coalesce(p_evento -> 'creator' ->> 'name', v_rec -> 'creator' ->> 'name'),
          v_texto, v_rec ->> 'app_url', v_det, v_creado)
  on conflict (id) do nothing;
  get diagnostics v_n = row_count;
  if v_n = 0 then
    return 'repetido';
  end if;

  -- Un proyecto nuevo: un registro mínimo (la próxima sincronización lo completa y le busca cliente).
  insert into public.bc_proyectos (id, nombre)
  values (v_proyecto, coalesce(nullif(btrim(v_rec -> 'bucket' ->> 'name'), ''), 'Proyecto ' || v_proyecto))
  on conflict (id) do nothing;
  update public.bc_webhooks set ultimo_evento = now() where proyecto_id = v_proyecto;

  -- La copia de la card, al día sin esperar a la sincronización. Antes, el brief como estaba: en una
  -- edición, solo avisa a quien no estaba nombrado.
  if v_rec_tipo = 'Kanban::Card' and v_kind ~ '_content_(changed|updated)$' then
    select t.contenido into v_antes from public.bc_tareas t where t.id = v_rec_id;
  end if;
  if v_rec_tipo = 'Kanban::Card' then
    if v_kind ~ '_(trashed|archived|deleted)$' then
      delete from public.bc_tareas where id = v_rec_id;
    else
      if v_padre is not null and (v_padre ->> 'id') is not null then
        insert into public.bc_columnas (id, proyecto_id, nombre, estado)
        values ((v_padre ->> 'id')::bigint, v_proyecto, coalesce(v_padre ->> 'title', ''), public.bc_etapa_columna(v_padre ->> 'title', v_padre ->> 'type'))
        on conflict (id) do update set nombre = excluded.nombre, estado = excluded.estado;
      end if;
      insert into public.bc_tareas (id, proyecto_id, columna_id, titulo, contenido, app_url, creador_id, creada, actualizada, sincronizada)
      values (v_rec_id, v_proyecto, (v_padre ->> 'id')::bigint, coalesce(v_rec ->> 'title', ''), v_contenido, v_rec ->> 'app_url',
              (v_rec -> 'creator' ->> 'id')::bigint, (v_rec ->> 'created_at')::timestamptz, coalesce((v_rec ->> 'updated_at')::timestamptz, v_creado), now())
      on conflict (id) do update
        set columna_id = coalesce(excluded.columna_id, public.bc_tareas.columna_id),
            titulo = excluded.titulo,
            contenido = coalesce(excluded.contenido, public.bc_tareas.contenido),
            app_url = coalesce(excluded.app_url, public.bc_tareas.app_url),
            actualizada = excluded.actualizada,
            sincronizada = now()
        -- Un aviso viejo (un reintento que llega tarde) no pisa uno más nuevo.
        where public.bc_tareas.actualizada is null or excluded.actualizada >= public.bc_tareas.actualizada;
      if v_kind ~ '_completed$' then
        update public.bc_tareas set completada = true where id = v_rec_id;
      elsif v_kind ~ '_uncompleted$' then
        update public.bc_tareas set completada = false where id = v_rec_id;
      end if;
    end if;
  end if;

  -- La copia del to-do: quién lo pidió (el aviso trae quién lo creó) y si está hecho.
  if v_rec_tipo = 'Todo' then
    if v_kind ~ '_(trashed|archived|deleted)$' then
      delete from public.bc_todos where id = v_rec_id;
    else
      insert into public.bc_todos (id, proyecto_id, creador_id, completado)
      values (v_rec_id, v_proyecto, (v_rec -> 'creator' ->> 'id')::bigint, v_kind = 'todo_completed')
      on conflict (id) do update
        set creador_id = coalesce(excluded.creador_id, public.bc_todos.creador_id),
            completado = case when v_kind = 'todo_completed' then true
                              when v_kind = 'todo_uncompleted' then false
                              else public.bc_todos.completado end,
            actualizado = now();
    end if;
  end if;

  if v_kind ~ '_assignment_changed$' then
    select coalesce(array_agg(x::bigint), '{}') into v_agregados from jsonb_array_elements_text(coalesce(v_det -> 'added_person_ids', '[]'::jsonb)) x;
    select coalesce(array_agg(x::bigint), '{}') into v_sacados from jsonb_array_elements_text(coalesce(v_det -> 'removed_person_ids', '[]'::jsonb)) x;
    if v_rec_tipo = 'Kanban::Card' then
      update public.bc_tareas t
         set asignados = (select coalesce(array_agg(distinct a), '{}') from unnest(t.asignados || v_agregados) a where not (a = any(v_sacados)))
       where t.id = v_rec_id;
    elsif v_rec_tipo = 'Todo' then
      update public.bc_todos d
         set asignados = (select coalesce(array_agg(distinct a), '{}') from unnest(d.asignados || v_agregados) a where not (a = any(v_sacados)))
       where d.id = v_rec_id;
    end if;
  else
    v_agregados := '{}';
  end if;

  if v_kind = 'comment_created' and v_tarea is not null then
    update public.bc_tareas set comentarios = comentarios + 1 where id = v_tarea;
  end if;

  -- Lo que se borra se lleva sus notificaciones: un comentario borrado (con su mención) no queda en
  -- la campanita, y tampoco lo de una card o un to-do que ya no está (también lo del Board).
  if v_kind ~ '_(trashed|deleted)$' then
    delete from public.notificaciones n
     using public.bc_eventos ev
     where ev.id = n.evento_id and ev.recording_id = v_rec_id;
    if v_rec_tipo is distinct from 'Comment' then
      delete from public.notificaciones n where n.hilo_id = v_rec_id and n.presentacion_id is null;
    end if;
    return 'ok';
  end if;

  -- Qué pasó, para repartirlo. null: no avisa a nadie (archivar, copiar, mover un comentario de
  -- proyecto, cambiar el título o los suscriptores, terminar un paso…). 'texto': solo si nombra a
  -- alguien (un to-do o un paso nuevo, una respuesta de un check-in, una edición).
  v_accion := case
    when v_kind = 'comment_created' then 'comentario'
    when v_kind ~ '_assignment_changed$' then 'asignacion'
    when v_rec_tipo = 'Kanban::Card' and v_kind ~ '_(moved|adopted|moved_in)$' then 'movida'
    when v_kind in ('kanban_card_completed', 'todo_completed') then 'terminada'
    when v_kind in ('kanban_card_uncompleted', 'todo_uncompleted') then 'reabierta'
    when v_kind in ('kanban_card_due_on_changed', 'todo_rescheduled', 'todo_scheduled') then 'fecha'
    when v_kind = 'kanban_card_created' then 'nueva'
    when v_kind ~ '^(message|document)_(created|active)$' then 'publicada'
    when v_kind ~ '_created$' or v_kind ~ '_content_(changed|updated)$' then 'texto'
    else null
  end;
  if v_accion is null then
    return 'ok';
  end if;

  select p.brand_id into v_marca from public.bc_proyectos p where p.id = v_proyecto;

  with
  t as (
    select t.id, t.asignados, t.creador_id, t.columna_id, c.estado, c.nombre as columna, tb.nombre as tablero,
           f.etapa, f.responsable_id, f.bc_columna_id, t.completada
      from public.bc_tareas t
      left join public.bc_columnas c on c.id = t.columna_id
      left join public.bc_tableros tb on tb.id = c.tablero_id
      left join public.tarea_flujo f on f.tarea_id = t.id
     where t.id = v_tarea
  ),
  -- La etapa de la card ahora, como la dejaría flujo_reconciliar (migracion-flujo.sql): si la movieron
  -- en Basecamp desde la última vez, la de la columna nueva (Redacción o Diseño siguen como estaban si
  -- la columna es "En proceso"; una columna que no se reconoce no la cambia). Si cambió de etapa, ya
  -- no la tiene quien la tenía.
  ahora as (
    select t.*, x.etapa_ahora,
           case when x.etapa_ahora is distinct from t.etapa then null else t.responsable_id end as responsable_ahora
      from t
      cross join lateral (select public.flujo_etapa_bc(t.estado, t.columna, t.tablero, t.completada) as nueva) n
      cross join lateral (
        select case
                 when t.etapa is null then coalesce(n.nueva, 'entrada')
                 when t.bc_columna_id is not distinct from t.columna_id and not (t.completada and t.etapa <> 'finalizada') then t.etapa
                 when n.nueva is null then t.etapa
                 when n.nueva = 'redaccion' and t.etapa in ('redaccion', 'diseno') then t.etapa
                 else n.nueva
               end as etapa_ahora
      ) x
  ),
  -- Quién tiene la tarea: asignada en Basecamp, tomada en el Board o el designado de la marca para la
  -- etapa (en Entrada, el del primer sector del tablero; si no tiene nadie asignado). En un to-do,
  -- quien lo tiene asignado.
  duenos as (
    select e.id as persona_id
      from ahora a
      join public.equipo e on e.bc_persona_id = any(a.asignados)
    union
    select a.responsable_ahora from ahora a where a.responsable_ahora is not null
    union
    select me.persona_id
      from ahora a
      join public.marca_equipo me on me.brand_id = v_marca and me.principal
     where a.responsable_ahora is null
       and me.sector_id = coalesce(
             public.flujo_sector(a.etapa_ahora, a.tablero),
             case when a.etapa_ahora = 'entrada' and cardinality(a.asignados) = 0 then
               case when a.tablero = 'Digital' then 'redaccion'
                    else (select s.id from public.sectores s where s.tablero = a.tablero order by s.orden limit 1) end
             end)
    union
    select e.id
      from public.bc_todos td
      join public.equipo e on e.bc_persona_id = any(td.asignados)
     where v_hilo_tipo = 'Todo' and td.id = v_hilo
  ),
  -- Te toca: la card pasó a otra etapa y sos el designado de la marca para esa etapa.
  toca as (
    select me.persona_id
      from ahora a
      join public.marca_equipo me on me.brand_id = v_marca and me.principal
     where v_accion = 'movida'
       and a.etapa is not null and a.etapa_ahora is distinct from a.etapa
       and me.sector_id = public.flujo_sector(a.etapa_ahora, a.tablero)
  ),
  -- Quién la pidió (la creó): se entera cuando se termina.
  pidio as (
    select e.id as persona_id
      from public.equipo e
     where v_accion = 'terminada'
       and e.bc_persona_id = coalesce(
             (select a.creador_id from ahora a),
             (select td.creador_id from public.bc_todos td where v_hilo_tipo = 'Todo' and td.id = v_hilo))
  ),
  -- Quién está en la conversación: la creó, comentó o la nombraron antes.
  en_hilo as (
    select e.id as persona_id
      from public.equipo e
     where e.bc_persona_id in (
             select a.creador_id from ahora a
             union
             select td.creador_id from public.bc_todos td where v_hilo_tipo = 'Todo' and td.id = v_hilo
             union
             select ev.autor_bc_id from public.bc_eventos ev
              where ev.hilo_id = v_hilo and ev.id <> v_ev_id and ev.autor_bc_id is not null
                and (ev.kind = 'comment_created' or (ev.recording_id = v_hilo and ev.kind ~ '_created$'))
           )
    union
    select n.persona_id from public.notificaciones n where n.hilo_id = v_hilo and n.motivo = 'mencion'
  ),
  cand(persona_id, motivo, tipo, rango) as (
    -- Te nombraron: en algo nuevo o, en una edición, si antes no estabas. Lo demás que le pasa a
    -- algo (moverlo, asignar, terminarlo) trae el mismo texto, pero no es que te nombraron de nuevo.
    select e.id, 'mencion', 'mencion', 9
      from public.equipo e
     where e.id = any(public.bc_nombrados(v_contenido))
       and (
         v_kind ~ '_created$'
         -- Un mensaje o un documento publicado (puede llegar como "created" y como "active"): una vez.
         or (v_kind ~ '_active$' and v_accion = 'publicada'
             and not exists (
               select 1 from public.notificaciones n join public.bc_eventos ev on ev.id = n.evento_id
                where n.persona_id = e.id and n.motivo = 'mencion' and ev.recording_id = v_rec_id))
         or (v_kind ~ '_content_(changed|updated)$' and (
               -- Una card: contra el brief de antes.
               (v_rec_tipo = 'Kanban::Card' and v_antes is not null and not (e.id = any(public.bc_nombrados(v_antes))))
               -- Lo demás (un comentario): si se lo vio nacer y no te había avisado ya.
               or (v_rec_tipo is distinct from 'Kanban::Card'
                   and exists (select 1 from public.bc_eventos ev where ev.recording_id = v_rec_id and ev.id <> v_ev_id and ev.kind ~ '_created$')
                   and not exists (
                     select 1 from public.notificaciones n join public.bc_eventos ev on ev.id = n.evento_id
                      where n.persona_id = e.id and n.motivo = 'mencion' and ev.recording_id = v_rec_id))))
       )
    union all
    -- Te asignaron (una card, un to-do o un paso).
    select e.id, 'asignacion', 'asignacion', 8 from public.equipo e where e.bc_persona_id = any(v_agregados)
    union all
    select tc.persona_id, 'tuya', 'te_toca', 7 from toca tc
    union all
    -- Algo en lo tuyo: un comentario, cambió la fecha, la reabrieron, es nueva, se movió o se terminó
    -- (no cada edición del brief). Lo último no es prioritario.
    select d.persona_id, 'tuya', v_accion,
           case v_accion when 'comentario' then 6 when 'fecha' then 5 when 'reabierta' then 5 when 'nueva' then 4 else 2 end
      from duenos d
     where v_accion in ('comentario', 'fecha', 'reabierta', 'nueva', 'movida', 'terminada')
    union all
    select p.persona_id, 'tuya', 'terminada', 2 from pidio p
    union all
    -- Un comentario en una conversación tuya.
    select h.persona_id, 'hilo', 'respuesta', 4 from en_hilo h where v_accion = 'comentario'
    union all
    -- En una marca tuya, solo lo nuevo: una card (a los de ese sector y a Cuentas, que sigue todas) o
    -- un mensaje o documento publicado (a todos los designados, una vez).
    select me.persona_id, 'marca', v_accion, 1
      from public.marca_equipo me
     where me.brand_id = v_marca
       and (
         (v_accion = 'nueva'
          and (me.sector_id = 'cuentas' or me.sector_id in (select s.id from public.sectores s join ahora a on s.tablero = a.tablero)))
         or (v_accion = 'publicada'
             and not exists (
               select 1 from public.notificaciones n
                where n.persona_id = me.persona_id and n.hilo_id = v_hilo and n.tipo = 'publicada'))
       )
  )
  insert into public.notificaciones (persona_id, evento_id, origen, motivo, tipo, hilo_id, tarea_id, proyecto_id, creada)
  select distinct on (c.persona_id) c.persona_id, v_ev_id, 'basecamp', c.motivo, c.tipo, v_hilo, v_tarea, v_proyecto, v_creado
    from cand c
    join public.equipo e on e.id = c.persona_id
   where c.persona_id is not null
     and e.activo
     -- Lo que hiciste vos no te avisa.
     and e.bc_persona_id is distinct from v_autor
   order by c.persona_id, c.rango desc
  on conflict do nothing;

  -- De vez en cuando, lo viejo se va (las notificaciones a los 45 días, los eventos a los 90).
  if random() < 0.02 then
    delete from public.notificaciones where creada < now() - interval '45 days';
    delete from public.bc_eventos where creado < now() - interval '90 days';
  end if;

  return 'ok';
end;
$$;

revoke execute on function public.bc_recibir_evento(text, jsonb) from public;
grant execute on function public.bc_recibir_evento(text, jsonb) to anon, authenticated;

-- 7. Lo que pasa en el Board: "te pasaron una tarea" -----------------------
create or replace function public.notificar_movimiento()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  quien uuid;
begin
  if new.tipo <> 'responsable' or new.origen <> 'app' then
    return new;
  end if;
  select f.responsable_id into quien from public.tarea_flujo f where f.tarea_id = new.tarea_id;
  -- Nadie (volvió al designado) o la tomó uno mismo: no hay a quién avisar.
  if quien is null or quien is not distinct from new.autor_id then
    return new;
  end if;
  insert into public.notificaciones (persona_id, origen, motivo, hilo_id, tarea_id, proyecto_id, autor_id, texto, creada)
  select quien, 'app', 'asignacion', t.id, t.id, t.proyecto_id, new.autor_id,
         case when a.nombre is null then 'Te la pasaron en el Board' else a.nombre || ' te la pasó en el Board' end,
         new.creado
    from public.bc_tareas t
    left join public.equipo a on a.id = new.autor_id
   where t.id = new.tarea_id;
  return new;
exception when others then
  -- Una notificación que no se pudo crear nunca frena el cambio de la tarea.
  return new;
end;
$$;

drop trigger if exists notificar_movimiento on public.tarea_movimientos;
create trigger notificar_movimiento after insert on public.tarea_movimientos
  for each row execute function public.notificar_movimiento();

-- 8. Para leer ----------------------------------------------------------------
-- Las notificaciones de quien pide, con lo que hace falta para mostrarlas y para saber qué tan
-- urgente es la tarea (vence, etapa, pausa). security_invoker: se lee con sus permisos.
create or replace view public.mis_notificaciones with (security_invoker = true) as
select n.id, n.origen, n.motivo, n.hilo_id, n.tarea_id, n.proyecto_id, n.creada, n.leida,
       ev.kind,
       coalesce(n.titulo, ev.hilo_titulo, f.titulo) as titulo,
       coalesce(ev.texto, n.texto) as texto,
       coalesce(ev.autor_nombre, a.nombre) as autor,
       pa.avatar_url as autor_avatar,
       coalesce(ev.app_url, f.app_url) as app_url,
       p.nombre as proyecto,
       b.id as brand_id, b.name as brand_name, b.color as brand_color, b.logo_url as brand_logo_url,
       b.logo_bg as brand_logo_bg, b.logo_from as brand_logo_from,
       f.vence, f.vigencia, f.completada, f.etapa, f.estado, f.columna, f.tablero, f.pausada, f.entrega,
       n.presentacion_id, n.enlace, n.tipo
  from public.notificaciones n
  left join public.bc_eventos ev on ev.id = n.evento_id
  left join public.board_flujo f on f.id = n.tarea_id
  left join public.bc_proyectos p on p.id = n.proyecto_id
  left join public.brands b on b.id = coalesce(p.brand_id, n.brand_id)
  left join public.equipo a on a.id = n.autor_id
  left join public.bc_personas pa on pa.id = ev.autor_bc_id
 where n.persona_id = (select public.mi_equipo_id());

-- 9. Permisos -------------------------------------------------------------------
alter table public.bc_webhooks enable row level security;
alter table public.bc_eventos enable row level security;
alter table public.notificaciones enable row level security;

-- Los webhooks son de admins (los registra la sincronización, que solo corre un admin).
drop policy if exists "solo el estudio" on public.bc_webhooks;
drop policy if exists "solo admins" on public.bc_webhooks;
create policy "solo admins" on public.bc_webhooks for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- Los eventos se escriben solo con bc_recibir_evento; el estudio los puede leer.
drop policy if exists "el estudio lee" on public.bc_eventos;
create policy "el estudio lee" on public.bc_eventos for select to authenticated using ((select public.has_access()));

-- Los to-dos, igual: los escribe bc_recibir_evento, el estudio los lee.
alter table public.bc_todos enable row level security;
drop policy if exists "el estudio lee" on public.bc_todos;
create policy "el estudio lee" on public.bc_todos for select to authenticated using ((select public.has_access()));

-- Cada uno ve y marca como leídas las suyas (las crean solo las funciones de arriba).
drop policy if exists "cada uno las suyas" on public.notificaciones;
create policy "cada uno las suyas" on public.notificaciones for select to authenticated
  using (persona_id = (select public.mi_equipo_id()));
drop policy if exists "cada uno marca las suyas" on public.notificaciones;
create policy "cada uno marca las suyas" on public.notificaciones for update to authenticated
  using (persona_id = (select public.mi_equipo_id()))
  with check (persona_id = (select public.mi_equipo_id()));

-- 10. Lo que cada uno elige de cada tarea ------------------------------------------
-- "Solo si me citan": de esa tarea solo te llega lo que es para vos (te nombraron o te la pasaron).
-- "Oculta": sale de tu tablero y tampoco avisa, salvo lo mismo. Sirve para cualquier tarea, también
-- las que no son tuyas (ej: una de tu marca que no te toca). tarea_id es la card de Basecamp, o la
-- conversación (un mensaje, un to-do): el hilo_id de las notificaciones.
create table if not exists public.tarea_preferencias (
  persona_id uuid not null references public.equipo(id) on delete cascade,
  tarea_id bigint not null,
  avisos text not null default 'todo' check (avisos in ('todo', 'citas')),
  oculta boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (persona_id, tarea_id)
);

alter table public.tarea_preferencias enable row level security;
drop policy if exists "cada uno las suyas" on public.tarea_preferencias;
create policy "cada uno las suyas" on public.tarea_preferencias for select to authenticated
  using (persona_id = (select public.mi_equipo_id()));

-- Cambiar la preferencia (null = no cambia). Si vuelve a lo normal, se borra. Al silenciar, lo que
-- había sin leer de esa tarea (que no te nombra ni te la pasa) se marca como leído.
create or replace function public.tarea_preferencia(p_tarea bigint, p_avisos text default null, p_oculta boolean default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  yo uuid := public.mi_equipo_id();
  r public.tarea_preferencias;
begin
  if yo is null or not public.has_access() then
    raise exception 'Para esto tenés que estar en el equipo';
  end if;
  if p_avisos is not null and p_avisos not in ('todo', 'citas') then
    raise exception 'Avisos desconocidos';
  end if;
  insert into public.tarea_preferencias as p (persona_id, tarea_id, avisos, oculta)
  values (yo, p_tarea, coalesce(p_avisos, 'todo'), coalesce(p_oculta, false))
  on conflict (persona_id, tarea_id) do update
     set avisos = coalesce(p_avisos, p.avisos),
         oculta = coalesce(p_oculta, p.oculta),
         updated_at = now()
  returning * into r;
  if r.avisos = 'todo' and not r.oculta then
    delete from public.tarea_preferencias where persona_id = yo and tarea_id = p_tarea;
  else
    update public.notificaciones n
       set leida = now()
     where n.persona_id = yo and n.leida is null
       and p_tarea in (n.hilo_id, n.tarea_id)
       and n.motivo not in ('mencion', 'asignacion');
  end if;
  return jsonb_build_object('tarea_id', p_tarea, 'avisos', r.avisos, 'oculta', r.oculta);
end;
$$;
revoke execute on function public.tarea_preferencia(bigint, text, boolean) from public, anon;
grant execute on function public.tarea_preferencia(bigint, text, boolean) to authenticated;

-- Lo que no se tiene que avisar no se guarda: lo frena un trigger, así vale para todas las
-- notificaciones (las de Basecamp y las del Board).
create or replace function public.notificaciones_silenciar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.motivo in ('mencion', 'asignacion') then
    return new;
  end if;
  if exists (
    select 1 from public.tarea_preferencias p
     where p.persona_id = new.persona_id
       and p.tarea_id in (new.hilo_id, new.tarea_id)
       and (p.avisos = 'citas' or p.oculta)
  ) then
    return null;
  end if;
  return new;
end;
$$;
revoke execute on function public.notificaciones_silenciar() from public, anon;

drop trigger if exists notificaciones_silenciar on public.notificaciones;
create trigger notificaciones_silenciar before insert on public.notificaciones
  for each row execute function public.notificaciones_silenciar();

-- 11. El tipo de lo que crea la app --------------------------------------------------
-- bc_recibir_evento pone el tipo de lo que llega de Basecamp. Lo que crea la app (el Board, las
-- presentaciones, el saludo de Inicio) trae solo el motivo: el tipo sale de acá. También sirve para
-- ponerle el tipo a lo que ya estaba (sección 12).
create or replace function public.notificacion_tipo(p_motivo text, p_origen text, p_kind text, p_presentacion uuid)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_motivo in ('mencion', 'asignacion') then p_motivo
    -- Un comentario en una presentación.
    when p_presentacion is not null then case when p_motivo = 'hilo' then 'respuesta' else 'comentario' end
    -- La app avisa "tuya" cuando una tarea llega a tu etapa (la presentación avanzó): te toca.
    when p_origen = 'app' then case when p_motivo = 'tuya' then 'te_toca' else 'otro' end
    when p_kind = 'comment_created' then case when p_motivo = 'hilo' then 'respuesta' else 'comentario' end
    when p_kind ~ '_(moved|adopted|moved_in)$' then 'movida'
    when p_kind ~ '_uncompleted$' then 'reabierta'
    when p_kind ~ '_completed$' then 'terminada'
    when p_kind in ('kanban_card_due_on_changed', 'todo_rescheduled', 'todo_scheduled') then 'fecha'
    when p_kind = 'kanban_card_created' then 'nueva'
    when p_kind ~ '^(message|document)_(created|active)$' then 'publicada'
    else 'otro'
  end;
$$;

create or replace function public.notificaciones_tipo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.tipo is null then
    new.tipo := public.notificacion_tipo(new.motivo, new.origen,
                  (select ev.kind from public.bc_eventos ev where ev.id = new.evento_id), new.presentacion_id);
  end if;
  return new;
end;
$$;
revoke execute on function public.notificaciones_tipo() from public, anon;

drop trigger if exists notificaciones_tipo on public.notificaciones;
create trigger notificaciones_tipo before insert on public.notificaciones
  for each row execute function public.notificaciones_tipo();

-- 12. Puesta al día de lo que ya estaba (MUEVE DATOS) ----------------------------------
-- Se puede repetir: cada paso toca solo lo que falta.

-- a) El tipo de las notificaciones que no lo tienen (las viejas). Lo que se movía de columna pasa a
--    "movida" (sin apuro): de lo viejo no se puede saber a quién le tocaba.
update public.notificaciones n
   set tipo = public.notificacion_tipo(n.motivo, n.origen, ev.kind, n.presentacion_id)
  from public.bc_eventos ev
 where n.tipo is null and ev.id = n.evento_id;
update public.notificaciones n
   set tipo = public.notificacion_tipo(n.motivo, n.origen, null, n.presentacion_id)
 where n.tipo is null;
alter table public.notificaciones alter column tipo set not null;

-- b) Lo de "tu marca" que ya no se avisa: comentarios, to-dos nuevos, respuestas de check-ins…
--    (solo quedan las cards nuevas y lo publicado). Las de las presentaciones no se tocan.
delete from public.notificaciones n
 using public.bc_eventos ev
 where ev.id = n.evento_id and n.motivo = 'marca'
   and ev.kind <> 'kanban_card_created' and ev.kind !~ '^(message|document)_(created|active)$';

-- c) Lo que se borró en Basecamp (y no se recuperó): el comentario con sus menciones, y todo lo de
--    una card o un to-do que ya no está.
delete from public.notificaciones n
 using public.bc_eventos ev
 where ev.id = n.evento_id
   and exists (
     select 1 from public.bc_eventos b
      where b.recording_id = ev.recording_id and b.kind ~ '_(trashed|deleted)$'
        and not exists (select 1 from public.bc_eventos u where u.recording_id = b.recording_id and u.kind ~ '_untrashed$' and u.creado > b.creado));
delete from public.notificaciones n
 where n.presentacion_id is null and n.hilo_id is not null
   and exists (
     select 1 from public.bc_eventos b
      where b.recording_id = n.hilo_id and b.recording_tipo is distinct from 'Comment' and b.kind ~ '_(trashed|deleted)$'
        and not exists (select 1 from public.bc_eventos u where u.recording_id = b.recording_id and u.kind ~ '_untrashed$' and u.creado > b.creado));

-- d) La copia de los to-dos que ya pasaron por acá, con los avisos guardados (los últimos 90 días):
--    quién lo creó y quién lo tiene. Lo asignado antes no se sabe hasta que se vuelva a asignar. No
--    pisa lo que ya está (lo que llega de Basecamp ya lo mantiene al día).
insert into public.bc_todos (id, proyecto_id, creador_id, completado)
select ev.recording_id,
       max(ev.proyecto_id),
       (array_agg(ev.autor_bc_id order by ev.creado) filter (where ev.kind = 'todo_created'))[1],
       coalesce((array_agg(ev.kind = 'todo_completed' order by ev.creado desc)
                   filter (where ev.kind in ('todo_completed', 'todo_uncompleted')))[1], false)
  from public.bc_eventos ev
 where ev.recording_tipo = 'Todo'
   and not exists (select 1 from public.bc_eventos d where d.recording_id = ev.recording_id and d.kind ~ '_(trashed|archived|deleted)$')
 group by ev.recording_id
on conflict (id) do nothing;

do $$
declare
  r record;
  v_todo bigint;
  v_asignados bigint[] := '{}';
begin
  for r in
    select ev.recording_id, ev.detalles
      from public.bc_eventos ev
     where ev.kind = 'todo_assignment_changed'
       and exists (select 1 from public.bc_todos d where d.id = ev.recording_id and d.asignados = '{}')
     order by ev.recording_id, ev.creado, ev.id
  loop
    if v_todo is distinct from r.recording_id then
      if v_todo is not null then
        update public.bc_todos set asignados = v_asignados where id = v_todo and asignados = '{}';
      end if;
      v_todo := r.recording_id;
      v_asignados := '{}';
    end if;
    v_asignados := array(
      select distinct a
        from unnest(v_asignados || array(select x::bigint from jsonb_array_elements_text(coalesce(r.detalles -> 'added_person_ids', '[]'::jsonb)) x)) a
       where not (a = any(array(select x::bigint from jsonb_array_elements_text(coalesce(r.detalles -> 'removed_person_ids', '[]'::jsonb)) x))));
  end loop;
  if v_todo is not null then
    update public.bc_todos set asignados = v_asignados where id = v_todo and asignados = '{}';
  end if;
end;
$$;

-- ============================================================
-- Spotify: el Jam del estudio.
-- Una sola fila: quién es el DJ (la persona que armó el Jam en su Spotify), su conexión y el link
-- del Jam. Con esa conexión, cualquiera del estudio ve qué suena y suma canciones a la cola desde
-- la app, sin conectar su propia cuenta.
-- Los tokens se guardan cifrados (la clave vive solo en el servidor, en INTEGRACIONES_SECRET):
-- leer esta tabla no alcanza para usar la cuenta del DJ.
-- Correr DESPUÉS de migracion-acceso.sql (usa has_access()).
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez.
-- ============================================================

create table if not exists public.spotify_jam (
  id smallint primary key default 1,
  -- El DJ en la app (para saber quién puede cambiar el link o terminar el Jam).
  dj_user uuid not null references auth.users(id) on delete cascade,
  dj_nombre text,
  -- Su cuenta de Spotify.
  spotify_id text not null,
  spotify_nombre text,
  access_token text not null,
  refresh_token text not null,
  expira timestamptz not null,
  -- El link para unirse: lo manda la extensión del DJ (ver más abajo) o lo pega el DJ
  -- (Spotify → Jam → Invitar → Copiar link). La API oficial de Spotify no lo da.
  jam_link text,
  conectado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  constraint spotify_jam_unico check (id = 1)
);

alter table public.spotify_jam enable row level security;

drop policy if exists "solo el estudio" on public.spotify_jam;
create policy "solo el estudio" on public.spotify_jam
  for all to authenticated
  using ((select public.has_access()))
  with check ((select public.has_access()));

-- El link automático -------------------------------------------------------------
-- La extensión del Spotify de escritorio del DJ (ver README → Spotify) lee el Jam que arma y
-- manda su link; cuando el Jam termina, lo saca. No tiene sesión en la app: se identifica con una
-- llave que va adentro del archivo de la extensión. Acá se guarda solo su hash.
-- null = sin extensión · extension_visto: el último aviso (null = descargada, todavía no avisó).
alter table public.spotify_jam add column if not exists extension_hash text;
alter table public.spotify_jam add column if not exists extension_visto timestamptz;

-- Lo que manda la extensión: el link del Jam que suena en el Spotify del DJ, o null si no hay Jam.
-- La llama el servidor sin sesión (la extensión no la tiene). Devuelve 'cambiado' o 'igual'.
create or replace function public.spotify_jam_link_automatico(p_llave text, p_spotify text, p_link text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_fila public.spotify_jam%rowtype;
begin
  select * into v_fila from public.spotify_jam j
   where j.id = 1
     and j.extension_hash = encode(sha256(convert_to(coalesce(p_llave, ''), 'UTF8')), 'hex')
   for update;
  if not found then
    raise exception 'Llave de la extensión inválida: descargala de nuevo en /spotify';
  end if;
  -- Si en esa compu Spotify está abierto con otra cuenta, no pisa el Jam del DJ.
  if p_spotify is not null and p_spotify <> v_fila.spotify_id then
    raise exception 'Ese Spotify no es el del DJ (%)', coalesce(v_fila.spotify_nombre, v_fila.spotify_id);
  end if;
  if p_link is not null and (length(p_link) > 300 or p_link !~ '^https://(open\.spotify\.com|spotify\.link|spotify\.app\.link)/\S+$') then
    raise exception 'Ese no es un link de Spotify';
  end if;

  update public.spotify_jam
     set jam_link = p_link,
         extension_visto = now(),
         actualizado = case when jam_link is distinct from p_link then now() else actualizado end
   where id = 1;
  return case when v_fila.jam_link is distinct from p_link then 'cambiado' else 'igual' end;
end;
$$;

revoke execute on function public.spotify_jam_link_automatico(text, text, text) from public;
grant execute on function public.spotify_jam_link_automatico(text, text, text) to anon, authenticated;

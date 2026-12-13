-- ============================================================
-- Feature | Avisos celu (en el historial de migraciones: feature_avisos_celu)
-- Las notificaciones al celular de la app instalada (/celu, ver app/manifest.ts). Cada celu que
-- activa los avisos guarda acá su suscripción de Web Push: la dirección a la que el servidor le manda
-- el aviso (endpoint, de Apple, Google o Mozilla) y sus dos claves para cifrarlo.
--
-- Sin políticas a propósito: desde la app (anon/authenticated) no se lee ni se toca. Solo el servidor,
-- con la clave de servicio (SUPABASE_SERVICE_ROLE_KEY), en /api/avisos (suscribir y desuscribir) y al
-- mandar un aviso (lib/avisos/push.server.ts). Por ahora avisa a los admins cuando alguien pide entrar.
--
-- Supabase → SQL Editor → pegar todo → Run. Se puede correr más de una vez: no mueve datos.
-- ============================================================

create table if not exists public.push_suscripciones (
  -- La dirección de ese celu: única por navegador y app instalada.
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) <= 1000),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- El mail de la cuenta al suscribirse: así se sabe a quién avisar (los admins, por equipo.email).
  email text not null,
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  -- Para reconocer el aparato si alguien tiene varios ("iPhone", "Android"…).
  aparato text check (length(aparato) <= 300),
  creada timestamptz not null default now(),
  -- La última vez que un aviso llegó bien (los que Apple o Google dan por vencidos se borran).
  usada timestamptz
);

create index if not exists push_suscripciones_email on public.push_suscripciones (lower(email));
create index if not exists push_suscripciones_user on public.push_suscripciones (user_id);

alter table public.push_suscripciones enable row level security;
revoke all on public.push_suscripciones from anon, authenticated;

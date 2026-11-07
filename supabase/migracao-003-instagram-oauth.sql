-- OAuth Instagram: aplique no projeto de dados do Estúdio (jholpqvnsobwghsbhwrt).
-- Nenhuma tabela de tokens ou states é legível pelo navegador.
begin;
create table if not exists public.instagram_oauth_states (
  state_hash text primary key,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  return_url text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.instagram_connections (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  instagram_user_id text not null,
  username text not null,
  name text,
  profile_picture_url text,
  account_type text not null,
  permissions jsonb not null default '[]',
  token_ciphertext text,
  expires_at timestamptz not null,
  token_issued_at timestamptz not null,
  status text not null check(status in ('connected','reconnect_required','disconnected')),
  webhook_status text not null default 'pending',
  updated_at timestamptz not null default now(),
  unique(usuario_id, instagram_user_id)
);
create index if not exists instagram_connections_owner on public.instagram_connections(usuario_id);
alter table public.instagram_oauth_states enable row level security;
alter table public.instagram_connections enable row level security;
revoke all on public.instagram_oauth_states, public.instagram_connections from anon, authenticated;
grant all on public.instagram_oauth_states, public.instagram_connections to service_role;

-- UPDATE condicional é atômico: callbacks concorrentes não reutilizam o state.
create or replace function public.consume_instagram_oauth_state(p_hash text)
returns setof public.instagram_oauth_states
language sql security definer set search_path = '' as $$
  update public.instagram_oauth_states set consumed_at = now()
  where state_hash = p_hash and consumed_at is null and expires_at > now()
  returning *;
$$;
revoke all on function public.consume_instagram_oauth_state(text) from public, anon, authenticated;
grant execute on function public.consume_instagram_oauth_state(text) to service_role;
commit;

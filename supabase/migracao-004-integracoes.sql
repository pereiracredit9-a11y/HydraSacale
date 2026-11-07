-- Aplicar no mesmo projeto Supabase do login. Tokens e snapshots são cifrados no servidor.
create table if not exists public.estudio_integracoes (
 id uuid primary key, usuario_id uuid not null references auth.users(id) on delete cascade,
 nome text not null, mascara text not null, contas jsonb not null default '[]',
 profile_id text, legado boolean not null default false, token_ciphertext text not null,
 criado_em timestamptz not null default now()
);
create index if not exists estudio_integracoes_owner on public.estudio_integracoes(usuario_id);
create table if not exists public.estudio_contextos (
 usuario_id uuid not null references auth.users(id) on delete cascade,
 integracao_id uuid not null references public.estudio_integracoes(id) on delete cascade,
 conta_id text not null, state_ciphertext text not null, revision bigint not null default 1,
 atualizado_em timestamptz not null default now(), primary key(usuario_id,integracao_id,conta_id)
);
alter table public.estudio_integracoes enable row level security;
alter table public.estudio_contextos enable row level security;
revoke all on public.estudio_integracoes, public.estudio_contextos from anon, authenticated;
grant all on public.estudio_integracoes, public.estudio_contextos to service_role;
create table if not exists public.estudio_push_identity (id text primary key, keys_ciphertext text not null);
alter table public.estudio_push_identity enable row level security;
revoke all on public.estudio_push_identity from anon, authenticated;
grant all on public.estudio_push_identity to service_role;
-- A API valida a sessão e consulta sempre por usuario_id. Não há leitura de tokens pelo navegador.

-- ============================================================
-- Migração 002 · Eventos, conexão Zernio e ajustes para login
-- Rode no Supabase Studio → SQL Editor → New query → Run.
-- ============================================================

-- ---------- Diário de eventos (login, publicações, automações, erros) ----------
create table if not exists public.eventos (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  tipo text not null,
  detalhes jsonb not null default '{}',
  criado_em timestamptz not null default now()
);
create index if not exists idx_eventos_usuario on public.eventos(usuario_id, criado_em desc);
create index if not exists idx_eventos_tipo on public.eventos(usuario_id, tipo);

-- ---------- Espelho da conexão Zernio (estado conhecido, nunca a chave inteira) ----------
create table if not exists public.conexao_zernio (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  chave_mascarada text,
  profile_id text,
  contas jsonb not null default '[]',
  atualizado_em timestamptz not null default now()
);

-- ---------- Sessões ativas (opcional: registro de sessões para auditoria) ----------
create table if not exists public.sessoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  criada_em timestamptz not null default now(),
  ultimo_acesso timestamptz not null default now(),
  agente text
);
create index if not exists idx_sessoes_usuario on public.sessoes(usuario_id);

-- ---------- RLS ----------
alter table public.eventos enable row level security;
alter table public.conexao_zernio enable row level security;
alter table public.sessoes enable row level security;

create policy "eventos do próprio usuário" on public.eventos
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "conexão zernio do próprio usuário" on public.conexao_zernio
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "sessões do próprio usuário" on public.sessoes
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

-- ---------- Permitir que o cadastro publique no ping (sem login) ----------
alter table public._estudio_ping enable row level security;
create policy "ping leitura pública" on public._estudio_ping
  for select using (true);

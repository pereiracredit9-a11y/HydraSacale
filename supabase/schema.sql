-- ============================================================
-- ESCALLEHOT · Estúdio de Conteúdo — Schema inicial no Supabase
-- Rode este arquivo inteiro no Supabase Studio → SQL Editor → New query.
-- ============================================================

-- ---------- Usuários (espelho do auth.users, com dados do app) ----------
create table if not exists public.usuarios (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  nome text,
  plano text not null default 'free' check (plano in ('free', 'pro', 'empresas')),
  assinatura_status text not null default 'ativo' check (assinatura_status in ('ativo', 'trial', 'cancelado', 'inadimplente')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------- Marca (a identidade do estúdio de cada usuário) ----------
create table if not exists public.marcas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  nome text not null default '',
  usuario text not null default '',
  cor text not null default '#2952E3',
  nicho text not null default '',
  publico text not null default '',
  oferta text not null default '',
  tom text not null default '',
  cta text not null default '',
  link_bio text not null default '',
  logo text not null default '',
  foto text not null default '',
  atualizado_em timestamptz not null default now(),
  unique (usuario_id)
);

-- ---------- Posts (reels, carrosséis, fotos e stories) ----------
create table if not exists public.posts (
  id text primary key,
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  titulo text not null default '',
  tipo text not null default 'foto' check (tipo in ('reels', 'carrossel', 'foto', 'story')),
  status text not null default 'rascunho' check (status in ('rascunho', 'pronto', 'agendado', 'publicando', 'publicado', 'parcial', 'erro')),
  quando timestamptz,
  legenda_instagram text not null default '',
  legenda_tiktok text not null default '',
  redes jsonb not null default '{"instagram": true, "tiktok": false}',
  automacao jsonb,
  zernio jsonb,
  erro text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------- Mídias de cada post (arquivos no Storage) ----------
create table if not exists public.midias (
  id uuid primary key default gen_random_uuid(),
  post_id text not null references public.posts(id) on delete cascade,
  ordem int not null default 0,
  tipo text not null default 'imagem' check (tipo in ('imagem', 'video')),
  arquivo text not null default '',
  largura int,
  altura int,
  duracao numeric,
  criado_em timestamptz not null default now()
);

-- ---------- Pauta (banco de ideias) ----------
create table if not exists public.pauta (
  id text primary key,
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  titulo text not null default '',
  formato text not null default '',
  notas text not null default '',
  fonte text not null default '',
  status text not null default 'ideia' check (status in ('ideia', 'produzindo', 'pronta', 'descartada')),
  post_id text references public.posts(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------- Automações (comentou X → recebe no direct) ----------
create table if not exists public.automacoes (
  id text primary key,
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  nome text not null default '',
  tipo text not null default 'post' check (tipo in ('post', 'story', 'mencao', 'conta')),
  palavra text not null default '',
  mensagem text not null default '',
  link text not null default '',
  texto_botao text not null default '',
  exigir_seguir boolean not null default false,
  resposta_publica text not null default '',
  post_id text references public.posts(id) on delete cascade,
  ativa boolean not null default true,
  numeros jsonb not null default '{}',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------- Configuração da conta (grade de horários, fuso, linha) ----------
create table if not exists public.configuracoes (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  fuso text not null default 'America/Sao_Paulo',
  grade jsonb not null default '[{"dia":0,"hora":"11:30"},{"dia":0,"hora":"19:00"},{"dia":1,"hora":"11:30"},{"dia":1,"hora":"19:00"},{"dia":2,"hora":"11:30"},{"dia":2,"hora":"19:00"},{"dia":3,"hora":"11:30"},{"dia":3,"hora":"19:00"},{"dia":4,"hora":"11:30"},{"dia":4,"hora":"19:00"},{"dia":5,"hora":"11:30"},{"dia":5,"hora":"19:00"},{"dia":6,"hora":"11:30"},{"dia":6,"hora":"19:00"}]',
  linha text not null default 'zernio' check (linha in ('zernio', 'ghl')),
  atualizado_em timestamptz not null default now()
);

-- ---------- Assinaturas (futura integração com Stripe/Asaas) ----------
create table if not exists public.assinaturas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  provedor text not null default 'stripe' check (provedor in ('stripe', 'asaas', 'mercadopago')),
  id_externo text,
  plano text not null default 'free',
  status text not null default 'ativa' check (status in ('ativa', 'cancelada', 'passada', 'trial')),
  periodo_fim timestamptz,
  criado_em timestamptz not null default now()
);

-- ============================================================
-- Índices
-- ============================================================
create index if not exists idx_posts_usuario on public.posts(usuario_id, quando desc);
create index if not exists idx_midias_post on public.midias(post_id, ordem);
create index if not exists idx_pauta_usuario on public.pauta(usuario_id, criado_em desc);
create index if not exists idx_automacoes_usuario on public.automacoes(usuario_id);
create index if not exists idx_assinaturas_usuario on public.assinaturas(usuario_id);

-- ============================================================
-- Triggers: perfil criado automaticamente no cadastro
-- ============================================================
create or replace function public.criar_registros_iniciais()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.usuarios (id, email, nome)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nome', ''))
  on conflict (id) do nothing;
  insert into public.configuracoes (usuario_id) values (new.id) on conflict do nothing;
  insert into public.marcas (usuario_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.criar_registros_iniciais();

-- atualizado_em automático
create or replace function public.tocar_atualizado_em()
returns trigger language plpgsql as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

drop trigger if exists trg_usuarios_upd on public.usuarios;
create trigger trg_usuarios_upd before update on public.usuarios
  for each row execute function public.tocar_atualizado_em();

drop trigger if exists trg_posts_upd on public.posts;
create trigger trg_posts_upd before update on public.posts
  for each row execute function public.tocar_atualizado_em();

drop trigger if exists trg_pauta_upd on public.pauta;
create trigger trg_pauta_upd before update on public.pauta
  for each row execute function public.tocar_atualizado_em();

drop trigger if exists trg_automacoes_upd on public.automacoes;
create trigger trg_automacoes_upd before update on public.automacoes
  for each row execute function public.tocar_atualizado_em();

-- ============================================================
-- Row Level Security: cada usuário só vê e mexe no que é dele
-- ============================================================
alter table public.usuarios enable row level security;
alter table public.marcas enable row level security;
alter table public.posts enable row level security;
alter table public.midias enable row level security;
alter table public.pauta enable row level security;
alter table public.automacoes enable row level security;
alter table public.configuracoes enable row level security;
alter table public.assinaturas enable row level security;

create policy "usuario vê o próprio perfil" on public.usuarios
  for select using (auth.uid() = id);
create policy "usuario edita o próprio perfil" on public.usuarios
  for update using (auth.uid() = id);

create policy "marca do próprio usuário" on public.marcas
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "posts do próprio usuário" on public.posts
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "mídias dos próprios posts" on public.midias
  for all using (
    exists (select 1 from public.posts p where p.id = midias.post_id and p.usuario_id = auth.uid())
  ) with check (
    exists (select 1 from public.posts p where p.id = midias.post_id and p.usuario_id = auth.uid())
  );

create policy "pauta do próprio usuário" on public.pauta
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "automações do próprio usuário" on public.automacoes
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "configuração do próprio usuário" on public.configuracoes
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "assinatura do próprio usuário (leitura)" on public.assinaturas
  for select using (auth.uid() = usuario_id);
-- assinaturas só mudam pelo backend (service_role), nunca direto do navegador

-- ============================================================
-- Tabela de ping (conferência de conexão do estúdio)
-- ============================================================
create table if not exists public._estudio_ping (
  id int primary key default 1,
  em timestamptz not null default now()
);
insert into public._estudio_ping (id) values (1) on conflict (id) do nothing;

-- ============================================================
-- Migração 002 · Eventos, conexão Zernio e sessões
-- (também disponível em supabase/migracao-002-eventos-auth.sql)
-- ============================================================
create table if not exists public.eventos (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  tipo text not null,
  detalhes jsonb not null default '{}',
  criado_em timestamptz not null default now()
);
create index if not exists idx_eventos_usuario on public.eventos(usuario_id, criado_em desc);
create index if not exists idx_eventos_tipo on public.eventos(usuario_id, tipo);

create table if not exists public.conexao_zernio (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  chave_mascarada text,
  profile_id text,
  contas jsonb not null default '[]',
  atualizado_em timestamptz not null default now()
);

create table if not exists public.sessoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  criada_em timestamptz not null default now(),
  ultimo_acesso timestamptz not null default now(),
  agente text
);
create index if not exists idx_sessoes_usuario on public.sessoes(usuario_id);

alter table public.eventos enable row level security;
alter table public.conexao_zernio enable row level security;
alter table public.sessoes enable row level security;

create policy "eventos do próprio usuário" on public.eventos
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "conexão zernio do próprio usuário" on public.conexao_zernio
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

create policy "sessões do próprio usuário" on public.sessoes
  for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

alter table public._estudio_ping enable row level security;
drop policy if exists "ping leitura pública" on public._estudio_ping;
create policy "ping leitura pública" on public._estudio_ping
  for select using (true);

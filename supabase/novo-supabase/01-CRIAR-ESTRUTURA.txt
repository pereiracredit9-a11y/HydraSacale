-- HYDRA SCALE: instalar a estrutura em um SUPABASE NOVO.
-- Destino esperado: eanjhddndyumninadcbt. Confira o projeto antes de executar.
-- NÃO copia registros, logins, senhas, objetos do Storage ou configurações do painel.
-- Base: migrações locais até 025; não é um dump do banco em produção.
-- Não executa crons. Não altere as credenciais do site antes da cópia e conferência.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $preflight$
BEGIN
 IF to_regclass('auth.users') IS NULL THEN RAISE EXCEPTION 'Execute somente em um projeto Supabase.'; END IF;
 IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=ANY(ARRAY['usuarios','marcas','posts','midias','pauta','automacoes','configuracoes','assinaturas','_estudio_ping','eventos','conexao_zernio','sessoes','instagram_oauth_states','instagram_connections','estudio_integracoes','estudio_contextos','estudio_push_identity','estudio_alerta_entregas','estudio_bio_paginas','estudio_bio_leads','estudio_bio_eventos','estudio_pagamento_integracoes','estudio_pagamento_pedidos','estudio_pagamento_eventos','estudio_telegram_bots','estudio_telegram_leads','estudio_telegram_pedidos','estudio_telegram_fluxos','estudio_telegram_codigos','estudio_telegram_biblioteca','estudio_bio_mimos','estudio_extensao_chaves','estudio_extensao_dispositivos','estudio_admin_controle','estudio_admin_config','estudio_admin_avisos','estudio_admin_seguranca','estudio_admin_trafego','estudio_email_pool','estudio_maturador_zernio','estudio_bio_rascunhos','estudio_bio_regioes','estudio_plataforma_config','estudio_venda_push_config','estudio_venda_push_dispositivos','estudio_venda_push_eventos','estudio_venda_push_entregas','estudio_hydra_movimentos','estudio_hydra_recargas','estudio_hydra_pedidos','estudio_hydra_config','estudio_orion_chaves']::text[])) THEN
  RAISE EXCEPTION 'Já existe estrutura Hydra neste projeto. Instalação interrompida sem alterar dados. Use um destino vazio; não apague tabelas para continuar.';
 END IF;
END;
$preflight$;

-- ===== schema.sql =====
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

-- ===== migracao-003-instagram-oauth.sql =====
-- OAuth Instagram: aplique no projeto de dados do Estúdio (jholpqvnsobwghsbhwrt).
-- Nenhuma tabela de tokens ou states é legível pelo navegador.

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

-- ===== migracao-004-integracoes.sql =====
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

-- ===== migracao-005-alertas.sql =====
-- Fila de push reservada atomicamente. Somente o servidor pode ler payloads cifrados.
create table if not exists public.estudio_alerta_entregas (
  id text primary key,
  escopo text not null,
  integracao_id uuid not null references public.estudio_integracoes(id) on delete cascade,
  payload_ciphertext text not null,
  estado text not null default 'pendente' check (estado in ('pendente','enviando','concluida')),
  tentativas integer not null default 0,
  proxima_em timestamptz not null default now(),
  reservado_ate timestamptz,
  reserva uuid,
  resultado text,
  criado_em timestamptz not null default now()
);
create index if not exists estudio_alertas_fila on public.estudio_alerta_entregas (escopo, estado, proxima_em);
alter table public.estudio_alerta_entregas enable row level security;
revoke all on public.estudio_alerta_entregas from anon, authenticated;
grant all on public.estudio_alerta_entregas to service_role;

create or replace function public.estudio_reservar_alertas(p_escopo text)
returns setof public.estudio_alerta_entregas language sql security invoker set search_path = public as $$
  with elegiveis as (
    select id from public.estudio_alerta_entregas
    where escopo = p_escopo and tentativas < 7 and criado_em > now() - interval '3 days'
      and (estado = 'pendente' and proxima_em <= now()
        or estado = 'enviando' and reservado_ate < now())
    order by criado_em for update skip locked limit 20
  )
  update public.estudio_alerta_entregas e
  set estado = 'enviando', reservado_ate = now() + interval '3 minutes', reserva = gen_random_uuid()
  from elegiveis where e.id = elegiveis.id returning e.*;
$$;
revoke all on function public.estudio_reservar_alertas(text) from public, anon, authenticated;
grant execute on function public.estudio_reservar_alertas(text) to service_role;
notify pgrst, 'reload schema';

-- ===== migracao-006-bio-priv.sql =====
create table if not exists public.estudio_bio_paginas (
  id uuid primary key,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  integracao_id uuid references public.estudio_integracoes(id) on delete cascade,
  conta_id text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  config jsonb not null,
  ativa boolean not null default false,
  atualizado_em timestamptz not null default now()
);
alter table public.estudio_bio_paginas enable row level security;
revoke all on public.estudio_bio_paginas from anon, authenticated;
grant all on public.estudio_bio_paginas to service_role;
notify pgrst, 'reload schema';

-- ===== migracao-007-bio-clientes.sql =====
create table if not exists public.estudio_bio_leads (
  id uuid primary key,
  pagina_id uuid not null references public.estudio_bio_paginas(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  visitante uuid not null,
  nome text not null,
  canal text not null check (canal in ('whatsapp','telegram')),
  contato text not null,
  status text not null default 'lead' check (status in ('lead','a_entregar','entregue','qualificado')),
  consentimento_em timestamptz not null,
  criado_em timestamptz not null default now(),
  unique(pagina_id,visitante)
);
create table if not exists public.estudio_bio_eventos (
  id uuid primary key,
  pagina_id uuid not null references public.estudio_bio_paginas(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  visitante uuid not null,
  tipo text not null check (tipo in ('visita','clique','arraste','rolagem','foto-perfil','checkout','oferta-saida')),
  alvo text not null,
  tela text not null check (tela in ('mobile','desktop')),
  x double precision not null default 0 check (x between 0 and 100),
  y double precision not null default 0 check (y between 0 and 100),
  x2 double precision not null default 0 check (x2 between 0 and 100),
  y2 double precision not null default 0 check (y2 between 0 and 100),
  profundidade double precision not null default 0 check (profundidade between 0 and 100),
  criado_em timestamptz not null default now()
);
create index if not exists estudio_bio_leads_pagina on public.estudio_bio_leads(usuario_id,pagina_id,criado_em desc);
create index if not exists estudio_bio_eventos_pagina on public.estudio_bio_eventos(usuario_id,pagina_id,criado_em desc);
alter table public.estudio_bio_leads enable row level security;
alter table public.estudio_bio_eventos enable row level security;
revoke all on public.estudio_bio_leads,public.estudio_bio_eventos from anon,authenticated;
grant all on public.estudio_bio_leads,public.estudio_bio_eventos to service_role;
notify pgrst,'reload schema';

-- ===== migracao-008-pagamentos.sql =====
-- Chaves cifradas, cobranças e eventos: acesso exclusivamente pelo servidor.
create table if not exists public.estudio_pagamento_integracoes (
 id uuid primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 ambiente text not null check (ambiente in ('producao','sandbox')),
 nome text not null,
 mascara text not null,
 token_ciphertext text not null,
 ativa boolean not null default true,
 verificada_em timestamptz,
 criado_em timestamptz not null default now(),
 atualizado_em timestamptz not null default now(),
 unique(usuario_id,ambiente)
);
create table if not exists public.estudio_pagamento_pedidos (
 id uuid primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 integracao_id uuid not null references public.estudio_pagamento_integracoes(id) on delete cascade,
 pagina_id uuid references public.estudio_bio_paginas(id) on delete set null,
 request_id uuid,
 visitante uuid,
 plano_id text,
 titulo text not null,
 centavos integer not null check (centavos between 100 and 10000000),
 original_centavos integer,
 desconto boolean not null default false,
 ambiente text not null check (ambiente in ('producao','sandbox')),
 status text not null check(status in ('creating','waiting','paid','error')),
 transaction_id text,
 codigo text,
 acesso_hash text not null,
 criado_em timestamptz not null default now(),
 atualizado_em timestamptz not null default now(),
 pago_em timestamptz,
 unique(pagina_id,request_id),
 unique(integracao_id,transaction_id)
);
create table if not exists public.estudio_pagamento_eventos (
 id uuid primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 integracao_id uuid not null references public.estudio_pagamento_integracoes(id) on delete cascade,
 ambiente text not null,
 origem text not null,
 tipo text not null,
 nome text not null,
 referencia text not null default '',
 resposta integer not null,
 verificacao text not null,
 duracao_ms integer not null default 0,
 criado_em timestamptz not null default now()
);
create index if not exists estudio_pagamento_eventos_owner on public.estudio_pagamento_eventos(usuario_id,criado_em desc);
create index if not exists estudio_pagamento_pedidos_owner on public.estudio_pagamento_pedidos(usuario_id,criado_em desc);
create index if not exists estudio_pagamento_pedidos_pending on public.estudio_pagamento_pedidos(integracao_id,status);
alter table public.estudio_pagamento_integracoes enable row level security;
alter table public.estudio_pagamento_pedidos enable row level security;
alter table public.estudio_pagamento_eventos enable row level security;
revoke all on public.estudio_pagamento_integracoes,public.estudio_pagamento_pedidos,public.estudio_pagamento_eventos from anon,authenticated;
grant all on public.estudio_pagamento_integracoes,public.estudio_pagamento_pedidos,public.estudio_pagamento_eventos to service_role;
notify pgrst,'reload schema';

-- ===== migracao-009-revolut.sql =====
-- Evolução aditiva: preserva integrações, cobranças e permissões da migração 008.
alter table public.estudio_pagamento_integracoes add column if not exists provedor text not null default 'nxgate';
alter table public.estudio_pagamento_integracoes drop constraint if exists estudio_pagamento_integracoes_usuario_id_ambiente_key;
create unique index if not exists estudio_pagamento_integracoes_provider_env on public.estudio_pagamento_integracoes(usuario_id,provedor,ambiente);
alter table public.estudio_pagamento_pedidos add column if not exists moeda text not null default 'BRL';
alter table public.estudio_pagamento_pedidos add column if not exists checkout_url text;
alter table public.estudio_pagamento_pedidos add column if not exists provider_state text;
-- Reserva atômica também para links criados no painel (sem página Bio Priv).
create unique index if not exists estudio_pagamento_pedidos_owner_request on public.estudio_pagamento_pedidos(usuario_id,request_id) where pagina_id is null and request_id is not null;
create index if not exists estudio_pagamento_eventos_integracao on public.estudio_pagamento_eventos(integracao_id,criado_em desc);
notify pgrst,'reload schema';

-- ===== migracao-010-telegram.sql =====
-- Bots de Telegram: funil, leads e cobranças Pix. Acesso exclusivo do servidor (service_role).
create table if not exists public.estudio_telegram_bots (
 id uuid primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 nome text not null,
 username text not null default '',
 token_ciphertext text not null,
 segredo text not null,
 codigo_admin text not null,
 admin_chat_id text,
 vip_chat_id text,
 ativo boolean not null default false,
 fluxo jsonb not null default '{"etapas":[]}'::jsonb,
 criado_em timestamptz not null default now(),
 atualizado_em timestamptz not null default now()
);
create table if not exists public.estudio_telegram_leads (
 id uuid primary key,
 bot_id uuid not null references public.estudio_telegram_bots(id) on delete cascade,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 chat_id text not null,
 nome text not null default '',
 username text not null default '',
 estado jsonb not null default '{}'::jsonb,
 proximo_em timestamptz,
 criado_em timestamptz not null default now(),
 atualizado_em timestamptz not null default now(),
 unique(bot_id,chat_id)
);
create table if not exists public.estudio_telegram_pedidos (
 id uuid primary key,
 bot_id uuid not null references public.estudio_telegram_bots(id) on delete cascade,
 lead_id uuid not null references public.estudio_telegram_leads(id) on delete cascade,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 integracao_id uuid,
 ambiente text not null default 'producao',
 etapa integer not null,
 centavos integer not null check (centavos between 100 and 10000000),
 transaction_id text,
 codigo text,
 status text not null default 'waiting' check (status in ('waiting','paid')),
 criado_em timestamptz not null default now(),
 pago_em timestamptz,
 unique(bot_id,transaction_id)
);
create index if not exists estudio_telegram_leads_proximo on public.estudio_telegram_leads(proximo_em) where proximo_em is not null;
create index if not exists estudio_telegram_leads_bot on public.estudio_telegram_leads(bot_id,atualizado_em desc);
create index if not exists estudio_telegram_pedidos_bot on public.estudio_telegram_pedidos(bot_id,criado_em desc);
alter table public.estudio_telegram_bots enable row level security;
alter table public.estudio_telegram_leads enable row level security;
alter table public.estudio_telegram_pedidos enable row level security;
revoke all on public.estudio_telegram_bots,public.estudio_telegram_leads,public.estudio_telegram_pedidos from anon,authenticated;
grant all on public.estudio_telegram_bots,public.estudio_telegram_leads,public.estudio_telegram_pedidos to service_role;
notify pgrst,'reload schema';

-- ===== migracao-011-telegram-fluxos.sql =====
-- Fluxos de Telegram: o funil passa a ser um cadastro próprio, reutilizável por vários bots.
create table if not exists public.estudio_telegram_fluxos (
 id uuid primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 nome text not null,
 config jsonb not null default '{}'::jsonb,
 criado_em timestamptz not null default now(),
 atualizado_em timestamptz not null default now()
);
create index if not exists estudio_telegram_fluxos_usuario on public.estudio_telegram_fluxos(usuario_id, criado_em);
alter table public.estudio_telegram_bots add column if not exists fluxo_id uuid references public.estudio_telegram_fluxos(id) on delete set null;
alter table public.estudio_telegram_fluxos enable row level security;
revoke all on public.estudio_telegram_fluxos from anon,authenticated;
grant all on public.estudio_telegram_fluxos to service_role;
notify pgrst,'reload schema';

-- ===== migracao-012-telegram-codigos.sql =====
-- C?digos de exporta??o de fluxos de Telegram (FOX-XXXXXXXXXX): qualquer conta importa o fluxo colando o c?digo.
create table if not exists public.estudio_telegram_codigos (
 codigo text primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 nome text not null,
 config jsonb not null,
 usos integer not null default 0,
 criado_em timestamptz not null default now()
);
create index if not exists estudio_telegram_codigos_usuario on public.estudio_telegram_codigos(usuario_id, criado_em desc);
alter table public.estudio_telegram_codigos enable row level security;
revoke all on public.estudio_telegram_codigos from anon,authenticated;
grant all on public.estudio_telegram_codigos to service_role;
notify pgrst,'reload schema';

-- Biblioteca de fluxos da plataforma: fluxos publicados por administradores, que qualquer conta pode usar.
create table if not exists public.estudio_telegram_biblioteca (
 id uuid primary key,
 nome text not null,
 descricao text not null default '',
 config jsonb not null,
 autor_id uuid references auth.users(id) on delete set null,
 usos integer not null default 0,
 publicado_em timestamptz not null default now()
);
alter table public.estudio_telegram_biblioteca enable row level security;
revoke all on public.estudio_telegram_biblioteca from anon,authenticated;
grant all on public.estudio_telegram_biblioteca to service_role;
notify pgrst,'reload schema';

-- ===== migracao-013-telegram-grupos.sql =====
-- Grupos vinculados ao bot (Bot Telegram > Grupos): lista de grupos/canais onde o bot ? administrador, para copiar m?dias entre eles.
alter table public.estudio_telegram_bots add column if not exists grupos jsonb not null default '[]'::jsonb;
notify pgrst,'reload schema';

-- ===== migracao-014-bio-mimos.sql =====
create table if not exists public.estudio_bio_mimos (
  id uuid primary key,
  pagina_id uuid not null references public.estudio_bio_paginas(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  pedido_id uuid references public.estudio_pagamento_pedidos(id) on delete set null,
  centavos integer not null check (centavos between 100 and 10000000),
  mensagem text not null default '',
  audio text,
  audio_tipo text,
  estatico boolean not null default false,
  status text not null default 'novo' check (status in ('novo','lido')),
  criado_em timestamptz not null default now()
);
create index if not exists estudio_bio_mimos_pagina on public.estudio_bio_mimos(usuario_id,pagina_id,criado_em desc);
alter table public.estudio_bio_mimos enable row level security;
revoke all on public.estudio_bio_mimos from anon, authenticated;
grant all on public.estudio_bio_mimos to service_role;
notify pgrst, 'reload schema';

-- ===== migracao-014-extensao-licenca.sql =====
-- Licença da extensão Seu Estúdio Companion: uma chave pessoal por conta, ativada em poucos computadores.
-- Só o servidor (service_role) acessa estas tabelas.
create table if not exists public.estudio_extensao_chaves (
 id uuid primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 email text not null default '',
 chave text not null unique,
 max_dispositivos integer not null default 2 check (max_dispositivos between 1 and 20),
 criada_em timestamptz not null default now(),
 revogada_em timestamptz
);
create index if not exists estudio_extensao_chaves_usuario on public.estudio_extensao_chaves(usuario_id, criada_em desc);
create table if not exists public.estudio_extensao_dispositivos (
 id uuid primary key,
 chave_id uuid not null references public.estudio_extensao_chaves(id) on delete cascade,
 device_id text not null,
 nome text not null default 'Chrome',
 versao text not null default '',
 ativado_em timestamptz not null default now(),
 ultimo_uso timestamptz not null default now(),
 unique (chave_id, device_id)
);
alter table public.estudio_extensao_chaves enable row level security;
alter table public.estudio_extensao_dispositivos enable row level security;
revoke all on public.estudio_extensao_chaves from anon,authenticated;
revoke all on public.estudio_extensao_dispositivos from anon,authenticated;
grant all on public.estudio_extensao_chaves to service_role;
grant all on public.estudio_extensao_dispositivos to service_role;
notify pgrst,'reload schema';

-- ===== migracao-015-admin.sql =====
-- Painel de administração do Seu Estúdio: aprovação de contas, bloqueios, limites, avisos gerais e registro de segurança.
-- Rode no Supabase Studio → SQL Editor → New query → Run. Só o servidor (service_role) acessa estas tabelas.
create table if not exists public.estudio_admin_controle (
 usuario_id uuid primary key references auth.users(id) on delete cascade,
 email text not null default '',
 status text not null default 'aprovado' check (status in ('aprovado','pendente','bloqueado','banido')),
 motivo text not null default '',
 limite_min integer not null default 0 check (limite_min between 0 and 6000),
 ultimo_acesso timestamptz,
 ultimo_ip text,
 acesso_ate timestamptz,
 nota text not null default '',
 etiquetas jsonb not null default '[]'::jsonb,
 termos_em timestamptz,
 atualizado_em timestamptz not null default now()
);
create table if not exists public.estudio_admin_config (
 chave text primary key,
 valor jsonb not null default 'null'::jsonb
);
create table if not exists public.estudio_admin_avisos (
 id uuid primary key,
 titulo text not null,
 texto text not null,
 tipo text not null default 'info' check (tipo in ('info','alerta','critico')),
 ativo boolean not null default true,
 criado_em timestamptz not null default now(),
 expira_em timestamptz
);
create table if not exists public.estudio_admin_seguranca (
 id bigint generated always as identity primary key,
 tipo text not null,
 ip text not null default '?',
 usuario_id uuid,
 detalhe jsonb not null default '{}'::jsonb,
 criado_em timestamptz not null default now()
);
create table if not exists public.estudio_admin_trafego (
 id bigint generated always as identity primary key,
 minuto timestamptz not null,
 instancia text not null default '',
 requisicoes integer not null default 0,
 erros integer not null default 0,
 lentos integer not null default 0,
 latencia_total_ms bigint not null default 0
);
create index if not exists estudio_admin_trafego_minuto on public.estudio_admin_trafego(minuto desc);
alter table public.estudio_admin_controle add column if not exists ultimo_acesso timestamptz;
alter table public.estudio_admin_controle add column if not exists ultimo_ip text;
alter table public.estudio_admin_controle add column if not exists acesso_ate timestamptz;
alter table public.estudio_admin_controle add column if not exists nota text not null default '';
alter table public.estudio_admin_controle add column if not exists etiquetas jsonb not null default '[]'::jsonb;
alter table public.estudio_admin_controle add column if not exists termos_em timestamptz;
create index if not exists estudio_admin_seguranca_data on public.estudio_admin_seguranca(criado_em desc);
alter table public.estudio_admin_controle enable row level security;
alter table public.estudio_admin_config enable row level security;
alter table public.estudio_admin_avisos enable row level security;
alter table public.estudio_admin_seguranca enable row level security;
alter table public.estudio_admin_trafego enable row level security;
revoke all on public.estudio_admin_controle, public.estudio_admin_config, public.estudio_admin_avisos, public.estudio_admin_seguranca, public.estudio_admin_trafego from anon, authenticated;
grant all on public.estudio_admin_controle, public.estudio_admin_config, public.estudio_admin_avisos, public.estudio_admin_seguranca, public.estudio_admin_trafego to service_role;
grant usage, select on all sequences in schema public to service_role;
-- Contas que já existiam antes desta migração continuam aprovadas (sem linha = aprovada).
-- Para exigir aprovação em novos cadastros, use o botão no painel (vem ligado por padrão).
notify pgrst,'reload schema';

-- ===== migracao-016-email-pool.sql =====
-- Credenciais acessíveis somente pelo servidor. Nenhuma senha é guardada em texto puro.
create table if not exists public.estudio_email_pool (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  segredo text not null,
  dono uuid references auth.users(id),
  retirado_em timestamptz,
  usos jsonb not null default '[]'::jsonb check (jsonb_typeof(usos)='array' and jsonb_array_length(usos)<=5),
  criado_em timestamptz not null default now()
);
alter table public.estudio_email_pool enable row level security;
revoke all on public.estudio_email_pool from anon, authenticated;
grant all on public.estudio_email_pool to service_role;
create index if not exists estudio_email_pool_dono on public.estudio_email_pool(dono);

create or replace function public.estudio_reservar_emails(p_owner uuid,p_quantidade integer)
returns setof public.estudio_email_pool language plpgsql security definer set search_path=public,pg_temp as $$
declare ids uuid[];
begin
  if p_owner is null or p_quantidade is null or p_quantidade<1 or p_quantidade>10 then
    raise exception 'Escolha de 1 a 10 e-mails por retirada.';
  end if;
  select array_agg(id) into ids from (
    select id from public.estudio_email_pool where dono is null order by criado_em,id
    limit p_quantidade for update skip locked
  ) as candidatos;
  if coalesce(cardinality(ids),0)<>p_quantidade then
    raise exception 'Não há e-mails suficientes disponíveis para esta retirada.';
  end if;
  return query update public.estudio_email_pool set dono=p_owner,retirado_em=now()
    where id=any(ids) and dono is null returning *;
end $$;

create or replace function public.estudio_confirmar_email_uso(p_owner uuid,p_email text,p_username text,p_registro text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare item public.estudio_email_pool;
begin
  if p_owner is null or length(p_registro)>100 or p_username !~ '^[a-z0-9._]{1,30}$' then raise exception 'Cadastro inválido.'; end if;
  select * into item from public.estudio_email_pool where email=lower(trim(p_email)) and dono=p_owner for update;
  if not found then return jsonb_build_object('pool',false); end if;
  if exists(select 1 from jsonb_array_elements(item.usos) u where u->>'registro'=p_registro or u->>'username'=p_username) then
    return jsonb_build_object('pool',true,'criadas',jsonb_array_length(item.usos));
  end if;
  if jsonb_array_length(item.usos)>=5 then raise exception 'Este e-mail já tem 5 contas confirmadas.'; end if;
  update public.estudio_email_pool set usos=usos||jsonb_build_array(jsonb_build_object('username',p_username,'registro',p_registro,'criadoEm',now())) where id=item.id;
  return jsonb_build_object('pool',true,'criadas',jsonb_array_length(item.usos)+1);
end $$;
revoke all on function public.estudio_reservar_emails(uuid,integer) from public,anon,authenticated;
revoke all on function public.estudio_confirmar_email_uso(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.estudio_reservar_emails(uuid,integer) to service_role;
grant execute on function public.estudio_confirmar_email_uso(uuid,text,text,text) to service_role;
notify pgrst,'reload schema';

-- ===== migracao-017-maturador-zernio.sql =====
-- Two reserved Instagram identities per Zernio login; server access only.
create table if not exists public.estudio_maturador_zernio (
  email text primary key,
  usuario_id uuid not null references auth.users(id),
  integracao_id uuid not null unique,
  usuarios text[] not null check(cardinality(usuarios) between 1 and 2),
  criado_em timestamptz not null default now()
);
alter table public.estudio_maturador_zernio enable row level security;
revoke all on public.estudio_maturador_zernio from anon,authenticated;
grant all on public.estudio_maturador_zernio to service_role;
create or replace function public.estudio_reservar_zernio(p_owner uuid,p_email text,p_id uuid,p_usuarios text[])
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare item public.estudio_maturador_zernio; merged text[];
begin
  if p_owner is null or p_id is null or p_email is null or length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or p_email<>lower(p_email) or coalesce(cardinality(p_usuarios),0) not between 1 and 2
    or exists(select 1 from unnest(p_usuarios) u where u is null or u !~ '^[a-z0-9._]{1,30}$') then raise exception 'Dupla Zernio inválida.'; end if;
  perform pg_advisory_xact_lock(hashtextextended('mat-zernio/'||p_email,0));
  select * into item from public.estudio_maturador_zernio where email=p_email for update;
  if found and item.usuario_id<>p_owner then raise exception 'Este e-mail Zernio pertence a outro usuário.'; end if;
  select array_agg(distinct u) into merged from unnest(coalesce(item.usuarios,'{}')||p_usuarios) u;
  if cardinality(merged)>2 then raise exception 'Esta conta Zernio já tem duas vagas reservadas. Use outro e-mail para a nova dupla.'; end if;
  insert into public.estudio_maturador_zernio(email,usuario_id,integracao_id,usuarios) values(p_email,p_owner,p_id,merged)
    on conflict(email) do update set usuarios=excluded.usuarios;
  return jsonb_build_object('id',p_id);
end $$;
revoke all on function public.estudio_reservar_zernio(uuid,text,uuid,text[]) from public,anon,authenticated;
grant execute on function public.estudio_reservar_zernio(uuid,text,uuid,text[]) to service_role;
notify pgrst,'reload schema';

-- ===== migracao-018-admin-tester.sql =====
-- Pedido de testador da API oficial do Instagram: o @ de cada pessoa e o estado da liberação.
alter table public.estudio_admin_controle add column if not exists instagram text not null default '';
alter table public.estudio_admin_controle add column if not exists tester text not null default 'nenhum' check (tester in ('nenhum','pedido','liberado'));
alter table public.estudio_admin_controle add column if not exists tester_em timestamptz;
notify pgrst, 'reload schema';

-- ===== migracao-019-bio-rascunhos.sql =====
-- Rascunhos da Hydra Priv guardados por pessoa, sem depender de conta conectada.
create table if not exists public.estudio_bio_rascunhos (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);
alter table public.estudio_bio_rascunhos enable row level security;
revoke all on public.estudio_bio_rascunhos from anon, authenticated;
grant all on public.estudio_bio_rascunhos to service_role;
notify pgrst, 'reload schema';

-- ===== migracao-020-bio-regioes.sql =====
create table if not exists public.estudio_bio_regioes (
  usuario_id uuid not null references auth.users(id) on delete cascade,
  pagina_id uuid not null references public.estudio_bio_paginas(id) on delete cascade,
  visitante uuid not null,
  dia date not null,
  pais text not null,
  regiao text not null default '',
  cidade text not null default '',
  latitude double precision check(latitude between -90 and 90),
  longitude double precision check(longitude between -180 and 180),
  criado_em timestamptz not null default now(),
  primary key(pagina_id,visitante,dia)
);
create index if not exists estudio_bio_regioes_periodo on public.estudio_bio_regioes(usuario_id,criado_em);
alter table public.estudio_bio_regioes enable row level security;
revoke all on public.estudio_bio_regioes from anon,authenticated;
grant all on public.estudio_bio_regioes to service_role;
notify pgrst,'reload schema';

-- ===== migracao-020-email-pool-excluir.sql =====
-- 020: exclusão definitiva de e-mails do pool.
-- Um e-mail excluído continua com o dono (dono não nulo), por isso reservar() nunca o entrega de novo,
-- e devolver()/credenciais()/verificar() o ignoram. Aditiva: não altera dados existentes.
alter table public.estudio_email_pool add column if not exists descartado_em timestamptz;

-- ===== migracao-020-machine-studio.sql =====
-- Migração 020 — Machine Studio (workflows de vídeo IA via fal.ai)
-- Aplicar no SQL Editor do Supabase (mesmo projeto do login).
-- Guarda a configuração da plataforma: chave do fal (cifrada pelo servidor) e os modelos de cada workflow.
-- Tabela genérica de config da plataforma, indexada por `chave` (ex.: 'machine-studio').

create table if not exists public.estudio_plataforma_config (
  chave         text primary key,
  valor         jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);

-- Sem políticas de RLS: a tabela é acessada apenas pelo servidor com a service_role
-- (que ignora RLS). Com RLS ativo e nenhuma policy, o anon/usuário comum não lê nem escreve.
alter table public.estudio_plataforma_config enable row level security;

comment on table public.estudio_plataforma_config is
  'Configuração da plataforma (somente servidor). Ex.: machine-studio = { fal_key_cipher, modelos, atualizado_por }.';

-- ===== migracao-021-vendas-push.sql =====
-- Push de vendas pertence ao usuário, sem depender de Instagram/Zernio.
create table if not exists public.estudio_venda_push_config (
 usuario_id uuid primary key references auth.users(id) on delete cascade,
 ativo boolean not null default false, resumo boolean not null default true,
 instagram text not null default '', modelos jsonb not null default '[]',
 modelos_resumo jsonb not null default '[]', sequencia bigint not null default 0,
 atualizado_em timestamptz not null default now(), ultima_recuperacao timestamptz
);
alter table public.estudio_venda_push_config add column if not exists ultima_recuperacao timestamptz;
create table if not exists public.estudio_venda_push_dispositivos (
 id text primary key, usuario_id uuid not null references auth.users(id) on delete cascade,
 subscription_ciphertext text not null, atualizado_em timestamptz not null default now()
);
create index if not exists venda_push_aparelhos_owner on public.estudio_venda_push_dispositivos(usuario_id);
create table if not exists public.estudio_venda_push_eventos (
 id text primary key, usuario_id uuid not null references auth.users(id) on delete cascade,
 indice integer not null check(indice between 0 and 4)
);
create table if not exists public.estudio_venda_push_entregas (
 id text primary key, usuario_id uuid not null references auth.users(id) on delete cascade,
 dispositivo_id text not null, tipo text not null check(tipo in ('venda','resumo','teste')),
 payload_ciphertext text not null, estado text not null default 'pendente', prioridade integer not null default 10,
 tentativas integer not null default 0, proxima_em timestamptz not null default now(),
 reserva uuid, reservado_ate timestamptz, resultado text,
 criado_em timestamptz not null default now()
);
alter table public.estudio_venda_push_entregas add column if not exists prioridade integer not null default 10;
create index if not exists venda_push_fila on public.estudio_venda_push_entregas(estado,proxima_em,usuario_id);
alter table public.estudio_venda_push_config enable row level security;
alter table public.estudio_venda_push_dispositivos enable row level security;
alter table public.estudio_venda_push_eventos enable row level security;
alter table public.estudio_venda_push_entregas enable row level security;
revoke all on public.estudio_venda_push_config,public.estudio_venda_push_dispositivos,public.estudio_venda_push_eventos,public.estudio_venda_push_entregas from anon,authenticated;
grant all on public.estudio_venda_push_config,public.estudio_venda_push_dispositivos,public.estudio_venda_push_eventos,public.estudio_venda_push_entregas to service_role;

create or replace function public.estudio_venda_push_indice(p_owner uuid,p_evento text)
returns integer language plpgsql security invoker set search_path=public as $$
declare n bigint; i integer;
begin
 insert into estudio_venda_push_config(usuario_id) values(p_owner) on conflict do nothing;
 select sequencia into n from estudio_venda_push_config where usuario_id=p_owner for update;
 select indice into i from estudio_venda_push_eventos where id=p_evento and usuario_id=p_owner;
 if i is not null then return i; end if;
 i := mod(n,5)::integer;
 insert into estudio_venda_push_eventos(id,usuario_id,indice) values(p_evento,p_owner,i);
 update estudio_venda_push_config set sequencia=sequencia+1 where usuario_id=p_owner;
 return i;
end $$;

create or replace function public.estudio_reservar_venda_push(p_owner uuid default null)
returns setof public.estudio_venda_push_entregas language sql security invoker set search_path=public as $$
 with elegiveis as (
  select d.id from estudio_venda_push_entregas d
  join estudio_venda_push_config c on c.usuario_id=d.usuario_id
  where (p_owner is null or d.usuario_id=p_owner)
   and (d.tipo='teste' or (c.ativo and (d.tipo<>'resumo' or c.resumo)))
   and d.proxima_em<=now()
   and (d.estado='pendente' or (d.estado='enviando' and d.reservado_ate<now()))
  order by d.prioridade,d.criado_em,d.id limit 10 for update of d skip locked
 ) update estudio_venda_push_entregas d
 set estado='enviando',reserva=gen_random_uuid(),reservado_ate=now()+interval '2 minutes'
 from elegiveis e where d.id=e.id returning d.*;
$$;
revoke all on function public.estudio_venda_push_indice(uuid,text),public.estudio_reservar_venda_push(uuid) from public,anon,authenticated;
grant execute on function public.estudio_venda_push_indice(uuid,text),public.estudio_reservar_venda_push(uuid) to service_role;

-- ===== migracao-023-hydrasms-saldo.sql =====
-- Saldo pré-pago do Hydra SMS. Acesso somente pelo servidor (service_role). Pode rodar mais de uma vez.
create table if not exists public.estudio_hydra_movimentos (
 origem text primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 centavos integer not null check (centavos <> 0),
 criado_em timestamptz not null default now()
);
create index if not exists estudio_hydra_movimentos_usuario on public.estudio_hydra_movimentos(usuario_id);
create table if not exists public.estudio_hydra_recargas (
 id uuid primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 centavos integer not null check (centavos between 150 and 100000),
 status text not null,
 integracao_id uuid not null,
 transaction_id text,
 codigo text,
 criado_em timestamptz not null default now()
);
create index if not exists estudio_hydra_recargas_usuario on public.estudio_hydra_recargas(usuario_id,status);
create table if not exists public.estudio_hydra_pedidos (
 id uuid primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 tipo text not null check (tipo in ('sms','email')),
 uso text not null check (uso in ('cadastro','aba')),
 fornecedor_id text unique,
 status text not null,
 preco integer not null default 0,
 custo integer not null default 0,
 dados jsonb not null default '{}'::jsonb,
 estornado boolean not null default false,
 criado_em timestamptz not null default now()
);
create index if not exists estudio_hydra_pedidos_usuario on public.estudio_hydra_pedidos(usuario_id,criado_em desc);
create table if not exists public.estudio_hydra_config (
 id smallint primary key check (id = 1),
 usuario_id uuid not null references auth.users(id) on delete cascade,
 integracao_id uuid not null
);

alter table public.estudio_hydra_movimentos enable row level security;
alter table public.estudio_hydra_recargas enable row level security;
alter table public.estudio_hydra_pedidos enable row level security;
alter table public.estudio_hydra_config enable row level security;
revoke all on public.estudio_hydra_movimentos, public.estudio_hydra_recargas, public.estudio_hydra_pedidos, public.estudio_hydra_config from anon, authenticated;
grant all on public.estudio_hydra_movimentos, public.estudio_hydra_recargas, public.estudio_hydra_pedidos, public.estudio_hydra_config to service_role;

create or replace function public.estudio_hydra_saldo(p_usuario uuid)
returns bigint language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce(sum(centavos),0)::bigint from public.estudio_hydra_movimentos where usuario_id=p_usuario;
$$;

create or replace function public.estudio_hydra_creditar(p_usuario uuid,p_centavos integer,p_origem text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare n integer;
begin
 if p_centavos is null or p_centavos<=0 then raise exception 'valor_invalido'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_usuario::text,23));
 insert into public.estudio_hydra_movimentos(origem,usuario_id,centavos) values(p_origem,p_usuario,p_centavos) on conflict (origem) do nothing;
 get diagnostics n = row_count;
 return n>0;
end $$;

create or replace function public.estudio_hydra_debitar(p_usuario uuid,p_centavos integer,p_origem text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if p_centavos is null or p_centavos<=0 then raise exception 'valor_invalido'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_usuario::text,23));
 if exists(select 1 from public.estudio_hydra_movimentos where origem=p_origem) then return false; end if;
 if public.estudio_hydra_saldo(p_usuario) < p_centavos then raise exception 'saldo_insuficiente'; end if;
 insert into public.estudio_hydra_movimentos(origem,usuario_id,centavos) values(p_origem,p_usuario,-p_centavos);
 return true;
end $$;

revoke all on function public.estudio_hydra_saldo(uuid), public.estudio_hydra_creditar(uuid,integer,text), public.estudio_hydra_debitar(uuid,integer,text) from public, anon, authenticated;
grant execute on function public.estudio_hydra_saldo(uuid), public.estudio_hydra_creditar(uuid,integer,text), public.estudio_hydra_debitar(uuid,integer,text) to service_role;

-- ===== migracao-025-orion.sql =====
-- Migração 025: chave da integração Orion (uma por usuário), criptografada pelo servidor.
-- Rodar no SQL Editor do Supabase. Não contém segredos.
create table if not exists public.estudio_orion_chaves (
  usuario_id uuid primary key,
  token_ciphertext text not null,
  conta text,
  criado_em timestamptz not null default now(),
  verificada_em timestamptz
);
alter table public.estudio_orion_chaves enable row level security;
-- Sem políticas: só o servidor (service role) lê e grava.
-- Buckets usados pelo aplicativo. Objetos existentes não são copiados.
-- NULL nos buckets grandes respeita o limite global de upload do novo projeto.
INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types) VALUES
 ('estudio-workspace','estudio-workspace',false,2097152,ARRAY['application/json']),
 ('bio-previas','bio-previas',true,52428800,ARRAY['image/jpeg','image/png','video/webm','video/mp4']),
 ('telegram-fluxos','telegram-fluxos',true,52428800,ARRAY['image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/ogg','audio/mpeg','audio/mp4','audio/aac']),
 ('videos-editados','videos-editados',false,52428800,ARRAY['video/mp4','video/quicktime','video/webm']),
 ('biblioteca-publicacoes','biblioteca-publicacoes',false,NULL,ARRAY['image/jpeg','image/png','video/mp4','video/quicktime']),
 ('estudio-oficial-midia','estudio-oficial-midia',false,NULL,NULL)
ON CONFLICT (id) DO NOTHING;


-- Privilégios explícitos também nas tabelas de configuração mais recentes.
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
REVOKE ALL ON public.estudio_plataforma_config,public.estudio_orion_chaves FROM anon,authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT 'Estrutura criada. Dados, Auth, Storage e troca de credenciais ainda pendentes.' AS resultado;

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

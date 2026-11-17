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

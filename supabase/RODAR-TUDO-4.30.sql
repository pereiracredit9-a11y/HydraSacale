-- Hydra Scale: tudo o que falta aplicar. Pode rodar mais de uma vez (só cria o que não existe).
-- Supabase do projeto jholpqvnsobwghsbhwrt: SQL Editor > New query > cole tudo > Run.

-- 1) Provedores de pagamento (SavagePay/Revolut)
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

-- 2) Mimos da Hydra Priv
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

-- 3) @ do Instagram e pedido de testador
-- Pedido de testador da API oficial do Instagram: o @ de cada pessoa e o estado da liberação.
alter table public.estudio_admin_controle add column if not exists instagram text not null default '';
alter table public.estudio_admin_controle add column if not exists tester text not null default 'nenhum' check (tester in ('nenhum','pedido','liberado'));
alter table public.estudio_admin_controle add column if not exists tester_em timestamptz;
notify pgrst, 'reload schema';

-- 4) Rascunhos da Hydra Priv por pessoa (as páginas não somem mais)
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

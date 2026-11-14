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

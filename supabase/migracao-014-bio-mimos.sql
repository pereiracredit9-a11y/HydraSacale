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

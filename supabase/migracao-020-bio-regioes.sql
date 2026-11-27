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

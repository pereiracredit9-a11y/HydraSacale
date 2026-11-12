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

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

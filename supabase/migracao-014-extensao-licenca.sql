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
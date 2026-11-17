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
-- Fluxos de Telegram: o funil passa a ser um cadastro próprio, reutilizável por vários bots.
create table if not exists public.estudio_telegram_fluxos (
 id uuid primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 nome text not null,
 config jsonb not null default '{}'::jsonb,
 criado_em timestamptz not null default now(),
 atualizado_em timestamptz not null default now()
);
create index if not exists estudio_telegram_fluxos_usuario on public.estudio_telegram_fluxos(usuario_id, criado_em);
alter table public.estudio_telegram_bots add column if not exists fluxo_id uuid references public.estudio_telegram_fluxos(id) on delete set null;
alter table public.estudio_telegram_fluxos enable row level security;
revoke all on public.estudio_telegram_fluxos from anon,authenticated;
grant all on public.estudio_telegram_fluxos to service_role;
notify pgrst,'reload schema';

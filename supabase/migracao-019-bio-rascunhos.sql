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

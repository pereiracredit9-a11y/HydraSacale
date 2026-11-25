-- Migração 020 — Machine Studio (workflows de vídeo IA via fal.ai)
-- Aplicar no SQL Editor do Supabase (mesmo projeto do login).
-- Guarda a configuração da plataforma: chave do fal (cifrada pelo servidor) e os modelos de cada workflow.
-- Tabela genérica de config da plataforma, indexada por `chave` (ex.: 'machine-studio').

create table if not exists public.estudio_plataforma_config (
  chave         text primary key,
  valor         jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);

-- Sem políticas de RLS: a tabela é acessada apenas pelo servidor com a service_role
-- (que ignora RLS). Com RLS ativo e nenhuma policy, o anon/usuário comum não lê nem escreve.
alter table public.estudio_plataforma_config enable row level security;

comment on table public.estudio_plataforma_config is
  'Configuração da plataforma (somente servidor). Ex.: machine-studio = { fal_key_cipher, modelos, atualizado_por }.';

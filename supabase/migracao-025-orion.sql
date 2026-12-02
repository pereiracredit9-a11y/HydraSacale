-- Migração 025: chave da integração Orion (uma por usuário), criptografada pelo servidor.
-- Rodar no SQL Editor do Supabase. Não contém segredos.
create table if not exists public.estudio_orion_chaves (
  usuario_id uuid primary key,
  token_ciphertext text not null,
  conta text,
  criado_em timestamptz not null default now(),
  verificada_em timestamptz
);
alter table public.estudio_orion_chaves enable row level security;
-- Sem políticas: só o servidor (service role) lê e grava.

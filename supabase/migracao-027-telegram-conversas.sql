-- Histórico privado das conversas do bot. Somente o servidor usa service_role.
create table if not exists public.estudio_telegram_mensagens (
  id uuid primary key,
  bot_id uuid not null references public.estudio_telegram_bots(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  chat_id text not null,
  direcao text not null check (direcao in ('entrada', 'saida')),
  tipo text not null default 'texto',
  texto text not null default '',
  telegram_message_id bigint,
  criado_em timestamptz not null default now(),
  unique (bot_id, chat_id, direcao, telegram_message_id)
);
create index if not exists estudio_telegram_mensagens_chat on public.estudio_telegram_mensagens(bot_id, chat_id, telegram_message_id desc);
alter table public.estudio_telegram_mensagens enable row level security;
revoke all on public.estudio_telegram_mensagens from anon, authenticated;
grant all on public.estudio_telegram_mensagens to service_role;
notify pgrst, 'reload schema';

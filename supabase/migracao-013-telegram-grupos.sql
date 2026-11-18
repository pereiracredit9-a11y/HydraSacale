-- Grupos vinculados ao bot (Bot Telegram > Grupos): lista de grupos/canais onde o bot ? administrador, para copiar m?dias entre eles.
alter table public.estudio_telegram_bots add column if not exists grupos jsonb not null default '[]'::jsonb;
notify pgrst,'reload schema';

-- 020: exclusão definitiva de e-mails do pool.
-- Um e-mail excluído continua com o dono (dono não nulo), por isso reservar() nunca o entrega de novo,
-- e devolver()/credenciais()/verificar() o ignoram. Aditiva: não altera dados existentes.
alter table public.estudio_email_pool add column if not exists descartado_em timestamptz;

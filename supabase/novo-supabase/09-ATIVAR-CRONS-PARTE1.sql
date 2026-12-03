-- PARTE 1 (banco novo eanjhddndyumninadcbt): índice que o cron de publicação consulta + endereço do site no Vault.
-- Sem valores secretos. Pode rodar mais de uma vez.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
create table if not exists public.estudio_contexto_agenda (
  usuario_id uuid not null references auth.users(id) on delete cascade,
  integracao_id uuid not null references public.estudio_integracoes(id) on delete cascade,
  conta_id text not null,
  oficial boolean not null default false,
  proximo_oficial timestamptz,
  pendente boolean not null default true,
  tentado_em timestamptz,
  atualizado_em timestamptz not null default now(),
  primary key (usuario_id, integracao_id, conta_id)
);
create index if not exists estudio_agenda_oficial_vencido on public.estudio_contexto_agenda (proximo_oficial) where oficial and proximo_oficial is not null;
create index if not exists estudio_agenda_sem_pendencia on public.estudio_contexto_agenda (pendente) where not pendente;
alter table public.estudio_contexto_agenda enable row level security;
revoke all on public.estudio_contexto_agenda from anon, authenticated;
grant all on public.estudio_contexto_agenda to service_role;
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'estudio_site_url') then
    perform vault.create_secret('https://hydra-sacale.vercel.app', 'estudio_site_url', 'Origem do site que o pg_cron chama');
  end if;
end $$;
select 'tabela' k, to_regclass('public.estudio_contexto_agenda')::text v
union all select 'site_url', (select decrypted_secret from vault.decrypted_secrets where name='estudio_site_url')
union all select 'cron_secret', case when exists(select 1 from vault.secrets where name='estudio_cron_secret') then 'configurado' else 'FALTA: adicione no Vault' end;

-- Migração 024: crons do Supabase que só acordam a Vercel quando há trabalho.
-- Aplicar DEPOIS do deploy do servidor que grava estudio_contexto_agenda, no SQL Editor do Supabase.
-- Substitui os jobs das migrações 010 (Instagram oficial, 1/min por conta) e 022 (vendas, 1/min).
-- Não altera as migrações antigas e não contém segredos.
--
-- Pré-requisitos no Vault (os mesmos da 022):
--   estudio_site_url     origem HTTPS do site, ex.: https://seuestudio.vercel.app
--   estudio_cron_secret  mesmo valor de CRON_SECRET da Vercel
--
-- TROCAR O ENDEREÇO DO SITE (um lugar só para os dois jobs por minuto):
--   select vault.update_secret((select id from vault.secrets where name = 'estudio_site_url'), 'https://novo-endereco.com.br');
-- O job de hora em hora usa a Edge Function instagram-official-tick, que lê o secret SITE_URL dela:
--   supabase secrets set SITE_URL=https://novo-endereco.com.br

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- 1) Índice por conta: só datas e flags, nada de conteúdo, token ou dado de cliente.
create table if not exists public.estudio_contexto_agenda (
  usuario_id uuid not null references auth.users(id) on delete cascade,
  integracao_id uuid not null references public.estudio_integracoes(id) on delete cascade,
  conta_id text not null,
  oficial boolean not null default false,
  proximo_oficial timestamptz,            -- próximo post oficial (agendado ou publicando), em UTC
  pendente boolean not null default true, -- algo para o cron de alertas acompanhar
  tentado_em timestamptz,                 -- última vez que o pg_cron chamou a Vercel por esta conta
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
  if not exists (select 1 from vault.decrypted_secrets where name = 'estudio_site_url')
  or not exists (select 1 from vault.decrypted_secrets where name = 'estudio_cron_secret') then
    raise exception 'Configure estudio_site_url e estudio_cron_secret no Vault antes de agendar (veja a migração 022).';
  end if;
  if (select decrypted_secret from vault.decrypted_secrets where name = 'estudio_site_url') !~ '^https://[^/]+/?$' then
    raise exception 'estudio_site_url deve conter somente a origem HTTPS do site';
  end if;
  if not exists (select 1 from vault.decrypted_secrets where name = 'escallehot_instagram_refresh_secret') then
    raise exception 'Secret de renovação do Instagram não encontrado no Vault (migração 010).';
  end if;
  if has_table_privilege('anon', 'vault.decrypted_secrets', 'SELECT')
  or has_table_privilege('authenticated', 'vault.decrypted_secrets', 'SELECT') then
    raise exception 'Revise as permissões de leitura do Vault antes de agendar';
  end if;
  perform cron.unschedule(jobname) from cron.job
   where jobname in ('estudio-instagram-official-minute', 'estudio-instagram-official-vencidos', 'estudio-instagram-official-hora', 'estudio-vendas-push');
end $$;

-- 2) Instagram oficial, por minuto: só contas com post vencido, no máximo 20 por vez,
--    e a mesma conta no máximo a cada 5 min enquanto o post não sair da fila.
select cron.schedule('estudio-instagram-official-vencidos', '* * * * *', $job$
  with vencidos as (
    update public.estudio_contexto_agenda a set tentado_em = now()
     where (a.usuario_id, a.integracao_id, a.conta_id) in (
       select usuario_id, integracao_id, conta_id from public.estudio_contexto_agenda
        where oficial and proximo_oficial <= now()
          and (tentado_em is null or tentado_em < now() - interval '5 minutes')
        order by proximo_oficial limit 20)
    returning a.usuario_id, a.integracao_id, a.conta_id
  )
  select net.http_post(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'estudio_site_url'), '/') || '/api/instagram/cron',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'estudio_cron_secret')),
    body := jsonb_build_object('owner', usuario_id, 'integration', integracao_id, 'account', conta_id),
    timeout_milliseconds := 55000
  ) from vencidos;
$job$);

-- 3) Instagram oficial, de hora em hora: todas as contas conectadas (métricas, sincronização e
--    contas que ainda não têm linha no índice). Mesma Edge Function de antes, 60x menos chamadas.
select cron.schedule('estudio-instagram-official-hora', '7 * * * *', $job$
  select net.http_post(
    url := 'https://jholpqvnsobwghsbhwrt.supabase.co/functions/v1/instagram-official-tick',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'escallehot_instagram_refresh_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 100000
  );
$job$);

-- 4) Avisos de venda: só se houver entrega vencida na fila ou das 20:00 às 20:02 (São Paulo), para o resumo do dia.
--    A venda nova é avisada na hora pelo próprio pagamento; o cron diário da Vercel (23:00 UTC) continua como reserva.
select cron.schedule('estudio-vendas-push', '* * * * *', $job$
  select net.http_post(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'estudio_site_url'), '/') || '/api/notificacoes/vendas/cron',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'estudio_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  )
  where exists (select 1 from public.estudio_venda_push_entregas where estado = 'pendente' and proxima_em <= now())
     or to_char(now() at time zone 'America/Sao_Paulo', 'HH24:MI') between '20:00' and '20:02';
$job$);

-- Conferir depois de aplicar:
--   select jobname, schedule, active from cron.job where jobname like 'estudio-%' order by 1;
--   select count(*) filter (where oficial) oficiais, count(*) filter (where not pendente) sem_pendencia from public.estudio_contexto_agenda;
-- Desfazer: rode de novo o select cron.schedule das migrações 010 e 022.

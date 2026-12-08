-- Migração 029: limpa os crons duplicados do Instagram e volta ao intervalo de 5 minutos.
--
-- Por que: o projeto novo do Supabase ficou com mais de um job chamando /api/instagram/cron
-- a cada minuto (18 chamadas por minuto, 24h por dia). A maioria chega inválida (400) ou para
-- contas que não existem mais (404), mas cada chamada acorda a função da Vercel e consome CPU.
--
-- Aplicar no SQL Editor do Supabase. Pode rodar mais de uma vez.

-- 1) Ver o que está agendado hoje (rode antes para conferir).
select jobid, jobname, schedule, active,
       left(regexp_replace(command, '\s+', ' ', 'g'), 140) as comando
  from cron.job
 where jobname like 'estudio-%'
 order by jobname;

-- 2) Desagendar TODO job que chama o endpoint do Instagram, seja qual for o nome.
do $$
declare j record;
begin
  for j in
    select jobname from cron.job
     where command like '%/api/instagram/cron%'
        or jobname in ('estudio-instagram-official-minute', 'estudio-instagram-official-vencidos')
  loop
    perform cron.unschedule(j.jobname);
    raise notice 'removido: %', j.jobname;
  end loop;
end $$;

-- 3) Um único job, a cada minuto, mas cada conta só é chamada de 5 em 5 minutos.
--    (É o mesmo job da migração 024; o que estava valendo usava 50 segundos.)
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

-- 4) Conferência depois de rodar: deve sobrar só um job do Instagram (o de cima).
select jobid, jobname, schedule, active
  from cron.job
 where jobname like 'estudio-%'
 order by jobname;

-- 5) Contas que estão sempre vencidas (se esse número for alto, o problema é a fila, não o cron).
select count(*) filter (where oficial) as oficiais,
       count(*) filter (where oficial and proximo_oficial <= now()) as vencidas,
       count(*) filter (where tentado_em > now() - interval '5 minutes') as tentadas_agora
  from public.estudio_contexto_agenda;

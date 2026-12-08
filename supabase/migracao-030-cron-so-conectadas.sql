-- Migração 030: para o cron de publicar em contas sem conexão ativa.
--
-- Contexto: o job estudio-instagram-official-vencidos rodava a cada minuto com guarda de
-- 50 segundos. Havia 18 linhas permanentemente vencidas, mas todas de contas com a conexão
-- do Instagram desconectada (ou sem conexão nenhuma). Cada tentativa acordava a função da
-- Vercel e voltava 400/404: 18 chamadas por minuto, 24 h por dia, ~40 min de CPU/dia.
--
-- O job passa a considerar só contas que existem na integração E cuja conexão está
-- 'connected' com token válido. Quando a conta for reconectada, ela volta sozinha.
-- Pode rodar mais de uma vez.

-- 1) Remove linhas órfãs (conta que não existe mais na integração).
delete from public.estudio_contexto_agenda a
 where a.oficial
   and not exists (
     select 1
       from public.estudio_integracoes i
      where i.id = a.integracao_id
        and exists (
          select 1 from jsonb_array_elements(coalesce(i.contas, '[]'::jsonb)) e
           where e->>'_id' = a.conta_id)
   );

-- 2) Remove qualquer job antigo que chame o endpoint do Instagram.
do $$
declare j record;
begin
  for j in
    select jobname from cron.job
     where jobname = 'estudio-instagram-official-vencidos'
        or command like '%/api/instagram/cron%'
  loop
    perform cron.unschedule(j.jobname);
    raise notice 'removido: %', j.jobname;
  end loop;
end $$;

-- 3) Um job por minuto; cada conta é chamada no máximo a cada 5 minutos, e só se a
--    conexão do Instagram estiver ativa.
select cron.schedule('estudio-instagram-official-vencidos', '* * * * *', $job$
  with vencidos as (
    update public.estudio_contexto_agenda a
       set tentado_em = now()
     where (a.usuario_id, a.integracao_id, a.conta_id) in (
       select x.usuario_id, x.integracao_id, x.conta_id
         from public.estudio_contexto_agenda x
         join public.estudio_integracoes i on i.id = x.integracao_id
        where x.oficial
          and x.proximo_oficial <= now()
          and (x.tentado_em is null or x.tentado_em < now() - interval '5 minutes')
          and exists (select 1 from jsonb_array_elements(coalesce(i.contas, '[]'::jsonb)) e
                       where e->>'_id' = x.conta_id)
          and exists (select 1 from public.instagram_connections c
                       where c.usuario_id = x.usuario_id
                         and c.instagram_user_id = x.conta_id
                         and c.status = 'connected'
                         and c.expires_at > now())
        order by x.proximo_oficial limit 20)
    returning a.usuario_id, a.integracao_id, a.conta_id
  )
  select net.http_post(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'estudio_site_url'), '/') || '/api/instagram/cron',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'estudio_cron_secret')),
    body := jsonb_build_object('owner', usuario_id, 'integration', integracao_id, 'account', conta_id),
    timeout_milliseconds := 55000
  ) from vencidos;
$job$);

-- 4) Conferência: deve sobrar um job do Instagram, com guarda de 5 minutos.
select jobid, jobname, schedule, active
  from cron.job
 where jobname like 'estudio-%'
 order by jobname;

-- 5) Quantas linhas o job ainda pode pegar (deve ser 0 enquanto as conexões estiverem caídas).
select count(*) as elegiveis
  from public.estudio_contexto_agenda x
  join public.estudio_integracoes i on i.id = x.integracao_id
 where x.oficial
   and x.proximo_oficial <= now()
   and exists (select 1 from jsonb_array_elements(coalesce(i.contas, '[]'::jsonb)) e
                where e->>'_id' = x.conta_id)
   and exists (select 1 from public.instagram_connections c
                where c.usuario_id = x.usuario_id
                  and c.instagram_user_id = x.conta_id
                  and c.status = 'connected'
                  and c.expires_at > now());

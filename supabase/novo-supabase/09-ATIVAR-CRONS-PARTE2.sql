-- PARTE 2: liga os crons no banco novo. Exige no Vault: estudio_site_url e estudio_cron_secret (= CRON_SECRET da Vercel).
-- Pode rodar mais de uma vez (desagenda e agenda de novo). Não mostra segredos.
do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'estudio_site_url' and decrypted_secret ~ '^https://[^/]+/?$')
  or not exists (select 1 from vault.decrypted_secrets where name = 'estudio_cron_secret' and length(decrypted_secret) > 0) then
    raise exception 'Configure estudio_site_url e estudio_cron_secret no Vault antes (Parte 1 + Vault).';
  end if;
  perform cron.unschedule(jobname) from cron.job
   where jobname in ('estudio-instagram-official-minute','estudio-instagram-official-vencidos','estudio-instagram-official-hora','estudio-contextos-hora','estudio-vendas-push','estudio-telegram-minute');
end $$;

-- Publicação do Instagram oficial: a cada minuto, só contas com post vencido (até 20 por vez).
select cron.schedule('estudio-instagram-official-vencidos', '* * * * *', $job$
  with vencidos as (
    update public.estudio_contexto_agenda a set tentado_em = now()
     where (a.usuario_id, a.integracao_id, a.conta_id) in (
       select usuario_id, integracao_id, conta_id from public.estudio_contexto_agenda
        where oficial and proximo_oficial <= now()
          and (tentado_em is null or tentado_em < now() - interval '2 minutes')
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

-- De hora em hora: confere todas as contas e mantém o índice acima preenchido (substitui a função do banco antigo).
select cron.schedule('estudio-contextos-hora', '7 * * * *', $job$
  select net.http_get(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'estudio_site_url'), '/') || '/api/cron?pendentes=1',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'estudio_cron_secret')),
    timeout_milliseconds := 60000
  );
$job$);

-- Avisos de venda.
select cron.schedule('estudio-vendas-push', '* * * * *', $job$
  select net.http_post(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'estudio_site_url'), '/') || '/api/notificacoes/vendas/cron',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'estudio_cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 55000
  )
  where exists (select 1 from public.estudio_venda_push_entregas where estado = 'pendente' and proxima_em <= now())
     or to_char(now() at time zone 'America/Sao_Paulo', 'HH24:MI') between '20:00' and '20:02';
$job$);

-- Remarketing do bot do Telegram (pausas e "gerou o Pix e não pagou").
select cron.schedule('estudio-telegram-minute', '* * * * *', $job$
  select net.http_get(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'estudio_site_url'), '/') || '/api/telegram/cron',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'estudio_cron_secret')),
    timeout_milliseconds := 55000
  ) where exists (
    select 1 from public.estudio_telegram_leads l join public.estudio_telegram_bots b on b.id = l.bot_id
    where b.ativo and l.proximo_em <= now()
  );
$job$);

-- Agora: preenche o índice de todas as contas (as atrasadas publicam no minuto seguinte).
select net.http_get(
  url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'estudio_site_url'), '/') || '/api/cron',
  headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'estudio_cron_secret')),
  timeout_milliseconds := 60000
) as disparo;

select jobname, schedule, active from cron.job order by jobname;

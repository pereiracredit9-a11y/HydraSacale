-- Executar no banco que a Vercel realmente usa, DEPOIS do deploy das correções.
-- Não executa o importador nem muda as credenciais do site. Não contém valores secretos.
-- Vault: estudio_site_url = origem HTTPS em produção; estudio_cron_secret = CRON_SECRET da Vercel.
begin;
do $$
begin
 if not exists(select 1 from pg_extension where extname='pg_cron') or not exists(select 1 from pg_extension where extname='pg_net') then
  raise exception 'Habilite pg_cron e pg_net no painel antes de ativar o relógio.';
 end if;
 if not exists(select 1 from vault.decrypted_secrets where name='estudio_site_url' and decrypted_secret ~ '^https://[^/]+/?$')
 or not exists(select 1 from vault.decrypted_secrets where name='estudio_cron_secret' and length(decrypted_secret)>0) then
  raise exception 'Configure estudio_site_url e estudio_cron_secret no Vault.';
 end if;
 if has_table_privilege('anon','vault.decrypted_secrets','SELECT') or has_table_privilege('authenticated','vault.decrypted_secrets','SELECT') then
  raise exception 'Revise as permissões do Vault: os segredos precisam continuar privados.';
 end if;
end $$;
-- Recupera contatos que ficaram sem retorno quando o menu capturado ainda não tinha timeout.
update public.estudio_telegram_leads l set proximo_em=now()
where proximo_em is null and estado->>'modo'='grafo' and estado->>'status' in ('clique','pix')
and exists(select 1 from public.estudio_telegram_bots b where b.id=l.bot_id and b.ativo);
select cron.schedule('estudio-telegram-minute','* * * * *',$job$
 select net.http_get(
  url:=rtrim((select decrypted_secret from vault.decrypted_secrets where name='estudio_site_url'),'/')||'/api/telegram/cron',
  headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='estudio_cron_secret')),
  timeout_milliseconds:=55000
 ) where exists(
  select 1 from public.estudio_telegram_leads l join public.estudio_telegram_bots b on b.id=l.bot_id
  where b.ativo and l.proximo_em<=now()
 );
$job$);
commit;
-- Conferir sem exibir segredos:
select jobname,schedule,active from cron.job where jobname='estudio-telegram-minute';
-- Após um contato de teste aguardar uma pausa, confirmar HTTP 200 no histórico de pg_net,
-- avanço de estado/proximo_em no lead e a chegada da mensagem no Telegram.
-- Pausar sem apagar histórico: select cron.alter_job(job_id:=(select jobid from cron.job where jobname='estudio-telegram-minute'),active:=false);

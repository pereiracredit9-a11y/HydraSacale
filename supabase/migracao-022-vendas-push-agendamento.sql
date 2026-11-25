-- Aplicar após a migração 021 e o deploy.
-- No Vault, criar estudio_site_url (URL HTTPS do site) e estudio_cron_secret
-- (mesmo valor de CRON_SECRET da Vercel). Não colocar segredos neste arquivo.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
do $$
begin
 if not exists(select 1 from vault.decrypted_secrets where name='estudio_site_url')
 or not exists(select 1 from vault.decrypted_secrets where name='estudio_cron_secret') then
  raise exception 'Configure estudio_site_url e estudio_cron_secret no Vault antes de agendar os avisos';
 end if;
 if (select decrypted_secret from vault.decrypted_secrets where name='estudio_site_url') !~ '^https://[^/]+/?$' then
  raise exception 'estudio_site_url deve conter somente a origem HTTPS do site';
 end if;
 if has_table_privilege('anon','vault.decrypted_secrets','SELECT')
 or has_table_privilege('authenticated','vault.decrypted_secrets','SELECT') then
  raise exception 'Revise as permissões de leitura do Vault antes de agendar';
 end if;
end $$;
-- O backend decide quando enfileirar o resumo das 20h em America/Sao_Paulo.
-- O mesmo job também envia a fila histórica e repete tentativas transitórias.
select cron.schedule('estudio-vendas-push','* * * * *',$job$
 select net.http_post(
  url:=rtrim((select decrypted_secret from vault.decrypted_secrets where name='estudio_site_url'),'/')||'/api/notificacoes/vendas/cron',
  headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='estudio_cron_secret')),
  body:='{}'::jsonb,timeout_milliseconds:=55000
 );
$job$);

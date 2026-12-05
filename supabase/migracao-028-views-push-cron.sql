-- Marcos de views no celular com o app fechado: o banco chama o site de 30 em 30 minutos.
-- Rodar UMA vez no SQL Editor do Supabase, DEPOIS de publicar o site com a rota /api/cron/views.
-- Usa os mesmos dois segredos do Vault que já disparam as publicações. Não cria tabela nem mostra segredo.
-- Minutos 15 e 45: longe da virada da hora, quando as campanhas costumam publicar.
do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'estudio_site_url' and decrypted_secret ~ '^https://[^/]+/?$')
  or not exists (select 1 from vault.decrypted_secrets where name = 'estudio_cron_secret' and length(decrypted_secret) > 0) then
    raise exception 'Faltam estudio_site_url ou estudio_cron_secret no Vault.';
  end if;
  perform cron.unschedule(jobname) from cron.job where jobname = 'estudio-views-push';
end $$;

select cron.schedule('estudio-views-push', '15,45 * * * *', $job$
  select net.http_get(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'estudio_site_url'), '/') || '/api/cron/views',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'estudio_cron_secret')),
    timeout_milliseconds := 60000
  );
$job$);

-- Para desligar: select cron.unschedule('estudio-views-push');

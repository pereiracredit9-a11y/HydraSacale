-- Aplicar no projeto do Estúdio após publicar instagram-official-tick.
-- Reutiliza o secret de renovação já guardado no Vault; não inclui valores secretos.
begin;
do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'escallehot_instagram_refresh_secret') then
    raise exception 'Secret de renovação não encontrado no Vault.';
  end if;
  if exists (select 1 from cron.job where jobname = 'estudio-instagram-official-minute') then
    perform cron.unschedule('estudio-instagram-official-minute');
  end if;
end $$;
select cron.schedule('estudio-instagram-official-minute', '* * * * *', $job$
  select net.http_post(
    url := 'https://jholpqvnsobwghsbhwrt.supabase.co/functions/v1/instagram-official-tick',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'escallehot_instagram_refresh_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 100000
  );
$job$);
commit;

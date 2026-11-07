-- Antes: publicar instagram-refresh e guardar o secret do job no Vault pela interface.
-- Nome no Vault: escallehot_instagram_refresh_secret. Não colocar seu valor neste arquivo.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists(select 1 from vault.decrypted_secrets where name = 'escallehot_instagram_refresh_secret') then
    raise exception 'Configure o secret escallehot_instagram_refresh_secret no Vault primeiro';
  end if;
  if has_table_privilege('anon', 'vault.decrypted_secrets', 'SELECT')
     or has_table_privilege('authenticated', 'vault.decrypted_secrets', 'SELECT') then
    raise exception 'Revise as permissões do Vault antes de agendar';
  end if;
end;
$$;

-- Todos os dias às 06:17 UTC (03:17 em São Paulo). Mesmo nome atualiza o job sem duplicar.
select cron.schedule(
  'escallehot-instagram-refresh',
  '17 6 * * *',
  $job$
    select net.http_post(
      url := 'https://jholpqvnsobwghsbhwrt.supabase.co/functions/v1/instagram-refresh',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'escallehot_instagram_refresh_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $job$
);

-- Teste transacional: usa um usuário existente, não grava conexões e desfaz os states de teste.
begin;
do $$
declare owner_id uuid; marker text; used_count integer;
begin
  select id into owner_id from auth.users limit 1;
  if owner_id is null then raise exception 'Crie uma conta do Estúdio antes de validar o vínculo OAuth'; end if;
  marker := 'oauth-validation-' || gen_random_uuid()::text;
  insert into public.instagram_oauth_states(state_hash, usuario_id, return_url, expires_at)
    values(marker, owner_id, 'http://127.0.0.1:4747/#ajustes', now() + interval '10 minutes');
  select count(*) into used_count from public.consume_instagram_oauth_state(marker);
  if used_count <> 1 then raise exception 'Primeiro consumo falhou'; end if;
  select count(*) into used_count from public.consume_instagram_oauth_state(marker);
  if used_count <> 0 then raise exception 'State foi reutilizado'; end if;
  insert into public.instagram_oauth_states(state_hash, usuario_id, return_url, expires_at)
    values(marker || '-expired', owner_id, 'http://127.0.0.1:4747/#ajustes', now() - interval '1 second');
  select count(*) into used_count from public.consume_instagram_oauth_state(marker || '-expired');
  if used_count <> 0 then raise exception 'State expirado foi aceito'; end if;
  if has_function_privilege('anon', 'public.consume_instagram_oauth_state(text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.consume_instagram_oauth_state(text)', 'EXECUTE') then
    raise exception 'RPC acessível ao navegador';
  end if;
end;
$$;
rollback;
select 'ok: consumo único, expiração e RPC privada; nenhuma gravação mantida' as verificacao;

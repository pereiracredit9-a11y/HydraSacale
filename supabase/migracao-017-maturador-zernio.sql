-- Two reserved Instagram identities per Zernio login; server access only.
create table if not exists public.estudio_maturador_zernio (
  email text primary key,
  usuario_id uuid not null references auth.users(id),
  integracao_id uuid not null unique,
  usuarios text[] not null check(cardinality(usuarios) between 1 and 2),
  criado_em timestamptz not null default now()
);
alter table public.estudio_maturador_zernio enable row level security;
revoke all on public.estudio_maturador_zernio from anon,authenticated;
grant all on public.estudio_maturador_zernio to service_role;
create or replace function public.estudio_reservar_zernio(p_owner uuid,p_email text,p_id uuid,p_usuarios text[])
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare item public.estudio_maturador_zernio; merged text[];
begin
  if p_owner is null or p_id is null or p_email is null or length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or p_email<>lower(p_email) or coalesce(cardinality(p_usuarios),0) not between 1 and 2
    or exists(select 1 from unnest(p_usuarios) u where u is null or u !~ '^[a-z0-9._]{1,30}$') then raise exception 'Dupla Zernio inválida.'; end if;
  perform pg_advisory_xact_lock(hashtextextended('mat-zernio/'||p_email,0));
  select * into item from public.estudio_maturador_zernio where email=p_email for update;
  if found and item.usuario_id<>p_owner then raise exception 'Este e-mail Zernio pertence a outro usuário.'; end if;
  select array_agg(distinct u) into merged from unnest(coalesce(item.usuarios,'{}')||p_usuarios) u;
  if cardinality(merged)>2 then raise exception 'Esta conta Zernio já tem duas vagas reservadas. Use outro e-mail para a nova dupla.'; end if;
  insert into public.estudio_maturador_zernio(email,usuario_id,integracao_id,usuarios) values(p_email,p_owner,p_id,merged)
    on conflict(email) do update set usuarios=excluded.usuarios;
  return jsonb_build_object('id',p_id);
end $$;
revoke all on function public.estudio_reservar_zernio(uuid,text,uuid,text[]) from public,anon,authenticated;
grant execute on function public.estudio_reservar_zernio(uuid,text,uuid,text[]) to service_role;
notify pgrst,'reload schema';

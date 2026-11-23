-- Credenciais acessíveis somente pelo servidor. Nenhuma senha é guardada em texto puro.
create table if not exists public.estudio_email_pool (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  segredo text not null,
  dono uuid references auth.users(id),
  retirado_em timestamptz,
  usos jsonb not null default '[]'::jsonb check (jsonb_typeof(usos)='array' and jsonb_array_length(usos)<=5),
  criado_em timestamptz not null default now()
);
alter table public.estudio_email_pool enable row level security;
revoke all on public.estudio_email_pool from anon, authenticated;
grant all on public.estudio_email_pool to service_role;
create index if not exists estudio_email_pool_dono on public.estudio_email_pool(dono);

create or replace function public.estudio_reservar_emails(p_owner uuid,p_quantidade integer)
returns setof public.estudio_email_pool language plpgsql security definer set search_path=public,pg_temp as $$
declare ids uuid[];
begin
  if p_owner is null or p_quantidade is null or p_quantidade<1 or p_quantidade>10 then
    raise exception 'Escolha de 1 a 10 e-mails por retirada.';
  end if;
  select array_agg(id) into ids from (
    select id from public.estudio_email_pool where dono is null order by criado_em,id
    limit p_quantidade for update skip locked
  ) as candidatos;
  if coalesce(cardinality(ids),0)<>p_quantidade then
    raise exception 'Não há e-mails suficientes disponíveis para esta retirada.';
  end if;
  return query update public.estudio_email_pool set dono=p_owner,retirado_em=now()
    where id=any(ids) and dono is null returning *;
end $$;

create or replace function public.estudio_confirmar_email_uso(p_owner uuid,p_email text,p_username text,p_registro text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare item public.estudio_email_pool;
begin
  if p_owner is null or length(p_registro)>100 or p_username !~ '^[a-z0-9._]{1,30}$' then raise exception 'Cadastro inválido.'; end if;
  select * into item from public.estudio_email_pool where email=lower(trim(p_email)) and dono=p_owner for update;
  if not found then return jsonb_build_object('pool',false); end if;
  if exists(select 1 from jsonb_array_elements(item.usos) u where u->>'registro'=p_registro or u->>'username'=p_username) then
    return jsonb_build_object('pool',true,'criadas',jsonb_array_length(item.usos));
  end if;
  if jsonb_array_length(item.usos)>=5 then raise exception 'Este e-mail já tem 5 contas confirmadas.'; end if;
  update public.estudio_email_pool set usos=usos||jsonb_build_array(jsonb_build_object('username',p_username,'registro',p_registro,'criadoEm',now())) where id=item.id;
  return jsonb_build_object('pool',true,'criadas',jsonb_array_length(item.usos)+1);
end $$;
revoke all on function public.estudio_reservar_emails(uuid,integer) from public,anon,authenticated;
revoke all on function public.estudio_confirmar_email_uso(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.estudio_reservar_emails(uuid,integer) to service_role;
grant execute on function public.estudio_confirmar_email_uso(uuid,text,text,text) to service_role;
notify pgrst,'reload schema';

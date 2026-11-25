-- Push de vendas pertence ao usuário, sem depender de Instagram/Zernio.
create table if not exists public.estudio_venda_push_config (
 usuario_id uuid primary key references auth.users(id) on delete cascade,
 ativo boolean not null default false, resumo boolean not null default true,
 instagram text not null default '', modelos jsonb not null default '[]',
 modelos_resumo jsonb not null default '[]', sequencia bigint not null default 0,
 atualizado_em timestamptz not null default now(), ultima_recuperacao timestamptz
);
alter table public.estudio_venda_push_config add column if not exists ultima_recuperacao timestamptz;
create table if not exists public.estudio_venda_push_dispositivos (
 id text primary key, usuario_id uuid not null references auth.users(id) on delete cascade,
 subscription_ciphertext text not null, atualizado_em timestamptz not null default now()
);
create index if not exists venda_push_aparelhos_owner on public.estudio_venda_push_dispositivos(usuario_id);
create table if not exists public.estudio_venda_push_eventos (
 id text primary key, usuario_id uuid not null references auth.users(id) on delete cascade,
 indice integer not null check(indice between 0 and 4)
);
create table if not exists public.estudio_venda_push_entregas (
 id text primary key, usuario_id uuid not null references auth.users(id) on delete cascade,
 dispositivo_id text not null, tipo text not null check(tipo in ('venda','resumo','teste')),
 payload_ciphertext text not null, estado text not null default 'pendente', prioridade integer not null default 10,
 tentativas integer not null default 0, proxima_em timestamptz not null default now(),
 reserva uuid, reservado_ate timestamptz, resultado text,
 criado_em timestamptz not null default now()
);
alter table public.estudio_venda_push_entregas add column if not exists prioridade integer not null default 10;
create index if not exists venda_push_fila on public.estudio_venda_push_entregas(estado,proxima_em,usuario_id);
alter table public.estudio_venda_push_config enable row level security;
alter table public.estudio_venda_push_dispositivos enable row level security;
alter table public.estudio_venda_push_eventos enable row level security;
alter table public.estudio_venda_push_entregas enable row level security;
revoke all on public.estudio_venda_push_config,public.estudio_venda_push_dispositivos,public.estudio_venda_push_eventos,public.estudio_venda_push_entregas from anon,authenticated;
grant all on public.estudio_venda_push_config,public.estudio_venda_push_dispositivos,public.estudio_venda_push_eventos,public.estudio_venda_push_entregas to service_role;

create or replace function public.estudio_venda_push_indice(p_owner uuid,p_evento text)
returns integer language plpgsql security invoker set search_path=public as $$
declare n bigint; i integer;
begin
 insert into estudio_venda_push_config(usuario_id) values(p_owner) on conflict do nothing;
 select sequencia into n from estudio_venda_push_config where usuario_id=p_owner for update;
 select indice into i from estudio_venda_push_eventos where id=p_evento and usuario_id=p_owner;
 if i is not null then return i; end if;
 i := mod(n,5)::integer;
 insert into estudio_venda_push_eventos(id,usuario_id,indice) values(p_evento,p_owner,i);
 update estudio_venda_push_config set sequencia=sequencia+1 where usuario_id=p_owner;
 return i;
end $$;

create or replace function public.estudio_reservar_venda_push(p_owner uuid default null)
returns setof public.estudio_venda_push_entregas language sql security invoker set search_path=public as $$
 with elegiveis as (
  select d.id from estudio_venda_push_entregas d
  join estudio_venda_push_config c on c.usuario_id=d.usuario_id
  where (p_owner is null or d.usuario_id=p_owner)
   and (d.tipo='teste' or (c.ativo and (d.tipo<>'resumo' or c.resumo)))
   and d.proxima_em<=now()
   and (d.estado='pendente' or (d.estado='enviando' and d.reservado_ate<now()))
  order by d.prioridade,d.criado_em,d.id limit 10 for update of d skip locked
 ) update estudio_venda_push_entregas d
 set estado='enviando',reserva=gen_random_uuid(),reservado_ate=now()+interval '2 minutes'
 from elegiveis e where d.id=e.id returning d.*;
$$;
revoke all on function public.estudio_venda_push_indice(uuid,text),public.estudio_reservar_venda_push(uuid) from public,anon,authenticated;
grant execute on function public.estudio_venda_push_indice(uuid,text),public.estudio_reservar_venda_push(uuid) to service_role;

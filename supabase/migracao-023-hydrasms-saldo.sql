-- Saldo pré-pago do Hydra SMS. Acesso somente pelo servidor (service_role). Pode rodar mais de uma vez.
create table if not exists public.estudio_hydra_movimentos (
 origem text primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 centavos integer not null check (centavos <> 0),
 criado_em timestamptz not null default now()
);
create index if not exists estudio_hydra_movimentos_usuario on public.estudio_hydra_movimentos(usuario_id);
create table if not exists public.estudio_hydra_recargas (
 id uuid primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 centavos integer not null check (centavos between 150 and 100000),
 status text not null,
 integracao_id uuid not null,
 transaction_id text,
 codigo text,
 criado_em timestamptz not null default now()
);
create index if not exists estudio_hydra_recargas_usuario on public.estudio_hydra_recargas(usuario_id,status);
create table if not exists public.estudio_hydra_pedidos (
 id uuid primary key,
 usuario_id uuid not null references auth.users(id) on delete cascade,
 tipo text not null check (tipo in ('sms','email')),
 uso text not null check (uso in ('cadastro','aba')),
 fornecedor_id text unique,
 status text not null,
 preco integer not null default 0,
 custo integer not null default 0,
 dados jsonb not null default '{}'::jsonb,
 estornado boolean not null default false,
 criado_em timestamptz not null default now()
);
create index if not exists estudio_hydra_pedidos_usuario on public.estudio_hydra_pedidos(usuario_id,criado_em desc);
create table if not exists public.estudio_hydra_config (
 id smallint primary key check (id = 1),
 usuario_id uuid not null references auth.users(id) on delete cascade,
 integracao_id uuid not null
);

alter table public.estudio_hydra_movimentos enable row level security;
alter table public.estudio_hydra_recargas enable row level security;
alter table public.estudio_hydra_pedidos enable row level security;
alter table public.estudio_hydra_config enable row level security;
revoke all on public.estudio_hydra_movimentos, public.estudio_hydra_recargas, public.estudio_hydra_pedidos, public.estudio_hydra_config from anon, authenticated;
grant all on public.estudio_hydra_movimentos, public.estudio_hydra_recargas, public.estudio_hydra_pedidos, public.estudio_hydra_config to service_role;

create or replace function public.estudio_hydra_saldo(p_usuario uuid)
returns bigint language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce(sum(centavos),0)::bigint from public.estudio_hydra_movimentos where usuario_id=p_usuario;
$$;

create or replace function public.estudio_hydra_creditar(p_usuario uuid,p_centavos integer,p_origem text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare n integer;
begin
 if p_centavos is null or p_centavos<=0 then raise exception 'valor_invalido'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_usuario::text,23));
 insert into public.estudio_hydra_movimentos(origem,usuario_id,centavos) values(p_origem,p_usuario,p_centavos) on conflict (origem) do nothing;
 get diagnostics n = row_count;
 return n>0;
end $$;

create or replace function public.estudio_hydra_debitar(p_usuario uuid,p_centavos integer,p_origem text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if p_centavos is null or p_centavos<=0 then raise exception 'valor_invalido'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_usuario::text,23));
 if exists(select 1 from public.estudio_hydra_movimentos where origem=p_origem) then return false; end if;
 if public.estudio_hydra_saldo(p_usuario) < p_centavos then raise exception 'saldo_insuficiente'; end if;
 insert into public.estudio_hydra_movimentos(origem,usuario_id,centavos) values(p_origem,p_usuario,-p_centavos);
 return true;
end $$;

revoke all on function public.estudio_hydra_saldo(uuid), public.estudio_hydra_creditar(uuid,integer,text), public.estudio_hydra_debitar(uuid,integer,text) from public, anon, authenticated;
grant execute on function public.estudio_hydra_saldo(uuid), public.estudio_hydra_creditar(uuid,integer,text), public.estudio_hydra_debitar(uuid,integer,text) to service_role;

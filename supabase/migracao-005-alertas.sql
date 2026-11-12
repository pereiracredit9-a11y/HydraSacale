-- Fila de push reservada atomicamente. Somente o servidor pode ler payloads cifrados.
create table if not exists public.estudio_alerta_entregas (
  id text primary key,
  escopo text not null,
  integracao_id uuid not null references public.estudio_integracoes(id) on delete cascade,
  payload_ciphertext text not null,
  estado text not null default 'pendente' check (estado in ('pendente','enviando','concluida')),
  tentativas integer not null default 0,
  proxima_em timestamptz not null default now(),
  reservado_ate timestamptz,
  reserva uuid,
  resultado text,
  criado_em timestamptz not null default now()
);
create index if not exists estudio_alertas_fila on public.estudio_alerta_entregas (escopo, estado, proxima_em);
alter table public.estudio_alerta_entregas enable row level security;
revoke all on public.estudio_alerta_entregas from anon, authenticated;
grant all on public.estudio_alerta_entregas to service_role;

create or replace function public.estudio_reservar_alertas(p_escopo text)
returns setof public.estudio_alerta_entregas language sql security invoker set search_path = public as $$
  with elegiveis as (
    select id from public.estudio_alerta_entregas
    where escopo = p_escopo and tentativas < 7 and criado_em > now() - interval '3 days'
      and (estado = 'pendente' and proxima_em <= now()
        or estado = 'enviando' and reservado_ate < now())
    order by criado_em for update skip locked limit 20
  )
  update public.estudio_alerta_entregas e
  set estado = 'enviando', reservado_ate = now() + interval '3 minutes', reserva = gen_random_uuid()
  from elegiveis where e.id = elegiveis.id returning e.*;
$$;
revoke all on function public.estudio_reservar_alertas(text) from public, anon, authenticated;
grant execute on function public.estudio_reservar_alertas(text) to service_role;
notify pgrst, 'reload schema';

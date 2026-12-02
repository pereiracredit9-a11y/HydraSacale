-- 026: contagem do painel da Hydra Priv feita no banco.
-- Motivo: a API do Supabase devolve no máximo 1000 linhas por consulta (max_rows). O painel pedia até 20000 eventos
-- e só enxergava os 1000 mais recentes, então visitantes, cliques e Pix saíam abaixo do real. Aqui o banco conta tudo
-- e devolve só os números (poucos KB), o que também reduz o tráfego de saída.
-- Seguro para rodar mais de uma vez. Não altera nem apaga dados.

create index if not exists estudio_bio_eventos_usuario_data on public.estudio_bio_eventos (usuario_id, criado_em desc);

create or replace function public.estudio_bio_painel(
  p_owner uuid, p_desde timestamptz, p_ate timestamptz,
  p_agora timestamptz default now(), p_ped_visitantes uuid[] default '{}'
) returns jsonb language sql stable set search_path = public as $$
  with e as materialized (
    select pagina_id, visitante, tipo, alvo, tela, profundidade, criado_em,
           (tipo = 'checkout' and alvo like 'pix-gerado-%') as ger,
           (tipo = 'checkout' and alvo like 'pix-copiado-%') as cop,
           (alvo ~ '^pix-(gerado|copiado)-') as ispix
    from estudio_bio_eventos
    where usuario_id = p_owner and criado_em >= p_desde and criado_em < p_ate
  ),
  vis as (
    select distinct on (visitante) visitante, tela from e order by visitante, criado_em desc
  ),
  prof as (
    select visitante, coalesce(max(profundidade) filter (where tipo = 'rolagem'), 0) as p from e group by visitante
  ),
  porpag as (
    select pagina_id, count(distinct visitante) as v, count(*) filter (where ger) as g from e group by pagina_id
  ),
  dias as (
    select to_char((criado_em - interval '3 hours') at time zone 'UTC', 'YYYY-MM-DD') as dia, count(distinct visitante) as n
    from e group by 1
  )
  select jsonb_build_object(
    'visitantes', (select count(*) from vis),
    'mobile', (select count(*) from vis where tela = 'mobile'),
    'profundidadeMedia', coalesce((select round(avg(p::numeric)) from prof), 0),
    'ativosAgora', (select count(distinct visitante) from estudio_bio_eventos where usuario_id = p_owner and criado_em >= p_agora - interval '5 minutes'),
    'ativos24h', (select count(distinct visitante) from estudio_bio_eventos where usuario_id = p_owner and criado_em >= p_agora - interval '24 hours'),
    'gerados', (select count(*) from e where ger),
    'geradosUnicos', (select count(distinct visitante) from e where ger),
    'copiados', (select count(*) from e where cop),
    'planos', (select count(*) from e where tipo = 'checkout' and not ispix),
    'planosUnicos', (select count(distinct visitante) from e where tipo = 'checkout' and not ispix),
    'cliques', (select count(*) from e where tipo in ('clique', 'foto-perfil', 'checkout') and not ispix),
    'arrastes', (select count(*) from e where tipo = 'arraste'),
    'pedNovos', (select count(distinct u) from unnest(p_ped_visitantes) u where u not in (select visitante from vis)),
    'paginas', coalesce((select jsonb_agg(jsonb_build_object('id', pagina_id, 'visitantes', v, 'pixGerados', g)) from porpag), '[]'::jsonb),
    'serie', coalesce((select jsonb_object_agg(dia, n) from dias), '{}'::jsonb),
    -- Funil em pessoas. p_ped_visitantes = visitantes dos pedidos de checkout (mesmo filtro de bio-funnel.mjs).
    'funilPlanos', (select count(distinct v) from (
        select visitante as v from e where tipo = 'checkout' and not ispix
        union select visitante from e where ger or cop
        union select unnest(p_ped_visitantes)) x),
    'funilPixGerados', (select count(distinct v) from (
        select visitante as v from e where ger or cop
        union select unnest(p_ped_visitantes)) x),
    'funilPixCopiados', (select count(distinct visitante) from e where cop)
  );
$$;

-- Remarketing: só os visitantes que deixaram contato (leads), com o que fizeram nos últimos 90 dias.
create or replace function public.estudio_bio_remarketing(p_owner uuid, p_desde timestamptz)
returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('v', visitante, 'pix', pix, 'plano', plano, 'ult', ult)), '[]'::jsonb)
  from (
    select visitante,
           bool_or(tipo = 'checkout' and alvo like 'pix-gerado-%') as pix,
           bool_or(tipo = 'checkout' and alvo not like 'pix-%') as plano,
           max(criado_em) as ult
    from estudio_bio_eventos
    where usuario_id = p_owner and criado_em >= p_desde
      and visitante in (select visitante from estudio_bio_leads where usuario_id = p_owner)
    group by visitante
  ) t;
$$;

-- Os dados são de cada dono: só o servidor (chave secreta) pode chamar. A chave pública do site não pode.
revoke all on function public.estudio_bio_painel(uuid, timestamptz, timestamptz, timestamptz, uuid[]) from public, anon, authenticated;
revoke all on function public.estudio_bio_remarketing(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.estudio_bio_painel(uuid, timestamptz, timestamptz, timestamptz, uuid[]) to service_role;
grant execute on function public.estudio_bio_remarketing(uuid, timestamptz) to service_role;

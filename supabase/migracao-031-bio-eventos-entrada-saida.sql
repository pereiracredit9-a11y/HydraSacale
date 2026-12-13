-- 031 · Entrada e saída no rastreamento das páginas.
-- Sem isto, o check de tipo da migração 007 recusa os eventos novos e o servidor regrava o lote
-- sem eles (o clique e o Pix continuam chegando, mas entrada/saída se perde no caminho).
-- Rode no SQL editor do Supabase. Idempotente: pode rodar de novo sem quebrar.

alter table public.estudio_bio_eventos
  drop constraint if exists estudio_bio_eventos_tipo_check;

alter table public.estudio_bio_eventos
  add constraint estudio_bio_eventos_tipo_check
  check (tipo in (
    'visita',
    'clique',
    'arraste',
    'rolagem',
    'foto-perfil',
    'checkout',
    'oferta-saida',
    'entrada',
    'saida'
  ));

-- O painel filtra entrada/saída por dono e período; a ordem por id evita leitura cara.
create index if not exists estudio_bio_eventos_tipo_criado_idx
  on public.estudio_bio_eventos (usuario_id, tipo, criado_em);

-- Conferência rápida depois de rodar:
-- select tipo, count(*) from public.estudio_bio_eventos
--  where criado_em > now() - interval '7 days' group by tipo order by 2 desc;

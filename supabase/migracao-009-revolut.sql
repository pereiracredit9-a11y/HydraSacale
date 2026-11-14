-- Evolução aditiva: preserva integrações, cobranças e permissões da migração 008.
alter table public.estudio_pagamento_integracoes add column if not exists provedor text not null default 'nxgate';
alter table public.estudio_pagamento_integracoes drop constraint if exists estudio_pagamento_integracoes_usuario_id_ambiente_key;
create unique index if not exists estudio_pagamento_integracoes_provider_env on public.estudio_pagamento_integracoes(usuario_id,provedor,ambiente);
alter table public.estudio_pagamento_pedidos add column if not exists moeda text not null default 'BRL';
alter table public.estudio_pagamento_pedidos add column if not exists checkout_url text;
alter table public.estudio_pagamento_pedidos add column if not exists provider_state text;
-- Reserva atômica também para links criados no painel (sem página Bio Priv).
create unique index if not exists estudio_pagamento_pedidos_owner_request on public.estudio_pagamento_pedidos(usuario_id,request_id) where pagina_id is null and request_id is not null;
create index if not exists estudio_pagamento_eventos_integracao on public.estudio_pagamento_eventos(integracao_id,criado_em desc);
notify pgrst,'reload schema';

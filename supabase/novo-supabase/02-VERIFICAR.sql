-- Somente consultas. Execute após o arquivo 01, no NOVO Supabase.
WITH esperadas AS (SELECT unnest(ARRAY['usuarios','marcas','posts','midias','pauta','automacoes','configuracoes','assinaturas','_estudio_ping','eventos','conexao_zernio','sessoes','instagram_oauth_states','instagram_connections','estudio_integracoes','estudio_contextos','estudio_push_identity','estudio_alerta_entregas','estudio_bio_paginas','estudio_bio_leads','estudio_bio_eventos','estudio_pagamento_integracoes','estudio_pagamento_pedidos','estudio_pagamento_eventos','estudio_telegram_bots','estudio_telegram_leads','estudio_telegram_pedidos','estudio_telegram_fluxos','estudio_telegram_codigos','estudio_telegram_biblioteca','estudio_bio_mimos','estudio_extensao_chaves','estudio_extensao_dispositivos','estudio_admin_controle','estudio_admin_config','estudio_admin_avisos','estudio_admin_seguranca','estudio_admin_trafego','estudio_email_pool','estudio_maturador_zernio','estudio_bio_rascunhos','estudio_bio_regioes','estudio_plataforma_config','estudio_venda_push_config','estudio_venda_push_dispositivos','estudio_venda_push_eventos','estudio_venda_push_entregas','estudio_hydra_movimentos','estudio_hydra_recargas','estudio_hydra_pedidos','estudio_hydra_config','estudio_orion_chaves']::text[]) AS tabela)
SELECT e.tabela, c.oid IS NOT NULL AS existe, c.relrowsecurity AS rls,
 CASE WHEN c.oid IS NULL THEN false ELSE (has_table_privilege('service_role',c.oid,'SELECT') AND has_table_privilege('service_role',c.oid,'INSERT') AND has_table_privilege('service_role',c.oid,'UPDATE') AND has_table_privilege('service_role',c.oid,'DELETE')) END AS acesso_servidor
FROM esperadas e LEFT JOIN pg_namespace n ON n.nspname='public'
LEFT JOIN pg_class c ON c.relnamespace=n.oid AND c.relname=e.tabela AND c.relkind IN ('r','p')
ORDER BY e.tabela;

SELECT id,public,file_size_limit,allowed_mime_types FROM storage.buckets ORDER BY id;
SELECT count(*) AS usuarios_auth FROM auth.users;
SELECT count(*) AS perfis_app FROM public.usuarios;
SELECT count(*) AS objetos_storage FROM storage.objects;
SELECT pg_size_pretty(pg_database_size(current_database())) AS tamanho_total;
SELECT relname AS tabela,n_live_tup AS linhas_estimadas,pg_size_pretty(pg_total_relation_size(relid)) AS tamanho
FROM pg_stat_user_tables WHERE schemaname='public' ORDER BY pg_total_relation_size(relid) DESC;
SELECT extname AS extensao_instalada FROM pg_extension WHERE extname IN ('pg_cron','pg_net');
-- Usuários e arquivos podem continuar em zero: o arquivo 01 instala estrutura, não restaura dados.

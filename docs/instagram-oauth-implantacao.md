# Instagram Login — implantação e auditoria

## Segunda revisão em 19/11/2026 — Companion 4.20.0

- Revisão final: suíte completa com 719 testes, 714 aprovados, 4 ignorados e 1 falha preexistente no Chrome/GPU ao renderizar carrossel. Log `Documents/Codex/video-analysis/oauth-full-review-final.log`.
- Executado o arquivo único real do callback com banco/APIs simulados: fluxo completo, IDs numéricos exatos, perfil envelopado, armazenamento cifrado e replay bloqueado. Respostas ambíguas e JSON malformado são recusados.
- Pacotes finais identificam função e versão no topo. Entrega em `ENTREGA-OAUTH-4.20.0/`, com dois TXT, hashes e instruções. A checagem contra as credenciais locais não encontrou valores embutidos.
- O aviso genérico de autorização deixou de atribuir automaticamente a falha ao convite de tester. O motivo técnico específico permanece no log do callback.
- Checagens remotas não concluídas: rede do shell recusada com `EACCES` e endpoints inacessíveis pela ferramenta web. Publicação e OAuth real ainda pendentes para esta revisão.

- O usuário informou que a publicação anterior ainda retornou aviso genérico. Não considerar o login real validado.
- Identificado e corrigido outro defeito: `response.json()` arredonda IDs numéricos superiores a `Number.MAX_SAFE_INTEGER`. O leitor preserva os algarismos de `id` e `user_id` antes da conversão JSON. Outros números e textos permanecem intactos; IDs já arredondados em adaptadores são recusados.
- A divergência de identidade agora registra `PROFILE_ID_MISMATCH` em vez de apenas `authorization`; respostas inválidas são classificadas na etapa correspondente. Nenhum identificador, token ou secret é acrescentado ao log.
- 54 testes focados passaram, incluindo respostas HTTP com IDs numéricos grandes, callback completo, namespaces distintos, rejeição de identidade incompatível e download 4.20.0. Ainda sem confirmação em OAuth real após este ajuste.
- Pacotes TXT atualizados. Para testar o novo login, publicar o conteúdo atualizado de `supabase/meta-oauth-callback-COLAR-NO-SUPABASE.txt` exclusivamente na função `meta-oauth-callback`. Não usar um documento antigo já aberto sem recarregar o arquivo.

## Correção preparada em 19/11/2026 — Companion 4.19.0

- O log de produção passou de `LONG_TOKEN_EXCHANGE_FAILED` para `authorization` após o usuário aceitar o convite de Instagram Tester. Isso localiza a nova falha na comparação de identidade do callback.
- A troca OAuth retorna o ID vinculado ao aplicativo. `/me.id` representa esse ID; `/me.user_id` identifica a conta profissional. A comparação agora usa `id` quando disponível, preservando `user_id` para armazenamento e webhooks. Divergência real de ID continua bloqueada.
- O perfil solicita explicitamente `id,user_id`. O ajuste também cobre o callback Node legado.
- Validação local: 51 testes focados passaram, incluindo IDs de namespaces diferentes, rejeição de outro ID de aplicativo, callback, isolamento, pacote Edge, download e transporte do Companion. Nenhum login real foi concluído nesta revisão.
- Fontes e ZIP 4.19.0 preparados para o commit do usuário. Aliases de download e cache PWA sincronizados.
- Pacote de arquivo único, sem credenciais: `supabase/meta-oauth-callback-COLAR-NO-SUPABASE.txt`. No projeto `jholpqvnsobwghsbhwrt`, substituir somente `meta-oauth-callback > Code > index.ts` por esse conteúdo e executar **Deploy updates**. Fazer commit/push na Vercel não publica automaticamente a função Supabase.
- Publicação remota ainda não executada nesta revisão: a ferramenta de navegador interrompeu o acesso por não conseguir confirmar a URL da janela. Após publicar a função, iniciar uma autorização nova no Estúdio e conferir o resultado e os logs.

## Preparação de produção em 08/11/2026

- `IG_APP_SECRET`, `INSTAGRAM_TOKEN_ENCRYPTION_KEY` e `ESTUDIO_SUPABASE_SERVICE_ROLE_KEY` salvos como Secret de Production na Vercel. Os valores existentes no Supabase foram conferidos por SHA-256 contra a configuração local e coincidem; nenhuma chave foi rotacionada.
- O projeto antigo `fxsndzcxnqiymbwxikat` retornou acesso negado no painel. Seu callback e o sistema VocalisGrowth permanecem preservados.
- Callback separado `meta-oauth-callback` publicado em **jholpqvnsobwghsbhwrt**, com JWT legado desabilitado somente nessa nova função. O pacote enviado foi conferido por hash. GET sem state retornou HTTP 400; pedido com prefixo `eh1.` retornou HTTP 503 porque a ativação ainda está pendente.
- O servidor agora aceita `INSTAGRAM_REDIRECT_URI` explícito para callback Supabase HTTPS. O padrão antigo permanece quando essa variável está vazia. A nova URL é `https://jholpqvnsobwghsbhwrt.supabase.co/functions/v1/meta-oauth-callback`; ela já está nos secrets Edge, mas **ainda não foi cadastrada na Meta nem ativada na Vercel**.
- A Meta exige reautenticação do titular. Após ela, adicionar a nova URL aos redirects permitidos sem remover a antiga, conferir o secret Instagram e ajustar `SITE_URL` do callback para produção. Publicar a alteração do servidor e configurar a nova URI na Vercel. Somente depois habilitar `INSTAGRAM_CALLBACK_VERIFIED=true` em ambos os serviços e concluir um OAuth real.
- O redeploy das variáveis na Vercel pediu verificação por código enviado ao e-mail do titular. Até concluir essa verificação, não considerar as novas variáveis aplicadas ao deployment atual.
- Os três arquivos temporários usados para importar as credenciais foram removidos. `.env.local` permanece ignorado pelo Git.

## Configuração preservada

- App Meta: VocalisIA (`1601077384685536`). Este ID não é o client_id do Instagram.
- Instagram client_id: `1485550329561610`.
- Callback cadastrado: `https://fxsndzcxnqiymbwxikat.supabase.co/functions/v1/meta-oauth-callback`.
- Banco e autenticação do Estúdio: `jholpqvnsobwghsbhwrt`.
- Cinco scopes originais preservados em `lib/instagram-oauth-service.mjs`.
- Nenhuma migração para Unified Login e nenhuma alteração de permissões no painel.

## Arquitetura

`/api/instagram/auth` verifica o usuário Supabase do cookie HttpOnly, gera 32 bytes aleatórios e persiste apenas o hash do state, dono, retorno fixo e expiração de dez minutos. O callback consome o state por UPDATE condicional atômico antes da troca do código. Não usa user_id enviado pelo navegador.

O callback troca código e token no servidor, confere identidade, conta profissional e grants retornados pela troca de código. A conexão é salva por `(usuario_id, instagram_user_id)`. O workspace atual não possui organizações/membros: o isolamento implementado é por usuário. Acrescentar organizações exige um modelo de associação e autorização antes de aceitar um organization_id.

Tokens são cifrados com AES-256-GCM e chave independente da chave do app, incluindo dono e conta no envelope verificado ao decifrar. As tabelas possuem RLS e nenhum acesso para anon/authenticated. O frontend recebe uma lista explícita de metadados, nunca tokens, ciphertext ou secrets.

Assinaturas de webhooks são consultadas antes da alteração: campos existentes são preservados e a assinatura não é refeita quando já possui todos os campos necessários. Se a leitura da assinatura falhar, a conta fica com assinatura pendente, sem sobrescrever a configuração conhecida por outro sistema.

Desconectar elimina a credencial local e tenta revogar a autorização na Meta; indisponibilidade da Meta não restabelece o uso local. Renovação usa token válido com pelo menos 24 horas. Atualização condicional impede que uma renovação em voo restaure credenciais desconectadas. Falhas transitórias não são tratadas como revogação.

## Secrets

No backend Node, em `.env.local` (ignorado pelo Git), e nos secrets do host do callback:

- `IG_APP_SECRET`: secret correspondente ao Instagram App ID; não inferir do Facebook App Secret.
- `INSTAGRAM_TOKEN_ENCRYPTION_KEY`: chave aleatória independente com pelo menos 32 caracteres. Manter a mesma nos serviços que acessam as conexões. Não rotacionar sem recifrar os tokens existentes.
- `ESTUDIO_SUPABASE_SERVICE_ROLE_KEY`: credencial administrativa do banco **jholpqvnsobwghsbhwrt**, exclusiva do servidor.
- `SITE_URL`: retorno fixo da plataforma, atualmente `http://127.0.0.1:4747`. Produção precisa de origem HTTPS própria.
- `INSTAGRAM_CALLBACK_VERIFIED=true`: somente após auditar/integrar o callback e verificar seu deploy. Não é um secret; impede abrir um OAuth cujo callback ainda não foi integrado.

Adicionalmente, no host Supabase do callback:

- `ESTUDIO_SUPABASE_URL=https://jholpqvnsobwghsbhwrt.supabase.co`. O SUPABASE_URL automático de fxsnd... aponta para outro banco e não pode ser usado aqui.
- `INSTAGRAM_REFRESH_SECRET`: segredo independente para o job de renovação. Configurado no projeto do Estúdio e armazenado também no Vault como `escallehot_instagram_refresh_secret` para o agendador.

A chave de teste enviada pelo usuário foi armazenada localmente, sem copiá-la neste documento. Deve ser rotacionada após os testes. A correspondência dessa chave com o app Instagram ainda precisa ser confirmada por uma troca OAuth real.

## Implantação

1. Aplicar `supabase/migracao-003-instagram-oauth.sql` no banco do Estúdio. Aplicada via SQL Editor em 07/11/2026; painel confirmou sucesso.
2. Executar `supabase/verificar-instagram-oauth.sql`. Esse teste usa transação revertida e não mantém registros.
3. Obter acesso ao projeto **fxsndzcxnqiymbwxikat**, listar funções e exportar o código da função existente. A conta atualmente aberta só mostrou escalehot e mc treinamentoss. Não houve acesso ao código do callback. A visita pública ao callback sem código redirecionou para `https://vocalisgrowth.vercel.app/login`, evidenciando um fluxo de outro sistema que deve ser preservado.
4. Se a função já existir, preservar seu handler, webhooks e fluxos anteriores. Importar `handleEscallehotCallback` de `handler.ts` e despachar somente states com prefixo `eh1.`. Retornar ao handler anterior para os demais pedidos. Não publicar `index.ts` sobre uma função compartilhada.
5. Se a função de callback não existir, instalar a entrada fornecida. Para o editor do painel, executar `node ferramentas/empacotar-instagram-edge.mjs`: gera arquivos únicos em `supabase/build/`, sem ler secrets. No CLI, os fontes importam os módulos locais de `lib/`. Os pacotes são verificados por hash antes do envio ao editor. O pacote de renovação foi executado remotamente; o pacote de callback ainda não foi implantado.
6. O GET público do callback precisa ser atendido sem JWT Supabase, pois o Instagram não envia Authorization. O próprio handler valida o state. Confirmar essa configuração no deploy sem alterar autenticação de outras funções.
7. **Concluído:** `instagram-refresh` publicado no projeto jholpqvnsobwghsbhwrt, com autenticação própria por `INSTAGRAM_REFRESH_SECRET`. O JWT legado está desabilitado somente nessa função nova; chamadas sem o secret são recusadas pelo handler. `pg_cron` e `pg_net` foram habilitados. `supabase/migracao-004-instagram-refresh-cron.sql` foi aplicada: job `escallehot-instagram-refresh`, ID 1, ativo, agenda `17 6 * * *` (06:17 UTC). O secret foi salvo via interface do Vault, sem literal no SQL. SELECT no Vault está negado para anon/authenticated.
8. Configurar secrets e retorno iguais em ambos os serviços. Só então habilitar `INSTAGRAM_CALLBACK_VERIFIED` no Node e no callback.
9. Reiniciar o servidor em um ambiente com acesso de rede ao Supabase/Meta. O shell restrito desta sessão retornou EACCES ao acessar Supabase; isso não é um resultado de teste de RLS.
10. Entrar no Estúdio, clicar Conectar Instagram e concluir autorização com conta profissional elegível de teste. Conferir nome/foto, múltiplas contas, isolamento e desconexão reais.

## Validação realizada

- Testes de serviço com APIs simuladas: state opaco/atômico/expirado, callback cancelado, permissões recusadas, conta pessoal, isolamento, múltiplas contas, criptografia, renovação e desconexão.
- Testes HTTP locais: sessão obrigatória, metadados sem tokens, identificador obrigatório ao desconectar.
- Suíte completa em 07/11/2026: 107/108 passaram. Falha anterior à implementação no teste de renderização do carrossel, devido ao processo GPU do Chrome neste ambiente.
- SQL real de privilégios: ambas as tabelas com RLS ativo, SELECT negado para anon/authenticated e permitido para service_role.
- Função remota de renovação: chamada sem credencial retornou 401; chamada autenticada no painel retornou 200, com `refreshed: 0, failed: 0`. Nenhum token real foi renovado porque não há conexões desse fluxo.
- Job ativo confirmado em `cron.job`; a chamada de teste via `pg_net` com a credencial do Vault retornou HTTP 200, sem timeout e com `refreshed: 0, failed: 0`. Request ID 1 em `net._http_response`.
- 39 testes locais focados passaram após incluir os pacotes Edge, preservação de campos de webhook e criptografia. O adaptador Deno dos testes locais é simulado; a execução remota do pacote de renovação foi validada separadamente no Supabase.
- Teste transacional real no SQL Editor: primeiro consumo aceito, segundo recusado, state expirado recusado e execução RPC negada para roles do navegador. Transação revertida; painel retornou sucesso.
- Servidor de verificação iniciado em 4750 e encerrado após a checagem HTTP; servidor original em 4747 não foi encerrado. O original precisa de reinício para carregar novas rotas.
- Nenhuma autorização real, troca de código real, assinatura real de nova conta ou renovação de token real foi concluída. Nenhuma função/webhook remota existente foi substituída. Somente a nova função de renovação foi publicada.

Documentação oficial consultada: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login

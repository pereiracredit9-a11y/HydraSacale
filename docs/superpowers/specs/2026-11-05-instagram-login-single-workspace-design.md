# Instagram Login para workspace único

**Data:** 2026-11-05  
**Estado:** proposta aprovada em conversa; aguardando revisão desta especificação  
**Escopo:** substituir o conector OAuth Facebook Login atualmente implementado pelo fluxo oficial Instagram API with Instagram Login, mantendo o modelo atual de workspace único e sessão por navegador.

## Objetivo

Permitir que a pessoa conecte diretamente uma conta profissional do Instagram ao Estúdio por uma tela de autorização Instagram, sem login Facebook e sem exigir que a conta esteja ligada a uma Página do Facebook. Segredos e tokens permanecem no servidor; o browser recebe apenas estado de conexão e dados de perfil não secretos.

## Estado atual e incompatibilidade

O conector atual em `lib/meta.mjs` usa `https://www.facebook.com/{version}/dialog/oauth`, permissões `instagram_basic` e `pages_show_list`, troca o código na Graph API do Facebook e procura contas em `/me/accounts` via Página. `server.mjs` cifra a sessão Meta em cookie HttpOnly para um navegador. O projeto não implementa autenticação de usuários, tenant IDs, RLS, tabela SQL de contas Meta, cron persistente ou endpoint de webhook Meta. A dependência Supabase está no projeto, mas não há cliente configurado para esta integração nem migrations/tabelas de tenants.

## Decisões

1. Migrar o cartão de conexão da Meta para **Instagram Login**; não manter Facebook Login como caminho principal.
2. Preservar servidor HTTP Node.js nativo, módulos ES, browser ES modules e o callback same-origin atual.
3. Preservar workspace único e sessão individual do navegador: uma conta Instagram conectada por sessão/cookie, selecionada pelo perfil retornado pelo Instagram.
4. Não criar uma camada de autenticação multi-tenant ou banco de contas nesta entrega.
5. Não implementar webhooks nem renovação cron nesta entrega: ambos requerem armazenamento durável de tokens, indisponível no modelo atual de cookie por browser.
6. Manter Zernio/Social Planner independente; a autorização Instagram Login não substituirá o mecanismo de publicação que já opera por ele.
7. Não disponibilizar tokens ao frontend, logs, URLs de retorno ou mensagens de erro. Não expor valores de App Secret.

## Fluxo OAuth

### Configuração

Novas variáveis de ambiente de produção:

- `IG_APP_ID`: Instagram App ID fornecido pela configuração “Instagram API with Instagram Login” no app Business do Meta Developers.
- `IG_APP_SECRET`: Instagram App Secret correspondente ao mesmo app/configuração.
- `IG_REDIRECT_URI`: callback HTTPS exato cadastrado na configuração Instagram Login, esperado como `https://escallehot.vercel.app/api/instagram/callback`.
- `STATE_SECRET`: segredo aleatório independente, usado apenas para assinar state.
- `SITE_URL`: origem HTTPS de retorno do frontend, esperada como `https://escallehot.vercel.app`.

O App ID/Secret deste fluxo não devem ser inferidos de IDs ou credenciais de Facebook Login existentes. A pessoa configura os valores diretamente em Vercel → Project → Settings → Environment Variables → Production e faz redeploy. Nenhum valor secreto é solicitado no chat.

### Início

- `GET /api/instagram/auth` é chamado pelo botão explícito “Conectar pelo Instagram”.
- O servidor cria payload de state com `redirect_to`, `origin` igual a `SITE_URL`, `nonce` aleatório e `ts` em epoch ms; não inclui `user_id` ou `tenant_id` porque o app não possui autenticação de usuário.
- Codifica o payload em base64url e assina a string codificada com HMAC-SHA256 usando `STATE_SECRET`.
- Define cookie temporário HttpOnly, Secure em HTTPS, SameSite=Lax, Path=/ e expiração de 10 minutos, contendo o state assinado.
- Responde com 302 para `https://www.instagram.com/oauth/authorize` usando `client_id=IG_APP_ID`, `redirect_uri=IG_REDIRECT_URI`, `response_type=code`, `scope=instagram_business_basic,instagram_business_manage_messages,instagram_business_manage_comments,instagram_business_manage_insights,instagram_business_content_publish`, `state` e `force_reauth=true`.

### Callback

- `GET /api/instagram/callback` valida assinatura constante-time, timestamp (máximo 10 minutos), nonce/payload e igualdade com o cookie temporário. O redirect final só aceita `SITE_URL` como origem; `redirect_to` deve ser caminho local seguro, não URL arbitrária.
- Se Meta retornar `error`, limpa o cookie state e redireciona para `SITE_URL/?instagram=error&reason=<código-allowlisted>#ajustes`; não inclui texto externo bruto.
- Remove defensivamente eventual sufixo `#_` do `code`.
- Troca o código no backend com POST `application/x-www-form-urlencoded` para `https://api.instagram.com/oauth/access_token`, incluindo `client_id`, `client_secret`, `grant_type=authorization_code`, `redirect_uri` e `code`.
- Aceita as formas de resposta `{access_token,user_id}` e `{data:[{access_token,user_id}]}`; valida presença e tipo dos campos antes de continuar.
- Troca token curto por longo via GET `https://graph.instagram.com/access_token` com `grant_type=ig_exchange_token`, `client_secret=IG_APP_SECRET` e `access_token` curto.
- Obtém perfil com GET `https://graph.instagram.com/v25.0/me`, campos permitidos `user_id,username,name,profile_picture_url,account_type,followers_count` e token longo enviado somente pelo servidor.
- Cifra token longo e metadados mínimos do perfil com a rotina existente de sessão cifrada e coloca-os num cookie HttpOnly/Secure/SameSite=Lax com validade limitada pela expiração retornada pela Meta (máximo 60 dias). Não incluir token na resposta HTML/JSON, URL, console ou logs.
- Limpa o cookie de state e redireciona para `SITE_URL/?instagram=connected#ajustes`, usando a navegação por hash existente no Estúdio.

### Estado e desconexão

- `GET /api/instagram/status` decifra o cookie e retorna somente `configurado`, `conectado`, `username`, `name`, `profile_picture_url`, `account_type`, `followers_count` e `expires_at`; quando não conectado, informa apenas os nomes das variáveis ausentes e códigos de erro seguros.
- `POST /api/instagram/disconnect` expira o cookie da sessão Instagram.
- Substituir o status, seleção e desconexão exclusivos do cartão Meta atual. Não alterar o conector Zernio.

## UX

- Em Ajustes, identificar claramente “Conectar pelo Instagram (Instagram Login)” e explicar que é autorização direta para conta profissional, sem Página do Facebook.
- O botão fica desabilitado com mensagem objetiva enquanto faltarem variáveis `IG_*`, `STATE_SECRET` ou `SITE_URL`.
- Após sucesso, mostrar username e foto (quando disponível), tipo de conta e validade do token; oferecer “Desconectar Instagram”. Não mostrar token.
- O login ocorre por navegação de página inteira para `instagram.com/oauth/authorize`, sem popup ou iframe.
- Erros de conta pessoal, conta sem papel de tester, permissão recusada, redirect URI inválido, App ID/Secret inválidos, code expirado e troca de token falha recebem mensagens distintas e sem detalhes de segredo.

## Segurança e limites

- `STATE_SECRET` independente do App Secret; state com HMAC-SHA256, validade de 10 minutos, nonce e vínculo com cookie.
- Validar origem e caminho de retorno para prevenir open redirect; não aceitar origin vindo diretamente do browser.
- Cookies de sessão e state HttpOnly; Secure em HTTPS; SameSite=Lax; sem tokens no frontend.
- Mensagens/logs registram código de erro e etapa, nunca query com code, client_secret, access_token, cookies ou payload completo.
- O cookie cifrado limita o fluxo a um perfil por browser. Vários usuários/tenants, seletor multi-conta por tenant, RLS e compartilhamento de sessão não fazem parte deste desenho.
- Cron de refresh, armazenamento persistente, webhook subscriptions e webhooks recebidos ficam para uma fase futura que introduza autenticação e persistência apropriadas. Não simular essas capacidades nesta etapa.

## Testes e critérios de aceitação

1. Unidade: URL Instagram authorize contém endpoint, scopes de Instagram Login e redirect exato; não contém scopes `pages_*` nem endpoint Facebook OAuth.
2. Unidade: validação de state aceita state assinado ainda válido e rejeita assinatura alterada, cookie ausente/diferente e state expirado.
3. Unidade: token exchange envia form-urlencoded ao host Instagram e interpreta ambas as formas da resposta curta; long-lived exchange e perfil usam `graph.instagram.com`.
4. Unidade: nenhum token aparece em status, logs, redirect, cookies legíveis por JS ou mensagens de erro.
5. Integração: callback troca o code, cifra sessão, limpa state e redireciona; erros da Meta limpam state e retornam erro seguro.
6. Integração: status não conectado lista somente nomes de variáveis ausentes; conectado retorna apenas dados não secretos.
7. Regressão: Zernio, publicação via Zernio e restante da suíte permanecem inalterados.
8. Manual: em Meta Developers, configurar Instagram API with Instagram Login, callback HTTPS exato, permissões/review conforme o modo do app, adicionar conta como Instagram Tester em desenvolvimento e aceitar o convite no Instagram. Executar autorização com conta profissional autorizada.

## Fora de escopo

- Login de usuário do Estúdio, tenant IDs, tabela `instagram_accounts`, RLS e migration SQL.
- Renovação automática diária e scheduler/cron.
- Webhook GET/POST, validação HMAC de assinatura de eventos e subscriptions.
- Publicação de conteúdo Instagram através deste token; a publicação existente continua em Zernio até escopo separado.
- Automatizar ações de UI ou armazenar credenciais Instagram.

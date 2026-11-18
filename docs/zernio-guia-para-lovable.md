# Guia de integração com o Zernio (para o projeto Lovable)

Este documento descreve como o projeto **Seu Estúdio** usa o Zernio hoje: leitura de DMs e comentários, métricas, feed publicado, publicação/agendamento, webhooks e saúde das contas. Tudo foi extraído do código real (`lib/zernio.mjs`, `lib/zernio-cache.mjs`, `lib/estudio.mjs`, `lib/notificacoes.mjs`, `server.mjs`, `public/js/app.mjs`).
Documentação oficial: https://docs.zernio.com

---

## 0. Leia primeiro: o que é "instantâneo" de verdade

A leitura do chat no Seu Estúdio **não usa push em tempo real**. Ela parece instantânea por causa de 4 técnicas combinadas:

1. **Lista de conversas leve**: a lista vem de uma chamada só (`/v1/inbox/conversations`), sem buscar mensagens. As mensagens só são buscadas quando a conversa é aberta.
2. **Cache curto no servidor**: lista de conversas 15 s, detalhe da conversa 10 min, feed publicado 10 s, saúde das contas 60 s, analytics "rápido" 60 s. Chamadas idênticas simultâneas dividem a mesma requisição.
3. **Polling inteligente no navegador**: com a conversa aberta, a cada 15 s busca só as mensagens e só redesenha se a assinatura (`id:statusEntrega`) mudou. Pausa quando a aba está oculta (`document.hidden`) e quando há vídeo tocando.
4. **Atualização otimista**: a mensagem enviada aparece na hora com id `local-…` e é mantida até o Zernio devolvê-la na lista.

Webhooks do Zernio existem e são usados, mas hoje só para **alertas** (conta desconectada, post publicado/falhou, analytics sincronizado, nova conversa, lead). Mensagens recebidas em tempo real via webhook **não** estão ligadas. Se o Zernio oferecer evento de mensagem recebida, confira na doc de webhooks; seria o caminho para tempo real de verdade (webhook, depois invalidar cache, depois avisar o front por Supabase Realtime).

---

## 1. Arquitetura recomendada (importante no Lovable)

- **A chave do Zernio nunca vai para o front.** No Lovable, use **Supabase Edge Functions** como proxy. O front chama a função, a função chama o Zernio.
- Guarde a chave **criptografada** (no Seu Estúdio é AES com chave `ZERNIO_TOKEN_ENCRYPTION_KEY`, 32+ caracteres) ou em Supabase Secrets se for uma chave só. Se cada usuário tem a própria chave, grave cifrada por usuário.
- Uma camada de cliente única (equivalente à classe `Zernio`) com: autenticação, timeout, retry, rate limit, cache e tradução de erros.
- Escopo por usuário e por conta: nunca misture cache, conversas ou métricas entre chaves diferentes (o cache usa hash SHA-256 de `chave + url`).

### Autenticação e base

```
Base:    https://zernio.com/api
Header:  Authorization: Bearer <CHAVE_ZERNIO>
JSON:    Content-Type: application/json (só quando há corpo)
```

### Comportamento do cliente (copie essas regras)

| Regra | Valor usado |
|---|---|
| Timeout padrão | 60 s (leituras de inbox: 3 a 12 s) |
| Retry | só em GET: até 2 tentativas, espera 1,5 s × tentativa; em 5xx respeita `Retry-After` (máx. 10 s) |
| Inbox (conversas/mensagens/leitura) | `tentativas: 0` (falha rápido; a tela mostra erro em vez de travar) |
| Rate limit de `/v1/analytics*` | Zernio aceita 6/s; o cliente segura em **5 por segundo** (janela deslizante de 1 s) |
| 429 | lê `Retry-After` (header, ou `details.retryAfterSeconds`, ou `retryAfter`, padrão 60 s) e devolve a mensagem com os segundos |
| Idempotência | header `Idempotency-Key` em criar post e enviar DM (evita duplicar em clique duplo ou retry) |
| `cache: "no-store"` | no fetch, para a borda não guardar resposta |

### Tradução de erros (vale reaproveitar)

- 401: chave inválida ou revogada; peça para gerar outra
- 403: chave sem permissão para a ação
- 404: post, comentário ou conversa não existe mais
- 409: `queue_slot_conflict` (mesmo horário) ou texto duplicado nas últimas 24 h na mesma conta
- 413: arquivo grande demais
- 429: limite; mostrar segundos de espera
- 5xx: instabilidade do Zernio

---

## 2. Conectar contas e descobrir o que existe

| Ação | Endpoint |
|---|---|
| Listar perfis | `GET /v1/profiles` → `{profiles[]}` |
| Listar contas conectadas | `GET /v1/accounts` → `{accounts[]}` (cada uma com `_id`, `platform`, `username`, `isActive`, `permissions`, `profilePicture`, `followersCount`) |
| Link OAuth para conectar rede | `GET /v1/connect/{rede}?profileId=…&redirect_url=…` → `{authUrl}` (redes: `instagram`, `tiktok`, `youtube`) |
| Saúde das contas | `GET /v1/accounts/health?profileId=…` → `{summary, accounts[]}` com `needsReconnect`, `tokenValid`, `canPost` |

Dicas:
- Filtre sempre `isActive !== false`.
- Para DMs, só use contas cuja `permissions` esteja vazia ou contenha `manage_messages` / `message.list`. Se não tiver, mostre "reconecte a conta".
- Saúde: cache 60 s, timeout 6 s, sem retry. Faça a leitura sem bloquear a abertura da tela e repita a cada 30 min; mostre uma faixa se `needsReconnect`.

---

## 3. Direct (inbox de DMs)

A Meta só expõe DMs de quem já falou com a conta. Instagram e TikTok têm DM; YouTube não.

### 3.1 Listar conversas
`GET /v1/inbox/conversations?platform=instagram&accountId=…&limit=50&sortOrder=desc&cursor=…`
- `limit` máximo 100; usamos 50.
- Resposta: `conversations[]` (ou `data[]`), `pagination.hasMore`, `pagination.nextCursor`.
- Cache 15 s, timeout 12 s.
- Com várias contas: uma chamada por conta em `Promise.all`, e o cursor guardado **por conta** (mapa `{accountId: cursor}` serializado numa string). Descarte itens cujo `accountId` não bate com a conta consultada.
- Normalização por conversa: `id`, `accountId`, `rede`, `participante` (nome/usuário/foto), prévia da última mensagem, `quando` (`lastMessageAt || updatedTime || updatedAt || createdAt`), `seguindoVoce` (`instagramProfile.isFollower`), `voceSegue` (`instagramProfile.isFollowing`).
- Ordene no cliente por `quando` decrescente.

### 3.2 Abrir uma conversa
- Mensagens: `GET /v1/inbox/conversations/{id}/messages?limit=60&sortOrder=desc&accountId=…&cursor=…` (timeout 12 s, sem cache)
- Detalhe (perfil, seguidor): `GET /v1/inbox/conversations/{id}?accountId=…` (timeout 3 s, **cache 10 min**, falha silenciosa)
- As duas vão **em paralelo**; o detalhe só na primeira página (sem cursor).
- Sempre `encodeURIComponent` no id da conversa. O `accountId` é obrigatório.
- Depois: filtre mensagens vazias (sem texto, anexo, story ou "indisponível") e ordene crescente por data.

### 3.3 Marcar como lida
`POST /v1/inbox/conversations/{id}/read` com `{accountId}`.
- **Consultar mensagens por GET não marca como lida.** Chame o POST só depois de a conversa estar visível.
- Após sucesso, **invalide o cache** da credencial (senão a lista continua mostrando não lida).
- No front guarde a "assinatura" da conversa lida em memória (por usuário + integração + conta) para uma lista atrasada não restaurar o ponto azul. Mensagem nova (texto ou data diferente) volta a contar como não lida.
- Regra do ponto azul: mensagem recebida, não lida e ainda não aberta com sucesso. Mensagem própria nunca mostra ponto. `isRead`/`readAt` confirmado no último item vale mais que contadores antigos.

### 3.4 Enviar mensagem
`POST /v1/inbox/conversations/{id}/messages`
```json
{ "accountId": "…", "message": "texto", "attachmentUrl": "https://…", "attachmentType": "image|video|audio" }
```
- Limite de **1000 caracteres**. Anexo precisa ser `https://`.
- Header `Idempotency-Key` com uma chave gerada no cliente por envio.
- Resposta traz `messageId` (em `data.messageId` ou na raiz).
- Resposta citando (reply): o Seu Estúdio embute a citação no texto, sem alterar a mensagem original.

### 3.5 Áudio
1. `POST /v1/media/upload-direct` (multipart: `file` = WAV, `contentType` = `audio/wav`) → `{url}` (exigir `https://`).
2. Enviar a DM com `attachmentUrl = url` e `attachmentType = "audio"`.
- Gravação no navegador limitada a 120 s e validada como WAV no servidor.

### 3.6 Reações
- Adicionar: `POST /v1/inbox/conversations/{id}/messages/{messageId}/reactions` `{accountId, emoji}`
- Remover: `DELETE …/reactions?accountId=…`
- Lista permitida no app: ❤️ 👍 😂 😮 😢 🔥

### 3.7 Anexos e mídia que expira
`GET /v1/inbox/conversations/{id}/messages/{messageId}/attachments/{indice}?accountId=…&format=json` → `{url}`
- URLs de anexo do Instagram **expiram**. Quando o anexo é "renovável", o app não entrega a URL do provedor: aponta o front para um **proxy próprio** (`/api/direct-anexo`) que pede uma URL nova ao Zernio a cada reprodução e faz streaming (com suporte a `Range` para vídeo).
- Reels compartilhados em DM podem dar 404 ("anexo não está mais disponível"). Alternativa usada: incorporação oficial do permalink num iframe, **validada por domínio e formato** (nunca iframe de URL arbitrária).
- Story respondido: usar `storyReply.storyUrl`; se só houver id, procurar na lista de Stories da conta (`/v1/accounts/{id}/instagram/stories?includeExpired=true&limit=100`). Story expirado mostra aviso compacto.

### 3.8 Mensagens rápidas (respostas prontas)
Não vêm do Zernio: ficam no seu banco (máx. 30 por usuário), com título, texto, gatilho `/atalho` (2 a 20 caracteres) e mídia opcional https.

### 3.9 Polling da conversa aberta (o "quase instantâneo")
Pseudo-código do que roda a cada 15 s:
```
se aba oculta | não está em Direct | sem conversa aberta | passou < 15s desde o último | tem vídeo tocando → sair
buscar mensagens da conversa (GET messages)
assinatura = lista.map(m => `${m.platformId||m.id}:${m.statusEntrega||""}`).join("|")
se assinatura igual e selos (seguindo/segue) iguais → não redesenhar
senão: mesclar (mapa por id), manter mensagens "local-…" que o servidor ainda não devolveu,
       se chegou mensagem recebida nova → registrar como lida
```
Dica para ficar mais ágil que isso: polling de 5 s só na conversa aberta + 30 a 60 s na lista, e disparar um refresh imediato em `focus` e `visibilitychange`.

---

## 4. Comentários

| Ação | Endpoint |
|---|---|
| Posts que têm comentários | `GET /v1/inbox/comments?accountId=…&platform=instagram&sortBy=date&sortOrder=desc&limit=30&cursor=…` → `data[]`, `pagination`, `meta.failedAccounts` (o Zernio guarda essa lista em cache de até 10 min) |
| Comentários de um post | `GET /v1/inbox/comments/{postId}?accountId=…&cursor=…&commentId=…` |
| Responder (público) | `POST /v1/inbox/comments/{postId}` `{accountId, message, commentId?}` |
| Apagar | `DELETE /v1/inbox/comments/{postId}?accountId=…&commentId=…` |
| Ocultar | `POST /v1/inbox/comments/{postId}/{commentId}/hide` `{accountId}` |
| Mostrar de novo | `DELETE` na mesma URL com `?accountId=…` |

- Responder comentário é público e **não conta no limite de DMs**.
- O cursor é opaco; só valide tamanho e caracteres visíveis (`^[\x21-\x7e]{1,4000}$`).
- Aceitar vários formatos de resposta: `comments`, `data.comments` ou `data` como array.

### Automação de comentário para DM (gatilho por palavra)
- Criar: `POST /v1/comment-automations` (tipo `post`, `postId`, `palavra`, `mensagem`, `link`, `textoBotao`)
- Listar: `GET /v1/comment-automations?profileId=…` (resposta em `automations` ou `data`)
- Editar: `PATCH /v1/comment-automations/{id}`; apagar: `DELETE …/{id}`
- Registro: `GET /v1/comment-automations/{id}/logs?limit=50&skip=0` → `logs`, `pagination.total`, `pagination.hasMore`

---

## 5. Métricas (analytics)

Todas as chamadas de `/v1/analytics*` passam pelo limitador de 5 por segundo.

| O quê | Endpoint | Observações |
|---|---|---|
| Números por post | `GET /v1/analytics?platform=…&limit=100&page=1&sortBy=date&order=desc&accountId=…&postId=…&fromDate=…&toDate=…` | modo "rápido": timeout 3 s, sem retry, cache 60 s |
| Painel do período | `GET /v1/analytics/dashboard?platform=…&fromDate=…&toDate=…&topPosts=0&recentPosts=0&compare=previous_period&profileId=…` | totais, `previousTotals`, seguidores, série diária |
| Métricas por dia | `GET /v1/analytics/daily-metrics?platform=…&fromDate=…&accountId=…` → `dailyData[]` | usado para contar posts no período anterior |
| Seguidores atuais/crescimento | `GET /v1/accounts/follower-stats?accountIds=…&fromDate=…` → `accounts[0]` (`currentFollowers`, `growth`) | |
| Histórico de seguidores | `GET /v1/analytics/instagram/follower-history?accountId=…&metricType=time_series&metrics=follower_count,followers_gained,followers_lost&fromDate=…&toDate=…` | **máx. 88 dias** entre início e fim |
| Seguidores online por hora | `GET /v1/analytics/instagram/online-followers?accountId=…` → `days[]` | só perfil com 100+ seguidores; atraso de até 48 h |
| Público (idade, gênero, cidade, país) | `GET /v1/analytics/instagram/demographics?accountId=…&metric=follower_demographics&breakdown=age,city,country,gender&timeframe=this_month` | só 100+ seguidores |
| Melhor horário | `GET /v1/analytics/best-time?platform=…&accountId=…` → `slots[]` | ver conversão de fuso abaixo |
| Frequência × engajamento | `GET /v1/analytics/posting-frequency?platform=…&accountId=…` → `frequency[]` | |
| Vida útil do post | `GET /v1/analytics/content-decay?platform=…&accountId=…` → `buckets[]` | engajamento acumulado por janela após publicar |
| Posts da conta ao vivo | `GET /v1/accounts/{id}/posts?limit=50&page=1` | feed real, ver seção 6 |

### Como o painel de resultados monta tudo
Dispara **12 chamadas em paralelo com `Promise.allSettled`** (números, seguidores, melhor horário, painel, diárias, histórico, online, público, frequência, vida útil, posts ao vivo, stories). Cada bloco falha sozinho e mostra o motivo ("Conecte o Instagram…", "métrica só no Instagram", "precisa de 100+ seguidores") sem derrubar a tela. O resultado inteiro tem **cache de 10 min** (60 s se algum bloco falhou) e há o parâmetro `novo=1` para forçar atualização.

### Armadilhas que já custaram tempo
- **Fuso**: o Zernio conta dias em **UTC**. À noite no Brasil "hoje" já é amanhã lá. Calcule os intervalos no calendário do perfil (fuso do usuário) e envie as datas já convertidas.
- **Melhor horário**: o Zernio devolve `day_of_week` com 0 = segunda e hora em UTC; converta para 0 = domingo no fuso do perfil: `h = (((dow+1)%7)*24 + hour + offset) mod 168`.
- **Views**: use `views || impressions`. Engajamento médio é a média por post, não soma.
- **Reconciliação**: o feed ao vivo define quais posts ainda existem; analytics e histórico de sync podem guardar posts já apagados na rede. Cruze por `platformPostId`, `permalink`/`platformPostUrl` ou `platformAnalytics[].platformPostId`.
- **Número indisponível não é zero**: métricas `pending`/`unavailable` (`syncStatus`) não devem virar 0 nem disparar alertas. Use uma função `numeroDisponivel()` que devolve `null` quando não há dado.
- **Atraso de insights**: a API de insights do Instagram atrasa até 48 h. Rotule projeções como estimativa.
- Só Instagram tem as métricas detalhadas (online, público, histórico). Para TikTok/YouTube, consulte só o que o Zernio oferece.

---

## 6. Feed publicado e Stories

- `GET /v1/accounts/{accountId}/posts?limit=50&page=1`, resposta em `posts` ou `data` (array ou `data.posts`), `pagination.hasMore`.
- O app percorre até **5 páginas** quando `hasMore`, para não perder carrosséis e fotos.
- Enriquecimento com métricas: chama `/v1/analytics` em modo rápido com janela de 365 dias; se falhar, o feed continua sem métricas.
- Cache do feed: 10 s (0 quando o usuário força atualização). O front atualiza a cada 15 s, ao voltar o foco e ao reexibir a aba, e **não** atualiza se o usuário estiver editando ou com modal aberto.
- Stories: `GET /v1/accounts/{id}/instagram/stories?includeExpired=true&limit=100` (cache 10 s).
- Classificação do tipo: `story`, `carrossel` (mais de uma mídia ou `carousel/album`), `reels` (vídeo), `foto`.
- Mídia para o player: tente `mediaItems[i].url`, depois `mediaUrl/videoUrl/media_url`, depois consulte `/v1/analytics?postId=…`. Entregue ao navegador por **proxy do servidor** (a chave não pode ir ao cliente) ou redirect 302 com `Cache-Control: private, no-store`.
- Sincronizar posts externos: `POST /v1/posts/sync-external` com `{accountId}` (tudo) ou `{accountId, url}` (um post).

---

## 7. Publicar e agendar

### 7.1 Upload de mídia
1. `POST /v1/media/presign` `{filename, contentType, size}` → `{uploadUrl, publicUrl}` (exija `https://` nos dois)
2. `PUT uploadUrl` com os bytes e `Content-Type` (timeout longo, 15 min)
3. Use `publicUrl` no post.
- Vídeos: o app remove metadados antes de subir. Limite de 400 MB no compositor.

### 7.2 Criar post
`POST /v1/posts` (com `Idempotency-Key`)
```json
{
  "content": "legenda (omitir se vazio; Story não leva legenda)",
  "mediaItems": [{ "type": "video|image", "url": "https://…", "instagramThumbnail": "https://… (só 1º item)", "thumbnail": "https://… (YouTube)" }],
  "platforms": [
    { "platform": "instagram", "accountId": "…", "platformSpecificData": { } },
    { "platform": "tiktok",    "accountId": "…", "customContent": "legenda própria" },
    { "platform": "youtube",   "accountId": "…", "customContent": "descrição",
      "platformSpecificData": { "title": "…", "visibility": "public|unlisted|private", "madeForKids": false, "categoryId": "…", "containsSyntheticMedia": false, "firstComment": "…" } }
  ],
  "tiktokSettings": { },
  "tags": [],
  "publishNow": true
}
```
- Agendar: troque `publishNow` por `"scheduledFor": "2026-11-20T18:30:00"` + `"timezone": "America/Sao_Paulo"` (horário local do usuário, **sem** `Z`).
- Atualizar: `PUT /v1/posts/{id}` com o mesmo corpo. Se der 404 ao atualizar, recriar.
- Ler: `GET /v1/posts/{id}`. Apagar/cancelar: `DELETE /v1/posts/{id}`.
- Resposta: `dados.post || dados`; guarde `postId` e, por plataforma, `id`/`url` (o link temporário da mídia some em 7 dias, então guarde os links permanentes devolvidos).
- Conflitos: 409 `queue_slot_conflict` (mesmo horário) e texto duplicado em 24 h na mesma conta.

### 7.3 TikTok
Antes de publicar: `GET /v1/accounts/{id}/tiktok/creator-info?mediaType=video|photo`. Use o retorno para: privacidades permitidas, duração máxima, se comentário/dueto/costura estão liberados. **Não assuma "público"** se a consulta falhar; exija escolha explícita de privacidade e consentimento, sem marcar nada automaticamente. Suporta vídeo único, fotos, divulgação comercial e envio para o Creator Inbox como rascunho. Capa: `tiktokSettings.video_cover_image_url`.

### 7.4 YouTube
Um vídeo por publicação; título, descrição (até 5000), visibilidade, "para crianças", categoria, tags, mídia sintética, miniatura (até 2 MB), primeiro comentário. Shorts são classificados pelo próprio YouTube.

### 7.5 Instagram
Reels, fotos, carrosséis, Stories, Reels de teste (`trial`) e capa pela `instagramThumbnail`. Primeiro comentário e opções via `platformSpecificData`.

### 7.6 Lotes
Upload em massa + legendas + espaçamento entre posts (valor + unidade) + hora inicial. Cada item vira um `POST /v1/posts` agendado. Um lote só "conclui" quando todos saem ou terminam com falha/cancelamento; agendado para o futuro mantém o lote aberto.

---

## 8. Webhooks (alertas)

### Criar/atualizar
- Listar: `GET /v1/webhooks/settings` → `webhooks[]`
- Criar: `POST /v1/webhooks/settings`
- Atualizar: `PUT /v1/webhooks/settings` com `webhookId` no corpo
```json
{
  "name": "Meu App · @conta",
  "url": "https://SEU-DOMINIO/api/zernio-webhook/{integracaoId}/{accountId}",
  "secret": "<segredo derivado por HMAC>",
  "events": ["post.published","post.partial","post.failed","post.platform.published","post.platform.failed","account.connected","account.disconnected","analytics.synced","conversation.started","lead.received"],
  "accountIds": ["…"],
  "isActive": true
}
```
Reconcilie pela URL (procure um existente com a mesma URL e faça PUT em vez de duplicar). A chave de API precisa ter permissão dos grupos dos eventos assinados.

### Receber (ordem importa)
1. Leia o **corpo bruto** (limite 256 KB). Não faça parse antes de validar.
2. Header `X-Zernio-Signature` (ou `X-Late-Signature`): HMAC-SHA256 hex do corpo bruto com o secret. Compare com `timingSafeEqual`. Se inválido → **401**.
3. Faça o parse e valide: `id` (string ≤ 200), `event` (string), `timestamp` (data válida).
4. Ignore evento de outra conta (`account.accountId` ou `post.platforms[].accountId`), exceto `webhook.test`.
5. **Deduplique por `id`** (guarde os ids recebidos).
6. **Persista antes de responder 2xx.** Falha transitória → 503 para o Zernio reenviar.
7. Mande o push/notificação no próximo ciclo do worker (fila persistente, até 7 tentativas, remover assinaturas expiradas).
- Segredo por destino: `HMAC(segredoMestre, "alertas-v1/{integracaoId}/{accountId}")`. Assim cada conta tem o próprio secret sem armazenar um por linha.
- No Lovable: Edge Function pública (sem JWT) com `verify_jwt = false`, validando só a assinatura.

### Alertas calculados por polling (cron a cada 5 min)
Marcos de views por vídeo (10 mil, 50 mil, 100 mil, 500 mil, 1 mi), views do dia (100 mil, 500 mil, 1 mi…), comparativo ±40% com ontem (base ≥ 1000), parciais às 10h/14h/18h/22h, fila vencida há 30+ min, conversas não lidas (agrupa a partir de 5, intervalo mínimo 30 min). A primeira coleta só grava a base, sem notificar conquistas antigas. Lacuna maior que 20 min torna o dia "parcial". Mantém os últimos 100 eventos e 90 dias de pontos.

---

## 9. Mapa de rotas internas (como o front fala com o servidor)

| Front → servidor | Faz |
|---|---|
| `GET direct-conversas?novo=1&cursor=` | lista de conversas (todas as contas) |
| `GET direct-mensagens?conversa=&conta=&rede=&cursor=` | mensagens + perfil |
| `POST direct-lida` `{conversa, conta, rede}` | marca como lida |
| `POST direct-responder` `{conversa, conta, texto, anexoUrl, anexoTipo, respostaA, chaveUnica}` | envia DM |
| `POST direct-reacao` `{conversa, conta, mensagem, emoji, remover}` | reação |
| `POST direct-audio` (corpo WAV + headers `x-dm-*`) | áudio |
| `GET direct-anexo?conversa=&conta=&mensagem=&indice=` | proxy de anexo |
| `GET comentarios`, `GET/POST/DELETE comentarios/:postId`, `POST comentarios/:postId/ocultar` | comentários |
| `GET resultados?dias=&novo=` | painel de métricas |
| `GET feed-publicado?rede=&novo=` | feed real |
| `GET midia-publicada?id=&conta=&indice=` | proxy/redirect da mídia do post |
| `GET saude` | saúde das contas |
| `POST /api/zernio-webhook/:integracao/:conta` | recebe eventos |

Sugestão para o Lovable: uma Edge Function por grupo (`direct`, `comments`, `analytics`, `feed`, `publish`, `webhook`), todas usando um módulo `_shared/zernio.ts` com o cliente.

---

## 10. Checklist de implementação para o Lovable

1. Tabela `zernio_connections` (user_id, chave cifrada, profile_id) com RLS; ler a chave só dentro de Edge Functions.
2. `_shared/zernio.ts`: cliente com timeout, retry de GET, limitador 5/s para analytics, cache em memória por `hash(chave+url)`, tradução de erros, `Idempotency-Key`.
3. Sincronizar contas (`/v1/accounts`) e guardar `_id`, `platform`, `username`, `permissions`, `isActive`.
4. Direct: lista (cache 15 s), abrir conversa (mensagens + detalhe em paralelo), marcar lida (e invalidar cache), enviar com idempotência, otimista no front, polling de 15 s (ou 5 s na conversa aberta).
5. Se quiser tempo real de verdade: webhook de mensagem (verificar na doc se existe) → grava no Supabase → Realtime avisa o front.
6. Resultados: `Promise.allSettled`, fuso do perfil, cache 10 min, `novo=1` para forçar.
7. Feed: páginas até 5, reconciliar com analytics, proxy de mídia.
8. Publicação: presign → PUT → `POST /v1/posts`, com `scheduledFor` + `timezone`.
9. Webhook: HMAC sobre corpo bruto, dedupe por `id`, persistir antes do 2xx.
10. Saúde das contas a cada 30 min com faixa de reconexão.

## 11. O que NÃO foi validado

- O fluxo foi testado com dados simulados e com a conta real do autor em uso diário, mas **não há teste automatizado contra a API real do Zernio**.
- TikTok e YouTube: preparados e testados com payloads simulados; publicação real nessas redes não foi confirmada.
- Tempo real por webhook de mensagem **não existe** hoje; o "instantâneo" é polling + cache curto.
- Limites e nomes de campos podem mudar; confirme na documentação oficial: https://docs.zernio.com

## 12. Segurança

- Nunca coloque a chave do Zernio no front, em URL, em log ou no chat.
- Valide todo id vindo do cliente (`^[A-Za-z0-9_-]` com tamanho limitado) antes de montar URL do Zernio, e use `encodeURIComponent`.
- Proxy de mídia: só entregue URLs `https://` de domínios esperados (CDN da Meta, etc.), nunca uma URL qualquer recebida do cliente.
- Iframe de Reels: só permalink do Instagram validado por domínio e formato.

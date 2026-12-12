# VexaSpam → Reels em massa: como funciona (verificação ao vivo)

Documento de engenharia do fluxo de **Postagem em Massa** do VexaSpam SaaS
(`http://127.0.0.1:8000/reels-em-massa`), com arquivo e linha da instalação em
`C:\Users\devzxx\AppData\Local\Programs\VexaSpam`. Complementa `vexa-spec.md`
(criação de conta, story, destaque e acervo).

## 0. Como isto foi verificado

- Suíte iniciada por `run.py` (Python embutido `python\python.exe run.py`):
  VexaSpam em `127.0.0.1:8080`, SaaS Laravel em `127.0.0.1:8000`, motor do
  Criador em `127.0.0.1:8765`, `queue:work` e `schedule:work` em background
  (`run.py:277-495`, `:517-586`).
- Login unificado é o do painel 8080 (`AuthController::showLoginForm` redireciona
  para `http://127.0.0.1:8080/login`, `AuthController.php:38`). O login da API
  devolve `sso_url` (`backend/app.py:2572`); o Laravel valida o token em
  `AuthController::ssoLogin` (`:70-206`) e cria a sessão.
- `GET /reels-em-massa` respondeu **200**, título
  `Postagem em Massa Reels - VexaSpam · Instagram Suite`, 76 KB de HTML, e a tela
  renderizou no navegador (contas/mídias vazias porque o banco local está limpo).
- Sem sessão, a rota redireciona para `8080/login` — por isso uma aba aberta sem
  login (ou com os servidores parados) aparece vazia/escura.

## 1. Rotas

| Rota | Handler | Ref |
| --- | --- | --- |
| `GET /reels-em-massa` | `BulkPostController::bulkReels` | `routes/web.php:88` |
| `POST /reels-em-massa/post` | `BulkPostController::postBulkReels` | `routes/web.php:91` |
| `GET /reels-de-teste` / `POST /reels-de-teste/post` | `trialReels` / `postTrialReels` | `:94-95` |
| `GET /feed` / `POST /feed/post` | `feed` / `postFeed` | `:97-98` |
| `GET /agendamento` (+ ações) | `scheduler`, `processQueueNow`, `cleanStuckPosts`, `destroy`, `clearScheduler` | `:105-111` |
| `POST /biblioteca/upload` | `MediaLibraryController::upload` | `:116` |
| `POST /biblioteca/gerar-legendas` | `generateCaptions` (Gemini) | `:124` |

`/stories` e `/destaques` são redirecionados para `/reels-em-massa`
(`routes/web.php:100-101`): no SaaS essas telas não existem, story só sai pelo
Criador ou por `publication_type=story` neste formulário.

## 2. Tela (`resources/views/posts/bulk-reels.blade.php`)

Formulário `POST` para `reels.post` (`bulk-reels.blade.php`, `<form id="bulk-post-form">`):

| Campo | Tipo/default | Comportamento |
| --- | --- | --- |
| `media_ids[]` | checkbox por mídia | uma ou várias mídias da biblioteca |
| `caption_mode` | hidden `single` | backend também aceita `per_media` |
| `caption` | textarea, 0/2200 | aceita Spintax `{a\|b}` e separador `---`/`===` entre legendas |
| `publication_type` | radio `reel` (padrão), `story`, `feed` | Story mostra os campos de link |
| `link_url` / `link_text` | texto / `maxlength=40` | só no Story + Link; backend aceita 500/50 |
| `interval` | range 0–600, passo 10, default **120 s** | botões 0 / 30 / 60 / 120 / 240 |
| `auto_vary_caption` | checkbox marcado | varia legenda/hashtags por conta |
| `uniquify` | hidden `1` | sempre ligado nesta tela |
| `accounts[]` | checkbox por conta ativa | "Selecionar todas" |
| `operation_id` | hidden (filtro de Operação/Modelo) | separa contas e mídias por operação |

Auxiliares de UI: "Gerar com IA" (`generateAiCaptionsBulkReels`), hashtags
rápidas (`insertHashtagBulk`), contador de caracteres, atualização do rótulo do
botão conforme o intervalo, `togglePubType` e `toggleSelectAll`.

## 3. Entrada (`BulkPostController::postBulkReels`, `:60`)

Validação (`:72-102`):

- `media_id`/`media_ids` pertencem ao usuário; pelo menos 1 mídia válida (`:104-115`).
- `accounts` obrigatório, cada conta ativa e do usuário (`:80-82`).
- `caption` 2200; `link_url` 500; `link_text` 50; `interval` inteiro ≥ 0;
  `publication_type in reel,story,feed,carousel`; `is_trial`; `schedule_mode in manual,preset`;
  `preset_total_posts 1..500`, `preset_interval_unit in minutes,hours,days`.
- `validatePostingOperationSeparation` (`:122`) impede misturar conta/mídia de
  operações diferentes quando `operation_id` é informado (`:1707`).
- Conta com **mais de 50 posts pendentes** é pulada com aviso; se todas forem
  puladas, o envio falha (`:197-222`).
- Deduplicação: mesma conta + mídia + tipo a menos de **±30 s** não cria de novo
  (`createPostUnlessDuplicate`, `:1465-1496`).
- Lock de submissão `bulk-post-submit:{user}` por 8 s (`:274`, `:430`) para dois
  cliques não duplicarem a grade.

## 4. Legendas

- `SpintaxService::splitRawCaptions` separa blocos por `---`/`===` (`:163`).
- `single` escolhe o bloco pelo índice da postagem; `per_media` usa
  `captions[mediaId]` e cai para a legenda única (`:168-175`).
- Com Spintax: `process()` sorteia as opções e `polishCaption()` ajusta espaços,
  hashtags e emojis (`:181-183`).
- Sem Spintax e com `auto_vary_caption`: `diversifyStaticCaption()` gera variação
  determinística por conta/postagem (`:185-187`); a mesma semente evita legendas
  idênticas entre contas.
- "Gerar com IA": `CaptionGeneratorService` extrai um frame do vídeo (ou usa a
  imagem) e chama Gemini com visão (`gemini-1.5-flash/1.5-pro/2.0-flash`),
  cache de 24 h e rotação de `GEMINI_API_KEY_1..3` (`CaptionGeneratorService.php:18-45`,
  `:131-155`; endpoint `MediaLibraryController::generateCaptions`, `:560-594`).

## 5. Agendamento

Três caminhos, todos gravando linhas `scheduled_posts` com `status=pending`.

### 5.1 Manual / imediato (`:404-473`)

- Início = agora, ou `start_date`+`start_time` no fuso do pedido (padrão
  `America/Sao_Paulo`); horário no passado é recusado (`:409-423`).
- **Imediato** quando não há data, `interval = 0` e nenhuma conta em aquecimento
  (`:406`).
- Ordem **round-robin**: para cada mídia, uma postagem em cada conta
  (`:433-465`). O atraso é `globalStep * interval` **em segundos** (`:442-444`).
- Conta em aquecimento (`is_warmup_active`) tem o horário empurrado por
  `nextPublishAt()` (`:446-448`).
- Toda linha sai com `is_unique = true` (`:459`).

### 5.2 Preset por conta (`schedule_mode=preset`, `scope=per_account`, `:277-339`)

- Rodadas = nº de mídias, ou `preset_total_posts` se `repeat`.
- Em cada rodada **todas as contas publicam a mesma mídia** (r-ésima mídia,
  `:288`), com defasagem aleatória entre contas: 20–360 s, calculada como até 70%
  da janela da rodada (`:297-316`), e ordem das contas rotacionada a cada rodada
  (`:291-295`).
- Intervalo entre rodadas: minutos, horas ou dias (`:265-269`).

### 5.3 Preset total (`scope=total`, `:340-381`)

- Uma postagem por passo, alternando as contas (`:346`), mídia `step % n`
  (`:357`), horário `base + step * intervalo` (`:350-351`), jitter de 10–45 s
  (`:353-355`).

Depois de inserir tudo, dispara o processador em background (`:389`, `:473`).

## 6. Fila e execução

`ScheduledPost::processPendingPosts` (`ScheduledPost.php:385-405`):

- Recupera `running` travado há 15 min (`recoverStaleRunningPosts(15)`, `:387`).
- Pega no máximo **100** posts `pending` com `scheduled_at <= agora` de contas
  ativas, em ordem de horário (`:389-398`).
- Lock por post (600 s, `:401`) e, dentro, lock por conta (600 s, `:411`).
- Claim atômico `pending → running` com `update ... where status='pending'`
  (`:420-429`) — duas execuções não publicam o mesmo post.
- Se nada concluir, o `finally` devolve para `pending` (`:532-543`).

Quem chama:

- `posts:process-queue --daemon` disparado no submit (`BulkPostController.php:1501-1523`,
  `cmd /c start /B ... > NUL` no Windows), com lock de 300 s, até 720 ciclos,
  5 s entre ciclos (`ProcessPostsQueue.php`).
- Agendador do Laravel a cada minuto: `ScheduledPost::processPendingPosts()`
  (`routes/console.php:19-21`), com `withoutOverlapping(5)`.
- Botão "Processar agora" em Agendamento (`BulkPostController::processQueueNow`, `:1041-1057`).

## 7. Publicação

`processPendingPost` (`ScheduledPost.php:409-544`) decide o motor:

1. **Token Meta** (`isTokenBased`) → Graph API primeiro (`:477-505`).
2. **Sessão/cookies** → Private Web API (`:507-530`).
3. Se o primeiro falhar e houver o outro, faz fallback.
4. **Trial Reel** só publica por Graph API; sem token é abortado para não cair no
   feed comum (`:464-474`).

### 7.1 Reels por Private Web API (`publishReel`, `InstagramPrivateStoryService.php:542-755`)

Preparação do vídeo, em ordem:

- Imagem enviada como Reels vira MP4 9:16 de 5 s com áudio silencioso via FFmpeg
  (`:558-575`).
- Vídeo sem trilha de áudio recebe AAC silencioso (`:576-593`) — sem isso o
  transcode do Instagram falha.
- Proporção > 0,85 é reencodada para 1080×1920 (`:595-603`).
- `ensureOptimizedVideoForProxy` reduz o arquivo para upload por proxy (`:606-610`).
- Dimensões/duração reais vêm de `ffprobe` (`:612-616`).

Upload:

- `upload_id = round(microtime(true) * 1000)` (`:620`).
- `POST https://www.instagram.com/rupload_igvideo/{upload_id}_0_{rand}`
  (`:625`) com `X-Entity-Type: video/mp4`, `X-Entity-Name: fb_uploader_{id}`,
  `X-Entity-Length`, `Offset: 0`, `Content-Type: video/mp4` e
  `X-Instagram-Rupload-Params` (`:627-645`):
  `client_submitting_time`, `is_clips_video=1`, `is_sidecar=0`, `media_type=2`,
  `upload_id`, `upload_media_duration_ms`, `upload_media_height`,
  `upload_media_width`.
- Capa: usa a capa escolhida na biblioteca ou extrai um frame aleatório entre
  ~0,3 s e ~2 s (`:663-681`), limpa metadados com `ImageMetadataCleanerService` e
  sobe em `rupload_igphoto/{upload_id}_0_{rand}` com
  `media_type=1`, `is_sidecar=0` (`:692-708`). Fallback extremo: JPEG sólido 720×1280
  via GD (`:682-689`).

Configure:

- `POST /api/v1/media/configure_to_clips/` (`:734-741`) com
  `upload_id`, `source_type=4`, `caption` polida, `clips_share_preview_to_feed=1`,
  `video_subtitles_enabled=0`, `client_timestamp`, `timezone_offset` do país do
  proxy, `poster_frame_index` aleatório 5–25, `length`, `width`, `height`,
  `is_clips_video=1`, `disable_comments=0`, `like_and_view_counts_disabled=0`
  (`:711-726`).
- `configureVideoWithRetry`: até **25 tentativas a cada 3 s** quando o corpo fala
  em `transcode`, `processing`, `media_is_processing`, `media_needs_reupload`,
  `retry_later`, `wait`, erros cURL 28/52/56, conexão resetada ou HTTP
  202/429/502/503/504 (`:1407-1457`). Nunca converte para feed: o endpoint é
  sempre `configure_to_clips`.
- Corpo é `application/x-www-form-urlencoded` com `PHP_QUERY_RFC3986`
  (espaço `%20`, `#` `%23`) (`:1419`).

Headers (`getStealthHeaders`, `:159-197`): UA de pool escolhido por
`crc32(username) % pool` (`:65-67`), `X-IG-App-ID`, `X-CSRFToken`, `Cookie`,
`X-Requested-With`, `X-ASBD-ID: 129477`, `Origin/Referer` do Instagram,
`sec-ch-ua`, `sec-fetch-*` e `Accept-Language` derivado do país do proxy
(`:132-143`). Proxy: `setProxy` explícito ou o `creation_proxy` da conta
(`:50-70`).

Sucesso grava `status=success`, `posted_at`, `ig_media_id`, legenda final e
chama `recordWarmupPublication` (`ScheduledPost.php:1060-1069`).

### 7.2 Reels por Graph API (`processGraphApiPostDirect`, `:549-850`)

- Token IGAA é renovado proativamente após 20 dias (`:555-569`).
- Vídeo é limpo/transcodificado ou "uniquificado" e servido por URL pública
  (`media/unique/...`, `:604-716`); imagem vira vídeo 9:16 de 5 s (`:674-695`).
- `MetaGraphApiService::publishReel(igUserId, token, mediaUrl, caption, [], proxy,
  coverUrl, isTrial, trialStrategy, thumbOffsetMs)` (`:817-828`).
- Trial usa `is_trial` + estratégia `SS_PERFORMANCE`/`MANUAL` (`:133-160`).

### 7.3 Erros e retentativas (`handlePublishError`, `:1119-1242`)

- Traduz `checkpoint_required`, `accounts/suspended`, `This user is inactive`,
  `(#200)/OAuthException` (`:1150-1159`).
- Classifica a conta como fora do ar (`classifyFailureStatus`) e desliga a conta
  para checkpoint/suspensão/token revogado, sem retentar (`:1209-1218`).
- Falha transitória (429/5xx, rate limit, timeout, proxy, cURL 7/28/35/52/56,
  connection reset, CDN etc.): volta para `pending` com backoff de **5 min** na
  1ª e **15 min** na 2ª; na 3ª falha vira `failed` (`:1220-1241`).
- Cron a cada 5 min reabre `failed` com `attempts < 3` e `retry_after` vencido
  (`routes/console.php:29-43`).
- Cron a cada 5 min recupera `running` travado (`:47-49`); diariamente apaga
  `failed` com 3+ tentativas e 7+ dias (`:53-60`).

## 8. Biblioteca de mídia (`MediaLibraryController::upload`, `:47-215`)

- Aceita `jpg/jpeg/png/webp/mp4/mov/avi/m4v`, até **2 GB**
  (`max:2097152` KB), individual (`file`) ou lote (`files[]`) (`:73-83`).
- Nome aleatório de 40 caracteres; tudo em `public/media` (`:117-123`).
- Vídeo: `cleanForLibraryUpload` remove metadados/assinatura x264 e injeta
  assinatura Apple (`:130-135`); capa é um frame em 0,5 s (`:149-182`), limpa,
  com fallback para uma imagem pública se o FFmpeg falhar.
- Imagem: `ImageMetadataCleanerService::clean()` (`:134`).
- Capa pode ser trocada depois (`setCover` `:260`, `setCoverAll` `:340`).
- `VideoUniquifierService::uniquify` (`:128-260`) aplica, por conta/semente:
  velocidade 0,962–1,038, zoom 1,05–1,11, faixa inferior, blur 7–12, EQ/grain
  derivados da conta (`VideoUniquifierService.php:147-197`, `:329-349`), com
  fallback "safe" se o filtro completo falhar.

## 9. Conta e sessão

- Conexão por cookies/sessão (`InstagramAccountController::connectSession`,
  `:144-231`): valida `sessionid` via `web_form_data`, guarda `cookies` como texto
  (JSON do Cookie-Editor/Playwright ou `sessionid` puro), `csrf_token`,
  `ds_user_id`, `connection_type=session`.
- `getAccountCookies` prefere o JSON completo e cai para
  `session_id`+`csrf_token`+`ds_user_id` (`InstagramPrivateStoryService.php:2011-2026`).
- Proxy "de ouro": mesma proxy de nascimento (`creation_proxy`) com auto-healing
  e fallback para o pool (`ScheduledPost.php:183-201`).
- Warmup (`InstagramAccount.php:303-349`): `nextPublishAt` respeita
  `warmup_next_post_at` e o último post pendente + `warmup_interval` (120 min por
  padrão); `recordWarmupPublication` incrementa o contador e encerra quando
  atinge `warmup_limit`. O formulário de Reels usa isso automaticamente; o modo
  preset só respeita com `preset_respect_warmup`.

## 10. Agendamento (tela) vs Reels em massa

A tela `/agendamento` é a dona do modo **preset** (campos `schedule_mode`,
`preset_count_scope`, `preset_total_posts`, `preset_repeat_mode`,
`preset_interval_value/unit`, `preset_start_*`, `humanize`,
`preset_respect_warmup`) e da fila: listar, processar agora, limpar travados,
descartar trial, apagar e limpar tudo (`routes/web.php:105-111`).
A tela `/reels-em-massa` usa o modo manual com intervalo em segundos.

## 11. Resumo do que o Vexa faz de diferente

1. **Upload direto no Instagram pelo servidor** (`rupload_igvideo` +
   `configure_to_clips`), sem navegador e sem depender do Chrome do usuário.
2. **Capa própria em upload separado** (`rupload_igphoto` com o mesmo
   `upload_id`) — story/reels sem capa costuma ser descartado.
3. **Paciência de transcode**: até 25 tentativas de configure, e o endpoint nunca
   é trocado por feed comum.
4. **Grade anti-cluster**: round-robin + jitter + ordem rotacionada + aquecimento.
5. **Variação por conta**: Spintax resolvido individualmente, legenda estática
   diversificada e vídeo reencodado com semente por conta.
6. **Fila com claim atômico, locks por post/conta, backoff 5/15 min, recuperação
   de travados e limite de 50 pendentes por conta.**

# VexaSpam → Hydra Scale: especificação de extração (Instagram)

Documento de engenharia do que o VexaSpam faz na criação de conta Instagram, no story com link,
no destaque, na limpeza de metadados e no acervo de fotos — com arquivo e linha — e o que falta
no Hydra para replicar.

## 0. Base analisada

| Origem | Raiz |
| --- | --- |
| Vexa (instalação rica) | `C:\Users\devzxx\AppData\Local\Programs\VexaSpam` |
| Vexa (cópia extraída, subconjunto) | `C:\Users\devzxx\Documents\Projeto Padrão\posteasy\VexaSpam_extraido` |
| Hydra (destino) | `C:\Users\devzxx\Documents\SEUESTUDIO-novo` |

No texto abaixo, `saas_instagram/...`, `criador/...` e `backend/...` são relativos à raiz do Vexa.
Linhas citadas são as da instalação em `Programs\VexaSpam`.

Arquitetura real do Vexa (dois motores distintos, não um):

1. **Motor "criador"** — Selenium/Camoufox + API HTTP local em `127.0.0.1:8765`
   (`criador/server.py`). Faz cadastro, personaliza perfil, publica story e cria destaque
   dentro da página autenticada, via `execute_async_script`.
2. **Motor SaaS** — PHP/Laravel chamando as rotas privadas do Instagram por cURL
   (`app/Services/InstagramPrivateStoryService.php`), sem navegador. Faz story + destaque
   em lote para contas que já têm cookies (`sessionid`, `csrftoken`, `ds_user_id`).

Os dois caminhos divergem em detalhes (posição do badge, headers, corte do destaque). Estão
separados nas seções 3.1 e 3.2.

---

## 1. Criação de conta Instagram

### 1.1 Orquestração

| Etapa | Arquivo:linha | O que acontece |
| --- | --- | --- |
| Painel Laravel → engine | `saas_instagram/app/Http/Controllers/CriadorController.php:14` | `$engineUrl = 'http://127.0.0.1:8765'` |
| Envio do lote | `CriadorController.php:593` | `POST /start` com timeout 60s |
| Injeção de código | `CriadorController.php:665` | `POST /code` (timeout 4s) |
| Config ao vivo | `CriadorController.php:727` | `POST /config` |
| Rotas do engine | `criador/server.py:2427` (`do_GET`), `:2501` (`do_POST`) | `/start`, `/config`, `/code`, `/gerar`, `/status`, `/stop` |
| Chaves aceitas | `criador/server.py:1930` | tuple `_CONFIG_KEYS` (whitelist de config) |
| Defaults | `criador/server.py:106-125` | bio spintax, `auto_story`, `story_link`, `story_link_text`, `highlight_title="VIP"`, `browser_engine="camoufox"` |

Validação de entrada no painel: `CriadorController.php:323-365`. Limites relevantes:
`qtd 1..5000`, `concorrencia 1..10`, `delay 2..300`, `bio_spintax` e `bio_link` até 1000,
**`story_link` até 1000**, **`story_link_text` até 200** (`:358-359`),
`browser_engine in camoufox,dolphin,builtin,chromium` (`:360`).

### 1.2 Dados da conta (payload interno)

O engine monta um dicionário `dados` por conta. Chaves usadas no cadastro
(`criador/core/instagram_bot.py:4703-4717`):

| Chave | Origem / regra | Ref |
| --- | --- | --- |
| `email` (ou `phone`) | lista do usuário, catchall, tempmail ou SMS | `instagram_bot.py:4706`, `:4761-4799` |
| `senha` | padrão do lote ou única | `server.py:1939-1942` |
| `nome_completo` | `gerar_pessoa()` (nome + sobrenome) | `criador/utils/generators.py:130` |
| `username` | derivado do e-mail/lista, com alternativas | `generators.py:210` |
| `dia`, `mes`, `ano` | `gerar_data_nascimento()` — **idade 21 a 35** | `generators.py:93`, defaults de segurança `15/6/1998` em `instagram_bot.py:4715-4717` |
| `sexo` | `F`/`M` (não vai ao formulário; afeta nome/avatar) | `server.py:1938` |
| `avatar_path` | foto do acervo ou avatar gerado | `instagram_bot.py:8512-8530` |
| `bio_spintax`, `bio_link` | bio com spintax e link externo | `server.py:106-107`, `instagram_bot.py:8506-8507` |
| `story_link`, `story_link_text`, `highlight_title` | story opcional do dia 0 | `server.py:1269-1276` |
| `auto_avatar`, `auto_bio`, `auto_story`, `perfil_profissional`, `auto_meta_oauth` | flags de fluxo | `server.py:105-120` |

`sexo` também define o primeiro nome no gerador (`generators.py:353`, `extrair_dados_relevantes`).

### 1.3 Preenchimento do formulário

Campos canônicos, na ordem de preenchimento — `instagram_bot.py:128`:

```python
SIGNUP_FIELD_KINDS = ("email", "password", "full_name", "username")
```

Fluxo (`_exec_preencher_formulario_principal`, `instagram_bot.py:4703`):

1. Localiza os 4 campos (`:4722`); se a página for o formulário progressivo de 3 campos,
   aceita o subconjunto e preenche só a primeira etapa (`:4741-4749`).
2. Bloqueia envio se o mapeamento estiver ambíguo (dois campos apontando para o mesmo elemento) — `:4756-4758`.
3. Preenche email/celular (`:4801-4805`), senha (`:4809-4812`), nome (`:4813+`), usuário.
4. Data de nascimento é preenchida fora do formulário principal, na tela seguinte.
5. Verificação por código: termos aceitos em `CONFIRMATION_REQUIRED_TERMS` (`:151+`);
   indisponibilidade de @ em `USERNAME_UNAVAILABLE_TERMS` (`:130-149`), com até
   `USERNAME_MAX_REPLACEMENTS = 10` tentativas (`:129`).

O Hydra já cobre essa parte com seletores mais modernos (combobox `role=combobox`, pt-PT, código
por e-mail): `extensao-story/maturador-content.js:82-201`. Não é lacuna.

### 1.4 Pós-cadastro (perfil)

| Ação | Ref | Detalhe |
| --- | --- | --- |
| Personalizar perfil | `instagram_bot.py:8494` (`_personalizar_perfil_inline`) | mesma sessão Selenium; sem trocar browser |
| Foto de perfil | `instagram_bot.py:8512-8530` | usa `avatar_path`; se ausente, `get_or_create_avatar()` do acervo |
| Bio + link | `instagram_bot.py:8506-8507` | spintax resolvido antes; `bio_link` = `external_url` |
| Conta profissional | `instagram_bot.py:9754` (`_converter_perfil_profissional_inline`) | clica "Criador" (`:9899-9904`), escolhe categoria (`:9916-9922`), conclui (`:9936-9953`) |
| Story do dia 0 | `instagram_bot.py:11352` | chama `_postar_story_inline(dados)` |
| OAuth Meta | `instagram_bot.py:10864-10898`, `:11070` | fluxo de convite de testador; grava `connection_type='creator'` |

Categoria profissional não é um campo de texto: é uma lista de rótulos clicáveis, com fallback
por XPATH em `Artista / Criador digital / Empreendedor(a)` (`instagram_bot.py:9922`).
O Hydra já implementa o passo (`maturador-content.js:357`), com lista de categorias própria.

---

## 2. Camada anti-fingerprint (o "cloaker")

**Não existe cloaker no Vexa.** `grep -ri cloaker` só encontra rótulos cosméticos de UI
(`navigator.webdriver (Cloaked)`). A camada real é composta de cinco peças:

| Camada | Arquivo:linha | O que faz |
| --- | --- | --- |
| Motor de browser | `criador/core/selenium_manager.py:141` | `browser_engine = "camoufox"` ou `"dolphin"`; Camoufox C++ é o padrão |
| Início Camoufox | `selenium_manager.py:509-720` | baixa binário se faltar (`:518-522`), bridge de proxy autenticado (`:577-579`), PAC para OAuth (`:387-411`), prefs Firefox (`:654`) |
| Purga do driver | `selenium_manager.py:50` → `core/binary_patcher.py` | `get_stealth_chromedriver_path()`: binário com `cdc_`/`wdc_` removidos |
| Injeção CDP | `criador/core/stealth_scripts.py:82` (`generate_stealth_injection`) | script único injetado antes do load |
| Hardware real | `criador/core/hardware_profiles.py:11` (`HARDWARE_PROFILES`) | GPU/renderer/cores/memória/resolução/DPR coerentes entre WebGL, WebGL2 e shader precision; evita repetir a mesma família em sequência (`:9`) |
| Proxy sticky | `backend/uploader/proxy_manager.py:7-99` | proxy por conta, queima em `403/429/502/503/504` e em `captcha/blocked/checkpoint/waf/forbidden` (`:11-12`), failover para `standby` do mesmo `user_id` (`:72-95`) |
| Geo do proxy | `selenium_manager.py:435` (`_probe_proxy_exit_geo`) + `:220` (`_resolve_proxy_geo_with_source`) | consulta `ip-api.com` e `ipwho.is`, alinha timezone/locale ao IP de saída |

Itens injetados por `generate_stealth_injection` (ordem do arquivo):

| Item | Linha | Detalhe |
| --- | --- | --- |
| Purgar `$cdc_`, `$wdc_`, `$vex_`, `webdriver` | `:141-152` | varre `window`/`document` |
| `navigator.webdriver` | `:154-170` | redefine no `Navigator.prototype` e apaga a instância |
| `hardwareConcurrency` / `deviceMemory` | `:234-240` | valores do perfil, getter "nativo" |
| WebGL/WebGL2 vendor+renderer | `:258-285` | `UNMASKED_VENDOR_WEBGL` / `UNMASKED_RENDERER_WEBGL` |
| `plugins` / `mimeTypes` | `:382-445` | `FakePluginArray` com plugins reais |
| `mediaDevices.enumerateDevices` | `:491-513` | lista de dispositivos de câmera/mic |
| `getBattery` | `:522-523` | objeto de bateria |
| `userAgentData` | `:555-581` | brands/plataforma |
| Timezone + `getTimezoneOffset` | `:590-618` | `Intl.DateTimeFormat` com `timeZone` do proxy |
| `navigator.language(s)` | `:623-627` | locale do proxy, sem `pt-BR` contraditório |
| `permissions.query` | `:637-639` | notificação/geolocalização coerentes |

No caminho SaaS (cURL, sem browser) o equivalente é só HTTP: pool de UA Chrome 134–136
(`app/Services/InstagramPrivateStoryService.php:15-20`), UA fixo por sessão para não trocar no
meio da publicação (`:32-38`) e headers completos em `getStealthHeaders` (`:159-197`):
`X-IG-App-ID: 936619743392459`, `X-ASBD-ID: 129477`, `Origin`/`Referer` do Instagram,
`sec-ch-ua` derivado da versão real do UA (`:163-164`, `:178`), `sec-ch-ua-mobile: ?0`,
`accept-language` resolvido pelo país do proxy (`:167`, `resolveAcceptLanguageHeader` em `:132-143`,
`resolveProxyCountryCode` em `:97`).

Timezone em segundos para o configure, por país do proxy — `:145-154`.

**Colisão de nome no Hydra:** `lib/cloaker.mjs` é outra coisa (cloaking de bio/redirect de bot,
`ESTUDIO_CLOAKER_SEGREDO`, assinatura de cookie). Não corresponde a esta camada.

---

## 3. Story com link + destaque

### 3.1 Caminho do bot (Selenium, dentro da página)

**a) Queima do badge na imagem** — `instagram_bot.py:9084` (`_burn_link_sticker_on_image`).

| Parâmetro | Valor | Linha |
| --- | --- | --- |
| Texto exibido | `story_link_text`; senão host do link em maiúsculas; senão `SAIBA MAIS` | `:9102-9109` |
| Truncamento | >35 chars → `[:32] + "..."` | `:9111-9112` |
| Fonte texto | `segoeuib.ttf` / `arialbd.ttf` / `calibrib.ttf` / `arial.ttf`, tamanho 46 | `:9116-9124` |
| Fonte emoji | `seguiemj.ttf` / `SegoeUIEmoji.ttf`, tamanho 44 | `:9131-9141` |
| Separação texto/emoji | chunks por `ord(ch) > 0x2300` | `:9143-9159` |
| Ícone | `assets/link_icon_official.png`, altura 44, LANCZOS; fallback 48px | `:9175-9193` |
| `gap` / `pad_x` | 22 / 44 | `:9194-9195` |
| `pill_h` | **108** | `:9196` |
| `radius` | **28** | `:9197` |
| `pill_w` | `max(380, min(w-100, texto+ícone+gap+2*pad))` | `:9198` |
| Posição | `cx = w//2`, `cy = int(h*0.65)` | `:9200-9201` |
| Cor do ícone | `(42, 140, 206)` — #2A8CCE | `:9174` |

O badge é queimado nos pixels **e** o mesmo link vai como sticker JSON no configure (é assim que
o Instagram aceita o sticker sem editor: o pixel garante o visual, o JSON garante o clique).

**b) Publicação** — `instagram_bot.py:9256` (`_postar_story_inline`), bloco JS em `:9420-9627`.

| Passo | Detalhe | Linha |
| --- | --- | --- |
| Tokens | `csrftoken` do cookie, `fb_dtsg` do HTML/`DTSGInitialData`, `jazoest = "2"+soma(chars)`, `X-IG-WWW-Claim` de `sessionStorage.www-claim-v2`, `rollout_hash` de `__spin_r` | `:9441-9483` |
| Upload | `rupload_igphoto/{entity}` em `i.instagram.com` e fallback `www.instagram.com` | `:9496-9521` |
| Corpo upload | `upload_id`, `media_type:1`, `upload_media_width/height` | `:9487-9492` |
| Headers upload | `x-entity-name`, `x-entity-type: image/jpeg`, `x-entity-length`, **`x-ig-app-id: 936619743392459`**, `x-instagram-rupload-params` | `:9506-9516` |
| Pausa | 1.5–2.7s aleatórios antes do configure | `:9528` |
| Configure | `POST /api/v1/media/configure_to_story/` com `upload_id`, `configure_mode=1`, `caption=""`, `fb_dtsg`, `jazoest` | `:9530-9566` |
| Headers configure | `x-asbd-id: 129477`, `x-requested-with`, `x-csrftoken`, `x-ig-app-id`, `x-ig-www-claim`, `x-instagram-ajax: rollout_hash` | `:9557-9563` |
| Sticker link | `{x:0.5, y:stickerY, width:stickerW, height:stickerH, rotation:0, link_type:"web", url, custom_title?}` | `:9538-9547` |
| Campos do sticker | `story_link_stickers` (JSON array), `story_sticker_ids` = `["link_sticker_default"]`, `story_cta` = `[{links:[{webUri}]}]` | `:9548-9550` |
| Normalização | `stickerW/H/Y` vêm do retorno do burn (`:9388-9393`, `:9640-9642`) | `:9388-9393` |
| Destaque | `POST /api/v1/highlights/create_reel/` | `:9594` |

**c) Destaque criado na mesma sessão** — `instagram_bot.py:9573-9610`.

```text
source        = "self_profile"
creation_id   = str(Date.now())
_uid          = ds_user_id do cookie
cover         = {"media_id": rawMid}
title         = hlTitle            # highlight_title, default "VIP"
media_ids     = [rawMid]           # id sem sufixo _uid
fb_dtsg       = fbDtsg
jazoest       = jazoest
```

Antes: pausa de 4.8–7.0s para propagação (`:9580`). `rawMid` é `media_id.split("_")[0]` (`:9576`).
Sem `crop_rect` neste caminho.

### 3.2 Caminho SaaS (cURL, sem browser)

| Ação | Arquivo:linha |
| --- | --- |
| Story foto | `app/Services/InstagramPrivateStoryService.php:1131` (`publishPhotoStory`) |
| Story vídeo | `:1228` (`publishVideoStory`) |
| Sticker JSON | `:1340` (`attachStoryLinkStickerParams`) |
| Badge (GD) | `:1519` (`generateNativeStickerBadge`) |
| Queima em foto | `:1603` (`burnLinkStickerOnImage`) |
| Queima em vídeo | `:1641` (`burnLinkStickerOnVideo`) |
| Criar destaque | `:1690` (`createHighlight`) |
| Story + destaque | `:1793` (`createHighlightFromMedias`) |

Sticker JSON completo (`:1356-1387`) — todos os campos:

```json
{
  "x": 0.50, "y": 0.62, "z": 0, "width": 0.68, "height": 0.08,
  "rotation": 0.0, "type": "story_link", "sticker_type": "story_link",
  "is_sticker": 1, "is_pinned": 0, "is_hidden": 0,
  "selected_index": 0, "tap_state": 0, "tap_state_str_id": "link_sticker_default",
  "link_type": "web",
  "url": "<link>", "web_uri": "<link>", "webUri": "<link>",
  "link_title": "<texto ou host>", "custom_title": "<texto ou host>",
  "display_url": "<host sem www>",
  "story_link": { ...mesmos campos... }
}
```

Campos do configure (`:1389-1401`): `story_link_stickers`, `tap_models` (mesmo array),
`story_sticker_ids = "link_sticker_default"` (string, não array),
`story_cta = [{"links":[{"webUri":..,"web_uri":..}]}]`.

Badge SaaS (`:1519-1597`): `r = targetHeight/2` (pílula), `badgeWidth = max(260, min(950, content+2*padX))`,
`fontSize = targetHeight*0.36`, `iconSize = 0.44*H`, `gap = 0.16*H`, `padX = 0.40*H`,
sombra preta alfa 105, fundo branco, ícone #0095F6 `(0,149,246)`.
Na foto: `badgeH = max(76, int(h*0.052))`, `posY = 0.62`, `imagejpeg(..., 95)` (`:1616-1629`).
No vídeo: overlay via ffmpeg `-c:v libx264 -preset fast -crf 23 -maxrate 3.0M -bufsize 6.0M`,
áudio `aac 96k`, ou `anullsrc` quando não há áudio (`:1669-1675`).

Destaque SaaS (`:1752-1782`):

```php
$params = [
  'title'     => $title,
  'media_ids' => json_encode($formattedMediaIds),
  'source'    => 'profile',
  '_csrftoken'=> $csrfToken,
  'cover'     => json_encode([
      'media_id'  => $coverId,
      'crop_rect' => '[0.0,0.21830457,1.0,0.78094524]', // <- só aqui
  ]),
];
// POST https://www.instagram.com/api/v1/highlights/create_reel/
```

Antes do cURL, tenta **Instagrapi CLI** (`:1714-1750`) com `--sessionid`, `--user-id`, `--title`,
`--story-id` (repetido), `--proxy`. O CLI corta o título em 15 chars: `title[:15]`
(`scripts/create_highlight_cli.py:43`) e busca stories ativos se nenhum id for passado (`:22-28`).
O cURL faz 3 tentativas com `sleep(3)` (`:1769-1785`).

`createHighlightFromMedias` (`:1793`) publica cada mídia como story, dorme 2s entre elas,
coleta `media.id`/`pk`, dorme 3s e chama `createHighlight` — sem cover explícito (usa o primeiro id).

### 3.3 Limites de formulário nos painéis

| Tela | Campo | Limite | Ref |
| --- | --- | --- | --- |
| Stories | `link_url` | livre | `resources/views/posts/stories.blade.php:70` |
| Stories | `link_text` | **40** | `stories.blade.php:85-87` |
| Stories | `files[]` | `multiple`, `image/*,video/*` | `stories.blade.php:43` |
| Destaques | `title` | **40** | `highlights.blade.php:65-69` |
| Destaques | `link_text` | **40** | `highlights.blade.php:106-109` |
| Destaques | `media_ids[]` | múltiplos | `highlights.blade.php:170` |
| Bulk reels | `link_text` | **40** | `bulk-reels.blade.php:168` |
| Bulk reels | `interval` | 0..600, step 10 | `bulk-reels.blade.php:179` |
| Criador | `story_link_text` | **200** | `CriadorController.php:359` |
| Criador | `story_link` | **1000** | `CriadorController.php:358` |

Ou seja: o painel manual usa 40, o criador aceita 200 e o bot trunca o pixel em 35 (32+"...").

### 3.4 Caminho TikTok (só para referência de arquitetura)

`backend/uploader/story_poster.py` é TikTok, não Instagram: converte foto em vídeo vertical de 5s
(`:43-79`, `scale=1080:1920:force_original_aspect_ratio=decrease`, `pad`, `libx264 crf 22`,
`aac 128k`), limpa metadados (`:160`, `prepare_unique_iphone_video`), publica no Studio via Camoufox
(`:188-270`) e só **registra** o destaque no banco (`:274-282`). Não cria destaque na plataforma.

### 3.5 Lote de destaques

`app/Console/Commands/UploadBulkHighlights.php`:

```text
instagram:bulk-highlights {--title=VIP} {--link=} {--text="Vem me conhecer melhor🔞"}
  {--delay=25} {--limit=36} {--account=} {--dry-run}
```
(`:12-19`)

- Filtra `status=active` e token `IGAA%`/`EAAB%`/`IGQ%` ou `connection_type creator/oauth` (`:57-63`).
- **Pula conta sem proxy** e sem sessão (`:115-126`) — proteção de IP residencial.
- Sorteia imagem de `uploads/avatars`, `uploads/stories`, `criador/assets/avatars` e um caminho
  absoluto hardcoded (`:76-95`), exige `>5000` bytes.
- Chama `createHighlightFromMedias($acc, $title, $mediaItems, $link, $linkText)` (`:143`).
- Em `checkpoint|rate|429`, pausa 45s (`:156-159`); jitter `rand(-3,6)` sobre `--delay` (`:163-168`).

---

## 4. Limpeza de metadados

### 4.1 Vídeo — flags exatas

Base comum (`app/Services/VideoMetadataCleanerService.php:15-62`):

```text
-map_metadata -1
-map_metadata:s -1
-map_chapters -1
-dn -sn
-fflags +bitexact
-flags:v +bitexact
-flags:a +bitexact
-brand mp42          # 'qt  ' quando container = mov (:38-44)
```

Tags Apple injetadas (`:47-59`):

```text
-metadata make=Apple
-metadata model=<iPhone do catálogo>
-metadata software=iOS <versão>
-metadata com.apple.quicktime.make=Apple
-metadata com.apple.quicktime.model=<modelo>
-metadata com.apple.quicktime.software=<versão iOS>
-metadata com.apple.quicktime.creationdate=<ISO UTC>
-metadata:s:v:0 handler_name=Core Media Video
-metadata:s:v:0 encoder=            # string vazia: apaga x264/libx264
-metadata:s:a:0 handler_name=Core Media Audio
-metadata:s:a:0 encoder=
```

Data de criação: `PreciseTimeService::timeIsoUtc(random_int(7200,86400))` — 2h a 24h atrás; com
`simulate_live_recording`, 140–2100s (`:21-24`).

`-movflags +faststart+use_metadata_tags` é o que faz o MP4 gravar as chaves em `udta/meta`
como o iPhone (comentário em `:46`).

Encode de retenção (`:67-96`):

```text
-c:v libx264 -preset medium -profile:v high -level 4.1
-crf 18..20 (jitter) ou 16..22
-maxrate 5600k|6200k|6800k|7400k  -bufsize 2x
-g 48|54|60|72  -keyint_min 24..30  -bf 2..3  -sc_threshold 0
-bsf:v filter_units=remove_types=6      # remove SEI do x264
-color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709
-pix_fmt yuv420p
```

Áudio anti-fingerprint (`:101-144`): sempre `aformat=channel_layouts=stereo:sample_rates=44100`;
com `audio_pitch`, aplica `asetrate=<44100*0.974..0.985 | 1.015..1.026>`, `aresample=44100`,
`atempo` compensado (0.88–1.15), dois `equalizer` (±1.8dB em 210–420Hz e 2800–5200Hz),
`aphaser` (delay 1.4–2.8ms, decay 0.12–0.22, speed 0.24–0.46), `dynaudnorm=f=150:g=15:p=0.90:m=5.0`,
`volume=0.975..1.025`, bitrate `144k|160k|176k|192k`.
Sem áudio: `aac 96k 44100 stereo -shortest` (`:104-110`).

Chamadas: `transcodeAndCleanForMeta` (`:329`), `deepClean` (`:520`),
`buildAntiDetectVideoFilter` (`:653`), `backend/uploader/video_antidetect.py:45` (`apply_antidetect`),
`backend/media_obfuscator.py:7` + patch binário de container `:32`, identidade/GPS em
`backend/identity_generator.py` (ISO 6709).

### 4.2 Imagem — pipeline

`app/Services/ImageMetadataCleanerService.php`, `processImageFile` (`:171-386`):

1. **Decodifica e corrige orientação** (`:180-189`; `applyExifOrientationIfNeeded` em `:517-529`).
2. **Micro-crop assimétrico** (só com `deepClean`, ≥64px) — `:208-265`
   - ≥240px: `cropW = w * random(0.935..0.972)`, `cropH` idem, offset aleatório, e reescala de
     volta para `w×h` (`:211-234`). Isso muda o pHash/DCT sem mudar o enquadramento percebido.
   - <240px: corta 2–6px de um canto aleatório (`:242-262`).
3. **9:16 ou teto de 1080px** — `:268-303`: se `ensureVertical` e desvio de 9:16 > 0.05,
   letterbox em `1080×1920` com fundo `rgb(14,16,22)`; senão, se `w > 1080`, `imagescale` com
   `IMG_LANCZOS` (fallback `IMG_BICUBIC`).
4. **Variação orgânica** (só JPEG + `deepClean`) — `:305-330`: convolução de nitidez
   (`0.0,-0.35,0.0 / -0.35,(2.4±0.2),-0.35 / 0.0,-0.35,0.0`), brilho ±9, contraste ±6,
   `IMG_FILTER_COLORIZE` com R±8, G±5, B±8 e alpha 118.
5. **Re-encode** — `:345-350`: JPEG `max(85, min(96, $jpegQuality))` (default 94); WEBP 85–95;
   PNG via `savePng`.
6. **Strip de segmentos + EXIF Apple** — `:362-372` → `stripJpegMetadataSegments` (`:392-446`):
   percorre os marcadores e **descarta APP1..APP15 (0xE1..0xEF) e COM (0xFE)**, preservando
   APP0, DQT, SOF, DHT, DRI, SOS; para em SOS/EOI (`:416-420`).
7. **Injeção de APP1 próprio** — `buildCleanAppleExifSegment` (`:451-512`): TIFF little-endian
   (`II\x2A\x00`), IFD0 com 5 tags:
   `Make(0x010F)`, `Model(0x0110)`, `Software(0x0131)`, `DateTime(0x0132)`, ponteiro ExifIFD(0x8769);
   SubIFD com 6 tags: `DateTimeOriginal(0x9003)`, `DateTimeDigitized(0x9004)`,
   `PixelXDimension(0xA002)`, `PixelYDimension(0xA003)`, `LensMake(0xA433)`, `LensModel(0xA434)`.
   Valores vêm de `AntiDetectDeviceService::resolveForContext()` (`:453`).

Catálogo de aparelhos (`app/Services/AntiDetectDeviceService.php:14-84`): iPhone 17 Pro Max,
17 Pro, 17, Air, 16 Pro Max, 16 Pro, 16, 15 Pro Max, 15 Pro, 15, 14 Pro Max — cada um com
`ios_version`, `build_id` e `lens_model` completos.

Distribuição por conta (`:105-146`): modo `per_account` (padrão); índice
`(accountId * 2654435761) & 0x7FFFFFFF % count(models)` (`:137`) — determinístico e sem colisão
entre IDs próximos; com `seed`, `crc32("vexa_apple_seed_<seed>")` (`:139`).

### 4.3 Diferença entre os caminhos

| Caminho | Imagem | Vídeo |
| --- | --- | --- |
| Criador (Python) | `sanitize_image_to_jpeg_bytes` (`criador/core/avatar_generator.py:19`) — re-encode JPEG sem EXIF | `prepare_unique_iphone_video` (`backend/uploader/video_processor.py`) |
| Painel de acervo (PHP) | `ImageMetadataCleanerService::clean($path, true)` — pipeline completo `:171-386` | idem serviço de vídeo |
| TikTok | `media_obfuscator.py` | `video_antidetect.py` |

O ponto crítico: no painel, o upload **já sai limpo** (`CriadorController.php:2163`, `:2289`),
ou seja o acervo nunca guarda EXIF de origem.

---

## 5. Painel de acervo de fotos

### 5.1 Rotas e handlers

| Rota | Handler | Ref |
| --- | --- | --- |
| `GET /criador/avatars` (`criador.avatars`) | `getAvatars` (`:2114-2143`) | `routes/web.php:188` |
| `POST /criador/upload-avatars` | `uploadAvatars` (`:2148`) | `routes/web.php:187` |
| `POST /criador/limpar-avatars` | `clearAvatars` (`:2365`) | `routes/web.php:189` |
| `GET /criador/stories` | `getStories` (`:2248`) | `routes/web.php:191` |
| `POST /criador/upload-stories` | `uploadStories` (`:2275`) | `routes/web.php:190` |
| `POST /criador/limpar-stories` | `clearStories` (`:2346`) | `routes/web.php:192` |

`getAvatars` (`:2114-2143`) devolve `{ok, avatars[], count}`, em ordem reversa, e **filtra
snapshots de conta** (`isAccountAvatarSnapshot`, `:2130-2136`) — o acervo do criador não mostra
avatares que já são de um perfil específico.

Nota importante: no SaaS, as telas de Stories e Destaques estão desativadas —
`routes/web.php:100-101` redireciona `/stories` para `/reels-em-massa` com o comentário
"Stories e Destaques desativados no SaaS (exclusivos da criação de conta)". Ou seja, o caminho
PHP de story/destaque só é exercitado pelo comando de lote e pelo criador, não pela UI.

### 5.2 Upload de avatares

`uploadAvatars` (`:2148-2239`):

- Diretório `public/uploads/avatars`, criado com `0755` se faltar (`:2150-2153`).
- Campos aceitos, em ordem de fallback: **`avatars`**, **`photos`**, **`avatar_files`** (`:2168`).
- Cada item pode ser imagem ou `.zip` (`:2176`). Do ZIP, extrai somente
  `png|jpg|jpeg|webp` (`:2182`), via `copy("zip://...")` (`:2185`).
- Nome final: `pool_<time>_<uniqid>.<ext>` (`:2183`, `:2194`).
- Sanitização obrigatória: `getimagesize()` válido, senão apaga; depois
  `ImageMetadataCleanerService::clean($path, true)` (`:2158-2165`).
- Segundo campo dedicado: **`avatar_zip`** (`:2204-2222`).
- Contagem: `glob(*.{jpg,jpeg,png,webp,...})` e só conta arquivo `> 1000` bytes (`:2225-2229`).
- Resposta: `{ok, saved, total, message}` (`:2231-2238`).

### 5.3 Upload de stories

`uploadStories` (`:2275-2341`): idêntico, com diretório `public/uploads/stories`,
campos **`stories`**, **`photos`**, **`story_files`** (`:2292`), prefixo `story_<time>_<uniqid>`
(`:2307`, `:2318`), mesmo sanitizador (`:2284-2291`) e mesmo filtro de 1000 bytes (`:2327-2331`).

`clearStories` apaga tudo (`:2346-2363`). `clearAvatars` **preserva snapshots de conta**
(`isAccountAvatarSnapshot`, `:2372`), que são avatares já aplicados em perfis.

### 5.4 UI

`resources/views/criador/index.blade.php`:

- Aba "Perfil, Bio & Story" (`:648`).
- Checkbox `cfg-auto-avatar` (`:654`), input file `input-upload-avatars`
  `accept="image/png,image/jpeg,image/jpg,image/webp,.zip" multiple` (`:663`),
  botão "+ Adicionar Fotos / .ZIP" (`:664`), "Limpar" (`:665`), badge de contagem (`:657-659`),
  strip com 14 miniaturas + `+N` (`:669-680`).
- Bio spintax `cfg-bio-spintax` (`:690`), link `cfg-bio-link` (`:693`).
- Story: `cfg-story-link` (`:715`), `cfg-story-link-text` ("Texto do Botão (Opcional)", `:719`),
  `input-upload-stories` mesmas extensões (`:725`), strip 30×48 (`:731-742`).

O JS de upload (`:2823-2969`) envia `FormData` com a chave plural e mostra o `message` retornado.

### 5.5 Rotação por conta

Existem **duas** rotações, com propósitos diferentes.

**a) Acervo do criador — cursor global por tipo.** `criador/server.py:1044-1062`:

```python
idx = _media_cursors[kind] % len(pool)
_media_cursors[kind] += 1
```

Protegido por `_media_pool_lock`. Consequência: em lote paralelo a ordem depende de qual worker
pegou o lock, mas **duas contas nunca repetem a mesma foto até o pool dar a volta**.

Pool de avatares: `criador/core/avatar_generator.py:105` (`list_pool_avatars`), diretórios
`public/uploads/avatars` (dois níveis) e `criador/assets/avatars` (`server.py:1021-1025`).
Pool de stories: `public/uploads/stories`, `>1000` bytes, sem arquivo oculto; se vazio,
**cai para o pool de avatares** (`server.py:1026-1042`).
Se o pool estiver vazio e o tipo for avatar: `get_or_create_avatar()` gera/baixa um
(`server.py:1051-1061`; gerador em `avatar_generator.py:142` `generate_dynamic_avatar`,
`:221` `get_or_create_avatar`).

Consumo no lote: `server.py:1263` (`_pick_next_media("avatar", username)`) e `:1276`
(`_pick_next_media("story", username)`); o story só é sorteado se `auto_story` (`:1274`).

**b) Painel de contas — distribuição round-robin por conta.**
`InstagramAccountController::batchAvatarUpload` (`app/Http/Controllers/InstagramAccountController.php:1387`),
rota `POST /accounts/batch-avatars` (`routes/web.php:77`):

- Campos: `avatar_file` (≤50 MB), `avatar_files[]` (≤20 MB cada), `avatar_zip` (≤50 MB),
  `mode in single,distributed`, `account_ids[]`, `bio` (≤500), `link` (≤500) — `:1392-1404`.
- ZIP e múltiplos arquivos, extraindo `png|jpg|jpeg|webp` com nome `ig_avatar_<uniqid>.<ext>`
  e limpeza obrigatória (`:1440-1490`).
- **Rotação:** `single` = mesma foto para todas; `distributed` =
  `$extractedImages[$idx % count($extractedImages)]` por conta (`:1517-1530`).
  Com uma única imagem, força `single` (`:1518-1520`).
- Aplica no banco na hora (`:1522-1530`) e depois sincroniza no Instagram real via
  `scripts/instagram_avatar_sync.py` com `--accounts` e `--images` (modo distribuído) ou
  `--image` (único), passando proxy `creation_proxy ?? proxy` (`:1541-1568`).
- Se `bio`/`link` vierem no mesmo POST, sincroniza por `scripts/instagram_bio_sync.py`
  com `--bio-b64` / `--link-b64` (`:1552-1562`).
- Conta com erro de suspensão vira `status='suspended'` + `last_error`
  (`updateSingleAvatar`, `:1380-1382`).

Existe também um endpoint no backend Python para distribuição por conta:
`POST /api/profiles/batch-avatar-upload` com `accounts` (JSON) e `mode=distributed`
(`backend/app.py:1467-1493`), inclusive `.zip` (`:1487-1493`).

O Hydra só tem o equivalente de (a): flag `alternar` no lote escolhe a próxima foto do pacote
(`lib/criador.mjs:194`, `:217`, `:352-353`). Não tem o fluxo (b) — aplicar foto em contas já
criadas, com round-robin e sync no Instagram.

---

## 6. Lacunas do Hydra (priorizadas)

Estado atual do Hydra nos arquivos de referência. O Hydra **já está à frente** em: verificação
pós-configure do story (`extensao-story/story-transport.js:170-195`), menção no story
(`story-compose.js:50-57`, `story-transport.js:95,148`), cofre de sessão com `IGT:2`
(`account-vault.js:37-48`), e validação de lote/e-mail (`maturador-cadastro.js:5-17`).

### P0 — quebra a entrega

| # | Lacuna | Vexa faz | Hydra hoje | Onde implementar |
| --- | --- | --- | --- | --- |
| 1 | **Destaque nunca é criado** | `create_reel` na mesma sessão (`instagram_bot.py:9594-9605`) e por cURL (`InstagramPrivateStoryService.php:1752-1782`) | `novoDestaque`/`tituloDestaque` são gravados na receita (`lib/criador.mjs:415-416`) e enviados no payload (`public/js/criador.mjs:1041-1042`), mas **nenhum consumidor no repositório** — nenhuma chamada a `create_reel` em `extensao-story/` | `extensao-story/story-transport.js` (novo `createHighlight`) chamado após `publish()`; corpo igual ao Vexa |
| 2 | **JPEG sem EXIF nenhum** | strip de APP1–APP15 + COM e injeção de APP1 Apple TIFF LE (`ImageMetadataCleanerService.php:392-512`) | canvas re-codifica e descarta tudo (`public/js/criador-midia.mjs:127-146`); arquivo limpo = arquivo "sem câmera" | `lib/video-limpeza.mjs` (ramo foto, `:63-66`) ou novo `lib/imagem-limpeza.mjs`; gravar APP1 após o `mjpeg` |
| 3 | **Micro-crop / variação anti-pHash** | crop 93.5–97.2% + nitidez/brilho/contraste/colorize (`ImageMetadataCleanerService.php:208-330`) | só resize/crop fixo: avatar 400×400 (`criador-midia.mjs:127-135`), story 1080×1920 (`:143-146`) | mesmo módulo do item 2, antes do `toDataURL` |
| 4 | **Queima automática de proxy + realocação** | queima por resposta HTTP do Instagram (`403/429/502/503/504` e `captcha/blocked/checkpoint/waf/forbidden`) e aloca `standby` do mesmo dono (`backend/uploader/proxy_manager.py:11-12, 32-99`) | já tem status `queimada`, `queimar()` manual e queima por falha de TCP (`lib/proxies.mjs:190-233`), mas **nenhum chamador de `queimar()`** em `lib/`, `public/js/` ou `extensao-story/` — o resultado do job nunca queima a proxy, e não existe realocação para standby | `maturador-background.js` (retorno do job) → `proxies.queimar()`, e `lib/proxies.mjs:238-255` (`reservar`) como realocação |
| 5 | **Texto do botão: compressão em vez de corte** | 200 no criador (`CriadorController.php:359`), 40 no painel (`highlights.blade.php:109`), e o pixel trunca em 35→32+"..." (`instagram_bot.py:9111-9112`) | 30 fixo na validação (`story-transport.js:75`, `lib/criador.mjs:200`); no desenho, `fillText(..., maxWidth)` **comprime** o texto para caber (`story-compose.js:49`) em vez de cortar — emoji/glifo de 30 chars sai achatado | padronizar 40 (igual ao painel do Vexa) e cortar com `…` antes de medir, em `story-compose.js:40-49` |

### P1 — paridade de fingerprint

| # | Lacuna | Vexa faz | Hydra hoje |
| --- | --- | --- | --- |
| 6 | **Vídeo com `-c copy`** | re-encode com `-bsf:v filter_units=remove_types=6` (`VideoMetadataCleanerService.php:89`) e `encoder=` vazio (`:56-58`) | `lib/video-limpeza.mjs:68` usa `-c copy` — mantém SEI e encoder do x264 no bitstream |
| 7 | **Áudio não tratado** | `asetrate`/`atempo`/`aphaser`/`dynaudnorm`/`volume` (`VideoMetadataCleanerService.php:101-144`) | nenhum filtro de áudio |
| 8 | **Sem catálogo Apple coerente** | 11 modelos com `build_id` + `lens_model` e hash `accountId*2654435761` (`AntiDetectDeviceService.php:14-146`) | 4 iPhones com marca/modelo/software só (`lib/video-limpeza.mjs:10-15`) e presets de UI (`public/js/video-metadata-options.mjs:3-9`) |
| 9 | **Sem controle de WebGL/hardware/UA por conta** | `stealth_scripts.py:82-654` + `hardware_profiles.py:11` (só relevante se o Hydra sair do Chrome real) | roda na aba real do usuário — vantagem; o hash de device já existe (`account-vault.js:14-30`) mas não há perfil de hardware |
| 10 | **`brand`/`movflags` ausentes** | `-brand mp42` (`:42-44`) e `+faststart+use_metadata_tags` (`:46`) | `+faststart+use_metadata_tags` presente (`video-limpeza.mjs:70`), sem `-brand` |

### P2 — operação e escala

| # | Lacuna | Vexa faz | Hydra hoje |
| --- | --- | --- | --- |
| 11 | **Pool limitado a 20+20** | sem limite; conta quantos arquivos `>1000` bytes existirem no diretório (`CriadorController.php:2225-2229`) | `MAX_AVATARES=20`, `MAX_STORIES=20` (`criador-midia.mjs:11-12`) |
| 12 | **ZIP achatado** | extrai todas as imagens do ZIP sem estrutura (`CriadorController.php:2177-2191`) | `organizarPerfis()` respeita pasta de perfil e separa `foto`/`posts` (`criador-midia.mjs:150-205`) — melhor; manter |
| 13 | **Bio spintax** | `bio_spintax` com `{a|b}` resolvido no servidor (`server.py:106`, `instagram_bot.py:8506`) | bio fixa (`lib/criador.mjs:188`), sem spintax |
| 14 | **Rotação por conta** | cursor global por tipo (`server.py:1044-1050`) **e** round-robin por conta com sync via Playwright (`InstagramAccountController.php:1517-1568`) | flag `alternar` por lote com `avatar`/`foto` fixos no plano (`lib/criador.mjs:194`, `:217`, `:352-353`); não existe aplicar foto em contas já criadas com rotação |
| 15 | **Destaque em lote com guarda de proxy/sessão** | pula conta sem proxy e sem cookies, pausa 45s em checkpoint (`UploadBulkHighlights.php:115-168`) | sem lote de destaque |
| 16 | **`crop_rect` do destaque** | `[0.0,0.21830457,1.0,0.78094524]` (`InstagramPrivateStoryService.php:1759`) | não aplicável até o item 1 |
| 17 | **Título do destaque** | 16 no criador (`lib/criador.mjs:201`), 15 no CLI (`create_highlight_cli.py:43`), 40 no painel (`highlights.blade.php:69`) | 16 na receita (`lib/criador.mjs:201`), mas sem consumidor |
| 18 | **Botão do story em vídeo** | SaaS queima badge em vídeo com overlay ffmpeg (`:1641-1685`) | desenha a pílula só como capa JPEG e envia geometria (`story-compose.js:29-32`) — o vídeo em si vai sem pixel; valide se o Instagram renderiza o sticker |
| 19 | **Aplicar foto/bio em contas já criadas** | `batchAvatarUpload` + `updateSingleAvatar`: aceita múltiplos/ZIP, round-robin, atualiza banco e sincroniza no Instagram por Playwright com proxy da conta (`InstagramAccountController.php:1312-1568`) | só existe aplicação no momento do cadastro; sem painel de retroativo |
| 20 | **Snapshot de avatar por conta** | `isAccountAvatarSnapshot` separa avatares já aplicados do acervo do criador (`CriadorController.php:2130-2136`, `:2372`) | o pacote do criador guarda tudo junto em IndexedDB (`criador-midia.mjs:36-51`) |

### Status no Hydra (10/12/2026)

- **P0-1 destaque**: implementado em `extensao-story/story-transport.js` — após o Story aparecer
  na conta, chama `POST /api/v1/highlights/create_reel/` com
  `source=self_profile`, `cover {media_id}`, `media_ids [pk]` e `title` (16 chars). O resultado
  volta em `published.destaque` e a nota do job avisa quando o Story subiu mas o destaque falhou.
  `maturador-core.js` aceita `story.highlight`.
- **P0-2/P0-3 imagem**: implementado em `public/js/criador-midia.mjs` — `exifApp1()` grava
  APP1 TIFF LE com Make/Model/Software/DateTime por aparelho, e `recortar()` aplica micro-crop
  de 93,5–97,2% + brilho/contraste ±1,5% antes do JPEG.
- **P0-5 hotspot da figurinha**: implementado — `stickerPng` + `geometry` viajam no Story e o
  `content-instagram.js` usa o retângulo do PNG em vez de redesenhar a pílula.
- **P1-6/P1-10 vídeo**: implementado em `lib/video-limpeza.mjs` — re-encode `libx264` CRF 20,
  `-bsf:v filter_units=remove_types=6` e `-brand mp42`, sem `-c copy`.
- **P0-4 queima de proxy**: não se aplica à extensão (o Companion usa a aba real do Chrome, sem
  objeto de proxy); a queima por TCP em `lib/proxies.mjs` continua manual.

### Ordem de execução sugerida

1. `create_reel` no `story-transport.js` (P0-1) + limite de título.
2. Limpeza de imagem com EXIF Apple (P0-2) e micro-crop (P0-3) — é o que mais afeta retenção de conta.
3. Classificação de proxy queimada com failover (P0-4).
4. Re-encode de vídeo com remoção de SEI e `encoder=` (P1-6/10).
5. Áudio anti-fingerprint (P1-7).
6. Catálogo de device unificado entre vídeo e imagem (P1-8).
7. Pool sem teto e spintax de bio (P2-11/13).

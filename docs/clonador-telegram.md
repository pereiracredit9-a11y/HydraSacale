# Clonador Telegram — estudo do Post Easy Copy e implementação no Estúdio

Referência estudada: `https://posteasy.site/post-easy-copy` (bundle `assets/index-C0KD94bn.js`),
engine em `https://copy-api.posteasy.site` (proxy autenticado em `/api/post-easy-copy/...`).
Implementação nossa: `lib/telegram-clonador.mjs` + ponte `ferramentas/cloacker-portable/servidor.mjs`
+ UI `public/js/telegram-clonador.mjs` / `public/css/telegram-clonador.css`.

## 1. Telas e funções (o que o painel de referência faz)

| Aba | Função |
| --- | --- |
| Canais & Cópias 24/7 | lista grupos/canais/bots da conta, marca Origem/Destino, abre Mídias e cria regras de cópia automática |
| Transferência de Multimédia (ZIP) | analisa as últimas N mensagens de um canal por tipo e baixa as mídias escolhidas em ZIP |
| Extrair Membros | lê a lista de participantes de um grupo (ou mensagens em rajada quando a lista é oculta) |
| Funis de Bots | captura o conteúdo que um bot enviou (textos, botões inline, mídias) em JSON |

Barra de topo: `cryptg ativo`, `Delays (preset)`, `Atualizar`, `Adicionar Telegram`.
Barra de plano: contas, ZIPs, membros, bots, SharkBot + upgrade.
Cartão de conta: nome, telefone, `Online 24/7`, nº de regras; à direita a faixa de segurança.
Rodapé fixo: **Monitor ao vivo (telemetria)** com hora, nível e mensagem dos eventos.

## 2. API da engine (contrato real)

Base: `/api/post-easy-copy/api` (ou `https://copy-api.posteasy.site` com `Authorization: Bearer`).

| Método | Rota | Corpo / retorno |
| --- | --- | --- |
| GET | `/status` | `{ok, cryptg, accounts[], delay_presets, accounts_total, accounts_connected, rules_total}` |
| POST | `/accounts/start-login` | `{phone}` → `{login_id}` |
| POST | `/accounts/verify-login` | `{login_id, code, password?}` → `{account}` |
| GET | `/accounts/{id}/dialogs?include_bots=1` | `{dialogs:[{id,title,type,username,protected,left,participants_count}]}` |
| GET | `/accounts/{id}/rules` | `{connected, rules:[]}` |
| POST | `/accounts/{id}/rules` | corpo da regra (abaixo) |
| DELETE | `/accounts/{id}/rules/{nome}` | remove a regra |
| POST | `/accounts/{id}/rules/{nome}/test` | `{sent}` — copia 1 mídia por origem |
| POST | `/accounts/{id}/rules/{nome}/reset-failures` | zera falhas |
| POST | `/accounts/{id}/rules/{nome}/history` | `{quantos, desde?}` — puxa mídias antigas |
| PUT | `/accounts/{id}/delays` | preset + mín/máx de ação, cópia e download |
| POST | `/accounts/{id}/channels` | `{title, about, type}` → cria canal/grupo |
| POST | `/accounts/{id}/analyze-media` | `{chat_id, limit, types[]}` → `{items:[{msg_id,type,file_name,size_bytes,caption}], scanned, chat_title}` |
| POST | `/accounts/{id}/export-media` | `{chat_id, msg_ids[]}` → job `export` |
| POST | `/accounts/{id}/extract-members` | `{chat_id, mode:"auto", burst_limit}` ou `{continue_job_id}` |
| POST | `/accounts/{id}/capture-bot` | `{bot_id, limit}` → job `bot_capture` → funil |
| GET | `/jobs` | jobs com `type` (`export`, `bot_capture`), `status`, `percent`, `message`, `size_bytes` |
| GET | `/logs?limit=80` | telemetria da engine |
| GET | `/funnels` | funis salvos (`bot_name`, `messages_count`, `buttons_count`, `media_count`) |
| GET | `/funnels/{id}` | funil completo: passos com `text`, `entities`, `buttons[{text,url,data}]`, `media_type` |
| GET | `/exports/{id}/download` · `/funnels/{id}/download` | ZIP / JSON |

### Corpo da regra
```json
{"nome":"vip-principal","fontes":["-100..."],"destinos":["-100..."],
 "cabecalho":"","rodape":"","pausa":1.5,
 "silencioso":false,"sincronizar":false,
 "tipos":["texto","foto","video","audio","arquivo"],
 "remover_legenda":false,
 "substituir_links":"https://t.me/SeuBotVIP","substituir_mencoes":"@seucanal"}
```

### Presets de delay (idênticos na referência)
| preset | ações | cópias | downloads |
| --- | --- | --- | --- |
| seguro | 2–4s | 5–10s | 3–6s |
| equilibrado (padrão) | 1–2,5s | 2–5s | 1,5–3,5s |
| rapido | 0,4–1s | 1–2s | 0,5–1,5s |

### Tipos de mídia na análise
`photo, video, audio, voice, gif, sticker, document` (padrão ligado: foto, vídeo, áudio, voz, ficheiro).
Tipos da regra: `texto, foto, video, audio, arquivo`.

## 3. Como funciona a cópia

1. A conta (MTProto, GramJS) entra na sessão e lista os diálogos com papel (dono/admin/membro) e
   `protected` (conteúdo protegido não pode ser reenviado, só baixado).
2. A regra guarda origem → destino + texto próprio (cabeçalho/rodapé), tipos, delays e substituições.
3. Cada mensagem nova da origem que casa com a regra é copiada para cada destino com
   `forwardMessages(dropAuthor: true)` e a legenda/botão é aplicada com `editMessage`
   (mantém a mídia original, sem reencode). Depois dorme o delay de cópia.
4. `sincronizar` mantém o mapa origem→cópias e reaplica edições com `editMessage`.
5. `histórico` percorre as últimas N mensagens de cada origem e dispara o mesmo job de cópia.

## 4. Como funciona a captura de bot (funil)

Não existe API pública para "ler o fluxo do bot". O que a engine faz:

1. Abre a conversa com o bot como um diálogo normal (`getMessages` no peer do usuário bot).
2. Lê as últimas N mensagens **que já estão na sua conta** — geralmente o `/start` e as respostas.
3. Para cada mensagem guarda: texto, entidades (negrito, link, comando), tipo de mídia e o
   `reply_markup` — botões inline com `text`, `url` ou `data` (callback).
4. Grava um JSON com os passos em ordem (`ordem`, `msg_id`, `date`, `from_bot`, `text`, `buttons`, `media_type`).
5. Funis mais profundos exigem **clicar nos botões**: cada callback devolve a próxima mensagem do bot,
   e a engine captura o novo passo. Sem clique, o funil termina no que o bot já enviou.

Teste real na referência (conta ruook): bot `@Ggsomabot` → `funil_482cf947`, **11 mensagens,
25 botões, 0 mídias, 10.938 bytes**, status `ready`.

## 5. Resultado do teste na referência (15/12)

- `analyze-media` em **modo caverna | @vaxkoncelos** → 9 mídias em 15 mensagens (83,9 MB).
- `export-media` → job `exp_d9dc0f66`, **2 arquivos, 9,4 MB**, ZIP pronto
  (`modo_caverna_vaxkoncelos_2_midias.zip`, 9.831.966 bytes).
- Plano grátis limita **2 mídias por download** (`402` acima disso).
- `capture-bot` → funil do `@Ggsomabot` capturado (acima).
- **`POST /rules` está quebrado no servidor deles**: `500 module 'posteasy' has no attribute
  'TIPOS_CONTEUDO'` — inclusive com corpo mínimo, `tipos: []`, `tipos: null` e sem `tipos`.
  `PUT`/`PATCH /rules` respondem `405`, `POST /jobs` responde `405`.
  Ou seja: **a cópia automática/24h do Post Easy não pode ser ativada hoje**; só análise, ZIP,
  membros e funis funcionam.

## 6. Nossa implementação (Estúdio / Hydra Priv)

Ponte local (`127.0.0.1:8790`), rotas `/api/tg/*`:

`ponte`, `status`, `login`, `login/:id/codigo`, `qr`, `sair`, `dialogs`, `bots`, `analisar`,
`delays` (GET/PUT), `canais` (POST), `jobs` (GET/POST/DELETE), `exportar`, `exportacoes/:arquivo`,
`membros`, `funis` (GET/POST + JSON), `regras` (GET/POST/DELETE), `regras/:id/historico|teste|reset`,
`logs`, `eventos`.

Diferenças assumidas:
- login por número **ou** QR, com `api_id/api_hash` opcionais (padrão = cliente do Telegram Desktop);
- sessão e arquivos ficam só na máquina (`dados/telegram`), nada sobe para a nuvem;
- envio manual (mídia analisada → destinos marcados) além da regra 24/7;
- ZIP via download direto das mídias + `Compress-Archive`;
- funil capturado por histórico + botões inline, salvo em `dados/telegram/funis`.

Aba publicada: **Telegram → Bot do Telegram | Clonador Telegram** (`#telegram` no Hydra Priv).


## 7. Criar bot no @BotFather (automático)

O Clonador conversa com o **@BotFather** usando a conta já conectada (MTProto), na aba
**Criar bot**:

1. `/cancel` (limpa conversa pendente) → `/newbot`;
2. envia o **nome** e depois o **@usuário**;
3. lê a resposta, extrai o token (`^\d{6,12}:[A-Za-z0-9_-]{30,}$`) e devolve em `{ bot: { token, usuario, link }, passos }`;
4. aplica nome, descrição e "sobre" pela **Bot API HTTP** do próprio bot
   (`setMyName`, `setMyDescription`, `setMyShortDescription`).

Rotas: `POST /api/tg/botfather` (cria), `GET /api/tg/bots-criados` (histórico com token) e
`GET /api/tg/botfather/msgs` (transcrição da conversa, para conferir o que ele respondeu).

Erros mapeados: `@` já em uso (`409 USUARIO`), nome recusado (`409 NOME`), flood do BotFather
(`429`), sem resposta em 15–22 s (`504`).

Depois de criado:
- **Adicionar no meu Bot do Telegram** → `POST /api/telegram/bots { token, nome }` no Hydra Scale
  (o bot entra inativo, com pendências, e aparece em *Meus bots*);
- **Copiar um bot que já existe** → escolhe uma conversa de bot, `POST /api/tg/funis` captura as
  mensagens/botões, `converterFunil` gera o config e `POST /api/telegram/fluxos` cria o fluxo;
  em seguida `PUT /api/telegram/bots/:id { fluxoId }` já vincula ao bot novo.

Teste real (15/12): `@ProfessorBenchBot` criado do zero, token capturado, nome/descrição
aplicados, entrou em *Meus bots* e o funil de `@GGsoma2bot` (2 passos) virou fluxo vinculado.


## 8. Percorrer o funil inteiro (plano por plano)

O funil de um bot não está só no `/start`: cada plano abre outra tela, e cada forma de pagamento
abre outra. A rota **`POST /api/tg/funil-percorrer { chave, profundidade, cliques, pausa }`**
dispara o percurso em segundo plano (202 + job) e devolve:

```
job { id, tipo:"funil", situacao, feito, total, ramos, mensagens, atual, funil | erro }
```

Como funciona (`percorrerFunil` em `lib/telegram-clonador.mjs`):

1. manda `/start` **uma vez** e guarda a mensagem raiz (`msgId` + botões);
2. percorre em largura (BFS): clica em cada botão de cada tela, lê as mensagens novas;
3. para voltar ao topo **reaproveita a raiz** — só manda `/start` de novo se o bot editou aquela
   mensagem (detectado por `GetBotCallbackAnswer.message` ou pelo texto alterado);
4. para cada clique grava um ramo `{ caminho:[{ mensagem, indice, texto, clique }], respostas, estado }`;
5. com `profundidade:3` desce até plano → forma de pagamento → instruções; `cliques` limita o total
   (teto 120, padrão 30).

Limites reais do Telegram: `messages.SendMessage` estoura em `FLOOD_WAIT` quando o bot é reaberto
demais (aconteceu com `@Ggsomabot`: 2191 s ≈ 36 min). Por isso o percurso manda `/start` uma única
vez por execução; se ainda assim o Telegram pedir pausa, o erro volta traduzido
("O Telegram pediu pausa de N min…"), os cliques de replay **não** contam no teto e o que já foi
capturado é salvo como funil **parcial** (`parcial:true` + `aviso`) em vez de se perder.

Index em `estado.funis` (leve: id, bot, passos, ramos, parcial, criadoEm) e JSON completo em
`funis/<id>.json` (raiz + ramos). Na tela: **Funis de bots → Percorrer** (barra de progresso ao vivo)
e **Usar** carrega o funil no cartão *Copiar um bot* para gerar o fluxo. O **🗑** de cada funil salvo
chama `DELETE /api/tg/funis/:id` (índice + JSON) e o **Limpar** do monitor chama
`DELETE /api/tg/eventos` (zera a telemetria).

Teste real (15/12): `@Superr_viip_bot` com `profundidade:3` → **24 caminhos, 35 mensagens, 24 cliques,
1 `/start`**; `converterFunil` gerou **46 blocos** (19 de botões, 18 de pix) e o fluxo foi vinculado ao
`@ProfessorBenchBot`. `@Ggsomabot` rendeu 20 caminhos / 22 mensagens / 25 blocos.

## 9. Layout (Monobot, sem caixa)

- `#tgcRaiz` deixou de ser o `.tgc` do editor de funil: `display:block`, altura automática, sem
  borda, sem raio e sem fundo (o painel não é um mockup).
- Seções são abertas: `.pe-card` sem moldura, cabeçalho com fio de 1px, respiro de 20px entre áreas.
- Largura total: `.pe-pagina` sem `max-width` e `body:has(#tgcRaiz:not([hidden]))` solta
  `.tg-pagina`/`.tg-conteudo` (só quando o clonador está visível), colunas em `1.62fr/1fr`.
- Cada área tem o seu **bonequinho** (`.pe-cara`): criar 🟣, clonar 🔵, cópias 🟢, membros 🟡,
  funis 🩷 — usado no topo, nas abas e nos cabeçalhos de seção (`titulo(area, num, h3, small)`).

## 10. Perfil do bot: ZIP do Instagram, foto e nome

O cartão **Criar bot** começa pelo perfil, não pelo formulário:

- **Zona de ZIP** (`[data-drop="perfil"]`): arraste o ZIP do Tracker/extensão ou toque para escolher.
  `POST /api/tg/perfil { zip: "data:application/zip;base64,…" }` lê o ZIP no próprio programa
  (leitor de ZIP em `lerZip`, sem dependência: EOCD + índice central + `inflateRawSync`), dobra
  `perfil-estudio.json`/JSON solto/txt e devolve `{ nome, usuario, bio, foto }`. A foto é guardada em
  `dados/telegram/perfis/<uuid>.jpg` e servida em `GET /api/tg/perfis/:arquivo`.
- **Puxar do bot copiado** (`POST /api/tg/perfil-bot { chave }`): lê a conversa do bot, baixa a foto
  (`downloadProfilePhoto big`) e devolve nome/@/bio. Ao escolher um bot na lista o perfil já é puxado
  sozinho — o bot nasce com a mesma foto e o mesmo nome do que está sendo clonado.
- **Nome e @ aceitos**: `nomeBotAceito` tira acento/emoji e limita a 64 caracteres; `arrobaBotAceita`
  faz CamelCase, corta em 28 e termina em `bot`. Se o BotFather recusar o nome ou o @ já existir,
  `criarBotBotFather` tenta de novo com **letra e depois número no fim** (`…aBot`, `…bBot`, `…1Bot`,
  até 8 variações) e só então devolve erro.
- **Foto do bot**: o Bot API não troca foto, então é pelo `@BotFather` (`/setuserpic` → @ do bot → foto).
  Funciona na criação (`subirFotoBotFather`) e depois, pelo botão **Trocar foto**
  (`POST /api/tg/bot-foto { usuario, foto }`) em qualquer bot já criado.
- **Espelho de teste (15/12)**: `@Superr_viip_bot` → foto 12 KB, nome e @ lidos; criação pedida com
  `@ProfessorBenchBot` (em uso) gerou **`@ProfessorbenchaBot`** com a foto do perfil aplicada
  (`passos`: "…em uso — tento com a" → "Foto de perfil aplicada").

## 11. Mídias do funil clonado

Percorrer o funil agora baixa a mídia de cada mensagem capturada (`downloadMedia` para
`dados/telegram/funis/midias/<msgId>.jpg|mp4|mp3|ogg`), e cada mensagem do funil leva
`arquivos: ["<msgId>.jpg"]` + `midia`. Ao colocar no Bot do Telegram, a UI:

1. pega cada arquivo em `GET /api/tg/funil-midia/:arquivo`;
2. pede a URL assinada em `POST /telegram/fluxos/midia-upload { tipo, bytes }` (rota do Hydra);
3. envia o arquivo direto ao Storage (PUT) e monta `{ arquivo → publicUrl }`;
4. passa esse mapa para `converterFunil(meta, { urls, fotoUrl })` — os nós de mídia nascem com
   `midia.url`, e o painel para de acusar "mídia(s) sem arquivo ou link".

Pendências do bot (lista `problemas` do Hydra) e o que cada uma pede:

- *Entrega do grupo*: o grupo VIP precisa do bot como administrador e o comando
  `/vincular CÓDIGO` (código em `codigoAdmin` do bot) enviado dentro do grupo.
- *Mídia sem arquivo/link*: resolvida pelo envio acima (`midia.url` público).

O seletor "Vincular ao bot do Hydra Scale" redesenha a tela ao mudar (`pintar()` no
`oninput` de `data-campo="vincular"`), porque é ele que escolhe o bot dono do cartão e
faz o bloco de pendências aparecer com o botão "Copiar comando" (`/vincular CÓDIGO`).


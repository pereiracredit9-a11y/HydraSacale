# Hydra Priv — relatório do que foi feito

Período: 12/12/2026 · Projeto `SEUESTUDIO-novo` · nada foi commitado nem publicado.

---

## 1. Área privada "Hydra Priv"

- O endereço `/privado` (e o host `privado.*`) serve a mesma SPA do Estúdio, com entrada própria
  (`index.html`) e whitelist de abas: `priv-painel`, `bio-priv`, `redirecionador`, `clientes`,
  `remarketing`, `machine`, `telegram`, `ferramentas`, `integracoes`.
- No Estúdio (`/painel`) essas abas caem em `#semana`; na área privada as abas públicas caem em
  `#priv-painel`. Verificado no navegador: `/painel#ferramentas` mostra o Dashboard.
- Marca trocada para **Hydra Priv**, subtítulo **"Seu território de criação."** (título da página,
  `#marcaNome`, `#marcaSub`, `aplicarMarca()`), sem o selo "ÁREA PRIVADA".
- Menu privado sem grupos, com **Painel em primeiro**, depois Hydra Priv, Remarketing, Machine
  Studio, Bot Telegram, Ferramentas, Integrações e "Voltar ao Estúdio".
- `document.documentElement.dataset.area = "privada"` separa CSS e humor dos bonequinhos.
- Bonequinhos da área privada ficaram "bravos": olho vermelho (`#ff2f2f`), sobrancelha preta
  (`#0c0710`, stroke 3) e chifres em 1 de cada 3 (`n % 3 === 0`), com a ponta medida na silhueta
  (`topoDaForma` + `chifresDe`). O Estúdio continua com os bonequinhos fofos.
- `docs/mono-bots/previa.html` foi sincronizado com o desenho novo; `mono-bots.mjs?v=28` e o
  service worker (`estudio-shell-v405`) seguem a mesma versão.

Arquivos: `public/js/app.mjs`, `public/js/mono-bots.mjs`, `public/css/privado.css`,
`public/index.html`, `server.mjs`, `docs/mono-bots/previa.html`.

## 2. Painel (primeira tela da área privada)

- Painel no padrão Mono Bots: 10 KPIs (telas no ar, clientes agora/24h, visitantes, cliques nos
  planos, Pix gerados, Pix vistos, pagamentos, taxa de aprovação, receita, visitante→Pix),
  gráfico por dia, funil do toque ao pagamento, regiões, dispositivos e calor.
- Globo com paleta nova (`bio-globe.mjs` v=2) e cartões `pbm-*`.

Arquivos: `public/js/bio-dashboard-view.mjs`, `public/js/bio-globe.mjs`,
`public/css/painel-bots.css`.

## 3. Rastreamento de entrada e saída (100% de evento real)

O que o cliente faz, onde entra e onde para:

- **`entrada`** — um evento por sessão, guardado em `bio-entrada/<slug>`: origem real
  (`utm-<source>-<medium>-<campaign>`, `ref-<host>` ou `direto`), primeira seção visível e
  dispositivo.
- **`saida`** — em `pagehide` e `visibilitychange(hidden)`: última seção vista, último alvo clicado,
  permanência em minutos (`x2`) e profundidade máxima de rolagem (`profundidade`). Re-arma quando a
  aba volta a ficar visível; o agregado usa o maior tempo/profundidade por pessoa.
- Alvos no formato `secao-<secao>-origem-<origem>` / `secao-<secao>-ultimo-<alvo>`, validados por
  `/^secao-[a-z0-9-]{1,64}$/` no servidor — texto livre cai em `pagina`.
- Fila em `sessionStorage` (`bio-fila/<slug>`): só sai depois do POST confirmado, e o lote final é
  reenviado na visita seguinte se a aba morrer. `checkout`, `oferta-saida`, `entrada` e `saida` não
  são descartados pelo teto de eventos.
- `window.bioEvento(tipo, alvo, extras)` permite marcar conversão de qualquer botão novo.
- `mapaCalor:false` continua zerando coordenadas, mas não zera `x2`/`profundidade` (são medidas, não
  calor).

Agregação e tela:

- `resumoEntradaSaida()` em `lib/bio-painel-agregado.mjs` devolve `entradas`, `saidas`,
  `entradasPorOrigem`, `saidasPorSecao`, `tempoMedio` (s), `profundidadeSaidaMedia`, `taxaDeSaida`
  e `ultimoAlvoPorPessoa`. Sem evento, os campos ficam vazios/zero — nada é estimado.
- O Painel ganhou o cartão **"Por onde entram, onde param"** com as duas listas, tempo médio,
  rolagem na saída e saídas por entrada.
- A jornada em Clientes passou a traduzir `secao-*` ("Entrou por planos · utm-instagram",
  "Saiu em ofertas · botao-vip") e ganhou os rótulos `entrada`/`saida`.
- Nuvem: `lib/bio-growth.mjs` consulta só os eventos que interessam quando o RPC do painel ainda não
  devolve o bloco, e regrava o lote sem `entrada`/`saida` se o `check` de tipo do banco recusar
  (clique e Pix nunca se perdem).
- Migração nova: `supabase/migracao-031-bio-eventos-entrada-saida.sql` (tipos + índice).

Arquivos: `public/js/bio-growth-public.mjs`, `lib/bio-growth.mjs`,
`lib/bio-painel-agregado.mjs`, `public/js/bio-clients-v2.mjs`, `public/js/bio-dashboard-view.mjs`.

## 4. Checkout com duas opções

- **Pix na tela**: QR em SVG (`desenharQrPix` recusa tag ativa e cai para o código), "Pix copia e
  cola" com botão copiar, status `aria-live` (`aguardando`, `consultando`, `pago`), "Já paguei"
  quando existe pedido para consultar, e contagem `O QR expira em mm:ss` **só** quando o gateway
  manda validade (`expiraEm`, `expiration`, `expires_in`, epoch s/ms ou ISO). Sem prazo informado,
  sem prazo inventado.
- **Checkout do gateway**: resumo (plano, valor, destino), três passos do que acontece, CTA "Ir para
  o pagamento seguro", e fallback com o endereço copiável quando o link é recusado (HTTP,
  credenciais na URL ou 409). Nenhum campo de cartão em lugar nenhum; o servidor também recusa.
- **Editor**: cada plano agora tem "Como cobrar este plano" com dois cartões (Pix na tela / abrir
  checkout do gateway), usando os valores que `escolherPagamentoPlano` já entende
  (`nxgate:producao`, `savagepay:sandbox`, `estatico`, `link`). O resumo do plano mostra o chip do
  modo ("Pix na tela · NxGate", "Checkout do gateway · buy.stripe.com"), herdando o gateway da
  página quando o plano não tem um próprio.
- Versões renovadas: `bio-checkout.css?v=4`, `bio-checkout-public.mjs?v=4`.

Arquivos: `public/js/bio-checkout-view.mjs`, `public/js/bio-checkout-public.mjs`,
`public/js/bio-pix-ui.mjs`, `public/js/bio-offers-view.mjs`, `public/css/bio-checkout.css`.

## 5. Camada de conversão

- **Portão até pagar**: o conteúdo pago fica travado e só abre quando o servidor confirma o
  pagamento do pedido (rota de entrega/status). Refaz a checagem ao recarregar; nunca libera por
  clique do navegador.
- **Urgência honesta**: a janela nasce uma vez por sessão (`sessionStorage`) e não reinicia a cada
  render; o desconto exibido é exatamente o cobrado.
- **Cadeia de downsell**: até três passos, sempre com um plano realmente configurado (nunca um
  preço menor que o real); o terceiro passo libera a saída. Sem `beforeunload`, sem loop.
- **A/B determinístico**: `varianteDe(visitante)` estável para o mesmo visitante, com resumo por
  variante para leitura no painel.
- **Personalização** só com dado real (nome/origem/plano), com escape de HTML em tudo que vem do
  visitante.
- Página sem gateway não trava o conteúdo nem arma oferta de saída; prévia e modo teste não montam
  a camada.
- `bio-conversao.mjs?v=2` e `bio-conversao.css?v=2` já invalidam o cache antigo; o módulo entrou no
  `modulepreload` do template público.

Arquivos: `public/js/bio-conversao.mjs`, `public/css/bio-conversao.css`,
`public/js/bio-public.mjs`, `public/js/bio-template.mjs`.

## 6. Ferramentas — biblioteca de prompts por case

- 12 cases, cada um com **foto do resultado**, título, resumo, dica, prompt completo e botão
  "Copiar prompt" (copia para a área de transferência, marca o botão e avisa "Prompt copiado"),
  além do filtro por categoria (Todas, Retrato, Produto, Comida, Social, Cenário, Estilo).
- As fotos foram geradas com o próprio prompt de cada case (FLUX.1-schnell no Space público da
  Black Forest Labs, sem chave; alguns casos via Pollinations), gravadas em
  `public/img/biblioteca/<id>.jpg`. As do Pollinations passaram por corte do carimbo do rodapé
  (`scripts/cortar-marca-fotos.mjs`).
- Sem arquivo de foto, o cartão cai no bonequinho do Estúdio (`ft-sem-foto`) — nada de imagem
  quebrada em produção.
- Cards em 4:5, foto com leve zoom no hover, selos do modelo e de "usa sua foto" (este no topo
  direito), prompt em `<details>`.

Arquivos: `public/js/ferramentas-dados.mjs`, `public/js/ferramentas-view.mjs`,
`public/css/ferramentas.css`, `public/img/biblioteca/`, `scripts/gerar-fotos-ferramentas.mjs`,
`scripts/cortar-marca-fotos.mjs`.

## 7. Integrações nas duas superfícies

- A aba Integrações aparece no Estúdio e na área privada, sem CTA de "conectar conta"
  (Instagram/Zernio removidos da tela), com categorias Todas / Pagamentos / Vendas.

Arquivos: `public/js/integrations-hub.mjs`, `public/js/integrations-view.mjs`,
`public/index.html`.

## 8. Correções que entraram no caminho

- `.sel` do `seletor.css` escopado para `.sel[data-sel]` (parava de vazar no editor).
- `flex: 0 0 auto` nas abas do Telegram (`telegram-mb.css`).
- `library-studio.mjs` versionado igual em `app.mjs` e `criador.mjs`.
- `npm` bloqueado por ExecutionPolicy no ambiente: tudo roda com `node`/`curl`/`ffmpeg`.

## 9. Testes rodados (todos verdes)

| Suíte | Resultado |
|---|---|
| `tests/ferramentas.test.mjs` | 6/6 |
| `tests/bio-checkout-modos.test.mjs` | 8/8 |
| `bio-plan-payment` + `bio-checkout-internacional` + `bio-checkout-modos` | 24/24 |
| `bio-checkout-sessao` + `bio-revolut` + `bio-priv` + `bio-remarketing` + `bio-entrega` + `bio-checkout-refresh` | 46/46 |
| `bio-painel-agregado` + `bio-tracking` + `bio-dashboard` + `bio-conversao` | 24/24 |
| `tests/bio-rastreamento-entrada-saida.test.mjs` | 4/4 |
| `bio-conversao` (portão, urgência, downsell, A/B, personalização) | 13/13 |
| `bio-experience` + `bio-visual-controls` + `bio-profile` + `bio-selo-confianca` + `bio-x-flow` + `bio-conversion` | 25/25 |
| `social-platforms` + `bio-checkout-refresh` | 13/13 |
| `tema-mono-bots` | 10/10 |
| `signup-onboarding` + `criador` + `integration-removal` + `integration-removal-ui` + `library-content` + `separacao-contas` + `landing-routing` | 102/102 |

Verificação em navegador (in-app, `/privado`):

- Sidebar privada com Painel em primeiro e marca "Hydra Priv".
- Painel com o cartão "Por onde entram, onde param" renderizando (estado vazio correto).
- Ferramentas com 12 cartões, fotos carregando e nenhum fallback indevido.
- Estúdio em `/painel#ferramentas` cai no Dashboard, sem a aba Ferramentas.

## 10. Pendências e limites

1. **Migração 031 no Supabase** — enquanto o `check` de tipo não for aplicado, a nuvem regrava o
   lote sem `entrada`/`saida`. Local funciona sem ela.
2. **Fotos da biblioteca** — são ilustrações de resultado geradas pelos próprios prompts; trocar por
   fotos de campanha reais é só substituir `public/img/biblioteca/<id>.jpg`.
3. **Post Easy** — a biblioteca de prompts completa de lá está bloqueada para a conta logada
   (HTTP 403, `has_access:false`); por isso a biblioteca foi escrita aqui, com prompts próprios. A
   API de imagem deles é própria (`/api/ai/magnific/generations`, modelos Seedream via Magnific).
4. **Deploy** — nada foi publicado. Alterações seguem no working tree (sem commit, sem push).
5. **`sendBeacon`** não é usado no tracker: o beacon não manda o cabeçalho `x-estudio: 1` e o POST
   voltaria 403; a fila com `keepalive` cobre o mesmo caso.

## 11. Cloaker padrão em toda saída (novo)

Antes ele era opcional por link. Agora é o padrão do sistema:

- **A própria página `/bio/<slug>` entrou no cloaker.** Robô (Meta/Instagram, Google, Bing, AI crawlers, curl/python/headless, faixa de IP de rastreio) recebe uma página neutra "Conteúdo em atualização", sem HTML, sem Pix e sem links. Navegador real recebe uma ponte "Verificando o acesso…" e só vê a bio com o cookie assinado.
- **Todo link do redirecionador nasce protegido.** Ausência de configuração conta como cloaker ligado (`protecaoAtiva`), inclusive nos links já salvos. Só `cloaker:{ativo:false}` desliga — escolha explícita do dono.
- **Criador/Story agora passa pelo cloaker por padrão** (o Story aponta para `/r/…`; o link é criado no redirecionador quando ainda não existe).
- **Cookie próprio da bio:** `hdb`, `HttpOnly`, `SameSite=Lax`, 30 min, `Path=/bio/<slug>`. Assinado com HMAC sobre slug + validade + sinais medidos + marca de entrada (família do navegador + rede /24). Copiar o cookie para outro navegador ou outra rede não abre.
- **Medição ampliada no JS:** além de webdriver/idiomas/plugins/núcleos/tempo, mede fuso, tela, profundidade de cor, toque, marcas do `userAgentData`, renderizador WebGL (SwiftShader/llvmpipe = software) e globais de automação (`__nightmare`, `$cdc_`, `domAutomation` etc.). Campo ausente não invalida cookie antigo.
- **Armadilha de raspagem:** a página neutra carrega um link invisível `/bio/_t`; quem segue fica marcado por 6 h e recebe só a página neutra, mesmo que depois imite navegador.
- **Lista de robôs ampliada:** GPTBot, ClaudeBot, PerplexityBot, CCBot, Amazonbot, Applebot-Extended, GoogleOther, Bytespider, Scrapy, httpx, undici e afins.
- **Cabeçalhos:** toda resposta de bio agora é `private, no-store`, `Vary: Cookie, User-Agent`, `X-Robots-Tag: noindex, nofollow`; o HTML real só sai com cookie válido. Teto de 120 aberturas/min por IP.
- **Prévia de link preservada:** WhatsApp/Instagram/Meta e Telegram só recebem o cartão de prévia (`og:title`, `og:description`, `og:image`) quando o user-agent e a faixa de IP batem com a rede certa; Twitter/LinkedIn/Discord/Slack ficam no user-agent. O cartão não contém planos, Pix, scripts nem links. Buscadores e raspadores continuam na página neutra.
- **Página neutra sem vazamento:** não devolve destino, oferta, Pix ou existência da página. Página não publicada continua 404.

Arquivos: `lib/cloaker.mjs`, `lib/bio-redirect.mjs`, `lib/bio-redirect-links.mjs`,
`lib/criador.mjs`, `server.mjs`, `public/js/bio-redirect-view.mjs`, `public/js/criador.mjs`.

Testes: `cloaker` 16/16, `bio-redirect` 29/29, `bio-priv` 19/19, `criador` 51/51 —
incluindo robô recebendo página neutra, link novo já protegido, cookie preso ao endereço,
armadilha invisível e o fluxo humano completo (verificação → cookie → HTML).

## 12. Arquivos novos no working tree

(`camuflagem-video` e `contas-pilha` vêm do trabalho de camuflagem de mídia que já estava nesta
série; o resto é desta entrega.)

```
lib/camuflagem-video.mjs
public/css/bio-conversao.css
public/css/ferramentas.css
public/css/painel-bots.css
public/css/privado.css
public/img/biblioteca/            (12 fotos de case)
public/js/bio-conversao.mjs
public/js/contas-pilha.mjs
public/js/ferramentas-dados.mjs
public/js/ferramentas-view.mjs
scripts/gerar-fotos-ferramentas.mjs
scripts/cortar-marca-fotos.mjs
supabase/migracao-031-bio-eventos-entrada-saida.sql
tests/bio-checkout-modos.test.mjs
tests/bio-conversao.test.mjs
tests/bio-rastreamento-entrada-saida.test.mjs
tests/camuflagem-video.test.mjs
tests/ferramentas.test.mjs
```

Alterados (principais): `public/index.html`, `public/js/app.mjs`, `public/js/bio-checkout-*.mjs`,
`public/js/bio-offers-view.mjs`, `public/js/bio-growth-public.mjs`, `lib/bio-growth.mjs`,
`lib/bio-painel-agregado.mjs`, `public/js/bio-dashboard-view.mjs`, `public/js/bio-clients-v2.mjs`,
`public/js/mono-bots.mjs`, `public/sw.js`, `server.mjs` e os testes das áreas afetadas.

## 13. Acesso e segurança da área privada

Como a pessoa entra:

- `https://hydrascale.com.br/privado` — no domínio principal.
- `https://hydrapriv.hydrascale.com.br` - raiz do subdomínio próprio, o oficial (mesma tela). O atalho
  `privado.hydrascale.com.br` continua valendo. Se o nome for outro,
  `ESTUDIO_HOST_PRIVADO=app.hydrascale.com.br` (aceita lista separada por vírgula) faz a raiz desse
  host abrir a mesma tela, com o CSRF e o login funcionando nele.
- **Entrada personalizada opcional:** `ESTUDIO_ENTRADA=/hydra-entrada-2026` (qualquer caminho de 3 a 80
  caracteres) abre a mesma tela. `ESTUDIO_OCULTAR_PRIVADO=1` tira o `/privado` do ar e deixa só o
  endereço escolhido. Sem essas variáveis, `/privado` é a entrada normal.
- O shell é público, mas nada de conta, página ou venda carrega sem login. As rotas de API exigem
  sessão, e a área restrita respeita `rotaPermitida`/`ehRestrito`.
- Painel e área privada agora saem com `X-Robots-Tag: noindex, nofollow`; `robots.txt` bloqueia
  `/privado`, `/painel`, `/api/`, `/r/`, `/area/` e `/convite`.

O que foi endurecido agora:

- **CSRF consertado no subdomínio:** antes, `privado.seudominio` era recusado pelo `origemOk` em
  qualquer POST (só passava localhost/Vercel). Agora aceita o domínio próprio, `privado.` dele e o
  `SITE_URL`, além de continuar recusando origem alheia.
- **Cabeçalhos em toda resposta:** `X-Content-Type-Options: nosniff`, `Referrer-Policy:
  strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy` fechando
  câmera/microfone/localização/USB e HSTS quando a conexão é https.
- **Honeypot de varredura:** `/wp-admin`, `/.env`, `/.git`, `/phpmyadmin`, `/server-status`,
  `/xmlrpc.php`, `/.aws`, `config.php`, `backup`, `db.sql` e afins devolvem um 404 HTML liso, sem
  dizer qual sistema é, e registram `scan.honeypot` com IP e caminho. Não bloqueia IP (o
  `X-Forwarded-For` é falsificável; bloquear por ele viraria arma contra terceiros).
- **404 de arquivo/rota** continua sem stack trace; o erro real só vai para o log do servidor.
- **Login:** já tinha limite por IP e por conta (`admin.loginBloqueado`), CSRF por origem e
  `x-estudio` obrigatório em toda mutação.
- **Sessão:** cookie de sessão `HttpOnly`/`SameSite`, emitido só depois do login; sem token no HTML.

Testes novos (`tests/seguranca-privada.test.mjs`, 3/3):

- `/privado` some com `ESTUDO_OCULTAR_PRIVADO=1` e o caminho secreto abre com `noindex`.
- `/.env`, `/.git/config`, `/phpmyadmin`, `/wp-login.php` e `/server-status` devolvem a página da guarda.
- `robots.txt` e os cabeçalhos de segurança estão no ar.
- POST com `Origin` alheio dá 403; POST vindo de `privado.hydrascale.com.br` (ou do nome extra em
  `ESTUDIO_HOST_PRIVADO`) não é barrado.
- Robô de IA recebe 403 com o aviso; cron assinado com `curl` continua passando; três batidas na
  armadilha condenam o IP e só o cron escapa.

Limite honesto: caminho secreto é obscurecimento, não autenticação. Quem tiver o link chega na tela de
login igual a qualquer visitante — a proteção real é a sessão. Para produção em domínio próprio,
configure `SITE_URL` com o domínio final para o CSRF e o cookie `Secure` fecharem certo.

## 14. Guarda do site (IP COLETADO + cloaker do Exu)

Camada nova, `lib/guarda.mjs`, aplicada a toda requisição antes de qualquer rota. A ideia é simples:
quem procura o que não existe, quem chega como robô de IA e quem tenta assinatura de ataque não vê o
site — vê o aviso, com os próprios dados na tela.

O que o intruso recebe:

- **Página da guarda** (`paginaGuarda`): fundo escuro, título "ACESSO REGISTRADO", e os campos
  **IP COLETADO**, hora UTC, caminho pedido, assinatura do navegador/robô e o motivo.
- **Texto fixo:** "CLOAKER DO EXU — ativo. Se você avançar, você será infectado pelo Exu Belzebu."
  Mais uma frase rotativa escolhida por HMAC do IP + caminho (mesmo IP, mesma frase).
- **Nada de sistema:** sem `<script>`, sem framework, sem versão, sem JSON, sem link para o site.
  `Cache-Control: no-store`, `noindex, nofollow, noarchive, nosnippet, noimageindex` e `X-Guarda: exu`.
- **Armadilha invisível** `/guarda/_t` na própria página: só quem segue link fora da tela cai nela.

O que é barrado e com qual status:

| Situação | Status | Registro |
| --- | --- | --- |
| Robô de IA (GPTBot, ClaudeBot, PerplexityBot, CCBot, Bytespider, Amazonbot, Meta-External*, python, curl, node-fetch, undici, Scrapy, wget…) | 403 | `guarda.ia` |
| Método fora de GET/HEAD/POST/PUT/PATCH/DELETE/OPTIONS (TRACE, TRACK, CONNECT…) | 405 | `guarda.metodo` |
| Mais de 600 páginas por minuto no mesmo IP (arquivo estático não conta) | 429 | `guarda.rajada` |
| Link-armadilha `/guarda/_t` | 404 | `guarda.armadilha` |
| Caminho de varredura (`/.env`, `/.git`, `/wp-admin`, `/phpmyadmin`, `/server-status`, `/actuator`, `/graphql`, `/api/v1`, `/swagger`, `/phpinfo`, `backup`, `db.sql`, `composer.json`, `Dockerfile`, `admin`…) | 404 | `scan.honeypot` |
| Assinatura de ataque na URL (SQLi, XSS, traversal, `${jndi:`, `{{…}}`, `; cat /etc/passwd`) | 404 | `scan.honeypot` |
| IP já condenado | 403 | `guarda.condenado` |

Contagem e punição:

- Cada motivo tem cota própria em 10 minutos: armadilha 3, IA 3, varredura 12, rajada 600/min.
- Estourar a cota condena o IP por 6 h (armadilha e IA, 12 h). Condenado recebe a guarda em
  **qualquer** rota, inclusive `/` e `/privado`.
- `IP confiável` = `x-real-ip` quando existe; senão o **último** salto do `X-Forwarded-For` (a
  primeira posição é do cliente e é falsificável); senão o socket. Localhost nunca é condenado nem
  entra na rajada, para não travar o próprio desenvolvimento.
- Cron assinado (`Authorization: Bearer $CRON_SECRET`) passa por cima de tudo, inclusive condenação e
  UA de biblioteca — `curl` do GitHub Actions continua funcionando.

Sinais fora da URL:

- `public/robots.txt` abre com o aviso ("CLOAKER DO EXU — ATIVO", "IP COLETADO", "Exu Belzebu") e
  bloqueia nominalmente GPTBot, ChatGPT-User, OAI-SearchBot, ClaudeBot, Claude-Web, anthropic-ai,
  PerplexityBot, Perplexity-User, CCBot, Google-Extended, GoogleOther, Applebot-Extended, Bytespider,
  Amazonbot, Meta-ExternalAgent, cohere-ai, Diffbot, Omgilibot, ImagesiftBot, YouBot, ai2bot, TimpiBot.
- `/.well-known/security.txt` (e `/security.txt`) responde em texto puro com o mesmo aviso, contato e
  política.
- `public/index.html`, `ranking.html`, `convite.html` e `conheca-mono.html` ganharam
  `<meta name="robots" content="…, noai, noimageai">` e um comentário com o aviso — robô de IA lê isso
  sem executar JavaScript. Script idempotente: `scripts/selo-guarda-html.mjs`.

Arquivos: `lib/guarda.mjs` (novo), `server.mjs`, `vercel.json`, `public/robots.txt`,
`scripts/selo-guarda-html.mjs`, `public/index.html`, `public/ranking.html`, `public/convite.html`,
`public/conheca-mono.html`.

Produção (`vercel.json`): `/privado` passou a apontar para o app (antes ia para arquivo estático e dava
404) e as famílias de varredura (`/.env`, `/.git`, `/wp-*`, `/phpmyadmin`, `/server-status`,
`/composer.json`, `/Dockerfile`, `/admin`, `/backup`, `/db.sql`, `/vendor`, `/cgi-bin`, `/actuator`,
`/graphql`, `/swagger`, `/.well-known/*`, `/security.txt`, `/guarda/*`) passaram a chegar em
`server.mjs`. Sem isso, na Vercel o 404 era o estático e a guarda nunca rodava. Teste:
`tests/landing-routing.test.mjs` confere cada rota.

Peso do deploy (achado no caminho, e era bloqueio real): `public` publicado estava com **121 MB** e o
teto da Vercel é 120 MB — publicação falharia. O maior arquivo era
`public/machine-media/motion-clone/personagem.png`, um PNG de **2304×4096 com 17,4 MB** usado só como
exemplo do Machine Studio. Reduzi para 1024×1820 no mesmo caminho e mesmo formato: **3,45 MB**. O total
publicado caiu para ~107 MB. O original ficou em `%TEMP%\personagem-original.png`. Também alinhei
`vercel.json` com o teste de orçamento (`public/maturador/kit/**` volta a ir dentro da função; a
exclusão contraditória saiu) e corrigi o teste de rotas de pacote para ignorar as rotas com `has`
(redirect de host). `tests/vercel-peso.test.mjs` 5/5.

Testes: `tests/guarda.test.mjs` 8/8 (UA de IA, caminho, assinatura, conteúdo da página, cabeçalhos,
IP confiável, cota por motivo, resposta 403/404/HEAD) e `tests/seguranca-privada.test.mjs` 3/3 com o
fluxo HTTP completo. Conferido no servidor no ar: `curl` e GPTBot recebem 403 com "IP COLETADO";
`/.env` com Chrome recebe 404 com o IP e o caminho na tela; visitante normal abre `/privado` e `/`
com 200; `security.txt` e `robots.txt` em 200.



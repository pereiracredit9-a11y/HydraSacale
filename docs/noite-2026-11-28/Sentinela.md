# Sentinela · noite de 2026-11-28

Pasta: `C:\Users\devzxx\Documents\SEUESTUDIO-novo`. Nenhum segredo aparece neste relatório. Sem commit, push, deploy, versão nova ou ZIP.

## Resumo

| Item | Resultado |
|---|---|
| Segredos no código atual | Nenhum real. 6 arquivos com padrões parecidos, todos falsos positivos (verificado) |
| Segredos no histórico (292 commits, todos os branches) | Nenhum real. `.env` nunca foi commitado (verificado) |
| Rotas públicas | 17 entradas mapeadas. Todas têm assinatura, segredo, limite de taxa ou são públicas de propósito. 1 suspeita de severidade baixa |
| Endereço reserva em `server.mjs` | Corrigido para `hydrascale.vercel.app` |
| `WEBHOOK_INVALID` do SMSBear | Mensagem em português adicionada |
| Testes | Suíte completa: 1286 testes, 1280 passam, 1 falha de outro agente, 5 ignorados |

## 1. Auditoria de segredos (só leitura)

**Prefixo do token SMSBear:** não há documentação no repositório sobre o formato do token. Procurei então pela atribuição da variável `SMSBEAR_API_TOKEN=<valor>` / `SMSBEAR_API_TOKEN: <valor>` e pelo cabeçalho `x-api-token` com valor fixo no código. Resultado: **0 ocorrências**, tanto no código atual quanto no histórico. O token só é lido de `process.env` em `lib/smsbear.mjs`.

**Outros padrões procurados** (código atual com `git grep` e histórico com `git log --all -G`):
OpenAI/Anthropic `sk-`, Stripe `sk_live_`, GitHub `ghp_`, Google `AIza`, token Meta `EAA…`, bot Telegram `<id>:AA…`, JWT (service role do Supabase), `sb_secret_`, Groq `gsk_`, chave fal, `BEGIN PRIVATE KEY` e atribuições `*_SECRET|TOKEN|KEY=<20+ caracteres>`.

Falsos positivos analisados (por entropia e contexto, sem imprimir valores):
- `public/landing-v2/reference.css`: o "EAA…" está dentro de fontes WOFF2 em base64 (`data:` URI).
- `tests/canvas-fluxo.test.mjs` e `tests/clonador.test.mjs`: "EAA…" dentro de PNGs de teste em base64.
- `tests/telegram-bots|fluxos|grupos.test.mjs`: o token de bot tem entropia 1,5 e 11 caracteres distintos, ou seja, é inventado.
- Commit `04fbe38`, `public/js/integrations-hub.mjs`: `-----BEGIN PRIVATE KEY-----` é só o texto de exemplo (placeholder) do campo Revolut.
- `.env.example` (atual e commits `03e0e84` e `f59703e`): todos os valores são textos de exemplo legíveis (74 a 86% palavras), não chaves.
- `.gitignore` ignora `.env*`, com exceção de `.env.example`. Nenhum `.env` real foi adicionado em nenhum commit.

## 2. Rotas públicas (sem cookie de sessão) em `server.mjs`

| Rota | Proteção | Situação |
|---|---|---|
| `/api/instagram/cron`, `/api/telegram/cron`, `/api/notificacoes/vendas/cron` | `Bearer CRON_SECRET` com `timingSafeEqual`; recusa se a variável faltar | OK |
| `/api/zernio-webhook/<id>/<conta>` | assinatura HMAC (`assinaturaWebhookValida`) | OK |
| `/api/webhooks/revolut/<id>` | assinatura nos cabeçalhos (`pagamentos.webhookRevolut`) | OK |
| `/api/webhooks/savagepay/<id>/<token>` | token no caminho (`webhookSavage`) | OK |
| `/api/webhooks/nxgate/...` | segredo no caminho, corpo até 32 KB | OK |
| `/api/webhooks/hydrasms/<pix\|pedido>/<id>/<assinatura>` | HMAC-SHA256 com `timingSafeEqual` (`lib/hydra-carteira.mjs:15,19`) | OK |
| `/api/webhooks/telegram/...` | segredo do bot no caminho e no cabeçalho (`lib/telegram-bots.mjs:368`) | OK |
| `/api/extensao-licenca/ativar\|validar` | chave pessoal da licença | OK |
| `/api/maturador-zernio/operar` | `ticket` + `token` no corpo (`lib/maturador-zernio.mjs:41`), corpo até 12 KB, `no-store` | OK (não auditei a fundo: é automação de contas, fora do escopo de hoje) |
| `/api/bio-publica/...` | limite de 120 por minuto por IP | ver suspeita abaixo |
| `/api/status` | só saúde pública | OK |
| `/api/importacao-perfil/kit`, `/api/extensao-story/download`, `/extensao-story*.zip` | download público de propósito | OK |
| `/bio/<slug>`, `/bio-img/<slug>/<img>` | conteúdo público, slug validado `^[a-z0-9-]{3,60}$`, `nosniff` | OK |
| `/midia/...` | sessão + integração do próprio dono | auditada na 2ª rodada (seção 5): 2 falhas corrigidas |

**Suspeita (baixa, não verificada em produção):** `ipDe()` (`server.mjs:104`) e o limite da bio pública (`server.mjs:338`) confiam em `X-Forwarded-For`. Na Vercel esse cabeçalho é reescrito pela plataforma, então não há risco lá. Mas se o servidor rodar exposto fora da Vercel, quem chama pode trocar o IP a cada pedido, driblando o limite de 120 por minuto e o bloqueio de IP do admin (`admin.ipBloqueado`). Correção proposta: só ler `X-Forwarded-For` quando `VERCEL==='1'`; fora disso, usar `req.socket.remoteAddress`.

## 3. Endereço reserva antigo → `hydrascale.vercel.app`

- **Mudança:** `server.mjs:105` (`origemPagamentos`). Quando `SITE_URL` e `VERCEL_PROJECT_PRODUCTION_URL` faltam na Vercel, a reserva agora é `hydrascale.vercel.app`.
- **Teste novo:** `tests/origem-pagamentos.test.mjs` falhava antes (0/1) e passa depois (1/1).
- `server.mjs:1137` (`https://${host || "vercel.app"}`) é só a base para montar a URL, não um destino. Fica como está.

**Usos de `origemPagamentos` (todos geram endereços que terceiros chamam de volta):**
Pix do Telegram (`server.mjs:301,307`), mimo/upsell/downsell/oferta/pagamento da bio (`341,348–350`), retorno do login Meta (`448`), link do admin (`594`), Hydra SMS (`603`), cadastro de webhook NXGate, SavagePay e Revolut (`640–648`) e pacote do maturador (`751`).

**Ainda depende do domínio antigo (não alterei, fora do meu escopo ou da regra de hoje):**
1. `.github/workflows/alertas.yml:17`: `ESTUDIO_URL` cai em `https://seuestudio.vercel.app` se a variável do repositório não existir. Recomendo trocar para `hydrascale.vercel.app` ou definir `vars.ESTUDIO_URL`.
2. **Webhooks já cadastrados nos provedores.** Só valem se foram registrados enquanto `SITE_URL` estava vazio: webhook do bot Telegram (`setWebhook`), webhook NXGate/SavagePay/Revolut salvos em Integrações, URL de aviso dos pedidos SMSBear em aberto, webhook do Zernio e URL de retorno do login Meta no painel da Meta/Supabase. **Não verifiquei** (sem acesso a produção nem a provedores, por regra). O dono deve conferir se `SITE_URL=https://hydrascale.vercel.app` está na Vercel e, se necessário, salvar de novo cada integração para recadastrar o webhook.
3. Documentação desatualizada: `cerebro/Projeto.md:7`, `PROJECT_MAP.md`, `CONTINUIDADE-*.md`, `docs/alertas-zernio.md`, `docs/diagnostico-vercel.md`, `docs/edicao-local-validacao.md`.
4. Testes com `seuestudio.vercel.app` como exemplo (`companion-*`, `email-pool`, `landing-routing`, `meta-login`, `ritmo-consultas`, `story-scheduler`): são dados de teste, sem efeito em produção. `companion-domain.test.mjs:48` confirma que a extensão **recusa** o domínio antigo, o que é o certo.
5. `companion-perfil/interface.html:3` cita o domínio antigo; os ZIPs históricos em `public/` foram preservados.

## 4. `WEBHOOK_INVALID` em português

- **Mudança:** `lib/smsbear.mjs:8` (`MENSAGENS`). Nova mensagem: "O SMSBear recusou o endereço de aviso (webhook) do pedido. Confira se o site está publicado em HTTPS no domínio oficial e tente de novo." Vale tanto para o erro HTTP (`j.id`) quanto para `success:false` (`j.code`) em `comprarSms`, `comprarEmail` e `reutilizarEmail`.
- **Teste novo** em `tests/smsbear.test.mjs` (os dois formatos): falhava antes (8 de 9 passavam) e passa depois (9/9).

## Testes

- `node --test tests/smsbear.test.mjs tests/origem-pagamentos.test.mjs`: 10 de 10 passam.
- Suíte completa `node --test tests/`: **1286 testes, 1280 passam, 1 falha, 5 ignorados.**
- A falha é `tests/tema-mono-bots.test.mjs`, um arquivo ainda fora do git criado por outro agente. Ele importa `public/js/mono-bots.mjs`, que ainda não existe (`ERR_MODULE_NOT_FOUND`). Não tem relação com estas mudanças.

## Arquivos alterados

- `server.mjs` (1 linha)
- `lib/smsbear.mjs` (1 linha)
- `tests/smsbear.test.mjs` (+1 teste)
- `tests/origem-pagamentos.test.mjs` (novo)
- `docs/noite-2026-11-28/Sentinela.md` (este relatório)

## Pendências para o dono

1. Confirmar `SITE_URL=https://hydrascale.vercel.app` na Vercel e recadastrar os webhooks do item 3.2, se algum ainda apontar para o domínio antigo.
2. Decidir se `alertas.yml` passa a usar o novo domínio.
3. Opcional: restringir `X-Forwarded-For` à Vercel (suspeita de severidade baixa).
4. Auditar `maturador-zernio/operar` numa próxima rodada (`/midia/` foi feita: seção 5).
5. Versão nova e ZIP: adiados por decisão do dono. As correções da seção 5 só valem em produção depois do deploy.

## 5. Segunda rodada: rota `/midia/<id>/<arquivo>` (`server.mjs:1103-1116`)

| Ponto | Resultado |
|---|---|
| Acesso sem sessão | **OK (verificado).** Na Vercel ou com Supabase, sem `?integracao=` dá 401; com ela, sem sessão também dá 401. No modo local (só 127.0.0.1, sem Supabase) não pede login, de propósito. |
| Vazamento entre usuários | **OK (verificado).** `integracoes.contexto(user.id, …)` recusa com 404 uma integração ou conta que não seja do usuário (`lib/integration-manager.mjs:186-190`). `estudio` é variável do próprio pedido (`server.mjs:193`), não a global. Na nuvem, a pasta temporária é apagada ao fim da resposta. |
| Caminho / traversal | **OK (verificado).** `id` passa por `idValido` (`^[a-z0-9][a-z0-9-]{2,90}$`, `lib/itens.mjs:16`); `arquivo` precisa ser igual ao próprio `basename` e ter extensão de mídia (`lib/itens.mjs:169-172`). Na prévia, `/midia/..%2F..%2F/item.json` dá 400. |
| **SSRF no proxy de mídia remota** | **Falha média, comprovada e corrigida.** Ver 5.1. |
| **Queda do servidor com `%` malformado** | **Falha média, comprovada na prévia e corrigida.** Ver 5.2. |
| Cabeçalhos | Mídia remota: `private, no-store` e, agora, `nosniff`. Mídia local (`servirArquivo`): `no-cache`, sem `nosniff`. Ver 5.3. |

### 5.1 SSRF: o servidor buscava qualquer URL https e devolvia o corpo

- **Cenário:** um usuário logado chama `POST /api/novo-post-remoto` com `midia.url` qualquer, porque a única checagem é o prefixo `https://` (`server.mjs:860`). Depois abre `GET /midia/<id>/<arquivo>?integracao=…`, e o servidor busca a URL e devolve resposta e corpo (`lib/stream-midia.mjs`).
  - Não havia bloqueio de `127.0.0.1`, `localhost`, `10.x`, `169.254.x` nem de nomes que resolvem para a rede interna.
  - O `fetch` **seguia redirecionamentos sozinho**, inclusive de https para `http://169.254.169.254/…`.
  - O `Content-Type` original era repassado, então um `text/html` de terceiro saía no domínio do Estúdio.
- **Correção:** `transmitirMidia` agora reaproveita o validador anti-SSRF que já existia em `lib/baixar-publico.mjs` (`validar`, agora exportado com `resolverDns`).
  - Só aceita https na porta 443, sem usuário ou senha na URL e sem host interno, nem por DNS.
  - Usa `redirect: "manual"` e confere cada salto (no máximo 3).
  - Qualquer tipo que não seja imagem ou vídeo sai como `application/octet-stream`, com `X-Content-Type-Options: nosniff`.
  - A mesma proteção passa a valer para os outros dois usos: `midia-publicada` (`server.mjs:911`) e `direct-anexo` (`:935`). Eles recebem URLs de CDN públicas dos provedores, então não perdem nada.
- **Teste:** `tests/midia-ssrf.test.mjs` (3 casos: hosts internos, redirecionamento interno e tipo/cabeçalhos) falhava antes e passa depois.
  - `tests/inbox-publication.test.mjs:113` transmite de um servidor local de teste, então passou a injetar `validarUrl`. O teste de streaming e Range/206 continua igual.
- **Resto (suspeita, baixa):** entre a checagem de DNS e o `fetch` existe a janela de *DNS rebinding*, a mesma do `baixarPublico`. Fechar isso exige fixar o IP no `fetch` (um `Agent` com `lookup`).

- **Ajuste após revisão do Cérebro:** `direct-anexo` também transmite áudio (`<audio src>` em `public/js/dm-view.mjs`), e a primeira versão transformava áudio em `octet-stream`. Agora uma lista fechada de tipos de áudio passa: `mpeg`, `mp3`, `mp4`, `aac`, `ogg`, `opus`, `wav`, `x-wav`, `wave`, `webm`, `x-m4a`, `m4a`, `flac`, `3gpp`, `amr`. HTML, SVG, JSON e `audio/*+xml` continuam bloqueados.
  - Teste novo em `tests/midia-ssrf.test.mjs` (12 tipos): falhava antes e passa depois.
  - `npm test`: **1300 testes, 1295 passam, 0 falhas, 5 ignorados**.

### 5.2 `%` malformado ou `Host` inválido derrubavam o servidor

- **Cenário (verificado na prévia `scripts/preview-seguro.mjs`, porta 4891):** `GET /midia/%E0%A4%A` quebrava em `decodeURIComponent` (`server.mjs:196`), fora do `try` e sem handler de `unhandledRejection`. O processo morria com `URIError: URI malformed` e o pedido seguinte já não tinha resposta.
  - Qualquer site aberto no navegador derruba o Estúdio local com `<img src="http://127.0.0.1:4747/%E0">`.
  - Na Vercel, a instância da função cai.
  - `new URL(req.url, Host)` com um `Host` inválido tinha o mesmo efeito.
- **Correção:** `server.mjs:195-198`. As duas chamadas ficam dentro de um `try` e a resposta passa a ser 400 "Endereço inválido.".
- **Teste:** `tests/url-malformada.test.mjs` (socket TCP cru: 3 caminhos malformados e um `Host` inválido, depois confere que o servidor segue no ar) falhava antes (`URIError`) e passa depois. Repeti na prévia: 400 e o processo continua vivo.

### 5.3 Observações sem correção (nenhuma falha entre usuários comprovada)

- `tipoMidia` aceita `.svg` como imagem (`lib/util.mjs:63-75`), e `servirArquivo` serve sem `nosniff` nem CSP. Um SVG no acervo rodaria script no domínio do Estúdio. Os envios pela tela e pelo upload direto só aceitam JPG/PNG/MP4/MOV, e o arquivo só abre no contexto do próprio dono, então hoje o risco se limita à própria conta. Proposta: tirar `.svg` de `tipoMidia` ou mandar `nosniff` + `Content-Security-Policy: sandbox` em `/midia/`.
- `Cache-Control: no-cache` em mídia privada local não faz a CDN da Vercel guardar (ela só guarda com `s-maxage`), mas `private, no-store` seria mais claro.

### Testes da 2ª rodada

- Novos: `midia-ssrf` (3) e `url-malformada` (1), todos falhando antes e passando depois.
- `npm test`: **1299 testes, 1294 passam, 0 falhas, 5 ignorados**. A referência era 1293/1288/0/5; a diferença são os 4 testes novos daqui e 2 de outros agentes.

### Arquivos alterados na 2ª rodada

- `lib/stream-midia.mjs`
- `lib/baixar-publico.mjs` (exporta `validar` e `resolverDns`, sem mudar o comportamento)
- `server.mjs:195-198`
- `tests/midia-ssrf.test.mjs` (novo)
- `tests/url-malformada.test.mjs` (novo)
- `tests/inbox-publication.test.mjs` (injeção do validador no teste de servidor local)

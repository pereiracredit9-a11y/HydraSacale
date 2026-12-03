# 🔴 Segurança — Sentinela (Opus)

Levantamento inicial de 27/11/2026. **Não é auditoria completa.**

## Verificado
- ✅ Busca por padrões de chave (OpenAI, JWT, `sb_secret`, Telegram, Stripe, chave privada) nos arquivos rastreados: só falsos positivos (tokens fictícios nos testes do Telegram e um texto de campo em `integrations-hub.mjs:32`). Não cobre o histórico do Git nem outros formatos.
- ✅ Servidor local escuta só em `127.0.0.1`; pedido com `Host` estranho a `/api/estado` recebeu 403.
- ✅ `.env*` e `dados/` estão no `.gitignore`.

## Riscos a tratar
| Prioridade | Achado | Evidência |
|---|---|---|
| Alta | Hook `Stop` faz `git add -A && git commit` ao fim de cada resposta; com vários agentes, mistura trabalho pela metade e pode commitar arquivo sensível fora do `.gitignore` | `.claude/settings.local.json` |
| Média | `/painel` local responde sem CSP, `X-Frame-Options` e `nosniff`; `vercel.json` não define `headers`. **Produção não verificada** | `curl -D -` local |
| Média | `.env.local` local tem a chave de serviço do Supabase; `npm start` a usa em tarefas automáticas | `server.mjs` (`sincronizarSempre`) |
| A revisar | Extensão pede `cookies`, `scripting`, `tabs`, `declarativeNetRequestWithHostAccess` e acesso a `escallehot.vercel.app` e `sharkbot.com.br` | `extensao-story/manifest.json` |

## Revisão do diff 51753b1 → atual (27/11, somente leitura)
Veredito: **não ligar o Zap lendo o grupo** como está. Ligar depois de Z1+Z2 (e, de preferência, Z3).

| Sev. | Id | Achado | Onde | Correção proposta | Status |
|---|---|---|---|---|---|
| Alta | Z1 | Zap tem `Bash` livre e lê texto de terceiros; "nenhum outro comando" é só instrução no prompt. Mensagem do grupo pode induzir `cat .env.local`/`btzap.env` e `enviar` do conteúdo | `.claude/agents/zap.md:6,19,22` | Tirar `Bash` do Zap; expor só `ler`/`enviar`/`maestri ask` via wrapper fixo ou regras `permissions.allow`/`deny` do projeto para o Zap | Verificado (config); exploração não testada |
| Alta | Z2 | `enviar` aceita qualquer `.txt` e só bloqueia o token literal: base64/fatiado passa; chaves do Supabase, `.env*`, e-mails e telefones não são filtrados | `ferramentas/btzap-grupo.mjs:156-171` | Restringir a pasta de origem (ex.: `%TEMP%/zap/`), bloquear padrões de segredo (JWT, `sb_secret`, `sk-`, chaves longas base64/hex) e telefones/e-mails, além do token | Verificado no código |
| Média | Z3 | Repasse ao Cérebro leva texto literal do grupo por `maestri ask`: injeção chega a um agente que edita código | `zap.md:24` | Repassar entre delimitadores marcados como dado de terceiros, com remetente; Cérebro exige confirmação do usuário antes de agir | Suspeita de desenho |
| Média | Z4 | `ler` não imprime id da mensagem; "responder uma vez" e "ignorar 🤖" não têm estado. Qualquer membro pode prefixar 🤖 para ser ignorado; Zap pode repetir respostas | `btzap-grupo.mjs:203-222`, `zap.md:26-27` | Incluir id e `deMim` como critério; guardar último id tratado fora do repo | Verificado no código |
| Baixa | Z5 | Grupo é localizado só pelo nome: se a instância sair do grupo real e for posta num homônimo, `achar` grava o novo JID | `btzap-grupo.mjs:131-137` | Depois de salvo, `achar` não sobrescreve sem `--confirmar`; mostrar fim do JID para conferência | Verificado no código |
| Média | E1 | Sem deslogar, todas as contas do lote (e a pessoal do usuário, `trocaConta`) ficam juntas na troca de contas do mesmo Chrome; aumenta a chance de etapa rodar na conta errada e liga contas entre si | `maturador-background.js:59,136`; `maturador-cadastro.js:47` | Manter a checagem por API antes de cada etapa (existe, `:187-188`); remover o fallback por DOM (E2); avisar o usuário que a conta pessoal fica vinculada | Verificado no código; não testado no Instagram |
| Média | E2 | `identificar` aceita username lido do DOM quando a API falha; com várias sessões abertas, links/avatares de outras contas podem coincidir | `maturador-background.js:20-25` | Sem fallback por DOM para etapas que escrevem (foto, bio, @, curtir, seguir, DM) | Suspeita |
| Baixa | E3 | Curtidas/navegação rodam minutos no content script sem reconferir a conta após a checagem inicial (TOCTOU) | `maturador-background.js:187-225` | Reconferir `identity` a cada lote de interações | Suspeita |
| Baixa | E4 | `novaConta` clica "entrar em uma conta existente" como passo; filtro de "Sair" depende do texto normalizado | `maturador-content.js:462-476` | Ok por ora; teste no Instagram em pt/en | Não testado |
| Info | E5 | Senhas: `segredos` é limpo na troca (`:71`) e no fim (`:30`); senhas do lote seguem em `chrome.storage.session` enquanto o job está pausado/aguardando. Sem mudança nesta revisão | `maturador-background.js:30,71`; `maturador-cadastro.js:23-26` | Apagar o cofre também após X horas em `aguardando` | Verificado no código |
| Baixa | I1 | Foto do perfil importado é descompactada inteira (até 400 MB declarados) antes do limite de 5 MB | `maturador-importar.mjs:18-19`; `profile-archive.mjs:25` | Checar `bytes` da entrada antes de `abrir` | Verificado no código |
| Info | I2 | Importar: prévia escapa tudo (`esc` cobre `& < > " '`), foto só `data:image/jpeg|png` por bytes mágicos, caminhos com `..`/absolutos recusados, JSON ≤16 MB, inflate limitado ao tamanho declarado + CRC. Sem XSS encontrado | `maturador-importar.mjs:9-14,54-59`; `profile-archive.mjs:2,35,42` | — | Verificado no código |
| Baixa | L1 | Regra "1 conta por e-mail" só no painel; a extensão ainda aceita 5 | `maturador-lote.mjs:60`; `maturador-cadastro.js:15` | Alinhar a extensão | Verificado no código |
| Info | L2 | Cartão "Conectado via API": e-mail e @ escapados; toast usa `textContent` | `maturador-instagram-wizard.mjs:13`; `fx-ui.mjs:22` | — | Verificado no código |

Não testado: nada foi executado no Instagram, na BTZap nem com o Zap ligado; nenhum teste de injeção real.

## Integração Stripe (02/12, entrega da Sentinela)
- `lib/stripe-payments.mjs`: `StripePayments` estende a cadeia NxGate → Revolut → SavagePay; `server.mjs` instancia essa classe. Rotas: `PUT/POST /api/pagamentos/stripe/*` (painel, com CSRF) e `POST /api/webhooks/stripe/<integração>`.
- Chave `sk_`/`rk_` e `whsec_` ficam só em `token_ciphertext` (cifra dos pagamentos). A API pública devolve máscara + `webhookConfigurado`. Erros do Stripe nunca são repassados; a chave não é enumerável no objeto cliente. Prefixo test/live precisa bater com o ambiente.
- Webhook: HMAC-SHA256 de `t.corpo_bruto`, aceita qualquer `v1` (rotação), tolerância de 300 s, `timingSafeEqual`. Depois a sessão é consultada na API com a chave do dono (id, valor, `brl`, `client_reference_id`, `livemode`). Pago só com `complete/paid`, em UPDATE condicional (`neq paid` + `select`), e o aviso de venda sai uma vez. `async_payment_failed`/`expired` → `error`. Evento repetido → cache por instância; a idempotência real é o estado do pedido.
- Isolamento: uma sessão de outro dono não é achada (`pedidoTransacao` por integração, e a API com outra chave devolve 404). O vínculo por `client_reference_id` (timeout na criação) só acontece depois de a API confirmar.
- Testes: `tests/stripe.test.mjs` (13). Não testado: API real do Stripe, Supabase em nuvem (`confirmarUmaVez` com `.select`), checkout em domínio personalizado (recusado: só `checkout.stripe.com`).
- Fora do escopo: o Stripe ainda não aparece nos planos do Telegram nem na bio (veja o relatório).

## Ainda não auditado
RLS por tabela, assinatura de webhooks, pagamentos, SSRF, XSS, dependências.

Voltar: [[Início]] · [[Quadro de tarefas]]

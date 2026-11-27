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

## Ainda não auditado
RLS por tabela, assinatura de webhooks, pagamentos, SSRF, XSS, dependências.

Voltar: [[Início]] · [[Quadro de tarefas]]

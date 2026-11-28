# PROJECT_MAP — Seu Estúdio / Hydra Scale (Foxpriv)

Mapa de referência para as próximas tarefas. Gerado por análise estática em 24/11/2026 a partir de `RECONHECIMENTO_COMPLETO_DO_PROJETO.md`. Use este arquivo antes de abrir código: ele evita releituras caras.

Legenda: ✅ confirmado no código · ⚠️ não verificado · ❌ não aplicável/ausente.

---

## 1. Produto e stack

| Item | Valor (confirmado) |
|---|---|
| Nome | Seu Estúdio (marca de UI: Hydra Scale; plataforma citada como Foxpriv em partes) |
| Pacote | `estudio-de-conteudo` 1.7.0, `"type": "module"` ✅ |
| Runtime | Node ≥ 20 ✅ |
| Backend | `server.mjs` (servidor HTTP próprio, sem framework) ✅ |
| Frontend | HTML + JS vanilla (ES modules) em `public/` ✅ — sem framework |
| Dependências npm | `@supabase/ssr` 0.7.0, `@supabase/supabase-js` 2.79.0 ✅ |
| Banco/Auth | Supabase (Postgres + Auth + RLS), migrações SQL em `supabase/` ✅ |
| Integrações | Zernio (publicação), Meta/Instagram (OAuth + webhook), Telegram (bot), NxGate/Revolut/SavagePay (pagamentos Pix), OpenAI (`maturador-ia`), Web Push ✅ |
| Deploy | Vercel, preset **Other** (`vercel.json`), URL `seuestudio.vercel.app` ✅ |
| Extensão Chrome | MV3 em `extensao-story/`, versão atual **4.57.0** (manifest) ✅ |
| Versão Companion vs. publicada | 4.57.0 gerada localmente, **não commitada nem publicada** ⚠️ |

## 2. Comandos

| Ação | Comando | Fonte |
|---|---|---|
| Subir o servidor | `npm start` ou `Abrir Estudio.cmd` (Windows) | `package.json`, `Abrir Estudio.cmd` ✅ |
| Testes (suíte completa) | `npm test` (`node --test`) ✅ |
| Testes de uma área | `node --test tests/maturador*.test.mjs` ✅ |
| Gerar ZIP da extensão | `npm run extension:package` → `public/HydraScale-Story-Companion-<versão>.zip` ✅ |
| Build / lint / typecheck | **não existem** ❌ |

- Porta local: `PORTA` ou **4747** (`server.mjs`) ✅. URL de preview: `http://localhost:4747` ⚠️ (não iniciado nesta sessão).
- Última suíte conhecida: **888 testes, 884 ok, 4 ignorados, 0 falhas** (24/11/2026) ✅.

## 3. Estrutura de diretórios

| Pasta | Responsabilidade |
|---|---|
| `server.mjs` | Entrada HTTP: rotas `/api/*`, páginas estáticas, cron ✅ |
| `lib/` | Lógica de backend (~100 módulos): `maturador*.mjs`, `telegram-*.mjs`, `instagram-*.mjs`, `zernio*.mjs`, `bio-*.mjs`, `payments`/`revolut`/`savagepay`, `email-pool.mjs`, `story-extension.mjs` (gera ZIP) ✅ |
| `public/` | Frontend servido estático. Entrada da app: `index.html` → `js/app.mjs` ✅ |
| `public/js/` | Telas e módulos (ex.: `maturador-*.mjs`, `telegram*.mjs`, `bio-*.mjs`, `story-editor.mjs`, `fila-*.mjs`) ✅ |
| `public/css/` | Estilos (`foxpriv-ui.css`, `ajustes-polish.css`, `telegram.css`, `canvas.css`, …) ✅ |
| `extensao-story/` | Extensão Chrome MV3: `maturador-*.js` (content + background), `content-bridge.js` (ponte site↔extensão), `manifest.json` ✅ |
| `supabase/` | `schema.sql`, `migracao-001…019*.sql`, `build/` (edge functions) ✅ |
| `tests/` | ~140 arquivos `*.test.mjs` com `vm` para rodar scripts da extensão sem navegador ✅ |
| `ferramentas/` | Scripts utilitários (empacotar extensão, importar pool de e-mails) ✅ |
| `docs/` | Guias de implantação e diagnósticos (ver índice, seção 12) ✅ |
| `dados/` | Dados locais **ignorados pelo Git** (ex.: `email-pool.json` cifrado) ✅ |
| `companion*/`, `conteudo/`, `postar/`, `editar/`, `demo/`, `scripts/` | Pastas auxiliares/históricas ⚠️ (não mapeadas em detalhe) |

Pastas de pacotes históricos (`public/*.zip`) **não devem ser apagadas**.

## 4. Inventário de rotas

### 4.1 Páginas estáticas (fora da SPA)
| Caminho | Arquivo | Acesso |
|---|---|---|
| `/` | `public/index.html` | Login Supabase; sem sessão mostra login ✅ |
| `/painel` | redireciona para index (`vercel.json`) | Autenticado ✅ |
| `/ranking` | `public/ranking.html` | Público ✅ |
| `/bio/*`, `/bio-img/*`, `/bio-midia/*` | página pública de bio (Bio Priv) | Público ✅ |
| `/area/*` | `public/area.html` | ⚠️ acesso não verificado |
| `/landing`, `/landing-v2` | `public/landing/`, `public/landing-v2/` | Público ⚠️ |
| `/operacao-dark.html`, `/operacao-white.html`, `/paginas-para-perfil.html`, `/privacidade.html`, `/conheca.html`, `/bot-telegram.html`, `/entrar-meta.html`, `/offline.html` | arquivos em `public/` | ⚠️ não inspecionadas |
| `/midia/*` | mídia autenticada | Autenticado ✅ |

### 4.2 Telas da SPA (`#hash`, `public/js/app.mjs`)
Hash padrão: `#semana`.
| Hash | Tela (funcional) | Observação |
|---|---|---|
| `#semana` | Calendário/semana de publicações | padrão ✅ |
| `#posts`, `#posts/<id>` | Lista e edição de posts | ✅ |
| `#editor` | Editor de conteúdo/Story | ✅ |
| `#previa` | Prévia de publicação | ✅ |
| `#direct`, `#mensagens`, `#comentarios` | Conversas/DMs e comentários | ✅ |
| `#resultados` | Métricas e resultados | ✅ |
| `#clientes` | Clientes (Bio Priv) | ✅ |
| `#bio-priv`, `#priv-painel` | Página Bio Priv e painel | ✅ |
| `#clonador` | Clonador (post em várias contas) | ✅ |
| `#telegram` | Bot Telegram | ✅ |
| `#canvas` | Funil visual (canvas) | ✅ |
| `#maturador` | Maturador do Instagram (rotinas, cadastros) | ✅ |
| `#campanhas` | Campanhas | ⚠️ |
| `#ajustes` | Integrações, tokens, temas, PWA | ✅ |

Menu lateral: 6 grupos recolhíveis (Início, Criar e publicar, Automatizar, Resultados, Negócio, Conta) — estado em `localStorage` `estudio-menu-grupos` ✅.

Acesso: todas as telas da SPA exigem login Supabase ✅. Rotas administrativas: `ESTUDIO_ADMIN_EMAILS` (env) controla publicação na biblioteca Telegram ✅.

### 4.3 Endpoints de API
- Estáticos registrados no `server.mjs`: `/`, `/api/status`, `/api/cron`, `/api/ranking-publico`, `/api/extensao-licenca/ativar|validar`, `/api/extensao-story/download` ✅.
- Prefixos: `/api/*` (geral, `vercel.json` → `server.mjs`), `/api/bio-publica/*`, `/api/zernio-webhook/*`, `/api/webhooks/telegram/*`, `/api/telegram/*`, `/api/canvas/*`, `/api/maturador-zernio/*`, `/api/email-pool/*` ✅.
- Cron: `/api/cron` diário (`0 12 * * *`, Vercel Hobby). Exige `Authorization: Bearer CRON_SECRET` ✅.

Total de rotas de API distintas: ~140 (contagem por prefixo; inventário completo não listado aqui para economizar tokens) ⚠️.

### 4.4 Pendências de inventário
- Não foi feita inspeção visual de nenhuma tela no preview (ver seção 9). Tudo acima é por código ✅ / ⚠️.
- Links quebrados: não verificados ⚠️.

## 5. Autenticação, perfis e permissões

- **Login:** Supabase Auth; `/api/auth/estado` informa `supabase` e `logado` ✅.
- **Sessão no servidor:** `lib/auth.mjs`, `lib/user-workspace.mjs`, `lib/user-mode.mjs` ✅.
- **Isolamento:** RLS nas tabelas Supabase; `service_role` só no servidor ✅ (`ESTUDIO_SUPABASE_SERVICE_ROLE_KEY`).
- **Admin:** e-mails em `ESTUDIO_ADMIN_EMAILS`; migração `015-admin` ✅.
- **Acesso restrito:** `lib/acesso-restrito.mjs`, `supabase/acesso-restrito-yuri.sql` ✅ (escopo exato ⚠️).
- **Licença da extensão:** `lib/extensao-licenca.mjs`, migração `014` ✅.
- **Tokens Zernio/Instagram:** cifrados no servidor (`ZERNIO_TOKEN_ENCRYPTION_KEY`, `INSTAGRAM_TOKEN_ENCRYPTION_KEY`). **Trocar a chave torna os tokens salvos ilegíveis** ✅ (já ocorreu: token de uma integração ficou ilegível em 17/11).
- **Turnstile:** `lib/turnstile.mjs` ✅.

## 6. Arquitetura (resumo)

```
navegador ──► public/index.html ──► js/app.mjs (SPA, hash routing)
                                     └─► js/<tela>.mjs ──► fetch /api/*
server.mjs ──► rota /api/* ──► lib/<dominio>.mjs ──► Supabase (RLS) / Zernio / Meta / Telegram / OpenAI
           └─► cron /api/cron (diário)
Extensão Chrome (extensao-story/)
   content-bridge.js  ◄── postMessage ──► páginas oficiais (site e Instagram)
   background (service worker) ──► storage.local (jobs) + alarms (tick a cada 30 s)
   maturador-content.js ──► executa ações no instagram.com (cadastro, curtir, salvar, comentar, seguir, Story)
   maturador-cadastro.js ──► Gmail/Outlook (ler código de confirmação, login)
```

Fluxo do Maturador (confirmado no código): painel (`maturador-instagram.mjs`) → `ESTUDIO_MAT_START` (bridge) → worker (`maturador-background.js`) cria job com etapas (`maturador-core.js`: cadastro, foto, bio, profissional, story, navegação, seguir, dm…) e executa `tick()` a cada 1,6 s / alarme 30 s.

Regra de ouro: **o worker é quem decide e persiste**; o content script só executa e reporta. Mensagens precisam estar na lista de `content-bridge.js` **e** em `maturador-background.js` (causa do bug do "continuar automático" em 4.57.0).

## 7. Integrações e dados

| Serviço | Uso | Arquivo |
|---|---|---|
| Supabase | Auth, banco, bucket `estudio-workspace` | `lib/supabase.mjs` |
| Zernio | Publicação em Instagram/TikTok | `lib/zernio.mjs`, `lib/maturador-zernio.mjs` |
| Meta/Instagram | OAuth direto, webhook, publicação | `lib/instagram-*.mjs`, `lib/meta*.mjs` |
| Telegram | Bot, fluxos em grafo, pagamentos Pix | `lib/telegram-*.mjs`, `supabase/migracao-010…013` |
| Pagamentos | NxGate (Pix), Revolut, SavagePay | `lib/nxgate.mjs`, `lib/revolut*.mjs`, `lib/savagepay*.mjs` |
| OpenAI | Textos do Maturador | `lib/maturador-ia.mjs` (`OPENAI_API_KEY`) |
| Web Push | Notificações PWA | `lib/web-push.mjs` (`VAPID_SUBJECT`) |
| Temp.tf | E-mail temporário gratuito opcional no Maturador; geração e código no Companion, sem chave | `extensao-story/temp-email.js`, `public/js/maturador-hydra.mjs` |
| E-mail pool | 60 e-mails cifrados, retirada por `FOR UPDATE SKIP LOCKED` | `lib/email-pool.mjs`, migração `016` |

Variáveis de ambiente (**só nomes**; valores nunca entram no repositório nem neste mapa):
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `ESTUDIO_SUPABASE_SERVICE_ROLE_KEY`, `ZERNIO_TOKEN_ENCRYPTION_KEY`, `SITE_URL`, `CRON_SECRET`, `VAPID_SUBJECT`, `IG_APP_SECRET`, `INSTAGRAM_TOKEN_ENCRYPTION_KEY`, `INSTAGRAM_REFRESH_SECRET`, `INSTAGRAM_REDIRECT_URI`, `INSTAGRAM_CALLBACK_VERIFIED`, `INSTAGRAM_WEBHOOK_VERIFY_TOKEN`, `INSTAGRAM_WEBHOOK_APP_SECRET`, `OPENAI_API_KEY`, `MATURADOR_OPENAI_MODEL`, `ESTUDIO_ADMIN_EMAILS`. Fonte: `.env.example`.

Migrações SQL: aplicar pelo **SQL Editor do Supabase** (não automático). Estado conhecido (`CONTINUIDADE-CLAUDE.md`): 016 (e-mail pool) aplicada em produção ✅; 010-telegram aplicada ✅; **011 (fluxos), 012 (códigos) e 013 (grupos) dependem de confirmação do usuário** ⚠️.

## 8. Design System

- Temas: `dark` (azul noturno, padrão) e `foxpriv` (vermelho e preto), via `data-theme` no `<html>` ✅.
- Arquivos centrais: `public/css/foxpriv-ui.css` (seletores, chaves, avisos, vidro líquido só no mobile), `public/css/ajustes-polish.css`, `public/js/fx-ui.mjs` (toasts: `window.foxToast`), `public/js/sons.mjs` + `public/sounds/*.mp3` ✅.
- Cor da marca: variável `--marca` (vem da conta; tema vermelho usa `!important`) ✅.
- Classes: menu `tg-no`; cartões do roteiro Telegram `tg-bn` (não misturar) ✅.
- Ícones: SVG de linha (sem emoji no Telegram, pedido do usuário) ✅.
- Dataviz/gráficos: não mapeado ⚠️.

## 9. Preview e inspeção

- **Não iniciado nesta sessão.** Não há servidor ativo confirmado. Para subir: `npm start` (ou `Abrir Estudio.cmd`) → `http://localhost:4747`.
- Inspeção visual por rota: **0 de ~20 telas verificadas** ⚠️. Só fazer quando pedido, para não gastar tokens à toa.
- Pré-requisito: `.env.local` preenchido (nomes na seção 7). Não copiar valores para o chat.

## 10. Problemas conhecidos (abertos)

| # | Problema | Status | Evidência |
|---|---|---|---|
| 1 | Teste real no Instagram/Outlook das correções de 4.57.0 | ⚠️ pendente | prints de 24/11 em `Desktop\PRINTS CLAUDE` |
| 2 | Extensão 4.57.0 não recarregada no Chrome | ⚠️ pendente do usuário | — |
| 3 | Alterações de 4.57.0 (32 arquivos) não commitadas | ⚠️ pendente do usuário (GitHub Desktop) | `git status` |
| 4 | Pix/Telegram: follow-up exige cron externo por minuto | ⚠️ conhecido | `CONTINUIDADE-CLAUDE.md` |
| 5 | Vercel Hobby: cron só diário | ✅ limitação de plano | `vercel.json` |
| 6 | Token de uma integração Zernio ilegível (chave diferente) | ⚠️ reconectar em Ajustes | `CONTINUIDADE-CLAUDE.md` |
| 7 | 12 falhas antigas de `instalarMaturador` | ⚠️ (suíte atual dá 0 falhas; confirmar) | notas antigas |

## 11. Regras de trabalho (obrigatórias)

**Preservação**
1. Não apagar, sobrescrever nem refatorar sem pedido. Corrigir só o escopo pedido.
2. Não commitar, dar push, publicar ou fazer deploy sem pedido explícito. Git: não usar `reset --hard`, `clean`, `stash`, `checkout --`.
3. Antes de mexer: `git status`. Preservar alterações locais de outros trabalhos.
4. Não tocar em `.env*`, `dados/`, credenciais, tokens, cookies.

**Versão do Companion (AGENTS.md)**
5. Cada entrega da extensão sobe **uma** versão (4.57 → 4.58). Nunca reutilizar número.
6. Sincronizar: `extensao-story/manifest.json`, `VERSAO` em `background.js`, `content-bridge.js`, `content-instagram.js`, `maturador-background.js`, `maturador-content.js`, `importar.html`, `popup.html`, `telegram-*.js`; `public/index.html` (`app.mjs?v=`); regex de versões em `server.mjs` (linha ~321); testes com a versão.
7. Gerar ZIP com `npm run extension:package` e preservar os históricos.
8. Entrada no `extensao-story/README.md` (topo) e em `CONTINUIDADE-CLAUDE.md`.

**Maturador / extensão**
9. Mensagem nova do site: adicionar em `content-bridge.js` **e** em `maturador-background.js` (regex `ESTUDIO_MAT_(...)`).
10. Credenciais: só no `chrome.storage.session` do worker; nunca em relatórios, autosave ou resposta de status.
11. Não automatizar CAPTCHA, código 2FA sem o usuário, nem contornar verificação do Instagram/Google/Microsoft.
12. Não usar proxy rotativo para evasão de detecção (decisão já tomada).
13. Mídia de terceiros (funis/grupos de outras pessoas) não é copiada. Só estrutura e mídia da própria conta.

**Dados e segurança**
14. Chaves de criptografia: nunca trocar sem plano de migração (tokens salvos ficam ilegíveis).
15. `service_role` só no servidor; nunca prefixo `NEXT_PUBLIC_`.
16. Migrações SQL: entregar o arquivo; o usuário aplica no SQL Editor.

**Escrita de arquivos (Windows)**
17. PowerShell `Set-Content -Encoding utf8` grava BOM e estraga acentos. Usar `[IO.File]::WriteAllText` com `UTF8Encoding($false)` ou a ferramenta Write.

**Estilo de trabalho com o usuário**
18. Responder em português (BR). Agir sem pedir confirmação repetida quando a tarefa está clara.
19. Ao receber print de erro: ler as imagens da pasta indicada, localizar a mensagem no código com Grep (texto exato do console), corrigir, testar, empacotar, e entregar com o relatório de 5 itens (problema, causa, solução, arquivos, validação, pendências).
20. Validar com testes antes de declarar pronto. Dizer claramente o que **não** foi validado no ambiente real.

## 12. Índice de documentação existente

| Documento | Para quê |
|---|---|
| `AGENTS.md` | Regra de versionamento do Companion |
| `CONTINUIDADE-CLAUDE.md` | Histórico de entregas e estado (ler primeiro em nova sessão) |
| `CONTINUIDADE-INSTAGRAM-OFICIAL.md` | Instagram oficial: secrets, callback, agendador |
| `README.md` | Instalação, Vercel, Supabase, PWA |
| `RELATORIO-ENTREGA.md` | Recursos entregues e verificações |
| `docs/instagram-oauth-implantacao.md` | OAuth Instagram |
| `docs/diagnostico-vercel.md` | Diagnóstico de deploy |
| `docs/bio-priv.md`, `docs/zernio-*.md`, `docs/nxgate-integracao.md`, `docs/alertas-zernio.md`, `docs/dms-leitura.md` | Módulos específicos |
| `extensao-story/README.md` | Changelog da extensão por versão |

## 13. Como usar este mapa

- **Nova tarefa:** ler seções 1, 3, 6 e 11, depois os arquivos citados. Não reler o projeto inteiro.
- **Erro com print:** seguir a regra 19. Os nomes das telas e mensagens do console estão nas seções 4.2 e 6.
- **Atualizar o mapa:** só quando algo estrutural mudar (nova tela, nova integração, nova migração). Versões de entrega ficam no `CONTINUIDADE-CLAUDE.md`.

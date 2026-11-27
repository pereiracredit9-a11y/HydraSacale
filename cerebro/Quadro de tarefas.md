# 📋 Quadro de tarefas

Ordem sugerida. Nada aqui foi iniciado.

## A fazer
- [ ] **P1** Corrigir ou atualizar os 3 testes de `tests/machine-studio-view.test.mjs` — Pincel · [[Design]]
- [ ] **P1** Decidir sobre o hook de commit automático — usuário · [[Segurança]]
- [ ] **P1** Auditoria de headers, webhooks e pagamentos — Sentinela · [[Segurança]]
- [ ] **P2** Alvos de toque em Story com link, Semana, Resultados e Ajustes — Bolso · [[Mobile]]
- [ ] **P2** Testar as telas de Negócio no modo "hot" — Funil + Bolso · [[Telas]]
- [ ] **P2** Conferir quais migrações 020–023 estão aplicadas — Funil + usuário · [[Conversão]]
- [ ] **P2** Mapear o funil da bio com métricas por etapa — Funil · [[Conversão]]
- [ ] **P3** Reduzir CSS (49 folhas) e unificar breakpoints — Pincel + Bolso
- [ ] **P3** Comprimir `public/machine-media/motion-clone/personagem.png` (18 MB) — Bolso

## URGENTE: Vercel pausada por CPU (análise do Pincel, 27/11)
Só leitura de código; nada medido em produção. Todo custo é **estimativa**. Cota: 4 h de CPU; usado: 6 h 40.

| # | Origem | Frequência | CPU estimada | Correção | Ganho estimado |
|---|---|---|---|---|---|
| 1 | `supabase/migracao-010-…cron.sql:13` → `functions/instagram-official-tick:26-28` → `server.mjs:195-209` (abre o workspace inteiro, `integration-manager.mjs:185-232`) | 1/min **por conta** oficial: 43 mil/mês | 0,2–0,6 s cada: 2,4–7 h/mês por conta | Fila no banco: o tick só chama a Vercel se houver post vencido; senão 1 vez por hora | acima de 90% do item |
| 2 | `public/js/app.mjs:3695` pede `/api/postar` (`server.mjs:834`, mas antes passa por login + workspace, `:483-492`, `:658-675`) | a cada 8 s por aba visível: 450/h | 36–135 s por hora de aba | Na nuvem a pasta não existe: não pedir; no servidor responder antes do login | 100% do item |
| 3 | `supabase/migracao-022-…:22` → `server.mjs:355-360` → `lib/sale-push.mjs:44` (confirmar se foi aplicada) | 1/min: 43 mil/mês | 0,1–0,4 s: 1,2–4,8 h/mês | SQL só chama se houver fila ou às 20 h; ou a cada 15 min | 90% |
| 4 | `app.mjs:3707` `POST sincronizar` (`server.mjs:828`; grava o workspace 2 vezes, `:108-117`) | 60/h por aba | 0,3–0,8 s: 18–48 s por hora de aba | 5 min; gravar só se mudou; não repetir `entregar` | cerca de 80% |
| 5 | `app.mjs:965` feed e `:3722` Direct | Corrigido: feed cerca de 60/h, Direct 180/h | 0,15–0,5 s: 9–90 s por hora | Feed 2–5 min; Direct 45 s e recuo sem novidade; parar sem atividade | 65–90% |

**Feito pelo Pincel (27/11), itens 2, 4, 5 e 9, só em `public/js`:** postar não é pedido na nuvem; sincronia a cada 5 min com aba visível; feed a cada 3 min; Direct 45 → 90 → 180 s; feed e Direct param após 5 min sem atividade; Hydra SMS 12 s (6 s com recarga Pix); Machine Studio 6 s; eventos da bio 10 s. `npm test`: 1190, 1183 ok, 3 falhas antigas, 4 pulados. Sem deploy.
| 6 | `.github/workflows/alertas.yml:5` → `/api/cron` (`server.mjs:361`, `:1153-1169`, todas as contas) | 288/dia × N contas | 0,5–1,2 h/mês por conta | 30–60 min e só contas com pendência (já há cron diário) | 80–90% |
| 7 | `server.mjs:219`, `:225-230` `/bio-midia` e `/bio-img` sem `s-maxage`; `/midia` e `midia-publicada` passam vídeo pela função | por visitante | 20–200 ms; vídeo mais (cresce com tráfego) | `public, s-maxage=31536000, immutable`; redirecionar vídeo ao storage | 90% nas imagens |
| 8 | Página pública: `bio-growth-public.mjs:12` (eventos), `bio-prova-social-public.mjs:23` (120 s), `bio-nxgate-public.mjs:42` e `bio-ofertas-pos-public.mjs:45` (Pix 5 s), `/bio/` `server.mjs:235` (20 s) | por visitante | 30–150 ms por chamada | `s-maxage=300` na bio; eventos 15–30 s; compras em GET com cache; Pix 5→15 s | 50–70% |
| 9 | `hydrasms.mjs:151` (6 s), `maturador-instagram.mjs:205` (6 s), `payments-view.mjs:64`, `local-editing.mjs:18`, `app.mjs:112` (15 s), `machine-studio-view.mjs:298` (3 s), `admin.mjs:211` (30 s) | só na tela/tarefa aberta | 30–400 ms | Dobrar intervalos e recuar quando nada muda | 50% |
| 10 | `lib/zip.mjs:6` + `server.mjs:348-353`: ZIP refeito a cada download (CRC bit a bit) | por download | 30–100 ms | Servir o ZIP pronto de `public/` | quase 100%, baixo |

**CDN (385 mil pedidos):** o painel carrega 49 CSS + cerca de 129 módulos e `sw.js` busca tudo na rede a cada abertura (~180 pedidos; ~2 mil aberturas explicam o total). Empacotar e usar cache longo com `?v=`.
**Armazenamento (5,05 GB, causa provável):** `public/` tem 257 MB, sendo 272 ZIPs antigos (~154 MB), e `vercel.json` ainda copia `public/**` para a função. Tirar históricos do deploy (preservar fora, ver `AGENTS.md`) e apagar deploys antigos.
**Possível erro:** em `server.mjs:206` o `await integracoes.commit(ctx)` está dentro de um comentário.
**Baixo custo:** ranking público (cache 60 s), crons diários da Vercel, alarmes da extensão (30 s é local; licença a cada 6 h).
**Antes de reativar (decisão do usuário):** pausar ou espaçar os jobs 1, 3 e 6; conferir no painel da Vercel o CPU por rota.

## Fazendo
_vazio_

## Feito
- [x] Equipe, notas, portais e prévia segura montados (27/11) — Cérebro

Voltar: [[Início]]

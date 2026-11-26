# Saldo Hydra SMS e e-mail no cadastro — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans (ou superpowers:subagent-driven-development) tarefa por tarefa. Passos com `- [ ]`.

**Goal:** Cobrar o Hydra SMS de um saldo pré-pago em Pix e usar o e-mail comprado no cadastro do Instagram, com o código entregue automaticamente.

**Architecture:** Um serviço `HydraCarteira` no servidor concentra saldo, recargas, pedidos com dono e estornos sobre um armazenamento com dois modos (Supabase com funções atômicas; arquivo local), como `lib/payment-store.mjs`. As rotas `/api/hydrasms/*` passam por ele. O painel consulta o pedido e envia o código ao Companion pela mensagem `ESTUDIO_MAT_GMAIL` que já existe.

**Tech Stack:** Node 20+, `node --test`, Supabase, extensão Chrome MV3, sem dependências novas.

**Spec:** `docs/superpowers/specs/2026-11-26-hydrasms-saldo-cadastro-design.md`

## Global Constraints
- Valores em centavos inteiros; `maxPrice` em reais.
- E-mail no cadastro: preço 150, teto de custo 70 (`maxPrice` 0.7).
- Aba Hydra SMS, não administrador: custo + 100. Administrador não usa carteira.
- Recarga: inteiro de 150 a 100000; atalhos 500, 1000, 2000; sem taxa somada.
- Resposta ao não administrador nunca contém custo do fornecedor nem saldo da plataforma.
- `SMSBEAR_API_TOKEN` e chaves NxGate só no servidor.
- Textos em português do Brasil.
- Versão 4.122.0 conforme `AGENTS.md`.
- Commits só se o usuário pedir.

## Review Focus
- Dois cliques simultâneos com saldo para uma compra: uma compra, saldo nunca negativo (Tarefa 2).
- Webhook repetido ou junto da consulta: um crédito e um estorno (Tarefas 3 e 4).
- Compra sem resposta do fornecedor: repete com a mesma chave; sem resposta, fica pendente, sem estorno (Tarefa 4).
- E-mail expirado (`refund`) antes de a conta chegar sua vez no lote: painel avisa, saldo volta, lote pausa (Tarefa 6).
- Instagram pede um segundo código: painel não reenvia o antigo e oferece novo código pago (Tarefa 6).

---

### Tarefa 1: Cliente do fornecedor
**Files:** Modify `lib/smsbear.mjs`; Test `tests/smsbear.test.mjs`
**Produces:** `comprarSms({service,country,maxPrice,webhook,chave})`, `comprarEmail({site,domain,maxPrice,webhook,chave})`, `reutilizarEmail(id,{webhook,chave}={})`. Erros ganham `codigo` (id do fornecedor) e `incerto:true` em tempo esgotado, rede, 429 e 5xx.

- [ ] Teste `chave e webhook seguem na compra`: com `fetchImpl` falso, duas chamadas com `chave:'k1'` enviam `Idempotency-Key: k1`; o corpo contém `webhook`.
- [ ] Teste `erro incerto`: resposta 503 e `fetch` que lança dão `e.incerto===true`; `INSUFFICIENT_BALANCE` e `NO_STOCK` dão `incerto` falso e `codigo` igual ao id.
- [ ] Rodar `node --test tests/smsbear.test.mjs` (FAIL), implementar, rodar (PASS).

### Tarefa 2: Armazenamento e saldo
**Files:** Create `lib/hydra-store.mjs`, `supabase/migracao-023-hydrasms-saldo.sql`; Test `tests/hydra-store.test.mjs`
**Produces:** `class HydraStore(manager)` com `saldo(owner)`, `creditar(owner,centavos,origem)`, `debitar(owner,centavos,origem)` (lança status 402 "Saldo insuficiente."), `salvarRecarga(r)`, `recarga(id)`, `recargasPendentes(owner)`, `salvarPedido(p)`, `pedido(id)`, `pedidoFornecedor(fornecedorId)`, `pedidos(owner)`, `config()`, `salvarConfig(c)`. `creditar`/`debitar` devolvem `false` sem efeito se `origem` já existe.
Registros: recarga `{id,usuario_id,centavos,status,transaction_id,codigo,criado_em}`; pedido `{id,usuario_id,tipo,fornecedor_id,status,preco,custo,uso,dados,estornado,criado_em}`, `uso` em `'cadastro'|'aba'`.

- [ ] Testes: saldo inicial 0; crédito repetido com a mesma `origem` conta uma vez; débito maior que o saldo lança 402; `Promise.all` de dois débitos de 150 com saldo 150 resulta em um sucesso e saldo 0.
- [ ] SQL: tabelas `estudio_hydra_movimentos` (único em `origem`), `estudio_hydra_recargas`, `estudio_hydra_pedidos`, `estudio_hydra_config`; RLS ligado, só `service_role`; funções `estudio_hydra_creditar` e `estudio_hydra_debitar` com `pg_advisory_xact_lock` por usuário. Seguir o estilo de `migracao-016-email-pool.sql`.
- [ ] Modo local em `hydrasms-carteira.json`, com fila como em `PaymentStore.local`. Rodar testes (PASS).

### Tarefa 3: Recarga por Pix
**Files:** Create `lib/hydra-carteira.mjs`; Modify `server.mjs`; Test `tests/hydra-carteira.test.mjs`
**Consumes:** `HydraStore`; `Payments.propria(owner,id)`, `Payments.credenciais(row)`, `Payments.segredo()`, `Payments.makeClient(chave,ambiente)`.
**Produces:** `class HydraCarteira({store,smsbear,pagamentos,agora})` com `definirRecebedor(adminId,integracaoId)`, `resumo(owner)` → `{saldo,recargas}`, `recarregar(owner,centavos,origin)` → `{id,centavos,codigo,status}`, `conferirRecarga(owner,id)`, `webhookRecarga(id,assinatura,body)`.
Rotas: `GET carteira`, `POST carteira/recarga`, `GET carteira/recarga/:id`, `POST carteira/recebedor` (403 se não administrador); público `POST /api/webhooks/hydrasms/pix/:id/:assinatura`. Assinatura: HMAC-SHA256 do id com `pagamentos.segredo()`.

- [ ] Testes: 149 e 100001 recusados; sem recebedor configurado → 409; recebedor só aceita integração NxGate ativa de produção do próprio administrador; crédito só quando `consultar` devolve `paid`, `BRL`, mesmo `transaction_id` e valor; webhook repetido mais consulta creditam uma vez; assinatura errada → 401; usuário B não consulta recarga de A (404).
- [ ] Rodar (FAIL), implementar usando `NxGate.criar({centavos,pedido:recarga.id,webhook,descricao:'Saldo Hydra SMS'})`, rodar (PASS).

### Tarefa 4: Compras com dono, preço e estorno
**Files:** Modify `lib/hydra-carteira.mjs`, `server.mjs` (bloco `seg[0] === "hydrasms"` e webhooks); Test `tests/hydra-carteira.test.mjs`
**Consumes:** Tarefas 1 a 3.
**Produces:** `comprar({owner,admin,tipo,uso,service,country,site,domain,origin})` → `{id,status,email?,numero?,codigo?,preco}`; `consultar(owner,admin,id)`; `cancelar(owner,admin,id)`; `reutilizar(owner,admin,id,origin)`; `precos(admin,tipo,filtro)`; `listar(owner)`; `reconciliar(owner)`; `webhookPedido(id,assinatura,body)`. `id` é o do pedido local, também usado como `Idempotency-Key`.
Webhook: `POST /api/webhooks/hydrasms/pedido/:id/:assinatura`. Rota nova `GET pedidos`. Remover `contaCompra` e o limite diário; saldo do fornecedor continua só para administrador.

- [ ] Testes de preço: `uso:'cadastro'` cobra 150, envia `maxPrice` 0.7 e `site:'instagram.com'`, aceita só domínio outlook/hotmail/live/msn; aba cobra custo consultado + 100 com `maxPrice` igual a custo/100 e devolve a diferença se o custo cobrado for menor; `precos` para não administrador devolve custo + 100; administrador compra com saldo 0.
- [ ] Testes de falha: sem saldo não chama o fornecedor; `NO_STOCK`, `MAX_PRICE_EXCEEDED` e `INSUFFICIENT_BALANCE` estornam (o último com a mensagem "Compra indisponível agora. Seu saldo não foi descontado."); erro incerto repete até 3 vezes com a mesma chave e fica `comprando` sem estorno; `reconciliar` retoma com a mesma chave.
- [ ] Testes de estado: `refund`, `canceled` e `failed` estornam uma vez (webhook repetido + consulta); `received`/`sms_received` nunca estornam; corpo do webhook não é usado, só a consulta ao fornecedor; assinatura errada → 401; usuário B recebe 404 em `consultar`, `cancelar` e `reutilizar` do pedido de A; `TEMP_EMAIL_EARLY_CANCEL` mantém o pedido e repassa a mensagem; consultas ao fornecedor com intervalo mínimo de 5 s.
- [ ] Teste: pedido que virou `refund` com a página fechada é estornado ao abrir a carteira (`resumo` chama `reconciliar`).
- [ ] Rodar (FAIL), implementar, ligar rotas, rodar a suíte inteira (PASS).

### Tarefa 5: Tela da carteira
**Files:** Modify `public/js/hydrasms.mjs`, `public/css/hydrasms.css`; Create `public/js/hydra-carteira-view.mjs`; Test `tests/hydra-carteira-view.test.mjs`
**Consumes:** rotas das Tarefas 3 e 4.
**Produces:** `vCarteira({saldo,recarga,admin,integracoes},esc)` → HTML.

- [ ] Testes: mostra saldo em reais, atalhos 5, 10 e 20, campo com mínimo 1,50; com recarga pendente mostra o copia e cola e o QR (`/vendor/qrcode-generator-1.4.4.js`); administrador vê a escolha da NxGate recebedora; não administrador não vê.
- [ ] Implementar; consultar recarga a cada 5 s enquanto pendente; compra sem saldo abre a recarga. Lista de pedidos vinda de `GET pedidos` no lugar do armazenamento do navegador. Rodar testes (PASS).

### Tarefa 6: Cadastro com e-mail comprado
**Files:** Modify `public/js/maturador-lote.mjs`, `public/js/maturador-instagram-wizard.mjs`, `public/js/maturador-instagram.mjs`, `extensao-story/maturador-cadastro.js`, `extensao-story/maturador-core.js`, `extensao-story/maturador-background.js`; Create `public/js/maturador-hydra.mjs`; Test `tests/maturador-hydra.test.mjs`, `tests/maturador-cadastro.test.mjs`, `tests/maturador-lote.test.mjs`
**Consumes:** rotas da Tarefa 4.
**Produces:** conta do lote com `hydra:<id do pedido>` e `pulaLogin:true`, preservada por `contasPublicas` e `EstudioCadastro.validar`; `acaoHydra({job,pedido,enviados})` → `{tipo:'enviar',codigo}|{tipo:'esperar'}|{tipo:'expirado'}|{tipo:'novo-codigo'}`.

- [ ] Antes: com o administrador, consultar `GET /api/hydrasms/email/precos?site=instagram.com` no site publicado e registrar domínios e custos. Se nenhum Outlook/Hotmail custar até 70, parar e falar com o usuário.
- [ ] Testes: `validar` aceita conta `hydra` sem senha de e-mail; conta `hydra` não pede permissão nem abre caixa de entrada e marca `gmail.pronto`; com `emailPendente` o job espera `ESTUDIO_MAT_GMAIL` com `codigo`; `acaoHydra`: código novo de 6 dígitos → `enviar`; sem código → `esperar`; `refund`/`canceled` → `expirado`; código já enviado com novo pedido de código → `novo-codigo`.
- [ ] Rodar (FAIL), implementar: botão "Comprar e-mail via Hydra SMS (R$ 1,50)" que acrescenta a conta com usuário sugerido; consulta a cada 5 s com o painel aberto; limite de 20 min; aviso "Mantenha esta tela aberta para o código chegar." Rodar (PASS).

### Tarefa 7: Entrega 4.122.0
**Files:** arquivos de versão alterados no commit `da8c8a2`, `extensao-story/README.md`

- [ ] Trocar 4.121.0 por 4.122.0, acrescentar o novo ZIP à lista do teste de download mantendo os antigos, subir o cache em `public/sw.js`.
- [ ] `node ferramentas/empacotar-extensao-story.mjs` (três ZIPs, históricos preservados).
- [ ] `node --test` → `fail 0`.
- [ ] Entregar ao usuário: rodar `migracao-023` no Supabase (aplicar só com confirmação), escolher a NxGate recebedora na aba, fazer uma recarga de R$ 1,50 e um cadastro real.

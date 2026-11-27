# Maturador em três telas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Maturador em três telas, e-mail Hydra SMS comprado na vez de cada conta e menos recarregamentos.

**Architecture:** O motor da extensão é mantido. Mudam pontos do `maturador-background.js`, do `accountcenter-background.js`, a bio no `maturador-content.js` e o assistente do painel.

**Tech Stack:** JavaScript (ESM no painel/servidor, MV3 na extensão), `node --test`.

**Spec:** docs/superpowers/specs/2026-11-27-maturador-tres-telas-design.md

## Global Constraints
- Versão 4.123.0 em manifesto, identificadores, painel, downloads, rotas, cache do PWA, testes e ZIP; pacotes antigos preservados.
- E-mail R$ 0,50, só mail.com e email.com; quantidade de 1 a 5.
- Sem disfarce contra detecção, troca de IP ou proxy. Pausas atuais mantidas.
- Nada é publicado.

## Review Focus
- Painel recarregado depois de comprar e antes de entregar o e-mail: não compra de novo (Tasks 4 e 5).
- Entrega de e-mail para conta errada ou repetida: recusada (Task 5).
- Saldo insuficiente na 3ª de 5 contas: lote espera, nada se perde (Task 5).
- Troca de @ falha e há nome pendente: o nome ainda é tentado (Task 1).
- Menu do Instagram sem o link: cai no carregamento normal, sem laço (Task 3).

---

### Task 1: Nome e @ numa visita
**Files:** `extensao-story/accountcenter-background.js`, `maturador-background.js`; test `tests/accountcenter.test.mjs`
**Produces:** `trocarUsuario/trocarNome({..., voltar=true})`; `voltar:false` não retorna a `/accounts/edit/`. No background, `usuario` seguido de `nome` pendente roda os dois no mesmo ciclo e volta uma única vez, usando o @ novo para o nome.
- [ ] Teste: `voltar:false` seguido da segunda troca gera um único retorno. Falha, implementar, passa.
- [ ] Background não navega para `/accounts/edit/` antes de `usuario`/`nome`.

### Task 2: Bio sem recarregar
**Files:** `extensao-story/maturador-content.js`; test `tests/maturador-content.test.mjs`
- [ ] Teste: sessão devolve a bio nova → `{concluido:true}` sem `recarregar`; sem confirmação → `{recarregar:true}` como hoje.

### Task 3: Navegar pelos menus
**Files:** `maturador-content.js`, `maturador-background.js`
**Produces:** mensagem `ESTUDIO_MAT_NAV {jobId, rota}` → `{ok:boolean}`; clica `a[href="<rota>"]` visível. Rotas `/`, `/reels/`, `/accounts/edit/`.
- [ ] Teste: link presente → sem `tabs.update`; ausente ou URL não mudou → `tabs.update`.

### Task 4: Compra idempotente no servidor
**Files:** `lib/hydra-carteira.mjs`; test `tests/hydra-carteira.test.mjs`
**Produces:** `comprar({chave?: uuid})`: pedido existente do mesmo dono é devolvido; de outro dono → 404.
- [ ] Teste: duas compras com a mesma chave → uma chamada ao fornecedor, um débito.

### Task 5: E-mail na vez de cada conta
**Files:** `maturador-core.js`, `maturador-cadastro.js`, `maturador-background.js`, `public/js/maturador-hydra.mjs`, `maturador-instagram.mjs`, `maturador-lote.mjs`
**Produces:** conta `{email:'comprar-<n>@mail.com', comprar:true}`; resumo do job com `precisaEmail:{indice}`; mensagem `ESTUDIO_MAT_EMAIL {jobId, indice, email, username}`; `comprarEmailDaVez({job, api, storage, enviar})`.
- [ ] Testes: lote pausa pedindo e-mail; entrega retoma com o e-mail no cadastro; índice errado ou e-mail não Hydra recusado; mesma chave após recarregar; erro de saldo mantém o lote.

### Task 6: Três telas
**Files:** `maturador-instagram-wizard.mjs`, `maturador-rotina.mjs`, `maturador-instagram.mjs`, `public/css/maturador-instagram.css`; test `tests/maturador-instagram.test.mjs`
- [ ] `PASSOS_INSTAGRAM` = Começar, Perfil, Ações. Começar: Maturar/Criar, quantidade 1–5, nascimento, senha; lista própria e Zernio em "Mais opções". Perfil: foto, `nomePerfil` e `novoUsuario` (maturar) ou nome (criar), bio. Ações: Story, curtir, salvar, DM, navegação, profissional e seguir em "Mais opções", resumo com total `N × R$ 0,50`, confirmações e Iniciar.
- [ ] Conferir no navegador.

### Task 7: Versão 4.123.0
- [ ] Sincronizar tudo do AGENTS.md, gerar ZIP, `npm test` sem falhas.

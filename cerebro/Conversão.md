# 🟠 Conversão — Funil (Opus)

Levantamento inicial de 27/11/2026. Sem dados reais de venda: nada aqui é taxa de conversão.

## Peças que já existem
- Bio Priv: funil (`lib/bio-funnel.mjs`), painel (`lib/bio-growth.mjs`), ofertas, order bump, oferta de saída, mimo, remarketing.
- Pix: NxGate, Revolut, SavagePay (`lib/payments.mjs`); push de venda aprovada.
- Telegram: fluxos com upsell, downsell e follow-up (follow-up precisa de cron externo por minuto).

## Regras do painel (ver `docs/hydra-priv-painel-2026-11-27.md`)
O funil conta pessoas; testes e cobranças avulsas ficam fora; copiar o Pix é opcional.

## Atenção
- Existem **três** migrações com o número 020: `bio-regioes`, `email-pool-excluir`, `machine-studio`. Depois vêm 021, 022 e 023. Confirmar quais foram aplicadas; o estado no banco não foi verificado.
- A doc do painel diz que a 020 de regiões não tinha sido aplicada.

## Primeiras hipóteses a validar
1. Onde a pessoa sai entre visita → checkout → Pix gerado → pago.
2. Tempo entre gerar o Pix e pagar, para ajustar o follow-up.
3. Efeito da oferta de saída, ligando em uma página e comparando.

Voltar: [[Início]] · Revisão de pagamento: [[Segurança]]

## 27/11 · Maturador: troca de conta sem deslogar (extensão)
- **Pedido:** no modo criar contas, ir para a próxima conta da lista sem deslogar a atual, abrindo o cadastro pelo menu do Instagram; pausar com aviso se o botão não aparecer; conferir o @ antes de cada etapa.
- **Feito:**
  - `maturador-content.js:462` `novaConta()`: Mais → Trocar de conta → Adicionar/Criar conta → Cadastre-se. Um clique por vez, nunca clica em Sair. Em verificação (challenge) pausa.
  - `maturador-content.js:453` `abrirPeloMenu`: Editar perfil em dois cliques (perfil → Editar perfil).
  - `maturador-background.js:54-70` `abrirNovaConta`: até 8 tentativas, depois pausa com o aviso "continua conectada: nada foi deslogado".
  - `maturador-background.js:81`: sem `tabs.update` quando o cadastro já está aberto.
  - `maturador-background.js:130` e `:136`: a 1ª conta com Instagram já conectado também passa pela troca.
  - `maturador-background.js:174`: não recarrega uma rota onde a aba já está.
  - `maturador-cadastro.js:47`: não apaga mais cookies; `sairInstagram` foi removido.
- **Testes:** `node --test tests/maturador*.test.mjs` → 197/197. Suíte inteira: 1132/1135; as 3 falhas são de `machine-studio-view`, fora da extensão.
- **Não testado:** Instagram real. Os textos do menu ("Mais", "Trocar de conta", "Adicionar conta", "Criar nova conta") são hipótese do DOM atual e precisam de rodada manual. Também não sei se o Instagram web mantém a conta anterior na troca depois de um cadastro novo.
- **Pendências:**
  - @ e nome seguem pela Central de Contas (`EstudioAccountCenter`), ainda navegando por URL.
  - `r.recarregar` (bio sem confirmação) ainda usa `tabs.reload`.
  - `CONTINUIDADE-CLAUDE.md:274` descreve o `sairInstagram` antigo.
  - Versão e ZIP ficam para o final.

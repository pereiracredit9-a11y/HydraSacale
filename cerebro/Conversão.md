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

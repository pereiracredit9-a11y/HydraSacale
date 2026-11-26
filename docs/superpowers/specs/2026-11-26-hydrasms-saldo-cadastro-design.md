# E-mail do Hydra SMS na criação de conta, com saldo pré-pago

## Intenção
Quem está criando uma conta e não tem e-mail compra um ali mesmo, sem criar conta em outro site. O código chega à plataforma e o cadastro continua sozinho.

## Metas, não metas e o que seria falha
- Meta: comprar, receber o código e continuar o cadastro sem a pessoa copiar nada.
- Fora do escopo: saque de saldo, cupons, números SMS dentro do cadastro, outros gateways.
- Falha: descontar saldo sem entregar código nem devolver; creditar uma recarga duas vezes; alguém ver pedido ou código de outra pessoa; comprar acima do teto de custo.

## Abordagens
| Caminho | Troca | Resultado |
|---|---|---|
| Cada pessoa com conta e token próprios no fornecedor | Sem dinheiro na plataforma, mas exige conta externa | Recusado |
| Pix por e-mail | Sem carteira para recarregar, mas trava cada cadastro no pagamento | Recusado |
| Saldo pré-pago, Pix NxGate | Precisa de carteira e estorno | **Escolhido** |

## Decisões aprovadas
- Preço ao usuário: R$ 1,50 por e-mail. Custo atual informado: R$ 0,50.
- Pix na conta NxGate do administrador.
- Recarga mínima de R$ 1,50, atalhos de R$ 5, R$ 10 e R$ 20, sem taxa somada.
- Teto de custo R$ 0,70: acima disso a compra é bloqueada e nada é descontado.
- Código não chegou: pedido cancelado e R$ 1,50 devolvidos ao saldo após o fornecedor confirmar.
- Saldo só serve para compras na plataforma. Cada pessoa vê só os próprios pedidos.

## Como funciona (escolhas de quem constrói, podem ser ajustadas)
- **Banco** (`supabase/migracao-023-hydrasms-saldo.sql`): movimentos do saldo (recarga, compra, estorno), recargas, pedidos com dono e a integração NxGate que recebe. Débito e crédito por função no banco, atômicos, com chave única por origem. Acesso só pelo servidor.
- **Recarga:** usa o cliente `lib/nxgate.mjs` com fluxo próprio, separado das vendas do administrador (não aparece como venda nem dispara aviso de venda). Só credita após `consultar` confirmar status pago, moeda BRL e valor igual. Webhook próprio e consulta pela tela.
- **Compra:** confere saldo, debita, chama `comprarEmail` com `maxPrice` 0.70 e `Idempotency-Key` igual ao UUID do pedido local. Se o fornecedor recusar (erro de negócio ou `NO_STOCK`), estorna na hora. Em tempo esgotado, 429 ou 5xx, repete com a mesma chave (não cobra de novo); sem resposta, o pedido fica pendente para conferência.
- **Código:** `webhook` próprio em cada compra, mais consulta com intervalo mínimo de 5 s e limite de cerca de 20 min. O webhook não é assinado na documentação: o endereço leva um segredo e o conteúdo só vale depois de confirmado em `GET /v1/email/orders/:id`. Eventos repetidos não mudam nada.
- **Estorno posterior:** status `refund` ou `canceled` estorna uma única vez; `received` nunca estorna. Cancelamento cedo demais (`TEMP_EMAIL_EARLY_CANCEL`) é tentado de novo depois. Conferido também ao abrir a carteira, para valer mesmo se a página tiver sido fechada.
- **Privacidade:** `pedido`, `cancelar` e `reutilizar` exigem que o pedido seja de quem pede (administrador vê todos). Vale também para a aba Hydra SMS.
- **Cadastro:** opção "Comprar e-mail via Hydra SMS" no assistente. A conta é marcada como e-mail comprado; o Companion não pede Gmail nem abre caixa de entrada, e recebe o código pelo painel, que consulta o pedido. O painel precisa ficar aberto.
- **Entrega:** sobe a versão do Companion e gera o ZIP, conforme `AGENTS.md`.

## Restrições e riscos
- O cadastro hoje aceita só Gmail e Outlook/Hotmail. A documentação do fornecedor mostra, como exemplo para instagram.com, outlook.com a R$ 0,50 e gmail.com a R$ 2,50. Com o teto de R$ 0,70, só entra o domínio barato (Outlook/Hotmail). Os preços reais são conferidos no primeiro passo do plano.
- O Instagram pode recusar e-mail temporário ou bloquear a conta criada.
- O administrador mantém o saldo no fornecedor. Sem saldo lá, a compra falha com aviso e o usuário é estornado.
- Recuperar o acesso à conta criada depois depende de o fornecedor manter o endereço.

## Aba Hydra SMS (aprovado)
- Quem não é administrador paga do próprio saldo: custo do fornecedor mais R$ 1,00, em SMS, e-mail e novo código no mesmo e-mail.
- O servidor consulta o preço, envia esse custo como `maxPrice`, reserva custo mais R$ 1,00 e devolve a diferença se o custo cobrado for menor. A tela mostra o preço final, nunca o custo.
- O limite diário de compras deixa de existir para quem paga. O administrador compra sem usar carteira.

## Dominios do cadastro (decidido com os precos reais de 2026-11-26)
A SMSBear nao vende Outlook/Hotmail para instagram.com. O cadastro compra so **mail.com** e **email.com** (R$ 0,50), a R$ 1,50, teto R$ 0,70. Substitui o que se disse antes sobre Outlook. O Companion aceita esses dominios apenas em contas compradas no Hydra SMS, sem abrir caixa de entrada.

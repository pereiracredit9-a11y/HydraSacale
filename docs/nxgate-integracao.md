# NxGate no Seu Estúdio

Referência oficial consultada: [API v2 e webhooks](https://nxgate.com.br/doc#webhooks), em 14/11/2026.

## O que foi implementado

- Aba **Integrações** da plataforma, disponível mesmo sem uma conta Zernio conectada.
- Conexão NxGate por usuário, com produção e sandbox separados. A interface recebe apenas máscara e metadados; a chave é cifrada com AES-256-GCM no servidor, usando o segredo já gerenciado pelo `IntegrationManager`.
- Teste de permissão por consulta a uma referência inexistente. Não cria cobrança ou movimenta dinheiro.
- Seleção NxGate em **Bio Priv → Pagamentos e Pix**. Planos Pix e a oferta de saída passam a criar cobranças dinâmicas pelo servidor.
- Valor calculado a partir do plano publicado. O cliente não escolhe o valor ou o desconto. Idempotência combina uma reserva local/no banco e `X-Idempotency-Key` da API.
- QR gerado pelo `paymentCode`, sem depender do formato variável de `paymentCodeBase64`.
- Consulta de status com acesso específico da cobrança. Uma confirmação exige referência, moeda BRL e valor correspondentes, além do status `paid` da NxGate.
- Histórico de eventos com períodos de 24 horas, 7 e 30 dias, busca, respostas, paginação de 25 registros e atualização a cada 15 segundos enquanto a aba está visível e sem formulário em edição.
- Registro de Pix pendente/pago, avisos de saque pago/falho/estornado e eventos novos. Avisos de saque e eventos desconhecidos são informativos; a integração não faz saques nem altera saldo com base neles.
- Cobranças externas recebidas pelo endpoint podem ser registradas como pagas somente após consulta com a chave do usuário correspondente. Não são associadas automaticamente a um acesso do Bio Priv.
- Consulta manual de pendências para reconciliar confirmações que não chegaram por webhook.

## Multi-cliente e confirmação

Cada cliente usa sua própria chave. A documentação orienta esse caso a confirmar pela consulta com a chave do cliente, sem pedir segredo HMAC de uma conta única. O endpoint é vinculado à integração e protegido por um token próprio; um evento sozinho não marca uma venda como paga.

As entregas aparecem com a verificação realmente realizada (por consulta ou informativa), sem apresentar uma assinatura HMAC como verificada quando isso não ocorreu. Repetições ficam no histórico de entregas, mas não duplicam a cobrança ou o valor confirmado.

A NxGate não reenvia automaticamente os webhooks com falha segundo a documentação consultada. O painel permite consultar pendências; o comprador também consulta enquanto o diálogo de pagamento está aberto. Não foi instalado um cron adicional de cinco minutos.

## Banco

Migração: `supabase/migracao-008-pagamentos.sql`.

Foi aplicada no projeto Supabase conectado `jholpqvnsobwghsbhwrt` e verificada no SQL Editor. Tabelas:

- `estudio_pagamento_integracoes`;
- `estudio_pagamento_pedidos`;
- `estudio_pagamento_eventos`.

Nas três: RLS ativo, leitura direta de `anon` e `authenticated` revogada e escrita concedida a `service_role`. Os endpoints privados validam a conta autenticada antes de acessar os registros.

O servidor precisa das credenciais administrativas do mesmo Supabase, do segredo de criptografia já usado nas integrações e de `SITE_URL` com a origem HTTPS publicada. A chave NxGate é informada pela conta na interface, não adicionada ao repositório.

## Ativação

1. Publicar o código atualizado no Vercel. A migração de banco já está aplicada; este trabalho não fez deploy do código.
2. Entrar no Seu Estúdio e abrir **Integrações**.
3. Na NxGate, criar uma chave dedicada com permissão `cashin` (cobrança e consulta), sem necessidade de saque. Usar a chave `nxg_test_…` no sandbox e a chave normal em produção.
4. Salvar a chave completa na interface e testar a consulta. As chaves mascaradas coladas na conversa não permitem ativar a conexão.
5. No Bio Priv, escolher **NxGate**, selecionar o ambiente e configurar as ofertas como **Gerar Pix nesta página**. Revisar preços e publicar.
6. Acompanhar o endpoint e o histórico na aba Integrações. Cobranças feitas pela plataforma já enviam esse webhook à NxGate. Outras fontes precisam ser configuradas para enviar ao mesmo endpoint.

## Limites importantes

- O histórico começa nos eventos recebidos pelo Seu Estúdio; não importa automaticamente as 140 entregas do exemplo do painel NxGate.
- O valor exibido é bruto confirmado, não saldo disponível, taxa de aprovação bancária ou receita líquida.
- Até 10.000 registros são consultados por recorte do painel; o limite é informado quando atingido.
- A confirmação financeira não implementa, por si só, entrega de conteúdo ou assinatura de canais. A página informa que o acesso é responsabilidade do criador.
- Não foram usadas chaves reais de pagamento, geradas cobranças reais ou feitos saques na validação. Os testes financeiros usam respostas controladas; a validação real/sandbox com credencial do cliente fica para a ativação.

# Painel Hydra Priv — 27/11/2026

Implementação local: filtros de 24 horas, Ontem, 7/30 dias e dia específico; calendário e agrupamento no horário de Brasília. Ativos agora e nas últimas 24h continuam sendo indicadores atuais mesmo ao consultar dias antigos.

O funil conta pessoas e usa o checkout do servidor para completar as etapas que não chegaram pelo navegador. Pagamentos de teste, cobranças avulsas do painel e pedidos de outras páginas ficam fora dos indicadores. Mimos não entram como compras de plano no funil. A cópia do Pix é uma ação opcional: pagar pelo QR Code não exige copiar. A série diária e os indicadores consideram pedidos criados no intervalo, com o status mais recente do gateway. Isso permite acompanhar a aprovação da mesma base de pedidos.

Recados contendo somente um código Pix deixam de aparecer como mensagens. Novos envios desse tipo são recusados. Tentativas sem pagamento confirmado ficam recolhidas e não contam no aviso de novos recados pagos. Os registros antigos não foram apagados.

O destaque verde com símbolo do WhatsApp aparece antes do QR Code por padrão, com título e mensagem editáveis. O prefixo padrão é 551193. Um número completo precisa ser configurado para o botão funcionar; o prefixo sozinho não gera link. O botão de contato aparece após o evento de confirmação do pedido atual. Isso controla a apresentação, não constitui um mecanismo de entrega secreta do número.

## Regiões

Aplicar `supabase/migracao-020-bio-regioes.sql` no banco publicado antes de esperar dados no globo. A migração não foi executada nesta sessão.

A coleta usa os [cabeçalhos geográficos do proxy Vercel](https://vercel.com/docs/headers/request-headers). O servidor só aceita essa origem quando `VERCEL=1`, não salva IP nem solicita GPS, e arredonda as coordenadas a graus inteiros. O registro é deduplicado por página, visitante e dia; o painel retorna apenas agrupamentos. Registros sem localização e compras que não puderem ser vinculadas aparecem no total sem região. Não há preenchimento retroativo de visitas antigas. Se a tabela estiver indisponível, o restante do rastreamento continua funcionando e o painel informa a indisponibilidade regional.

O globo usa projeção ortográfica centrada no Atlântico. Regiões fora do hemisfério visível continuam na lista. A intensidade dos pontos representa pagamentos aprovados, e a lista inclui visitas, compradores e pagamentos agrupados. Consultas são limitadas a 20 mil registros com aviso de amostragem.

## Prévia e validação

`node scripts/preview-painel-priv.mjs` abre uma prévia local em `http://127.0.0.1:4799`, com rotas `/`, `/clientes` e `/pix`. Todos os dados dessa prévia são fictícios, e os controles do painel não consultam produção.

Testes: filtros por datas, isolamento de pedidos, funil com pagamento sem cópia, regiões por proprietário, prefixo incompleto, rejeição de códigos Pix como recado, fluxo de checkout, HTTP de pagamentos e pacote da extensão. A suíte completa executou 1.096 testes: 1.091 passaram, 4 foram ignorados e 1 falhou ao renderizar carrossel por erro de GPU do Chrome no ambiente. A conferência visual por automação ficou bloqueada: host de abas indisponível e controle nativo expirado. Não foi feita publicação.

Companion atualizado para 4.124.0 conforme `AGENTS.md`, com ZIP gerado e histórico preservado.

## Revisão visual — 4.125.0

O globo usa 4.346 pontos de terra derivados do Natural Earth 1:110m (domínio público), com projeção ortográfica animada em canvas, brilho e marcadores regionais. Rotação e arraste acontecem no navegador; a animação pausa fora da tela, em abas ocultas e com preferência por movimento reduzido. O botão permite pausar ou retomar. Nenhuma biblioteca ou serviço geográfico externo é solicitado pelo painel.

O calendário agora é um popover no tema do painel, com navegação por mês/ano, seleção por teclado, bloqueio de dias futuros, atalho Hoje e aplicação explícita do filtro. O cartão de WhatsApp ficou mais compacto, com ícone de 32px e texto de 11px.

Validação: 26 testes aprovados; conferência visual da prévia em 1440px e 390px, sem rolagem horizontal. A seleção e a aplicação de data foram verificadas no navegador, assim como a mudança dos quadros do globo durante a rotação. O cartão mediu aproximadamente 154px de altura em 310px de largura na prévia móvel. ZIP do Companion 4.125.0 gerado.

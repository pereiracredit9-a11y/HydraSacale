# Correções de mídias e conversas — 13/11/2026

Pasta oficial: SEUESTUDIO. Correções de mídia publicadas no commit 7c064d2. Detecção automática do Companion publicada no commit 88a3eaf.

- Resultados cruza as métricas com os posts atuais da conta para retirar publicações apagadas dentro da cobertura da consulta. Uma lista limitada não apaga posts históricos fora da janela consultada. Falhas da consulta preservam o histórico.
- Stories têm identificação própria, consulta de Stories ativos/arquivados e mídia fornecida pelo Zernio. Stories expirados não são confundidos com posts apagados.
- Rankings, tabela e Panorama abrem o modal interno; cliques em URLs sociais de publicações também permanecem no Estúdio. O player usa a mídia fornecida ou o proxy existente.
- Fotos com mediaUrl e carrosséis com vídeos são normalizados sem perder o formato.
- Automação permite escolher palavra-chave ou qualquer comentário, tanto ao criar quanto ao editar. Qualquer comentário é explícito e envia keywords vazio; não habilita respostas genéricas a DMs.
- A prévia reutiliza a geometria e os arquivos de iPhone da landing.
- DMs têm cartões compactos, controles internos e layout sem rolagem horizontal em 1440px e 390px. Responder foca o compositor com contexto local; o texto enviado não recebe citação artificial. A API do Instagram não suporta envio de resposta citada.
- Publicações compartilhadas sem arquivo disponibilizado pela Meta mostram indisponibilidade dentro do Estúdio. Links de páginas sociais não são tratados como MP4.

## Validação

- 39 testes das áreas afetadas passaram na execução focada.
- Suíte completa final: 250 testes, 249 passaram. Falha remanescente em alertas-routes: teste busca CSS do painel na raiz, mas a raiz hoje entrega a landing.
- Chrome isolado com fixtures: iPhone, troca de filtro, contexto de resposta e foco, cartões compactos, ausência de rolagem lateral desktop/mobile, ranking abrindo modal sem navegação. Vídeo local carregou readyState 4, sem erro.
- Capturas: C:\Users\devzxx\AppData\Local\Temp\estudio-qa-visual-aD9RxL.
- Nenhuma mensagem, publicação ou automação real foi enviada/criada.

## Pendente

- Conferir o deploy dos ajustes finais de Story.
- Validar os posts ausentes de @cleidson._costa com a conta ticleidson aberta no portal. A sessão disponível durante a revisão era de Lucas. A consulta local de diagnóstico não conseguiu decifrar o token com a configuração local; nenhum segredo foi exposto nem chave foi alterada.
- Não foi confirmado que todos os posts reais de Cleidson voltaram a aparecer.


## Verificação com a conta real — 13/11/2026

- Sessão ticleidson@gmail.com confirmada no portal de produção; integração Starboy e conta @cleidson._costa corretas.
- Feed e comentários retornaram o mesmo único Reel, com conexão saudável. O carrossel ausente foi conferido no Instagram: é uma publicação colaborativa cuja autora é outra conta; não veio na listagem do Zernio desta conta. Não foi inserido um registro fictício para fingir sincronização.
- No Chrome do usuário, Verificar instalação detectou o Companion v2.0.0 e o diagnóstico respondeu. O site foi corrigido para detectar automaticamente ao abrir a aba e antes de validar a versão, com 24 testes focados aprovados.
- O menu Postar do Instagram abriu Criar novo post. Não houve editor de Story com figurinha Link disponibilizado nessa interface; o rascunho automático falhou e nenhum Story foi publicado.
- O site agora trata esse caso separadamente de instalação: bloqueia repetição automática após falha do editor, oferece a imagem original e copiar link para conclusão no aplicativo. Não transforma o sticker ilustrativo em promessa de link clicável. 18 testes focados passaram nessa etapa.
- A extensão v2.0.0 instalada foi preservada. Nenhum token ou chave foi alterado.

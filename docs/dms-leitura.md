# Leitura da lista de mensagens

O ponto azul e a classe de destaque `nao-lida` usam a mesma condição: mensagem recebida, não lida e ainda não aberta com sucesso. Mensagens próprias não exibem nenhum dos dois. Um `isRead`/`readAt` confirmado no último item também prevalece sobre contadores antigos.

Após carregar uma conversa visível, a interface registra a leitura por `POST /api/direct-lida`. O servidor valida a conta selecionada e usa o [endpoint de leitura da Zernio](https://docs.zernio.com/messages/mark-conversation-read), com ID da conversa e `accountId`. Consultar mensagens por GET continua sem efeitos de leitura.

O cache da credencial é invalidado após a confirmação do provedor. A interface também guarda a assinatura da conversa lida em memória, separada por usuário, integração e conta, para evitar que uma lista atrasada restaure o ponto. Uma mensagem com texto ou data novos volta a poder aparecer como não lida. Novas mensagens recebidas na conversa aberta são registradas como lidas enquanto a tela está visível.

Validação: 25 testes focados passaram, incluindo destaque visual, atualização de lista atrasada, nova mensagem, isolamento de contas, cache, autorização da conta e ausência de marcação automática ao consultar o histórico. Foram usados dados simulados; nenhuma conversa real foi marcada durante os testes.

Alterações locais ainda dependem de envio ao GitHub e deploy da Vercel. A conexão do terminal a github.com:443 estava indisponível nesta sessão.

## Pr?vias e rea??es

Stories respondidos usam storyReply.storyUrl quando h? m?dia direta. Quando s? existe ID/permalink, o hist?rico procura a m?dia na lista de Stories da pr?pria conta. Reels usam miniaturas e URLs de m?dia fornecidas no anexo; quando necess?rio, o player usa a resolu??o autenticada de anexos do provedor. Links de p?ginas sociais n?o s?o tratados como arquivos de v?deo. M?dias expiradas t?m aviso compacto.

O selo de Story deixou de herdar aspect-ratio vertical da classe gen?rica story. As rea??es ficam ancoradas no canto inferior do pr?prio bal?o, separadas das a??es.

Valida??o: 22 testes focados passaram. DOM de pr?via simulada confirmou selo com cerca de 20px de altura, pr?via de Story com 200px e rea??o dentro da largura do bal?o, junto ? borda inferior. N?o foi validada a disponibilidade de Stories/Reels reais do usu?rio nem publicado deploy nesta revis?o.

## Reels sem arquivo reproduz?vel

Investiga??o real no site: dois anexos ig_reel retornaram HTTP 404 (Este anexo n?o est? mais dispon?vel), enquanto um ig_post respondeu HTTP 206 image/jpeg. O player n?o recebia bytes de v?deo. A pr?via oficial do Instagram de um dos mesmos Reels carregou capa e controle de reprodu??o em portal.

Adicionada alternativa progressiva: ao falhar o v?deo direto, a conversa carrega a incorpora??o oficial do permalink, validado por dom?nio e formato. O modal de detalhes tamb?m aceita essa incorpora??o. N?o transforma p?ginas HTML em MP4 nem usa URLs de iframe arbitr?rias. Conte?do privado, removido ou com incorpora??o desativada ainda depende do Instagram.

15 testes focados passaram. Valida??o de DOM confirmou a ativa??o autom?tica do iframe ap?s erro de v?deo e oculta??o do aviso antigo. A reprodu??o completa e a implanta??o desta corre??o ainda n?o foram confirmadas.

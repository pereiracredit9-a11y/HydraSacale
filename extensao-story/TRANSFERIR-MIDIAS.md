# Envio próprio de mídias · 3.4.0

Usa a conta conectada ao Telegram Web K, sem importador, Python, API ID ou login separado.

1. Atualize a extensão e recarregue o Telegram (https://web.telegram.org/k/).
2. Abra o grupo de origem. Em Mídias, conecte a aba e clique em **Selecionar origem aberta no Telegram**. Também pode escolher pela lista pesquisável.
3. Escolha Vídeos, Imagens ou Tudo e clique em **Carregar mídias**. A busca consulta a sessão do Telegram sem depender de rolar as mensagens na tela. Pode ser parada; uma lista parcial pode ser usada.
4. Escolha seu grupo de destino na lista, sem precisar abri-lo. Indique a quantidade ou deixe em branco para todas as carregadas. A ordem é da mais antiga carregada para a mais recente. Não há teto total imposto pelo Estúdio.
5. Legenda é opcional. Se preenchida, vai em cada mensagem automaticamente. Em branco, envia sem a legenda da origem.
6. Clique em **Iniciar envio** e mantenha a janela da extensão e o Telegram abertos. O contador só avança quando a resposta do Telegram confirma a mensagem, a mídia, o texto e o destino.

O destino recebe mensagens novas com a própria mídia, sem “encaminhado de”, sem fwd_from e sem link para acessar o grupo de origem. A mídia que já existe no Telegram é reutilizada por referência ao arquivo nos servidores, como em um novo envio. Não precisa salvar os vídeos no computador para isso. Os originais não são apagados.

Sua conta precisa acessar a origem e ter permissão de enviar o tipo de mídia no destino. Conteúdo com restrição de cópia/salvamento, mídia temporária e grupos com noforwards são bloqueados. Limites do Telegram não são contornados. Grupos/canais identificados dependem dos dados carregados na sessão; abra o destino e atualize a lista se ele não aparecer.

Parar aguarda a resposta de um envio já iniciado. Continuar envio usa o mesmo plano e pula as mídias já confirmadas nesta sessão. Fechar a janela solicita parada; sem contato por 20 segundos, a tarefa para antes da próxima mídia. Recarregar o Telegram limpa o plano e solicita parada. Um pedido já enviado pode chegar ao destino mesmo se a página fechar.

Antes de cada publicação, a extensão guarda um checkpoint sem credenciais. Se houver perda de resposta ou interrupção, ele permanece e bloqueia novos envios. Confira o destino e marque a conferência na extensão para liberar uma nova transferência. Nunca retoma nem repete um envio incerto automaticamente. Nova transferência lê o início novamente e pode repetir arquivos se você iniciar o mesmo lote.

Esta integração usa gerenciadores internos do Telegram Web K e pode exigir atualização quando o site muda. O teste automatizado usa conta, grupos e respostas fictícias. Não foi feito envio real na sua conta durante o desenvolvimento.

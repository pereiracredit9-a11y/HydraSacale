# Copiar imagens e vídeos entre grupos do Telegram

1. Instale a versão atualizada e recarregue o Telegram Web K (`https://web.telegram.org/k/`).
2. Abra o popup do Seu Estúdio, use **Abrir em janela** e selecione **Mídias**. Tudo fica na mesma janela, que você pode mover e redimensionar pelas bordas.
3. Conecte a aba do Telegram. Escolha a origem na lista de grupos com busca por nome. A conversa não precisa estar aberta. Basta ter acesso como membro e poder encaminhar as mídias.
4. Crie seu grupo no Telegram e escolha-o como destino na lista da extensão. Ele pode estar vazio e fechado. **Buscar mais grupos** percorre a lista da pasta aberta: use a pasta Todos para identificar os demais. Ao carregar ou preparar as mídias, a extensão abre a origem automaticamente.
5. Escolha **Tudo**, **Imagens** ou **Vídeos**. Use **Carregar mídias**. A contagem cresce enquanto a página carrega o histórico anterior. É possível pausar e continuar enquanto a página permanece aberta. Não há teto total de mídias definido pela extensão.
6. Digite a quantidade ou deixe em branco para todas as encontradas. A ordem é da mídia mais antiga encontrada para a mais recente. Se pedir mais do que foi encontrado, o plano usa o acervo disponível.
7. Clique em **Iniciar envio**. A extensão seleciona até 80 mensagens do plano e abre o encaminhamento nativo, sem outro clique de preparação. Escolha o grupo correto e confirme o envio no Telegram.
8. Confira as mídias no destino. Com o destino aberto, confirme o lote recebido no painel. Volte à origem para o próximo lote. O total escolhido pode ser maior que um lote.

## Limites da conferência

- As mídias não são baixadas nem reenviadas por servidores do Seu Estúdio. O encaminhamento nativo mantém os arquivos originais e as atribuições que o Telegram apresentar.
- A busca percorre o histórico que a página consegue carregar, começando da posição em que você abriu a origem. “Sem novas mensagens no topo” não comprova uma contagem autoritativa do servidor; atrasos, conexão e histórico indisponível podem exigir continuar a busca.
- Álbuns são identificados pelos elementos individuais quando a interface fornece seus IDs. Se a seleção nativa selecionar um álbum inteiro e divergir do plano, a operação para para conferência.
- Recarregar o Telegram começa uma transferência nova e zera os grupos, filtros, quantidade, contagem e lotes da anterior. Nada é retomado ou reenviado automaticamente. Confira o destino antes de iniciar uma nova transferência caso já tenha enviado algum lote. As contagens de recebimento são confirmações manuais do usuário, não recibos do servidor Telegram.
- Não opera no Telegram Web A, chats secretos ou mídias protegidas contra encaminhamento. Não apaga mensagens. Grupos de origem e destino precisam estar na mesma conta e na mesma aba, e o usuário precisa poder publicar no destino.
- IDs, tipos, nomes dos grupos e progresso ficam só na memória desta página, sem tokens, senhas ou bytes de mídia. A seleção não é gravada em disco. Nenhum arquivo privado do Telegram é lido.

## Validação

A lógica de filtro, quantidade, isolamento e recuperação é coberta por testes locais. Seletores e funcionamento devem ser conferidos com a extensão instalada no Telegram real; fixtures não comprovam transferência real.

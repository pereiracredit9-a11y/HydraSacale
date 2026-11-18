# Copiar arquivos do Telegram

A versão 3.2.0 substitui o envio pelo menu de encaminhamento por download e upload dos arquivos originais, com legenda opcional. Os originais são mantidos. Não publica um link para a mensagem de origem.

1. Na aba Mídias, baixe o importador local e extraia o ZIP.
2. Tenha Python 3.10+ instalado. Execute `Preparar-Importador.cmd` uma vez e `Iniciar-Importador.cmd` para conectar.
3. No primeiro acesso, informe no terminal local seu API ID e API HASH obtidos em https://my.telegram.org, depois faça login na sua conta. Não informe senha ou código de login na extensão nem em conversas.
4. Cole na extensão a chave local exibida pelo importador. Ela só fica na memória desta janela.
5. Escolha origem e destino nos menus pesquisáveis. Nenhum dos grupos precisa estar aberto no Telegram Web. Os grupos são da conta conectada ao importador.
6. Escolha imagens, vídeos ou ambos; carregue a contagem e informe a quantidade. Em branco, copia todas as encontradas. Não há teto total imposto pelo Estúdio; limites e permissões do Telegram continuam valendo. A ordem é da mais antiga para a mais recente.
7. Escreva uma legenda padrão, se desejar, e clique em **Iniciar envio**. A legenda substitui a original; em branco, envia sem legenda. Cada arquivo gera uma mensagem separada.

Os números confirmados vêm da resposta do Telegram. Um upload incerto nunca é repetido automaticamente: confira o destino antes de usar Nova transferência. Começar novamente lê o histórico desde o início e pode copiar arquivos que você já publicou.

Mantenha o importador e a janela da extensão abertos. Parar aguarda a confirmação de um upload já iniciado. Fechar/recarregar a janela limpa as escolhas e solicita a parada; se essa solicitação não chegar, o importador para antes do próximo arquivo após até 30 segundos sem contato. Recarregar apenas o Telegram Web não controla esta conexão independente da API.

As sessões ficam na pasta `privado` do importador. Não compartilhe essa pasta. Os arquivos baixados são temporários e são removidos depois de cada operação. Conteúdo com salvamento restrito não é copiado. A conta precisa ter acesso à origem e permissão de publicação no destino.

Validação automatizada usa arquivos e grupos fictícios. O teste real depende de autenticar sua conta localmente.

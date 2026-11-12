# Estúdio Story Companion

Extensão experimental do Chrome para preparar um Story com sticker de link no Instagram Web. Depois de preparar o rascunho, a tela do Estúdio mostra um segundo botão **Publicar Story**: ao clicar, o Companion aciona Compartilhar na aba Instagram aberta. O usuário confere previamente conta, mídia e sticker; o Estúdio só mostra sucesso se detectar uma confirmação textual do Instagram.

Se o Instagram não confirmar, o Estúdio bloqueia novas tentativas até limpar o estado; verifique seu perfil antes de repetir para evitar duplicatas. A confirmação heurística pode falhar mesmo se o Story tiver sido publicado. O Companion usa a sessão já aberta, não lê cookies, não pede senha, não armazena tokens e não contorna CAPTCHA, 2FA ou desafios de segurança. A conexão OAuth Meta do Estúdio é separada e ainda requer `META_APP_SECRET` na Vercel.

## Instalação

1. No Estúdio, clique em **Baixar Companion** (ou acesse `https://seuestudio.vercel.app/api/extensao-story/download`) e extraia o ZIP para uma pasta. O arquivo `manifest.json` deve aparecer dentro dela.
2. Abra `chrome://extensions` e ative **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e selecione a pasta extraída.
4. Entre na conta correta em `https://www.instagram.com/`.
5. Abra ou recarregue `https://seuestudio.vercel.app/`, acesse **Story com link** e clique em **Verificar instalação**. A versão 1.2.1 também mantém compatibilidade com `https://escallehot.vercel.app/`.
6. Escolha um JPEG vertical 9:16 de até 10 MB, informe um destino HTTPS e clique em **Preparar no Instagram**.
7. Confira conta, imagem, link e texto no Instagram. Depois de voltar ao Estúdio, clique em **Publicar Story** para confirmar; o Companion não clica em Compartilhar sem essa confirmação.

## Limites do teste

- O teste aceita somente JPEG 9:16 de até 10 MB e texto de sticker de até 30 caracteres.
- A interface web do Instagram pode mudar; se um controle não for reconhecido, o fluxo para e informa o erro.
- O Story não é agendado; a publicação exige seu clique separado no Estúdio.
- A confirmação é detectada pelo texto visível da página e pode não refletir todos os estados do Instagram.
- Se o envio ficar indefinido, verifique seu perfil antes de limpar o estado ou tentar outra vez.
- Confirme visualmente que a conta aberta é a conta correta antes de compartilhar.

## Correção 1.3.1

Reconhece os nomes dos ícones e botões sem duplicar textos, mostra o andamento e os erros dentro da aba do Instagram. A conta identificada confirma a conexão, mas não garante que o Instagram Web disponibilize o editor de Story ou o sticker Link. Se essas ferramentas não existirem na aba, o Companion interrompe a preparação e explica o motivo, sem publicar uma imagem sem link.

Após substituir a pasta da extensão, clique em Recarregar em chrome://extensions e recarregue tanto o Instagram quanto o Estúdio. O painel da extensão deve mostrar v1.3.1.

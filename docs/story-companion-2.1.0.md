# Story com link pelo Chrome — 13/11/2026

## Problema encontrado

A extensão anterior tentava abrir o editor de Story por controles nativos. Na conta testada, o menu Postar abriu somente Criar novo post. Renomear o seletor resolveu a localização do botão, mas não ofereceu um editor de Story funcional.

## Alteração

O Companion passa a autenticar a sessão local no Chrome, validar o destino e carregar a imagem diretamente no Instagram. Uma prévia própria apresenta a imagem com o botão nas coordenadas escolhidas. A confirmação separada no Estúdio envia a configuração de Story com uma região interativa `story_link`; a aparência desenhada sozinha não comprova um link clicável.

Credenciais ficam dentro da extensão e são usadas somente em requisições ao Instagram. O pacote explicita as permissões cookies e declarativeNetRequestWithHostAccess. Requisições de transporte exigem origem Instagram, rascunho autorizado e vínculo com a aba do Estúdio. Publicações exigem confirmação, revalidam a conta, impedem concorrência e não repetem envios incertos.

## Evidência de execução

- O teste real na conta `@cleidson._costa` confirmou a sessão pelo transporte da extensão.
- Em seguida, o Instagram aceitou a validação de `https://www.tiktok.com/` e o upload da imagem escolhida. A prévia abriu dentro da aba Instagram, sem depender de Criar novo post.
- Captura local: `C:\Users\devzxx\Downloads\estudio-story-preparado-chrome.png`.
- O rascunho de revisão usa uma versão local compatível com o painel 2.0.0 já publicado. O código e pacote de distribuição novos usam 2.1.0; ainda precisam ser aplicados juntos à plataforma e à extensão após a revisão.
- O teste real foi publicado após autorização do usuário. O Instagram retornou confirmação de mídia e o visualizador apresentou o botão nativo **Acessar link**, com destino TikTok. O usuário confirmou que o Story apareceu e o apagou por se tratar de seu perfil pessoal. Não repetir a publicação desse teste.
- A plataforma passa a oferecer Publicar agora ou Agendar após a revisão. A fila local usa alarmes do Chrome, conserva a imagem até o envio e permite cancelar. A execução depende de Chrome aberto, computador ligado e conta conectada; atrasos acima de cinco minutos exigem novo agendamento.
- 44 testes focados aprovados. A criação e o cancelamento no Chrome real ainda serão conferidos após aplicar a atualização.

## Limites

O transporte utiliza a interface de sessão do Instagram, não a API pública Graph. Mudanças do Instagram podem exigir manutenção. A fila pertence a este perfil do Chrome e não roda com o computador desligado. A preparação não equivale a publicar: o sucesso exige identificador de mídia e conferência do link no Story retornado pelo Instagram.

# Landing Seu Estúdio

A rota inicial continua servindo `public/conheca.html`. A composição foi adaptada da referência offline fornecida em `Downloads/www_abacatepay_com_vocalis-cli/www_abacatepay_com_vocalis-cli`, com Fustat, fundo claro, verde escuro, botões lima, pílulas no título e ilustrações renascentistas.

O conteúdo apresenta os recursos do Seu Estúdio. Os painéis e o planejamento são demonstrações identificadas; não usam dados de clientes e não publicam conteúdo. Os botões de entrada e cadastro apontam para `/painel` e `/painel?cadastro=1`. O script `entrada-estudio.js` continua preservando os redirecionamentos existentes.

## Arquivos

- `public/conheca.html`: HTML estático final, editável diretamente.
- `public/landing-v2/reference.css`: estilos locais da referência, sem scripts de rastreamento.
- `public/landing-v2/estudio.css`: adaptação, componentes ilustrativos e responsividade.
- `public/landing-v2/estudio.mjs`: menu, opções do título e planejamento demonstrativo.
- `ferramentas/landing-v2/`: referência sanitizada e gerador de desenvolvimento, fora dos arquivos públicos. A função `gerar(original)` recebe o HTML de referência e requer um navegador com DOMParser. O site publicado não depende desse gerador.

## Ilustração da raposa

Ferramenta: ImageGen integrada. Arquivo: `public/landing-v2/img/raposa-renascentista.png`.

Prompt utilizado, com a ilustração original como referência de edição:

> Edit target: supplied wide Renaissance illustration. Intended asset: footer art for Seu Estúdio, a content creator studio whose mascot is an imposing copper-orange fox. Preserve the supplied composition and hand-drawn ink and colored-pencil Renaissance style very closely, including the pale ivory-to-lime background, flying figures at far left, standing draped woman at far right, and shell pedestal in center. Replace ONLY the large central avocado with a beautiful regal copper-orange fox sitting upright on the shell, face forward, large pointed ears, cream cheeks, sharp dignified gaze, voluminous tail, rendered as an engraved Renaissance natural-history illustration matching the surrounding detailed hatching and texture. Fox should occupy the same central visual mass as the avocado; leave surrounding artwork and overall wide approximately 2.6:1 composition intact. No avocado or fruit remains. No words, labels, logos, watermarks. Background opaque.

## Verificação

Prévia local conferida em desktop (1900 × 1191) e celular (390 × 844), sem rolagem horizontal. Navegação desktop com 1216 × 88 px, conforme a referência. Menu móvel abre e fecha por Escape; seleção de quantidade e rede mantém o planejamento sincronizado; distribuição diária soma o total selecionado; perguntas frequentes expandem. JavaScript validado com `node --check`. Imagens não utilizadas da referência foram removidas dos arquivos públicos.

Esta alteração prepara os arquivos locais do projeto existente no Vercel; não cria uma hospedagem Sites separada.

## Personalização em azul e revisão dos blocos visuais

O HTML final recebeu uma segunda composição: título maior, azul do Seu Estúdio, logos coloridos de Instagram, TikTok, YouTube, Pinterest, Claude e ChatGPT e tema claro/escuro persistido em `localStorage`. Os logos representam o universo criativo apresentado, sem prometer integração de publicação com todas essas ferramentas.

`public/landing-v2/personalidade.css` contém a composição final. `tema.js` aplica a preferência antes dos estilos. As cores das duas folhas anteriores usam `light-dark()`. O arquivo `ferramentas/landing-v2/build.mjs` registra a adaptação inicial da referência; não deve sobrescrever a versão personalizada atual. O HTML final é a fonte editável desta página.

As animações incluem entrada de seções, movimento discreto das mãos, inclinação dos cards e progresso da rolagem. Preferências de movimento reduzido desativam os efeitos. As interações de tema, menu, planejamento, imagens locais e ausência de rolagem horizontal foram verificadas em 390 × 844 e 1440 × 1000, nos dois temas. A captura de imagem do portal não ficou disponível porque a janela não estava renderizando; a conferência automatizada usou o DOM e as medidas dos elementos.

O mockup do Story foi recomposto com celular inteiro, texto dimensionado para a tela, botão visível e logos em faixa separada. Os cards das redes foram afastados da raposa; foi verificada ausência de sobreposição. O rodapé passou a usar o símbolo centralizado, evitando recortes no celular. A camada retangular de fundo do hero original foi removida.

### Mão com Instagram

Arquivo final: `public/landing-v2/img/mao-instagram.png`. Criado com ImageGen integrada, editando a mão com abacate da referência e preservando a transparência.

Prompt:

> Edit this website illustration. Preserve the exact hand and forearm pose, anatomical proportions, flowing Renaissance engraved pen-and-colored-pencil style, and isolated cutout composition of the supplied reference. Replace the avocado with a beautiful large physical Instagram app icon: rounded square object with rich magenta, purple, coral and orange gradient, crisp white camera glyph, slight sculptural depth, held naturally in the palm with thumb along top and fingers beneath. No avocado, fruit, green branding, text or watermark. Keep entire object and visible hand in frame. Transparent background, not white. Intended as an elegant editorial illustration for Seu Estúdio website, blue brand palette; retain warm natural hand skin and recognizable Instagram gradient.

## Direção artística clássica restaurada

A preferência final é manter e ampliar a estética renascentista. A ilustração `raposa-renascentista.png` voltou ao rodapé com largura integral, proporção preservada e `object-fit: contain`, inclusive no celular. Ela substitui a versão intermediária com símbolo isolado.

O mockup final segue o exemplo fornecido pelo usuário: telefone grande com conversa ilustrativa e fila de logos na base, sem o Story da versão intermediária.

Uma segunda cena clássica ocupa o bloco “Sua operação”: `public/landing-v2/img/musa-criativa-raposa.png`. Os chips das redes ficam abaixo da imagem, sem sobrepor a figura. Há um deslocamento discreto ao rolar, desativado quando o dispositivo pede movimento reduzido.

Ferramenta: ImageGen integrada. Referência visual: a arte renascentista do rodapé. Prompt:

> Create a companion website illustration matching the supplied Renaissance illustration's detailed hand-drawn ink engraving and warm colored-pencil technique. One graceful classical Greek/Renaissance muse woman in flowing ivory and soft cobalt-blue drapery sits on a low carved marble pedestal, looking down thoughtfully at a modern dark blue tablet held in her hands as if creating content. A regal copper-orange fox with cream cheeks and pointed ears sits calmly beside her feet, facing the viewer. Fine engraved hatching, elegant flowing fabric, warm natural tones, rich small cobalt accents, beautiful old master anatomical drawing. Full figures visible, balanced approximately square composition with generous transparent negative space. Isolated true transparent background. No greenery, no avocado, no text, no lettering, no watermark. Intended to accompany the fox-and-classical-women illustration already used in Seu Estúdio, a creative content platform. Keep the same sophisticated antique editorial art feel, not 3D, not cartoon.

## Últimos ajustes do topo e final

O topo recebeu a arte de Atena e raposa em duas colunas no desktop e em sequência no celular. A conversa ilustrativa tem pergunta digitada, indicador de digitação, resposta, roteiro em etapas e logos com movimento discreto. A sequência pausa fora da tela ou com documento oculto, respeita movimento reduzido e não usa dados ou serviços externos.

A arte final foi atualizada para uma versão transparente em largura total, junto ao rodapé, eliminando o cartão claro e seu recorte. Os prompts e caminhos das novas imagens estão em `docs/operacao-dark-visual.md`.

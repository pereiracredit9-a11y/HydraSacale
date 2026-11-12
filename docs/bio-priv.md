# Bio Priv

A aba Bio Priv mantém um rascunho por usuário, integração e conta. Nome, descrição, foto, capa, cores e até 20 CTAs podem ser editados com prévia ao vivo. Os dados disponíveis da conta conectada no Zernio podem preencher o perfil; o usuário pode ajustar tudo depois.

O modelo inicial usa laranja `#f68d3d`, capa, perfil e três planos editáveis (1, 3 e 6 meses), com botões e preços de exemplo. Cada plano precisa receber seu link de pagamento antes de publicar. O editor permite alterar o texto dos botões, a chamada, os preços e as cores. A página se adapta ao desktop e ao mobile.

O visual de perfil utiliza fonte Manrope variável hospedada no próprio site, cartão branco, oferta principal com título e mensagem editáveis e planos adicionais que podem ser recolhidos. O perfil e as ofertas aparecem em uma coluna central que se adapta ao desktop e ao celular. A licença da fonte acompanha `public/fonts/Manrope-OFL.txt`.

A foto da conta Instagram selecionada preenche automaticamente o perfil inicial ou um rascunho sem foto. Se a foto ainda não estiver no cadastro local, o servidor consulta essa mesma conta no Zernio. Fotos personalizadas são preservadas; a importação manual continua disponível e mantém as cores escolhidas na Bio Priv.

Salvar rascunho não altera a página pública. Publicar página disponibiliza a versão revisada em `/bio/seu-endereco`; Retirar do ar desativa esse endereço. Slugs são únicos. A página utiliza a marca e os arquivos do usuário, sem scripts de rastreamento ou identidade de terceiros da referência visual.

CTAs podem abrir checkout HTTPS, incluindo links do Sharkbot, ou mostrar Pix estático com valor fixo, QR Code e copia e cola. Pix estático não identifica um pedido, não confirma pagamento e não libera conteúdo automaticamente. A integração de cobrança e confirmação do Sharkbot exige a configuração do provedor e continua separada.

O servidor gera e valida o BR Code localmente. A biblioteca QR é distribuída em `public/vendor`, com licença MIT. Nome e cidade do recebedor são normalizados segundo os limites do BR Code; o pagador deve conferir o recebedor no banco.

Na nuvem, aplicar `supabase/migracao-006-bio-priv.sql`. O rascunho integra o snapshot cifrado de `estudio_contextos`; as versões públicas ficam em `estudio_bio_paginas`, acessível somente ao servidor. O HTML público recebe CSP e escapa todos os textos. Imagens aceitam HTTPS ou upload PNG/JPEG/WebP; CTAs aceitam somente HTTPS.

Validação: `node --test tests/bio-priv.test.mjs`. A verificação de navegador em `node ferramentas/qa-interface.mjs` cria uma página somente no servidor temporário de teste e verifica o modal Pix em tela mobile.

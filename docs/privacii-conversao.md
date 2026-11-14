# Privacii, Bio Priv e apresentação da estrutura

## Página pública e landing

A imagem fornecida em `Downloads/iPhone-14-PRO-privacy.com.br.webp` foi copiada sem alteração para `public/landing-v2/img/privacii-referencia.webp`. Ela aparece em um mockup de iPhone com rolagem animada, pausa manual e respeito ao movimento reduzido, no bloco Privacii da Operação Dark. A legenda identifica a referência visual; não é declarada afiliação oficial à plataforma da captura.

O texto usa “Privacii”, com dois i, e “Escale com 100% da sua autenticidade”. Explica o mapa de calor, a oferta de saída e a transição configurável. Há um botão para testar uma oferta ilustrativa de 50%. A landing principal também recebeu um bloco com link para essa apresentação.

## Controles por conta no Bio Priv

- Mapa de calor existente: cliques, arrastes e profundidade de rolagem, configurado em Rastreamento e mapa de calor, com visualização em Clientes. Campos de formulário e pagamento não integram o mapa.
- Oferta de saída: ativação opcional, título, texto, percentual e plano. O botão “Aplicar oferta de 50%” preenche a configuração; “Testar oferta na prévia” abre o diálogo do iframe. Preços antigos e descontos já salvos são preservados.
- A apresentação automática ocorre uma vez por visita, após ao menos dez segundos, sem checkout recente e sem outro diálogo aberto. No desktop, a intenção é detectada ao sair pelo topo; no celular, ao retornar ao topo depois de explorar a página. O histórico e o botão Voltar não são interceptados.
- Transição: ativação opcional, título, mensagem e espera entre zero e quinze segundos, com sugestão de cinco segundos. Usa o link HTTPS do plano, apresenta o destino e oferece “Continuar agora” e “Cancelar”. Escape, fechamento e ocultação da aba cancelam a navegação pendente. Na prévia, nenhum checkout é aberto automaticamente.
- Não há detecção de verificadores de redes nem diferenciação do destino entre bots e pessoas. Não foi implementada camuflagem para burlar análise de plataformas.

As configurações acompanham o rascunho e a página publicada da conta, através da estrutura de isolamento já existente. É necessário salvar/publicar as alterações do editor para aplicá-las à página pública. Páginas previamente publicadas não foram alteradas automaticamente.

## Infraestrutura apresentada

O novo bloco “Escale sem medo” mostra uma ilustração nativa de servidor com ventoinhas e LEDs animados. A configuração de 128 GB RAM está identificada como **arquitetura proposta**, pois o usuário ainda não confirmou provisionamento e disponibilidade. VPN, proxies e rotação aparecem como serviços a dimensionar sob contratação; nenhum desses serviços foi implementado pelo novo conteúdo de marketing.

Não foi prometido anonimato absoluto nem ausência global de registros de IP. O código atual usa um HMAC derivado do IP para limitação temporária de requisições públicas em memória (`server.mjs`); a hospedagem está configurada no Vercel e pode ter seus próprios registros. Os eventos do mapa de calor não incluem um campo de IP. A política de logs e retenção de infraestrutura depende de configuração e confirmação dos provedores.

## Validação

`node --test tests/bio-conversion.test.mjs tests/bio-priv.test.mjs`: 14 testes passaram. Incluem navegação temporizada, cancelamento e ocultação, segurança do destino, prévia sem redirecionamento, frequência da oferta, ausência de captura do Voltar, desconto de 50% com preservação do recebedor, renderização e rotas da Bio Priv.

Na prévia do navegador, o clique no plano abriu a transição com o destino esperado, cancelar fechou o diálogo, e a oferta abriu com 50% e pôde ser fechada. Foram verificados também o popup de demonstração da landing, a pausa da animação e os layouts de 390 × 844 e 1440 × 1000. Nenhuma conta real foi publicada ou teve preços alterados durante a validação.

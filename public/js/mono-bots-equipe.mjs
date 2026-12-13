// Mono Bots: o que cada bonequinho carrega e fala. Tudo decorativo.
// Regra: faixa e tela vazia só convidam; "preparando…" aparece apenas em carregamento real.

// Objeto de cada área: ícone de linha em grade 24x24.
export const OBJETOS={
  semana:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M7.5 14.5h3M14 14.5h2.5M7.5 17.5h6"/>',
  direct:'<path d="M20 11a8 8 0 0 1-8 8H4l1.5-3A8 8 0 1 1 20 11Z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>',
  pauta:'<rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 4h6v3H9zM8.5 12h7M8.5 16h4.5"/>',
  posts:'<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.5" r="3.5"/>',
  storylink:'<path d="M10 14a4 4 0 0 0 6 0l3-3a4.2 4.2 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4.2 4.2 0 0 0 6 6l1-1"/>',
  clonador:'<rect x="9" y="9" width="12" height="12" rx="3"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/>',
  biblioteca:'<path d="M4 4h4v16H4zM10 4h4v16h-4zM15.5 5.5l3.8-1 3.7 14.8-3.8 1z"/>',
  'importar-perfil':'<path d="M12 3v11m-4-4 4 4 4-4M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  maturador:'<path d="M12 21v-9M12 13C6 13 4 9 4 5c5 0 8 2 8 8ZM12 12c0-5 3-7 8-7 0 4-2 7-8 7ZM7 21h10"/>',
  canvas:'<circle cx="6" cy="7" r="3"/><circle cx="18" cy="9" r="3"/><circle cx="10" cy="18" r="3"/><path d="m9 7.5 6 1M7 10l2 5M16 11.5 12 16"/>',
  telegram:'<path d="M21 4 3 11l6 2 2 7 4-5 4 3z"/><path d="m9 13 12-9"/>',
  machine:'<circle cx="12" cy="12" r="3.5"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22M5 5l2.5 2.5M16.5 16.5 19 19M19 5l-2.5 2.5M7.5 16.5 5 19"/>',
  resultados:'<path d="M4 4v16h16M8 16v-4M12.5 16V8M17 16v-6"/>',
  ranking:'<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 5M17 6h3a3 3 0 0 1-3 5M12 14v4M8 21h8l-1-3H9z"/>',
  campanhas:'<path d="M4 10v4h4l9 5V5l-9 5zM20 9v6M8 14l1.5 6"/>',
  'priv-painel':'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M9 9v11M13 13h4M13 16h3"/>',
  'bio-priv':'<rect x="6" y="2.5" width="12" height="19" rx="3"/><circle cx="12" cy="8" r="2"/><path d="M9 13h6M9 16.5h6"/>',
  remarketing:'<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v4h-4"/><path d="M12 8v4l3 2"/>',
  clientes:'<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5a6 6 0 0 1 3 5.5"/>',
  cofre:'<rect x="3" y="4" width="18" height="15" rx="3"/><circle cx="12" cy="11.5" r="3.5"/><path d="M12 8V6.5M15.5 11.5H17M7 19v2M17 19v2"/>',
  integracoes:'<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
  ajustes:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  hydrasms:'<rect x="4" y="5" width="16" height="12" rx="3"/><path d="M8 17v4l4-4M8 11h8"/>',
  proxies:'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M8.5 6h7M7.4 8.3l3.2 7.2M16.6 8.3l-3.2 7.2"/>',
  criador:'<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M19 5v8M15 9h8"/>',
  admin:'<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  financeiro:'<circle cx="12" cy="12" r="9"/><path d="M15 9c-1.5-2-6-1.5-5.5 1s5.5 1.5 5 4.5-4.5 2.5-6 .5M12 6v12"/>',
  'reels-massa':'<rect x="3" y="5" width="12" height="14" rx="3"/><path d="m15 9 6-3v12l-6-3z"/><path d="M7 9h4M7 13h4"/>',
  ferramentas:'<path d="M14.5 3.5a4.5 4.5 0 0 0-6 6L3 15v6h6l5.5-5.5a4.5 4.5 0 0 0 6-6l-3 3-3-3z"/>'
};

// Faixa do topo: uma fala por visita à área.
export const FALAS={
  semana:['Seus números num lugar só.','Escolha o período e compare.'],
  direct:['Tem gente do outro lado. Responda com calma.','Boa conversa começa com uma boa resposta.'],
  pauta:['Ideia solta? Anote antes que escape.','Toda boa semana começa em uma pauta.'],
  posts:['Revise com carinho antes de publicar.','Luz, legenda e o seu jeito.'],
  storylink:['Um Story, um próximo passo.','Escolha bem para onde o link leva.'],
  clonador:['Escolha a conta mãe e quem recebe.','Confira os destinos antes de começar.'],
  biblioteca:['Seus vídeos, cada um no seu lugar.','Guarde hoje, use quando quiser.'],
  'importar-perfil':['Traga o material e escolha o que fica.','Comece pelo perfil que você já conhece.'],
  maturador:['Cada conta no seu ritmo.','Cuidado e constância fazem diferença.'],
  canvas:['Ligue os blocos do jeito que a ideia pedir.','Desenhe o caminho antes de rodar.'],
  telegram:['Um bom fluxo começa pela primeira mensagem.','Monte o caminho do seu bot.'],
  machine:['A bancada é sua. Escolha os materiais.','Combine as peças e confira o resultado.'],
  resultados:['Os números contam o que funcionou.','Olhe o que rendeu e repita o melhor.'],
  ranking:['Cada posição tem uma história.','Veja quem puxa a fila.'],
  campanhas:['Uma boa campanha tem um destino claro.','Defina a mensagem e o momento.'],
  'priv-painel':['Seu painel, sem rodeios.','Confira o que pede a sua atenção.'],
  'bio-priv':['Sua página, com a sua cara.','Poucos links, bem escolhidos.'],
  remarketing:['Um lembrete gentil faz diferença.','Volte a falar na hora certa.'],
  clientes:['Cada cliente, uma pessoa.','Conheça quem compra de você.'],
  cofre:['O que é importante fica guardado aqui.','Proteja bem a sua chave.'],
  integracoes:['Conecte só o que você vai usar.','Cada conexão no seu lugar.'],
  ajustes:['Deixe o estúdio do seu jeito.','Pequenos ajustes, rotina mais leve.'],
  hydrasms:['Escolha o país e o serviço com atenção.','Confira o preço antes de pedir.'],
  proxies:['Cada conta sai pelo próprio IP.','Teste antes de confiar no pool.'],
  criador:['Proxy, perfil e Story na mesma receita.','Cada conta nasce redonda, do jeito que você desenhou.'],
  admin:['Visão de quem cuida da casa.','Revise antes de mudar o acesso de alguém.'],
  financeiro:['Cada centavo no seu lugar.','Confira entradas e saídas com calma.'],
  'reels-massa':['Um arquivo, várias contas.','Teste e normal na mesma campanha.']
};

// Tela vazia: convite para o próximo passo.
export const CONVITES={
  semana:'Escolha um dia e comece um post.',direct:'Quando alguém escrever, a conversa aparece aqui.',pauta:'Anote a próxima ideia na pauta.',
  posts:'Que tal criar o próximo post?',storylink:'Crie um Story com o seu link.',clonador:'Escolha uma conta mãe para começar.',biblioteca:'Envie um vídeo para a biblioteca.',
  'importar-perfil':'Escolha um perfil para importar.',maturador:'Adicione uma conta para começar.',canvas:'Crie um fluxo no Canvas.',telegram:'Conecte um bot e monte um fluxo.',
  machine:'Solte um material na bancada.',resultados:'Publique e volte para conferir os números.',ranking:'As posições aparecem quando houver dados.',campanhas:'Crie uma campanha.',
  'priv-painel':'Comece pela sua página.','bio-priv':'Monte uma página.',remarketing:'Prepare o terreno com uma boa oferta.',clientes:'Os clientes aparecem depois de uma compra.',
  cofre:'Guarde um item no Cofre.',integracoes:'Conecte uma conta.',ajustes:'Escolha o que quer configurar.',hydrasms:'Escolha um serviço para começar.',proxies:'Adicione a primeira proxy ao pool.',criador:'Monte a primeira receita de criação.',admin:'Nada para revisar nesta lista.',
  financeiro:'As movimentações aparecem depois de uma venda.',
  'reels-massa':'Escolha o arquivo e as contas do lote.'
};

// Carregamento real: as frases se alternam enquanto a tela espera os dados.
export const CARGA={
  semana:['Juntando seus números…','Conferindo as contas…'],direct:['Buscando suas conversas…','Organizando as mensagens…'],pauta:['Abrindo sua pauta…','Juntando as ideias…'],
  posts:['Preparando seus posts…','Conferindo as mídias…'],storylink:['Preparando seus Stories…','Conferindo os links…'],clonador:['Lendo suas contas…','Preparando o Clonador…'],
  biblioteca:['Abrindo a biblioteca…','Separando os vídeos…'],'importar-perfil':['Lendo o material…','Preparando a importação…'],maturador:['Preparando seu espaço…','Lendo suas contas…'],
  canvas:['Montando o Canvas…','Ligando os blocos…'],telegram:['Buscando seus bots…','Preparando os fluxos…'],machine:['Arrumando a bancada…','Separando as peças…'],
  resultados:['Somando os números…','Desenhando os gráficos…'],ranking:['Contando as posições…','Montando o pódio…'],campanhas:['Abrindo suas campanhas…','Conferindo os dados…'],
  'priv-painel':['Montando seu painel…','Conferindo os dados…'],'bio-priv':['Abrindo suas páginas…','Montando a prévia…'],remarketing:['Reunindo seus contatos…','Conferindo as ofertas…'],
  clientes:['Buscando seus clientes…','Organizando a lista…'],cofre:['Abrindo o Cofre…','Conferindo a fechadura…'],integracoes:['Conferindo as conexões…','Lendo as integrações…'],
  ajustes:['Abrindo os ajustes…','Lendo suas preferências…'],hydrasms:['Buscando os serviços…','Conferindo os preços…'],proxies:['Lendo o pool de proxies…','Conferindo o roteamento…'],criador:['Lendo a receita de criação…','Conferindo as proxies do lote…'],admin:['Reunindo os dados…','Montando a visão geral…'],
  financeiro:['Contando as moedas…','Conferindo o saldo…'],
  'reels-massa':['Lendo as contas do lote…','Conferindo o ritmo do envio…']
};

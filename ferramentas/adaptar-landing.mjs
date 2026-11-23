// Adapta a referência local preservando seu HTML, CSS, fontes e composição.
// Uso: node ferramentas/adaptar-landing.mjs <pasta que contém index.html>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { personalizarLanding, criarPaginas } from './landing-content.mjs';
import { aplicarIphones } from './landing-phones.mjs';

const source = path.resolve(process.argv[2] || '');
if (!process.argv[2]) throw new Error('Informe a pasta da referência.');
const output = fileURLToPath(new URL('../public/', import.meta.url));
const original = fs.readFileSync(path.join(source, 'index.html'), 'utf8');
const assets = path.join(output, 'landing');
fs.mkdirSync(assets, { recursive: true });
fs.cpSync(path.join(source, 'assets/fonts'), path.join(assets, 'fonts'), { recursive: true });
fs.mkdirSync(path.join(assets, 'img'), { recursive: true });
fs.copyFileSync(path.join(source, 'assets/img/img-003.webp'), path.join(assets, 'img/escultura.webp'));

// Os estilos capturados contêm as fontes locais válidas e todos os keyframes.
const styles = [...original.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]);
const referenceCss = fs.readFileSync(path.join(source, 'assets/css/styles-001.css'), 'utf8') + '\n' + styles.join('\n');
fs.writeFileSync(path.join(assets, 'reference.css'), referenceCss.replaceAll('./assets/fonts/', './fonts/'));

let html = original.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)[1]
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<div id="umb-crawler-host"[^>]*><\/div>/g, '')
  .replace(/<div id="svelte-announcer"[\s\S]*?<\/div>/g, '');

const copy = new Map([
  ['wecloaked / Traffic Shield', 'Hydra Scale / Sua central de conteúdo'],
  ['SSL / EDGE NATIVO', 'CRIAR. PUBLICAR. CONECTAR.'],
  ['Blinde a sua oferta.', 'Você cria.'],
  ['Barre quem não deve entrar.', 'Hydra Scale cuida.'],
  ['Revisores, spy tools, proxies residenciais e acessos fora do seu público param na página segura. O comprador real entra na sua oferta em milissegundos - no seu domínio, com SSL e UTMs intactos.', 'Da primeira ideia ao próximo post. Organize seus vídeos, prepare publicações em lote, converse com seu público e acompanhe os resultados. Suas contas e sua rotina de conteúdo, em um só lugar.'],
  ['Sem cartão no cadastro. Acesso controlado com setup guiado pelo nosso time.', 'Seu conteúdo. Seu público. Mais espaço para criar.'],
  ['Blindar meu tráfego', 'Começar agora'],
  ['Falar com especialista', 'Ver como funciona'],
  ['Invisível para o comprador. Implacável contra espiões e bots.', 'Menos tarefas espalhadas. Mais tempo para o que você cria.'],
  ['Compatível com a realidade da sua operação.', 'Suas redes. Uma rotina conectada.'],
  ['Um único acesso errado custa a sua campanha - ou a sua oferta.', 'Seu conteúdo merece mais do que uma rotina no improviso.'],
  ['Concorrentes clonam sua estrutura no AdSpy em horas. Bots queimam seu orçamento e distorcem seu pixel. Revisores vasculham seus links. O Traffic Shield cria uma barreira invisível entre o clique no anúncio e a sua página de vendas.', 'Ideias nas notas. Vídeos em pastas. Horários na cabeça. O Hydra Scale reúne as partes do seu trabalho para você enxergar a semana, preparar o que vem depois e continuar criando.'],
  ['Uma URL. Dois destinos.', 'Uma ideia. Um lugar para acontecer.'],
  ['Exiba a página segura ou a oferta real via Espelhamento (sem mudar a URL) ou Redirect rápido. Subdomínio próprio, SSL automático e fbclid/UTMs 100% preservados.', 'Tire a pauta da cabeça e leve para a semana. Organize ideias, reúna seus arquivos na biblioteca e veja o que está pronto para virar publicação.'],
  ['MIRROR / REDIRECT', 'PAUTA / SEMANA'],
  ['Regras cirúrgicas por campanha.', 'Seu acervo pronto para ganhar o feed.'],
  ['Combine filtros de revisores, spy tools, país, dispositivo, VPN e proxy residencial. Adapte a blindagem para cada fonte de tráfego sem travar a passagem do comprador real.', 'Prepare Reels, fotos e carrosséis, um por vez ou em lote. Revise a legenda e os arquivos de cada post, escolha a conta e defina quando publicar.'],
  ['IP / GEO / DEVICE', 'REVISAR / AGENDAR'],
  ['Auditoria de cada clique em tempo real.', 'Publicou. Agora veja o que aconteceu.'],
  ['Saiba exatamente quem tentou entrar, qual filtro atuou e para onde o acesso foi enviado. Otimize suas regras com dados reais da operação, não no escuro.', 'Acompanhe publicações, visualizações e interações no painel. Use os dados disponíveis de cada conta para entender o que funcionou e planejar o próximo conteúdo.'],
  ['TRAFFIC LOG', 'FEED / RESULTADOS'],
  ['A fronteira', 'Sua operação'],
  ['A decisão', 'Como funciona'],
  ['Do apontamento DNS ao primeiro clique filtrado em 5 minutos.', 'Do seu acervo ao próximo post. Em três passos.'],
  ['Configure a regra uma vez ou peça para o nosso time subir com você. A decisão acontece em milissegundos antes da página carregar.', 'Conecte suas contas, traga seu conteúdo e monte sua rotina. Você acompanha cada etapa pelo painel.'],
  ['Conecte seu domínio (DNS ou snippet)', 'Conecte as contas que você gerencia'],
  ['Defina os filtros e a página segura', 'Envie seus arquivos e prepare os posts'],
  ['Suba a campanha e monitore o log ao vivo', 'Publique ou agende. Acompanhe o resultado'],
  ['Traffic Shield / Demonstração visual', 'Hydra Scale / Experimente o fluxo'],
  ['Proteção ativa', 'Tudo conectado'],
  ['go.suamarca.com / campanha', 'Seu workspace / Conteúdo'],
  ['HTTPS', 'PRÉVIA'],
  ['Escolha um acesso para testar', 'Explore as etapas da sua operação'],
  ['Pessoa real', 'Organizar'],
  ['Bot', 'Publicar'],
  ['VPN', 'Acompanhar'],
  ['Destino do acesso', 'Seu próximo passo'],
  ['Página de oferta', 'Da ideia para a semana'],
  ['Acesso permitido', 'Pauta organizada'],
  ['Pessoa no Brasil, usando celular. Acesso dentro das regras da campanha.', 'Reúna suas ideias na pauta e organize os conteúdos no calendário. Sua próxima publicação começa aqui.'],
  ['Simulação interativa · Dados ilustrativos', 'Prévia interativa · Nenhuma publicação real é feita aqui'],
  ['Filtros / Traffic Shield', 'Ferramentas / Hydra Scale'],
  ['Seis camadas de bloqueio antes da página carregar.', 'Tudo o que move sua criação. No mesmo lugar.'],
  ['Combine filtros independentes por campanha. Qualquer acesso fora do padrão da sua regra vê apenas a página segura - sem desconfiança e com o motivo gravado no log.', 'Do arquivo que acabou de chegar à conversa depois do post. Um espaço para organizar, publicar e cuidar da relação com seu público.'],
  ['Revisores das plataformas', 'Biblioteca e importação'],
  ['Barreira atualizada contra IPs, ASNs e padrões de verificação do Meta Ads, Google Ads e TikTok Ads.', 'Reúna seus vídeos, encontre os arquivos que precisa e importe conteúdos de um perfil para preparar as próximas publicações.'],
  ['Bots, crawlers e spy tools', 'Publicações em lote'],
  ['Neutralize robôs, scrapers e ferramentas de espionagem (como AdSpy, BigSpy e PiPiADS) antes que copiem sua estrutura.', 'Vários conteúdos, uma sequência de trabalho. Ajuste legendas, capas e horários por arquivo antes de publicar ou agendar.'],
  ['VPN, proxy e data center', 'Stories com link'],
  ['Bloqueie VPNs, proxies residenciais e ASNs de provedores em nuvem usados por ferramentas de espionagem e moderadores.', 'Monte seu Story no editor, escolha a mídia e prepare a chamada e o link. A extensão acompanha a etapa de publicação no Instagram.'],
  ['Geolocalização precisa', 'Conversas e comentários'],
  ['Libere apenas os países (ou regiões) que compram de você. Qualquer clique de fora bate na página segura.', 'Veja mensagens, acompanhe comentários e responda pelo painel, conforme as permissões disponíveis na conta conectada.'],
  ['Filtro de dispositivo e SO', 'Sua página. Sua identidade.'],
  ['Trave sua oferta apenas para celular (Android/iOS) e mande acessos de desktop - onde moram espiões e analistas - para fora.', 'Crie sua Hydra Priv com foto, galeria, ofertas e botões. Personalize as cores e os links e publique uma página com a sua cara.'],
  ['Sua blocklist global', 'Clientes e rastreamento'],
  ['Identificou um IP suspeito ou faixa CIDR específica? Bloqueie com um clique em todas as campanhas da sua conta.', 'Organize os contatos da sua operação e acompanhe os dados de rastreamento disponíveis nos links e nas páginas do seu perfil.'],
  ['Coloque sua operação em uma infraestrutura fechada.', 'Sua criação merece espaço. Sua rotina, também.'],
  ['Não abrimos nossa estrutura no automático para curiosos. Crie sua conta, fale com nosso time no WhatsApp e nós configuramos o Traffic Shield com você no plano ideal para o seu volume.', 'Para quem cria, gerencia perfis ou cuida de várias contas. Traga seus conteúdos, organize sua semana e encontre um jeito mais claro de acompanhar o trabalho. Seu próximo capítulo começa aqui.'],
  ['Sem cartão no cadastro. Setup acompanhado pelo nosso time no WhatsApp.', 'Comece pelo seu próximo conteúdo. O espaço é seu.'],
  ['Todos os planos incluem', 'Da primeira ideia ao dia a dia'],
  ['Onboarding e configuração assistida pelo nosso time', 'Pauta de ideias e calendário da semana'],
  ['Espelhamento (Mirror) ou Redirecionamento rápido', 'Biblioteca de vídeos e importação de perfil'],
  ['Domínio próprio com SSL automático e UTMs/fbclid preservados', 'Contas de Instagram, TikTok e YouTube no painel'],
  ['Bloqueio de revisores, spy tools, bots, VPN, proxy residencial e data center', 'Publicação individual ou em lote, agora ou agendada'],
  ['Regras independentes de país e dispositivo por campanha', 'Editor de Stories com link e extensão de apoio'],
  ['Log em tempo real com o destino e o motivo de cada decisão', 'Conversas, comentários e resultados das contas'],
  ['Integração via DNS, PHP ou JavaScript + Suporte no WhatsApp', 'Hydra Priv, clientes e rastreamento para sua operação'],
  ['FAQ / Traffic Shield', 'ANTES DE COMEÇAR / HYDRA SCALE'],
  ['Perguntas diretas antes de subir sua campanha.', 'Vamos deixar tudo claro.'],
  ['Preciso saber programar para configurar?', 'O que posso fazer no Hydra Scale?'],
  ['Não. Você pode conectar seu subdomínio com um único apontamento DNS ou usar nossos snippets prontos em PHP e JavaScript. Além disso, nosso time acompanha você na primeira configuração para garantir que nenhum parâmetro ou filtro fique errado.', 'Você pode organizar ideias e arquivos, preparar publicações individuais ou em lote, agendar conteúdos, montar Stories com link e acompanhar conversas e resultados. No modo de operação correspondente, também encontra Hydra Priv, clientes e rastreamento.'],
  ['Por que o acesso é liberado pelo time e quanto custa?', 'Posso gerenciar várias contas e redes?'],
  ['Mantemos o acesso controlado para proteger a reputação da nossa infraestrutura e evitar abusos que prejudicam quem escala a sério. Nossos planos são dimensionados conforme o seu volume de requisições mensais, começando em faixas acessíveis para quem está validando até operações de múltiplos dígitos. Chame no botão de especialista para ver a tabela na hora.', 'Sim. O painel permite alternar entre contas conectadas e preparar conteúdos para Instagram, TikTok e YouTube. Cada rede precisa ser autorizada e tem seus próprios formatos, limites e permissões.'],
  ['O wecloaked bloqueia ferramentas de espionagem e concorrentes?', 'Como funciona a publicação em lote?'],
  ['Sim. Combinando nossos filtros de bots/crawlers, bloqueio de ASNs de data center, VPNs, proxies residenciais e trava de dispositivos (ex: liberar oferta apenas no mobile), ferramentas de espionagem e concorrentes tentando abrir seu link verão apenas a sua página segura.', 'Você seleciona os arquivos, revisa a mídia e a legenda de cada publicação e define a conta e o horário. O painel mostra o resultado de cada envio para você acompanhar o que foi publicado e o que precisa de atenção.'],
  ['Meus parâmetros de rastreamento (UTMs, fbclid, gclid) continuam funcionando?', 'Os Stories com link também são preparados aqui?'],
  ['100%. Toda a filtragem preserva os parâmetros originais da URL do anúncio até a sua página de oferta, garantindo que o seu pixel e o seu tracker marquem cada conversão sem perda de atribuição.', 'Sim. O editor reúne mídia, chamada e link para montar o Story. A publicação com link usa o fluxo assistido pela extensão do Instagram; o painel orienta essa etapa.'],
  ['Qual o papel do wecloaked na aprovação de anúncios?', 'Consigo criar uma página para o meu perfil?'],
  ['A aprovação final de qualquer anúncio depende exclusivamente das políticas de cada plataforma e dos criativos utilizados. O papel do wecloaked é fornecer filtragem técnica de alta precisão para garantir que apenas o público dentro das regras que você definiu (país, dispositivo, conexão limpa) visualize a sua página de destino, enquanto acessos automatizados e fora de perfil são direcionados para a sua página segura.', 'A Hydra Priv permite personalizar apresentação, imagens, cores, ofertas e botões, revisar a página e publicá-la em um endereço próprio dentro do Estúdio. Links de pagamento precisam ser configurados; confirmação de cobrança depende do provedor utilizado.'],
  ['Em quanto tempo minha campanha fica protegida?', 'Para quem o Hydra Scale foi pensado?'],
  ['A liberação pelo nosso time no WhatsApp é imediata em horário comercial e o apontamento leva menos de 5 minutos. Você testa na prática com a sua operação e pode alterar ou cancelar sua assinatura quando quiser, sem fidelidade ou burocracia.', 'Para criadores, modelos, profissionais de conteúdo e equipes que gerenciam perfis. Você reúne as partes da sua rotina em um só painel e usa as ferramentas que fazem sentido para a sua operação.'],
  ['Blindagem e controle sobre cada clique.', 'Seu conteúdo. Seu público. Sua operação conectada.'],
  ['Traffic Shield', 'Hydra Scale'],
]);
// Longest first: frases inteiras antes de palavras curtas.
for (const [before, after] of [...copy].sort((a, b) => b[0].length - a[0].length)) html = html.replaceAll(before, after);
html = html.replaceAll('./assets/img/img-003.webp', '/landing/img/escultura.webp')
  .replaceAll('./assets/img/img-004.svg', '/img/estudio-192.png?v=raposa-2')
  .replaceAll('<span>®</span>', '')
  .replaceAll('>wecloaked', '>Hydra Scale').replaceAll('aria-label="wecloaked"', 'aria-label="Hydra Scale"')
  .replaceAll('© 2026 wecloaked.', '© 2026 Hydra Scale.')
  .replaceAll('href="#filtros"', 'href="#ferramentas"').replaceAll('id="filtros"', 'id="ferramentas"')
  .replaceAll('href="#planos"', 'href="#para-criadores"').replaceAll('id="planos"', 'id="para-criadores"')
  .replace(/>Filtros</g, '>A plataforma<').replace(/>Planos</g, '>Para criadores<')
  .replace(/<b class="svelte-qkgp11">Meta<\/b>/, '<b class="svelte-qkgp11">Instagram</b>')
  .replace(/<b class="svelte-qkgp11">Google<\/b>/, '<b class="svelte-qkgp11">YouTube</b>')
  .replace(/<div class="locale svelte-1jzi6qz">[\s\S]*?<\/div>/, '')
  .replace(/href="https:\/\/wecloaked\.com\/signup"/g, 'href="/painel?cadastro=1"')
  .replace(/href="https:\/\/wecloaked\.com\/login"/g, 'href="/painel"')
  .replace(/href="https:\/\/wa\.me\/[^\"]+" target="_blank" rel="noopener"/g, 'href="#como-funciona"')
  .replace(/href="https:\/\/wecloaked\.com\/support"/g, 'href="/painel"')
  .replace(/<a href="https:\/\/wecloaked\.com\/privacy"[^>]*>Privacidade<\/a>/, '<a href="#recursos" class="svelte-1py0bvb">A plataforma</a>')
  .replace(/<a href="https:\/\/wecloaked\.com\/terms"[^>]*>Termos de uso<\/a>/, '<a href="#como-funciona" class="svelte-1py0bvb">Como funciona</a>')
  .replace(/<a href="https:\/\/wecloaked\.com\/cookies"[^>]*>Cookies<\/a>/, '<a href="#faq" class="svelte-1py0bvb">Dúvidas</a>')
  .replace(/>Suporte</g, '>Entrar<');

// A prévia mantém a composição e os estados clicáveis do componente original.
html = html.replace('<div class="visitor-picker', '<div class="visitor-picker')
  .replace(/<span class="demo-brand svelte-1pg3bj6">[\s\S]*?<\/span>/, '<span class="demo-brand svelte-1pg3bj6"><img src="/img/estudio-192.png?v=raposa-2" width="24" height="24" alt=""> Hydra Scale</span>');
// Logo do produto no centro e no fechamento, sem trocar a escultura da referência.
html = html.replace(/<div class="shield-node svelte-1pg3bj6">[\s\S]*?<\/div>/, '<div class="shield-node svelte-1pg3bj6"><img src="/img/estudio-192.png?v=raposa-2" width="60" height="60" alt=""></div>')
  .replace(/<div class="trial-art svelte-lflura" aria-hidden="true">[\s\S]*?<\/div>/, '<div class="trial-art svelte-lflura" aria-hidden="true"><img src="/img/estudio-512.png?v=raposa-2" width="230" height="230" alt=""></div>');

const title = 'Hydra Scale — Você cria. Hydra Scale cuida.';
const description = 'Organize ideias, prepare publicações em lote, monte Stories com link e acompanhe conversas e resultados. Seu conteúdo, suas contas e sua operação em um só lugar.';
html = aplicarIphones(personalizarLanding(html));
fs.writeFileSync(path.join(output, 'conheca.html'), `<!doctype html>
<html lang="pt-BR" class="dark"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<script src="/js/entrada-estudio.js"></script>
<title>${title}</title><meta name="description" content="${description}">
<meta name="theme-color" content="#080f20">
<meta property="og:type" content="website"><meta property="og:site_name" content="Hydra Scale"><meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${title}"><meta property="og:description" content="${description}">
<meta name="twitter:card" content="summary_large_image"><meta property="og:image" content="/img/estudio-512.png?v=raposa-2">
<link rel="icon" type="image/png" href="/img/estudio-192.png?v=raposa-2">
<link rel="preload" as="image" href="/landing/img/escultura.webp" fetchpriority="high">
<link rel="preload" as="font" type="font/woff2" href="/landing/fonts/font-003.woff2" crossorigin>
<link rel="stylesheet" href="/landing/reference.css"><link rel="stylesheet" href="/landing/estudio.css?v=2"><link rel="stylesheet" href="/landing/solucoes.css?v=2"><link rel="stylesheet" href="/landing/polimento.css?v=1">
<script type="module" src="/landing/estudio.mjs?v=2"></script><script type="module" src="/landing/solucoes.mjs?v=2"></script><script type="module" src="/landing/polimento.mjs?v=1"></script>
<link rel="stylesheet" href="/landing/vendor/iphone-frame.css"><link rel="stylesheet" href="/landing/iphone.css?v=1"><script type="module" src="/landing/iphone.mjs?v=1"></script>
</head><body>${html.trim()}</body></html>\n`);
console.log('Landing criada: public/conheca.html. Estilos e animações da referência preservados.');
criarPaginas(output, html);

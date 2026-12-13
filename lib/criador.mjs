// Criador guiado: guarda a receita de cadastro (proxy, perfil, story) e monta o
// plano de um lote — cada conta nasce com a proxy reservada, o perfil escolhido e
// o story já preparado. Não cria conta aqui: a extensão executa; isto é o contrato.
import { proxyUrl } from './proxy-parse.mjs';
const CHAVE = 'criador-receita';
const MAX_LOTE = 50;
const MAX_POR_EMAIL = 5; // mesmo limite da extensão (EstudioCadastro.validar)
const MIN_SENHA = 8;

const falha = (mensagem, status = 400) => Object.assign(Error(mensagem), {status});
const texto = (valor, limite) => String(valor ?? '').trim().slice(0, limite);
const booleano = (valor, padrao) => (valor === undefined ? padrao : valor === true);
const corDe = (valor, padrao) => (/^#[0-9a-f]{6}$/i.test(String(valor || '')) ? String(valor).toLowerCase() : padrao);
const numeroEntre = (valor, padrao, min, max) => {
  const n = Number(valor);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : padrao;
};
const USUARIO_MENCAO = /^[a-z0-9._]{1,30}$/;

const DISPOSITIVOS = ['ios', 'macbook', 'android'];
const PROVEDORES_LOTE = ['gmail', 'sms', 'smsbear'];
// Mesmo kit de public/js/criador.mjs (STICKERS). O teste do criador confere que
// todo id da tela é aceito aqui; qualquer outro mantém a figurinha anterior.
const STICKERS = [
  '',
  'sticker_1', 'sticker_2', 'sticker_3', 'sticker_4', 'sticker_5',
  'sticker_6', 'sticker_7', 'sticker_8', 'sticker_9', 'sticker_10',
  'sticker_en_1', 'sticker_en_2', 'sticker_en_3', 'sticker_en_4', 'sticker_en_5', 'sticker_en_6',
  'sticker_custom',
];

const PADRAO = {
  // dispositivo = perfil de aparelho usado no hash de cada conta; limparMetadados
  // é sempre ligado: nenhum arquivo entra no Instagram carregando EXIF/atoms.
  proxy: {modo: 'pool', proxyId: '', dispositivo: 'android', limparMetadados: true},
  perfil: {
    nome: 'Lucas Martins',
    profissional: true,
    tipo: 'creator',
    categoria: 'Blog pessoal',
    bio: '{🚀 Empreendedor digital|🎯 Criador de conteúdo|💼 Estrategista digital}\n{Acompanhe os bastidores|Novidades todos os dias}',
    link: '',
    foto: '',
    avatares: [],
    // Quando ligado, cada conta do lote recebe a próxima foto do acervo.
    alternar: false,
  },
  story: {
    usar: true,
    link: '',
    texto: 'Ver mais',
    destaque: true,
    titulo: 'VIP',
    // Cloaker do link ligado por padrão: o Story aponta para o redirecionador da
    // Hydra Priv, então o destino não aparece para quem inspeciona o link.
    cloaker: true,
    repetir: false,
    repetirHoras: 24,
    // Minutos de aquecimento entre o cadastro e o Story (0 = publica na hora).
    // Conta recém-criada publicando cedo demais é o principal gatilho de suspensão.
    espera: 20,
    // Sticker de link nativo: 'auto' usa o desenho na conta nova e o nativo só em
    // conta já aquecida; 'sempre' força o nativo; 'nunca' fica só com o desenho.
    linkNativo: 'auto',
    foto: '',
    fotos: [],
    // Tipo da figurinha: pílula branca, escura, contorno ou bloco colorido.
    tipo: 'pilula',
    // Figurinha PNG pronta (mesmo kit do Post Easy); vazio usa a pílula de texto.
    sticker: '',
    // Figurinha por foto do acervo ({sticker, texto}); vazio herda a geral.
    figurinhas: [],
    // Figurinha do link: o Companion desenha a pílula com estes valores.
    figurinha: {cor: '#ffffff', corTexto: '#111827', escala: 100, x: 50, y: 70, livre: false},
    mencao: '',
    alternar: false,
  },
  // Rotina que roda depois do cadastro, na mesma sessão do Companion.
  rotina: {
    preset: 'criar',
    navegar: false,
    curtir: false,
    salvarPosts: false,
    seguir: false,
    dm: false,
    dmTexto: 'Olá! Esta é uma mensagem de teste para minha própria conta.',
    perfisSeguir: '',
    destino: 'feed',
    regiao: 'global',
    limiteCurtidas: 3,
    limiteSalvos: 3,
    // Convite de testador do app: aceite automático na sessão da conta e, com o
    // link da API oficial, a autorização da conexão no mesmo passe.
    testador: true,
    oauthInstagram: '',
  },
  lote: {intervalo: 5, minutos: 5, provedor: 'gmail', quantidade: 0, paralelo: 1, sufixo: 'numeros', campanha: '', campanhaNome: ''},
  // Espelho do que está no IndexedDB do navegador: a receita só guarda nomes e
  // contagens, porque as mídias passam do limite de corpo da API.
  midia: {zip: '', perfis: 0, avatares: 0, stories: 0, videos: 0},
};

const TIPOS_FIGURINHA = ['pilula', 'escura', 'contorno', 'bloco'];
const PRESETS_ROTINA = ['criar', 'leve', 'ativa', 'personalizada'];

// Fotos são links públicos de imagem; o servidor busca o arquivo e a tela entrega
// para a extensão já em JPEG (é o formato que o Companion aceita).
const LIMITE_FOTOS = 60;
const fotoOk = (valor) => {
  try {
    const u = new URL(valor);
    return u.protocol === 'https:' && !u.username && !u.password && /\.(jpg|jpeg|png|webp)$/i.test(u.pathname);
  } catch {
    return false;
  }
};
const listaFotos = (valor, campo) => {
  if (!Array.isArray(valor)) throw falha(`A lista de ${campo} precisa ser uma lista de links.`);
  const limpa = [...new Set(valor.map((v) => String(v ?? '').trim()).filter(Boolean))];
  if (limpa.length > LIMITE_FOTOS) throw falha(`Escolha até ${LIMITE_FOTOS} fotos em ${campo}.`);
  const ruim = limpa.find((v) => !fotoOk(v));
  if (ruim) throw falha(`Link de foto inválido em ${campo}: use https://…jpg, .jpeg, .png ou .webp.`);
  return limpa;
};
const fotoEscolhida = (valor, campo, lista) => {
  const link = texto(valor, 500);
  if (!link) return '';
  if (!fotoOk(link)) throw falha(`A foto escolhida em ${campo} precisa ser um link https:// de imagem.`);
  if (lista && lista.length && !lista.includes(link)) throw falha(`A foto escolhida em ${campo} não está na lista.`);
  return link;
};

// Figurinha por foto: só o que importa para a imagem que vai ao ar (PNG + texto).
const listaFigurinhas = (valor) => {
  if (!Array.isArray(valor)) throw falha('As figurinhas por foto precisam ser uma lista.');
  if (valor.length > LIMITE_FOTOS) throw falha(`Escolha até ${LIMITE_FOTOS} figurinhas por foto.`);
  return valor.map((item) => {
    const i = item && typeof item === 'object' ? item : {};
    return {
      sticker: STICKERS.includes(i.sticker) ? i.sticker : '',
      texto: texto(i.texto, 30),
    };
  });
};

const LINK_OK = (valor) => {
  try {
    const u = new URL(valor);
    return u.protocol === 'https:' && !u.username && !u.password;
  } catch {
    return false;
  }
};

// Mesmos provedores que a extensão aceita no cadastro.
const PROVEDORES = [
  [/^[a-z0-9.+_-]+@(?:gmail|googlemail)\.com$/, 'gmail'],
  [/^[a-z0-9.+_-]+@(?:(?:outlook|hotmail)\.com(?:\.br)?|live\.com|msn\.com)$/, 'outlook'],
  [/^[a-z0-9.+_-]+@(?:mail|email|yandex|icloud)\.com$/, 'hydra'],
];
const provedorDe = (email) => (PROVEDORES.find(([re]) => re.test(email)) || [])[1] || null;
const canonico = (email, provedor) => {
  const [local, dominio] = email.split('@');
  const semMais = local.split('+')[0];
  return provedor === 'gmail' ? semMais.replaceAll('.', '') : `${provedor}:${semMais}@${dominio}`;
};

const USUARIO = /^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/;
const limparUsuario = (valor) => String(valor ?? '').trim().replace(/^@/, '').toLowerCase();
const usuarioValido = (nome) => USUARIO.test(nome) && !nome.includes('..') && !nome.startsWith('.') && !nome.endsWith('.');

// Final do @ gerado, em sequência: números com dois dígitos (valdirsamucyck01,
// valdirsamucyck02) ou uma letra (valdirsamucycka, valdirsamucyckb).
const finalDoUsuario = (estilo, ordem) => {
  const n = Math.max(1, Number(ordem) || 1);
  if (estilo === 'letras') {
    let texto = '', k = n;
    while (k > 0) {
      k -= 1;
      texto = String.fromCharCode(97 + (k % 26)) + texto;
      k = Math.floor(k / 26);
    }
    return texto;
  }
  return String(n).padStart(2, '0');
};

// Base do @ tirada do e-mail (ou do nome, no painel): só letras, números, ponto e _.
function raizDoEmail(email) {
  const base = String(email.split('@')[0] || '')
    .split('+')[0]
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 24);
  return base.length >= 3 ? base : (base + 'conta').slice(0, 8);
}

// @ mais o final escolhido, começando na posição pedida (a posição do lote).
function usuarioComFinal(email, usados, estilo = 'numeros', ordem = 1) {
  const raiz = raizDoEmail(email);
  for (let i = 0; i < 120; i += 1) {
    const candidato = `${raiz}${finalDoUsuario(estilo, Number(ordem || 1) + i)}`;
    if (usuarioValido(candidato) && !usados.has(candidato)) return candidato;
  }
  throw falha(`Não consegui gerar um @ livre para ${email}. Informe o @ na lista.`);
}

// @ limpo, sem final: só vale quando a base não está com outra conta do lote.
function usuarioLivre(email, usados) {
  const raiz = raizDoEmail(email);
  if (usuarioValido(raiz) && !usados.has(raiz)) return raiz;
  return '';
}

// Lista do lote: valida e-mail, conta por e-mail, @ informado ou gerado.
// Linha pode ser um número comprado no SMS Bear (55 + DDD + número) no lugar do e-mail.
const NUMERO_SMS = /^55\d{10,11}$/;
const numeroDe = (valor) => {
  const digitos = String(valor ?? '').replace(/\D/g, '');
  return NUMERO_SMS.test(digitos) ? digitos : '';
};

function contasDoLote(entrada, sufixo = 'numeros') {
  if (!Array.isArray(entrada) || !entrada.length) throw falha('Informe ao menos um e-mail ou número para montar o lote.');
  if (entrada.length > MAX_LOTE) throw falha(`O lote aceita de 1 a ${MAX_LOTE} contas.`);
  const porEmail = new Map();
  const usados = new Set();
  // Quantas contas do lote compartilham a mesma base de @ (mesmo nome/e-mail).
  // Só nesse caso o final entra, e entra em todas: ana01 e ana02, nunca ana e ana01.
  const bases = new Map();
  for (const item of entrada) {
    const email = texto(item?.email, 254).toLowerCase();
    if (!email || numeroDe(email) || limparUsuario(item?.username)) continue;
    const base = raizDoEmail(email);
    bases.set(base, (bases.get(base) || 0) + 1);
  }
  const posicoes = new Map();
  return entrada.map((item, i) => {
    const email = texto(item?.email, 254).toLowerCase();
    const numero = numeroDe(email);
    if (numero) {
      const pedido = limparUsuario(item?.username);
      if (!pedido) throw falha(`Linha ${i + 1}: informe o @ da conta do número ${numero}.`);
      if (!usuarioValido(pedido)) throw falha(`Linha ${i + 1}: confira o @ (3 a 30 letras, números, ponto ou _).`);
      if (usados.has(pedido)) throw falha(`Linha ${i + 1}: o @${pedido} já está em outra conta do lote.`);
      if (porEmail.has('sms:' + numero)) throw falha(`Linha ${i + 1}: o número ${numero} já está em outra conta do lote.`);
      porEmail.set('sms:' + numero, 1);
      usados.add(pedido);
      return { email: numero, numero, username: pedido, provedor: 'sms', pulaLogin: true, sms: true };
    }
    const provedor = provedorDe(email);
    if (!provedor) throw falha(`Linha ${i + 1}: use um e-mail Gmail, Outlook/Hotmail, Live, MSN, mail.com, email.com, Yandex ou iCloud, ou um número comprado no SMS Bear.`);
    const chave = canonico(email, provedor);
    const total = (porEmail.get(chave) || 0) + 1;
    if (total > MAX_POR_EMAIL) throw falha(`Linha ${i + 1}: cada e-mail permite até ${MAX_POR_EMAIL} cadastros.`);
    porEmail.set(chave, total);

    const pedido = limparUsuario(item?.username);
    if (pedido && !usuarioValido(pedido)) throw falha(`Linha ${i + 1}: confira o @ (3 a 30 letras, números, ponto ou _).`);
    if (pedido && usados.has(pedido)) throw falha(`Linha ${i + 1}: o @${pedido} já está em outra conta do lote.`);
    let username = pedido;
    if (!username) {
      const base = raizDoEmail(email);
      if ((bases.get(base) || 0) > 1) {
        const posicao = (posicoes.get(base) || 0) + 1;
        posicoes.set(base, posicao);
        username = usuarioComFinal(email, usados, sufixo, posicao);
      } else {
        username = usuarioLivre(email, usados) || usuarioComFinal(email, usados, sufixo, 1);
      }
    }
    usados.add(username);
    return {email, username, provedor, pulaLogin: item?.pulaLogin === true};
  });
}

function normalizar(entrada = {}, atual = PADRAO) {
  const proxy = entrada.proxy || {};
  const modo = ['pool', 'fixo', 'direto'].includes(proxy.modo) ? proxy.modo : atual.proxy.modo;
  const proxyId = texto(proxy.proxyId ?? atual.proxy.proxyId, 60);
  if (modo === 'fixo' && !proxyId) throw falha('Escolha a proxy fixa do pool ou volte para "automático".');
  const dispositivo = DISPOSITIVOS.includes(proxy.dispositivo) ? proxy.dispositivo : (atual.proxy.dispositivo || 'android');

  const perfil = entrada.perfil || {};
  const story = entrada.story || {};
  const lote = entrada.lote || {};

  const nome = String(perfil.nome ?? atual.perfil.nome ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!nome) throw falha('Informe o nome que vai no cadastro (até 80 caracteres).');

  const bio = String(perfil.bio ?? atual.perfil.bio ?? '').slice(0, 150);
  const linkBio = texto(perfil.link ?? atual.perfil.link, 500);
  if (linkBio && !LINK_OK(linkBio)) throw falha('O link da bio precisa ser um endereço https:// válido.');

  const avatares = perfil.avatares === undefined ? [...(atual.perfil.avatares || [])] : listaFotos(perfil.avatares, 'fotos de perfil');
  const fotoPerfil = fotoEscolhida(perfil.foto ?? atual.perfil.foto, 'fotos de perfil', avatares);
  const alternarPerfil = booleano(perfil.alternar, atual.perfil.alternar);

  const usarStory = booleano(story.usar, atual.story.usar);
  const linkStory = texto(story.link ?? atual.story.link, 500);
  if (usarStory && linkStory && !LINK_OK(linkStory)) throw falha('O link do Story precisa ser https:// e sem usuário/senha na URL.');

  const textoStory = texto(story.texto ?? atual.story.texto, 30) || 'Ver mais';
  const tituloDestaque = texto(story.titulo ?? atual.story.titulo, 16) || 'VIP';
  const fotosStory = story.fotos === undefined ? [...(atual.story.fotos || [])] : listaFotos(story.fotos, 'fotos do story');
  const fotoStory = fotoEscolhida(story.foto ?? atual.story.foto, 'fotos do story', fotosStory);
  const base = atual.story.figurinha || PADRAO.story.figurinha;
  const fig = story.figurinha || {};
  const figurinha = {
    cor: corDe(fig.cor, base.cor),
    corTexto: corDe(fig.corTexto, base.corTexto),
    escala: numeroEntre(fig.escala, base.escala, 70, 160),
    x: numeroEntre(fig.x, base.x, 10, 90),
    y: numeroEntre(fig.y, base.y, 10, 90),
    // Posição livre = arrastada na prévia; o Companion usa x/y exatamente.
    livre: booleano(fig.livre, base.livre === true),
  };
  const cloaker = booleano(story.cloaker, atual.story.cloaker === true);
  const repetir = booleano(story.repetir, atual.story.repetir === true);
  const repetirHoras = numeroEntre(story.repetirHoras, atual.story.repetirHoras || 24, 1, 168);
  const esperaStory = numeroEntre(story.espera, atual.story.espera ?? 20, 0, 60);
  const linkNativo = ['auto', 'sempre', 'nunca'].includes(story.linkNativo)
    ? story.linkNativo
    : (['auto', 'sempre', 'nunca'].includes(atual.story.linkNativo) ? atual.story.linkNativo : 'auto');
  const mencao = String(story.mencao ?? atual.story.mencao ?? '').trim().replace(/^@/, '').toLowerCase().slice(0, 30);
  if (mencao && !USUARIO_MENCAO.test(mencao)) throw falha('A menção do Story deve ser só o @usuário (até 30 letras, números, ponto ou _).');
  const tipoFigurinha = TIPOS_FIGURINHA.includes(story.tipo) ? story.tipo : (atual.story.tipo || PADRAO.story.tipo);
  const sticker = STICKERS.includes(story.sticker) ? story.sticker : (atual.story.sticker || '');
  const figurinhas = story.figurinhas === undefined ? [...(atual.story.figurinhas || [])] : listaFigurinhas(story.figurinhas);
  const alternarStory = booleano(story.alternar, atual.story.alternar);

  // Rotina: quais ações o Companion executa depois de cada cadastro.
  const r = entrada.rotina || {};
  const rBase = atual.rotina || PADRAO.rotina;
  const rotina = {
    preset: PRESETS_ROTINA.includes(r.preset) ? r.preset : (rBase.preset || 'criar'),
    navegar: booleano(r.navegar, rBase.navegar),
    curtir: booleano(r.curtir, rBase.curtir),
    salvarPosts: booleano(r.salvarPosts, rBase.salvarPosts),
    seguir: booleano(r.seguir, rBase.seguir),
    dm: booleano(r.dm, rBase.dm),
    dmTexto: texto(r.dmTexto ?? rBase.dmTexto, 400) || PADRAO.rotina.dmTexto,
    perfisSeguir: [...new Set(String(r.perfisSeguir ?? rBase.perfisSeguir ?? '')
      .split(/[\s,;]+/)
      .map((v) => v.trim().replace(/^@/, '').toLowerCase())
      .filter(Boolean))]
      .slice(0, 20)
      .join('\n'),
    destino: ['feed', 'explorar', 'reels'].includes(r.destino) ? r.destino : (rBase.destino || 'feed'),
    // Região: global ou o ISO de qualquer país (o painel manda a rota de exploração).
    regiao: (() => {
      const valor = String(r.regiao ?? rBase.regiao ?? 'global').trim().toLowerCase();
      return valor === 'global' || /^[a-z]{2}$/.test(valor) ? valor : 'global';
    })(),
    limiteCurtidas: numeroEntre(r.limiteCurtidas, rBase.limiteCurtidas || 3, 1, 5),
    limiteSalvos: numeroEntre(r.limiteSalvos, rBase.limiteSalvos || 3, 1, 5),
    testador: booleano(r.testador, rBase.testador !== false),
    oauthInstagram: /^https:\/\//i.test(String(r.oauthInstagram ?? rBase.oauthInstagram ?? '').trim())
      ? String(r.oauthInstagram ?? rBase.oauthInstagram).trim().slice(0, 600)
      : '',
  };
  if (rotina.seguir && !rotina.perfisSeguir) throw falha('Liste pelo menos um perfil para seguir ou desligue a opção.');
  if (rotina.curtir && !rotina.navegar) rotina.navegar = true;

  const intervalo = Number(lote.intervalo ?? atual.lote.intervalo);
  if (!Number.isInteger(intervalo) || intervalo < 2 || intervalo > 60) throw falha('O intervalo entre contas vai de 2 a 60 segundos.');
  const minutos = Number(lote.minutos ?? atual.lote.minutos);
  if (!Number.isInteger(minutos) || minutos < 1 || minutos > 30) throw falha('A duração da rotina vai de 1 a 30 minutos.');
  const provedor = PROVEDORES_LOTE.includes(lote.provedor) ? lote.provedor : (atual.lote.provedor || 'gmail');
  const quantidade = numeroEntre(lote.quantidade, atual.lote.quantidade || 0, 0, MAX_LOTE);
  // Criações simultâneas: uma fila por janela. O Companion faz uma por vez no mesmo
  // Chrome (a extensão bloqueia a segunda preparação), então 2+ exige anti-detect.
  const paralelo = numeroEntre(lote.paralelo, atual.lote.paralelo || 1, 1, 5);
  // Final do @ gerado quando o lote repete o mesmo nome: números (01, 02…) ou
  // uma letra (a, b…). O @ digitado na lista nunca ganha final.
  const sufixo = ['numeros', 'letras'].includes(lote.sufixo)
    ? lote.sufixo
    : (atual.lote.sufixo === 'letras' ? 'letras' : 'numeros');
  // Campanha da Biblioteca: a conta entra nela assim que conectar na API. O id é o
  // da campanha já enviada; o nome fica guardado só para o resumo na tela.
  const campanha = /^[a-zA-Z0-9_-]{6,64}$/.test(String(lote.campanha ?? atual.lote.campanha ?? '').trim())
    ? String(lote.campanha ?? atual.lote.campanha).trim()
    : '';
  const campanhaNome = campanha ? texto(lote.campanhaNome ?? atual.lote.campanhaNome, 120) : '';

  // Espelho das mídias do navegador. Nada aqui carrega bytes: só o nome do ZIP e
  // as contagens, para a revisão saber o que está selecionado.
  const m = entrada.midia || {};
  const mBase = atual.midia || PADRAO.midia;
  const midia = {
    zip: texto(m.zip ?? mBase.zip, 120),
    perfis: numeroEntre(m.perfis, mBase.perfis || 0, 0, 200),
    avatares: numeroEntre(m.avatares, mBase.avatares || 0, 0, 20),
    stories: numeroEntre(m.stories, mBase.stories || 0, 0, 20),
    videos: numeroEntre(m.videos, mBase.videos || 0, 0, 20),
  };

  return {
    proxy: {modo, proxyId: modo === 'fixo' ? proxyId : '', dispositivo, limparMetadados: true},
    perfil: {
      nome,
      profissional: booleano(perfil.profissional, atual.perfil.profissional),
      tipo: perfil.tipo === 'business' ? 'business' : 'creator',
      categoria: texto(perfil.categoria ?? atual.perfil.categoria, 80) || 'Blog pessoal',
      bio,
      link: linkBio,
      foto: fotoPerfil,
      avatares,
      alternar: alternarPerfil,
    },
    story: {
      usar: usarStory,
      link: linkStory,
      texto: textoStory,
      destaque: booleano(story.destaque, atual.story.destaque),
      titulo: tituloDestaque,
      cloaker,
      repetir,
      repetirHoras,
      espera: esperaStory,
      linkNativo,
      foto: fotoStory,
      fotos: fotosStory,
      tipo: tipoFigurinha,
      sticker,
      figurinhas,
      figurinha,
      mencao,
      alternar: alternarStory,
    },
    rotina,
    lote: {intervalo, minutos, provedor, quantidade, paralelo, sufixo, campanha, campanhaNome},
    midia,
  };
}

export class Criador {
  constructor(workspace, proxies) {
    this.w = workspace;
    this.proxies = proxies;
  }

  async receita(owner) {
    const salvo = await this.w.ler(CHAVE, owner, null);
    if (!salvo || typeof salvo !== 'object') return structuredClone(PADRAO);
    try {
      return normalizar(salvo, PADRAO);
    } catch {
      return structuredClone(PADRAO); // receita antiga inválida não trava a tela
    }
  }

  async salvar(owner, corpo = {}) {
    const atual = await this.receita(owner);
    const nova = normalizar(corpo, atual);
    await this.w.salvar(CHAVE, owner, nova);
    return nova;
  }

  // Plano do lote: uma linha por conta, com a proxy já reservada no pool.
  async planejar(owner, corpo = {}) {
    const receita = await this.receita(owner);
    if (receita.story.usar && !receita.story.link) throw falha('Informe o link do Story antes de planejar o lote.');
    const lista = contasDoLote(corpo.contas ?? corpo.linhas, receita.lote.sufixo);
    const lote = `lote-${Date.now().toString(36)}`;
    const contas = [];
    const avisos = [];
    const reservadas = [];

    try {
      for (const conta of lista) {
        let proxy = null;
        const alvo = {conta: conta.username};
        try {
          if (receita.proxy.modo === 'pool') proxy = await this.proxies.reservar(owner, alvo);
          else if (receita.proxy.modo === 'fixo') proxy = await this.proxies.reservar(owner, {...alvo, proxyId: receita.proxy.proxyId});
        } catch (e) {
          if (receita.proxy.modo === 'fixo') throw falha(`A proxy fixa não aceita mais contas: ${e.message}`, e.status || 409);
          avisos.push(`@${conta.username}: sem proxy livre — ${e.message}`);
        }
        if (proxy) reservadas.push(conta.username);

        contas.push({
          indice: contas.length + 1,
          rotulo: conta.username,
          email: conta.email,
          username: conta.username,
          provedor: conta.provedor,
          pulaLogin: conta.pulaLogin,
          ...(conta.numero ? { numero: conta.numero, sms: true } : {}),
          proxyId: proxy?.id || '',
          proxy: proxy?.endereco || '',
          modoProxy: receita.proxy.modo,
          avatar: receita.perfil.foto || '',
          foto: receita.story.foto || '',
          story: receita.story.usar,
          destaque: receita.story.usar && receita.story.destaque,
        });
      }
    } catch (e) {
      // Devolve as vagas já tomadas: plano que falhou não pode segurar proxy.
      for (const conta of reservadas) await this.proxies.liberar(owner, {conta}).catch(() => {});
      throw e;
    }

    return {
      lote,
      quantidade: contas.length,
      receita,
      contas,
      avisos,
      resumo: {
        comProxy: contas.filter((c) => c.proxyId).length,
        semProxy: contas.filter((c) => !c.proxyId).length,
        comStory: contas.filter((c) => c.story).length,
        comDestaque: contas.filter((c) => c.destaque).length,
      },
    };
  }

  // Devolve as vagas do lote (o @ de cada conta é o rótulo reservado no pool).
  async liberar(owner, corpo = {}) {
    const rotulos = Array.isArray(corpo.contas) ? corpo.contas.map((c) => limparUsuario(typeof c === 'string' ? c : c?.username)).filter(Boolean) : [];
    if (!rotulos.length) throw falha('Informe as contas do lote a liberar.');
    let liberadas = 0;
    for (const conta of rotulos) liberadas += (await this.proxies.liberar(owner, {conta})).liberadas;
    return {liberadas};
  }

  // Endereço completo das proxies que o lote reservou. O auxiliar local abre um
  // Chrome por conta, então precisa da URL com credencial — só dos ids pedidos e
  // só do dono do pool. Quem não é do lote não recebe nada.
  async materialProxies(owner, corpo = {}) {
    const ids = Array.isArray(corpo.ids)
      ? [...new Set(corpo.ids.filter((id) => typeof id === 'string' && /^[a-z0-9-]{6,64}$/i.test(id)))].slice(0, MAX_LOTE)
      : [];
    const urls = {};
    for (const id of ids) {
      const item = await this.proxies.detalhe(owner, id);
      if (item?.proxy) urls[id] = proxyUrl(item.proxy);
    }
    return { urls, quantidade: Object.keys(urls).length };
  }

  // O que a extensão consome: config no formato do Maturador + a story confirmada.
  payload(jobConfig = {}, receita) {
    const story = receita.story.usar
      ? {
          imageDataUrl: '', // preenchido pela tela com o JPEG da foto escolhida
          link: receita.story.link,
          buttonText: receita.story.texto,
          cloaker: receita.story.cloaker === true,
          // Título do destaque: o Companion cria o highlight depois de confirmar o Story.
          highlight: receita.story.destaque ? receita.story.titulo : '',
          style: {
            cor: receita.story.figurinha.cor,
            corTexto: receita.story.figurinha.corTexto,
            scale: receita.story.figurinha.escala,
            x: receita.story.figurinha.x,
            y: receita.story.figurinha.y,
          },
          mention: receita.story.mencao ? {username: receita.story.mencao} : null,
        }
      : null;
    return {
      ...jobConfig,
      modo: 'nova',
      nome: receita.perfil.nome,
      profissional: receita.perfil.profissional,
      tipo: receita.perfil.tipo,
      categoria: receita.perfil.categoria,
      bio: receita.perfil.bio,
      publicarStory: receita.story.usar,
      confirmarStory: receita.story.usar,
      novoDestaque: receita.story.usar && receita.story.destaque,
      tituloDestaque: receita.story.titulo,
      // Repetição do Story: 0 desliga; o Companion usa a mesma composição.
      repetirHoras: receita.story.usar && receita.story.repetir ? receita.story.repetirHoras : 0,
      // Aquecimento entre o cadastro e o Story, em minutos (0 publica na hora).
      esperaStoryMin: receita.story.usar ? Math.min(60, Math.max(0, Math.round(Number(receita.story.espera ?? 20) || 0))) : 0,
      intervalo: receita.lote.intervalo,
      minutos: receita.lote.minutos,
      provedor: receita.lote.provedor,
      dispositivo: receita.proxy.dispositivo,
      limparMetadados: true,
      navegar: receita.rotina.navegar,
      curtir: receita.rotina.curtir,
      salvarPosts: receita.rotina.salvarPosts,
      seguir: receita.rotina.seguir,
      dm: receita.rotina.dm,
      dmTexto: receita.rotina.dmTexto,
      perfisSeguir: receita.rotina.perfisSeguir,
      destino: receita.rotina.destino,
      regiao: receita.rotina.regiao,
      limiteCurtidas: receita.rotina.limiteCurtidas,
      limiteSalvos: receita.rotina.limiteSalvos,
      aceitarTestador: receita.rotina.testador,
      oauthInstagram: receita.rotina.oauthInstagram,
      ...(story ? {story} : {}),
    };
  }
}

export const RECEITA_PADRAO = PADRAO;
export const LIMITES_CRIADOR = {MAX_LOTE, MIN_SENHA, MAX_POR_EMAIL};

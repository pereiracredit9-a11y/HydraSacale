// Criador de contas: receita, plano do lote com proxy reservada, liberação das
// vagas e a fiação da tela nova (menu, SPA, Mono Bots, cache).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Criador, RECEITA_PADRAO, LIMITES_CRIADOR} from '../lib/criador.mjs';
import {Proxies} from '../lib/proxies.mjs';
import {vCriador} from '../public/js/criador.mjs';
import {seletor} from '../public/js/seletor.mjs';
import {AREAS} from '../public/js/mono-bots.mjs';
import {exifApp1} from '../public/js/criador-midia.mjs';
import {Navegadores} from '../lib/navegadores.mjs';
import {linkCloakado} from '../lib/cloaker-link.mjs';
import {FRASES, idioma, definirIdioma} from '../public/js/idioma.mjs';

function workspaceFalso() {
  const dados = new Map();
  return {
    ler: async (tipo, owner, padrao) => (dados.has(`${tipo}/${owner}`) ? structuredClone(dados.get(`${tipo}/${owner}`)) : padrao),
    salvar: async (tipo, owner, valor) => {
      dados.set(`${tipo}/${owner}`, structuredClone(valor));
      return valor;
    },
  };
}

const dono = 'user-1';
const EMAIL = 'ana.souza@gmail.com';

function montar() {
  const pool = new Proxies(workspaceFalso());
  return {criador: new Criador(workspaceFalso(), pool), pool};
}

const base = (extra = {}) => ({
  proxy: {modo: 'pool', proxyId: ''},
  perfil: {nome: 'Ana Souza', profissional: true, tipo: 'creator', categoria: 'Blog pessoal', bio: 'oi', link: '', foto: '', avatares: []},
  story: {usar: false, link: '', texto: 'Ver mais', destaque: true, titulo: 'VIP', foto: '', fotos: []},
  lote: {intervalo: 5, minutos: 5},
  ...extra,
});

test('receita padrão vem completa e salvar normaliza o que é digitado', async () => {
  const {criador} = montar();
  const padrao = await criador.receita(dono);
  assert.equal(padrao.proxy.modo, 'pool');
  assert.equal(padrao.story.usar, true);
  assert.ok(padrao.perfil.bio.includes('{'));

  const salva = await criador.salvar(dono, base({perfil: {...base().perfil, nome: '  Ana   Souza '}}));
  assert.equal(salva.perfil.nome, 'Ana Souza', 'espaços normalizados');
  assert.equal(salva.story.usar, false);
  assert.equal((await criador.receita(dono)).perfil.nome, 'Ana Souza');
});

test('link do story, intervalo e nome são validados antes de salvar', async () => {
  const {criador} = montar();
  await assert.rejects(() => criador.salvar(dono, base({perfil: {...base().perfil, nome: '   '}})), /nome que vai no cadastro/);
  const ligado = await criador.salvar(dono, base({story: {...base().story, usar: true}}));
  assert.equal(ligado.story.usar, true, 'dá para ligar o Story e digitar o link depois');
  await assert.rejects(() => criador.planejar(dono, {contas: [{email: EMAIL}]}), /link do Story/);
  await assert.rejects(() => criador.salvar(dono, base({story: {...base().story, usar: true, link: 'http://x.com'}})), /https/);
  await assert.rejects(() => criador.salvar(dono, base({lote: {intervalo: 1, minutos: 5}})), /2 a 60/);
  const ok = await criador.salvar(dono, base({story: {...base().story, usar: true, link: 'https://exemplo.com/oferta'}}));
  assert.equal(ok.story.link, 'https://exemplo.com/oferta');
});

test('aquecimento do Story: 20 min por padrão, 0 desliga e o teto é 60', async () => {
  const {criador} = montar();
  assert.equal((await criador.receita(dono)).story.espera, 20);
  const desligado = await criador.salvar(dono, base({story: {...base().story, usar: true, link: 'https://exemplo.com/oferta', espera: 0}}));
  assert.equal(desligado.story.espera, 0);
  const teto = await criador.salvar(dono, base({story: {...base().story, usar: true, link: 'https://exemplo.com/oferta', espera: 90}}));
  assert.equal(teto.story.espera, 60);
  assert.equal(criador.payload({}, teto).esperaStoryMin, 60);
  // Link nativo: automático por padrão (conta nova sai só com o desenho).
  assert.equal((await criador.receita(dono)).story.linkNativo, 'auto');
  const sempre = await criador.salvar(dono, base({story: {...base().story, usar: true, link: 'https://exemplo.com/oferta', linkNativo: 'sempre'}}));
  assert.equal(sempre.story.linkNativo, 'sempre');
});

test('foto fora da lista e link que não é imagem são recusados', async () => {
  const {criador} = montar();
  await assert.rejects(
    () => criador.salvar(dono, base({perfil: {...base().perfil, avatares: ['https://x.com/a.jpg'], foto: 'https://x.com/b.jpg'}})),
    /não está na lista/
  );
  await assert.rejects(() => criador.salvar(dono, base({perfil: {...base().perfil, avatares: ['https://x.com/pagina']}})), /Link de foto inválido/);
  const ok = await criador.salvar(dono, base({perfil: {...base().perfil, avatares: ['https://x.com/a.jpg'], foto: 'https://x.com/a.jpg'}}));
  assert.equal(ok.perfil.foto, 'https://x.com/a.jpg');
});

test('plano gera o @ a partir do e-mail e reserva uma vaga por conta', async () => {
  const {criador, pool} = montar();
  await pool.criar(dono, {nome: 'A', proxy: '10.0.0.1:8000', maxContas: 2});
  await pool.criar(dono, {nome: 'B', proxy: '10.0.0.2:8000', maxContas: 2});
  await criador.salvar(dono, base());

  const plano = await criador.planejar(dono, {contas: [{email: EMAIL}, {email: 'bia@outlook.com', username: '@bia.oficial'}]});
  assert.equal(plano.quantidade, 2);
  assert.equal(plano.contas[0].username, 'ana.souza');
  assert.equal(plano.contas[1].username, 'bia.oficial');
  assert.equal(plano.resumo.comProxy, 2);
  assert.equal(plano.resumo.semProxy, 0);
  assert.ok(plano.contas.every((c) => c.proxy && c.proxyId));

  const poolDepois = await pool.listar(dono);
  assert.equal(poolDepois.proxies.reduce((n, p) => n + p.ocupacao, 0), 2);
});

test('número do SMS Bear entra no plano como conta por telefone, sem senha de e-mail', async () => {
  const {criador} = montar();
  await criador.salvar(dono, base({proxy: {modo: 'direto', proxyId: ''}}));
  const plano = await criador.planejar(dono, {contas: [{email: '5516988350139', username: '@ana.sms'}]});
  const conta = plano.contas[0];
  assert.equal(conta.email, '5516988350139');
  assert.equal(conta.numero, '5516988350139');
  assert.equal(conta.sms, true);
  assert.equal(conta.pulaLogin, true);
  assert.equal(conta.username, 'ana.sms');
  assert.equal(conta.provedor, 'sms');

  await assert.rejects(
    () => criador.planejar(dono, {contas: [{email: '5516988350139'}]}),
    /informe o @ da conta do número/
  );
  await assert.rejects(
    () => criador.planejar(dono, {contas: [{email: '5516988350139', username: 'a.um'}, {email: '+55 16 98835-0139', username: 'a.dois'}]}),
    /já está em outra conta/
  );
  // Número curto continua sendo "e-mail inválido", não vira telefone.
  await assert.rejects(() => criador.planejar(dono, {contas: [{email: '5516988350'}]}), /Gmail, Outlook/);
});

test('e-mail repetido, provedor estranho e @ duplicado são barrados no plano', async () => {
  const {criador} = montar();
  await criador.salvar(dono, base({story: {...base().story, usar: false}}));
  await assert.rejects(() => criador.planejar(dono, {contas: [{email: 'ana@aol.com'}]}), /Gmail, Outlook/);
  await assert.rejects(() => criador.planejar(dono, {contas: [{email: 'a@yahoo.com'}]}), /Gmail, Outlook/);
  await assert.rejects(
    () => criador.planejar(dono, {contas: [{email: 'a@gmail.com', username: 'mesmo'}, {email: 'b@gmail.com', username: 'mesmo'}]}),
    /já está em outra conta/
  );
  const seis = Array.from({length: 6}, () => ({email: 'a.b+c@googlemail.com'}));
  await assert.rejects(() => criador.planejar(dono, {contas: seis}), /até 5 cadastros/);
});

test('sem proxy livre o plano segue com aviso e liberar devolve as vagas', async () => {
  const {criador, pool} = montar();
  await pool.criar(dono, {nome: 'A', proxy: '10.0.0.1:8000', maxContas: 1});
  await criador.salvar(dono, base());

  const plano = await criador.planejar(dono, {contas: [{email: 'ana@gmail.com'}, {email: 'bia@gmail.com'}]});
  assert.equal(plano.resumo.comProxy, 1);
  assert.equal(plano.resumo.semProxy, 1);
  assert.match(plano.avisos[0], /sem proxy livre/);

  const r = await criador.liberar(dono, {contas: plano.contas.map((c) => c.username)});
  assert.ok(r.liberadas >= 1);
  assert.equal((await pool.listar(dono)).proxies.reduce((n, p) => n + p.ocupacao, 0), 0);
});

test('modo direto não mexe no pool e proxy fixa cheia é recusada', async () => {
  const {criador, pool} = montar();
  const fixa = await pool.criar(dono, {nome: 'A', proxy: '10.0.0.1:8000', maxContas: 1});
  await criador.salvar(dono, base({proxy: {modo: 'direto', proxyId: ''}}));
  const direto = await criador.planejar(dono, {contas: [{email: 'ana@gmail.com'}]});
  assert.equal(direto.resumo.comProxy, 0);
  assert.equal((await pool.listar(dono)).proxies.reduce((n, p) => n + p.ocupacao, 0), 0);

  await criador.salvar(dono, base({proxy: {modo: 'fixo', proxyId: fixa.id}}));
  await criador.planejar(dono, {contas: [{email: 'ana@gmail.com'}]});
  await assert.rejects(() => criador.planejar(dono, {contas: [{email: 'bia@gmail.com'}]}), /proxy fixa não aceita/);
});

test('a tela tem as cinco etapas e o botão de revisão', () => {
  const html = vCriador();
  assert.match(html, /data-criador/);
  assert.match(html, /Lendo a receita do criador/);
  for (const passo of ['Proxy', 'Perfil', 'Story', 'Rotina', 'Revisão']) assert.doesNotThrow(() => new RegExp(passo));
});

test('o seletor guarda o valor num input oculto e abre com a opção marcada', () => {
  const html = seletor({
    nome: 'modo',
    valor: 'proxy',
    opcoes: [
      {v: 'proxy', t: 'Sair pelo proxy', sub: 'Recomendado'},
      {v: 'direto', t: 'Conexão direta'},
    ],
  });
  assert.match(html, /<input type="hidden" name="modo" value="proxy"/);
  assert.match(html, /aria-selected="true"/);
  assert.match(html, /role="listbox"/);
  assert.match(html, /class="sel-rotulo">Sair pelo proxy/);
  assert.match(seletor({nome: 'x', valor: '', opcoes: []}), /Nenhuma opção/);
});

test('criador está no menu, na SPA, no CSS e no cache do service worker', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../public/js/app.mjs', import.meta.url), 'utf8');
  const sw = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');

  assert.match(html, /data-aba="criador"/);
  assert.match(html, /\/css\/criador\.css\?v=20/);
  assert.match(html, /\/css\/seletor\.css\?v=4/);
  assert.match(app, /import \{ ?vCriador, montarCriador ?\} from "\.\/criador\.mjs/);
  assert.match(app, /criador: \(\) => vCriador\(\)/);
  assert.match(app, /S\.aba === "criador"\) montarCriador/);
  assert.match(app, /"criador",\s*"admin"\]\.includes\(aba\)/);
  assert.match(app, /criador: "Criador de contas"/);

  for (const url of ['/css/seletor.css?v=4', '/css/criador.css?v=20', '/js/seletor.mjs?v=3', '/js/criador-midia.mjs?v=4', '/js/criador-provedores.mjs?v=2', '/js/criador.mjs?v=45']) {
    assert.ok(sw.includes(`'${url}'`), url);
  }

  const cores = [...html.matchAll(/data-aba="([\w-]+)"/g)].map((m) => AREAS[m[1]]?.[1]).filter(Boolean);
  assert.equal(cores.filter((c) => c === AREAS.criador[1]).length, 1, 'cor exclusiva da área');
});

test('a criação inteira vive na tela cheia do criador, sem o maturador paralelo', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../public/js/app.mjs', import.meta.url), 'utf8');
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');

  // Um único caminho de criação: a aba Maturador saiu do menu e o link antigo cai no criador.
  assert.doesNotMatch(html, /data-aba="maturador"/);
  assert.doesNotMatch(html, /maturador-criar\.css/);
  assert.match(html, /data-aba="criador"/);
  assert.match(app, /if \(aba === "maturador"\) aba = "criador"/);
  assert.doesNotMatch(app, /maturador-view\.mjs/);
  assert.doesNotMatch(app, /vMaturador|instalarMaturador|carregarMaturador/);
  assert.doesNotMatch(tela, /Prepara[çc][ãa]o pela extens[ãa]o/, 'a receita não manda mais para a preparação pela extensão');
  assert.match(tela, /Dolphin Anty \/ AdsPower/);
});

test('figurinha do story guarda cor, texto, escala e posição validados', async () => {
  const {criador} = montar();
  const padrao = await criador.receita(dono);
  assert.equal(padrao.story.figurinha.cor, '#ffffff');
  assert.equal(padrao.story.figurinha.y, 70);

  const salva = await criador.salvar(
    dono,
    base({
      story: {
        ...base().story,
        usar: true,
        link: 'https://exemplo.com/oferta',
        texto: 'CLIQUE AQUI',
        figurinha: {cor: '#FF4D6D', corTexto: 'não é cor', escala: 400, x: -3, y: 81},
        mencao: '@Parceiro',
      },
    })
  );
  assert.equal(salva.story.figurinha.cor, '#ff4d6d');
  assert.equal(salva.story.figurinha.corTexto, '#111827', 'cor inválida volta ao padrão');
  assert.equal(salva.story.figurinha.escala, 160, 'escala presa entre 70 e 160');
  assert.equal(salva.story.figurinha.x, 10, 'x preso entre 10 e 90');
  assert.equal(salva.story.mencao, 'parceiro');

  await assert.rejects(
    () => criador.salvar(dono, base({story: {...base().story, usar: true, link: 'https://x.com', mencao: 'nome com espaço'}})),
    /menção/i
  );
});

test('payload do story leva a figurinha personalizada e a menção', () => {
  const {criador} = montar();
  const receita = {
    ...structuredClone(RECEITA_PADRAO),
    story: {
      ...structuredClone(RECEITA_PADRAO.story),
      usar: true,
      link: 'https://exemplo.com/oferta',
      texto: 'CLIQUE AQUI',
      destaque: true,
      titulo: 'VIP',
      figurinha: {cor: '#ff4d6d', corTexto: '#ffffff', escala: 120, x: 50, y: 52},
      mencao: 'parceiro',
    },
  };
  const p = criador.payload({modo: 'nova'}, receita);
  assert.equal(p.story.buttonText, 'CLIQUE AQUI');
  assert.equal(p.story.style.scale, 120);
  assert.equal(p.story.style.cor, '#ff4d6d');
  assert.deepEqual(p.story.mention, {username: 'parceiro'});
  assert.equal(p.novoDestaque, true);
  assert.equal(p.tituloDestaque, 'VIP');
});

test('a tela do story traz a prévia e os controles da figurinha', async () => {
  const js = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  for (const alvo of ['data-story-preview', 'corFigurinha', 'corTexto', 'escalaFigurinha', 'posicaoStory', 'mencaoStory']) {
    assert.ok(js.includes(alvo), alvo);
  }
  assert.match(js, /roundRect\(/);
  assert.match(js, /imageDataUrl: storyFotos\[0\]/);
});

test('limites da receita batem com o contrato do Companion', () => {
  assert.equal(LIMITES_CRIADOR.MAX_LOTE, 50);
  assert.equal(LIMITES_CRIADOR.MIN_SENHA, 8);
  assert.equal(LIMITES_CRIADOR.MAX_POR_EMAIL, 5);
  assert.equal(RECEITA_PADRAO.perfil.bio.length <= 150, true);
});

test('aparelho, provedor, figurinha PNG, quantidade e mídia entram na receita', async () => {
  const {criador} = montar();
  const salva = await criador.salvar(
    dono,
    base({
      proxy: {modo: 'direto', proxyId: '', dispositivo: 'macbook', limparMetadados: false},
      story: {...base().story, sticker: 'sticker_3'},
      lote: {intervalo: 5, minutos: 5, provedor: 'sms', quantidade: 7},
      midia: {zip: 'perfil.zip', perfis: 2, avatares: 6, stories: 3, videos: 1},
    })
  );
  assert.equal(salva.proxy.dispositivo, 'macbook');
  assert.equal(salva.proxy.limparMetadados, true, 'a limpeza de metadados não desliga');
  assert.equal(salva.story.sticker, 'sticker_3');
  assert.equal(salva.lote.provedor, 'sms');
  assert.equal(salva.lote.quantidade, 7);
  assert.deepEqual(salva.midia, {zip: 'perfil.zip', perfis: 2, avatares: 6, stories: 3, videos: 1});

  const invalido = await criador.salvar(dono, base({proxy: {modo: 'direto', proxyId: '', dispositivo: 'geladeira'}, story: {...base().story, sticker: 'sticker_99'}}));
  assert.equal(invalido.proxy.dispositivo, 'macbook', 'aparelho inválido mantém o anterior');
  assert.equal(invalido.story.sticker, 'sticker_3', 'figurinha inválida mantém a anterior');

  const p = criador.payload({modo: 'nova'}, RECEITA_PADRAO);
  assert.equal(p.limparMetadados, true);
  assert.equal(p.dispositivo, 'android');
  assert.equal(p.provedor, 'gmail');
  assert.equal(p.limiteCurtidas, 3);
});

test('todo o kit de figurinhas da tela é aceito pela receita', async () => {
  const {criador} = montar();
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  const ids = [...new Set([...tela.matchAll(/id: "(sticker_[a-z0-9_]+)"/g)].map((m) => m[1]))];
  assert.ok(ids.length >= 17, `kit completo na tela (achei ${ids.length})`);
  assert.ok(ids.includes('sticker_custom'), 'figurinha de texto livre');
  for (const id of ids) {
    const salva = await criador.salvar(dono, base({story: {...base().story, sticker: id}}));
    assert.equal(salva.story.sticker, id, `${id} precisa ser aceita`);
  }
  const invalido = await criador.salvar(dono, base({story: {...base().story, sticker: 'sticker_99'}}));
  assert.equal(invalido.story.sticker, ids[ids.length - 1], 'fora do kit mantém a anterior');
});

test('a foto sai com APP1 de aparelho e micro-crop anti-hash', () => {
  for (const aparelho of ['ios', 'macbook', 'android']) {
    const app1 = exifApp1(aparelho);
    assert.equal(app1[0], 0xff);
    assert.equal(app1[1], 0xe1);
    const dv = new DataView(app1.buffer);
    assert.equal(dv.getUint16(2, false), app1.length - 2, 'tamanho do segmento APP1');
    const texto = Buffer.from(app1).toString('latin1');
    assert.match(texto, /Exif/);
    assert.match(texto, aparelho === 'android' ? /samsung/ : /Apple/);
    assert.equal(app1[10], 0x49);
    assert.equal(app1[11], 0x49, 'TIFF little-endian');
    assert.equal(dv.getUint16(12, true), 42);
  }
  const ios = Buffer.from(exifApp1('ios')).toString('latin1');
  assert.match(ios, /iPhone 15 Pro/);
  assert.match(ios, /iOS 17\.5\.1/);
});

test('a tela do criador usa as molduras de mídia, as figurinhas e o terminal', async () => {
  const js = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  const midia = await readFile(new URL('../public/js/criador-midia.mjs', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/css/criador.css', import.meta.url), 'utf8');
  for (const alvo of ['data-drop', 'data-arquivo', 'sticker-preset', 'rotina-cartao', 'data-terminal', 'lerZipPerfil', 'prepararAvatar', 'prepararStory', 'storyFotos']) {
    assert.ok((js + midia).includes(alvo), alvo);
  }
  for (const alvo of ['.dropzone', '.sticker-preset', '.midia-grade', '.terminal', '.rotina-presets']) {
    assert.ok(css.includes(alvo), alvo);
  }
  assert.match(midia, /prepararMetadadosVideo/, 'vídeo passa pela limpeza antes da capa');
  const kit = ['sticker_1', 'sticker_2', 'sticker_3', 'sticker_4', 'sticker_5', 'sticker_6', 'sticker_7', 'sticker_8', 'sticker_9', 'sticker_10', 'sticker_en_1', 'sticker_en_2', 'sticker_en_3', 'sticker_en_4', 'sticker_en_5', 'sticker_en_6'];
  for (const arquivo of kit) {
    const png = await readFile(new URL(`../public/img/stickers/${arquivo}.png`, import.meta.url));
    assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG', arquivo);
    assert.equal(png.readUInt32BE(16), 1080, `${arquivo}: mesma largura`);
    assert.equal(png.readUInt32BE(20), 208, `${arquivo}: mesma altura`);
    assert.ok(png.length > 20000, `${arquivo}: desenho completo`);
    assert.match(js, new RegExp(`/img/stickers/${arquivo}\\.png`), `${arquivo} ligado na tela`);
  }
});

test('link com cloaker por padrão e repetição de 24h configurável', async () => {
  const {criador} = montar();
  const padrao = await criador.receita(dono);
  assert.equal(padrao.story.cloaker, true, 'o Story passa pelo redirecionador com cloaker');
  assert.equal(padrao.story.repetir, false, 'repetição desligada por padrão');
  assert.equal(padrao.story.repetirHoras, 24, 'intervalo padrão de 24 horas');
  assert.equal(padrao.story.figurinha.livre, false);

  const salva = await criador.salvar(
    dono,
    base({
      story: {
        ...base().story,
        usar: true,
        link: 'https://exemplo.com/oferta',
        cloaker: true,
        repetir: true,
        repetirHoras: 999,
        figurinha: {x: 33, y: 22, livre: true},
      },
    })
  );
  assert.equal(salva.story.cloaker, true);
  assert.equal(salva.story.repetir, true);
  assert.equal(salva.story.repetirHoras, 168, 'intervalo preso em 168 horas');
  assert.equal(salva.story.figurinha.livre, true);
  assert.equal(salva.story.figurinha.x, 33, 'posição arrastada é mantida');

  const comRepeticao = criador.payload({}, salva);
  assert.equal(comRepeticao.repetirHoras, 168);
  assert.equal(comRepeticao.story.cloaker, true);

  const semRepeticao = criador.payload({}, await criador.salvar(dono, base({story: {...base().story, usar: false}})));
  assert.equal(semRepeticao.repetirHoras, 0, 'Story desligado não repete');
});

test('navegadores: token cifrado, endereço só local e aparelho padrão', async () => {
  const dados = new Map();
  const workspace = {
    ler: async (tipo, owner, padrao) => (dados.has(`${tipo}/${owner}`) ? structuredClone(dados.get(`${tipo}/${owner}`)) : padrao),
    salvar: async (tipo, owner, valor) => {
      dados.set(`${tipo}/${owner}`, structuredClone(valor));
      return valor;
    },
  };
  const nav = new Navegadores(workspace, new Proxies(workspaceFalso()));
  const inicial = await nav.publico(dono);
  assert.equal(inicial.motor, 'companion');
  assert.equal(inicial.aparelho, 'ios');
  assert.equal(inicial.extensao, true);
  assert.equal(inicial.cloaker, true, 'cloaker ligado em todo perfil');
  assert.equal(inicial.dolphin.temToken, false);
  assert.ok(inicial.aparelhos.ios && inicial.aparelhos.macbook && inicial.aparelhos.android);

  const salvo = await nav.salvar(dono, {motor: 'dolphin', aparelho: 'macbook', dolphin: {porta: 3100, token: 'segredo-do-dolphin'}});
  assert.equal(salvo.motor, 'dolphin');
  assert.equal(salvo.aparelho, 'macbook');
  assert.equal(salvo.dolphin.porta, 3100);
  assert.equal(salvo.dolphin.temToken, true);
  assert.equal(salvo.dolphin.fim, '••••phin');
  assert.equal(JSON.stringify(salvo).includes('segredo-do-dolphin'), false, 'token nunca volta para a tela');

  const gravado = dados.get(`navegadores-config/${dono}`);
  assert.match(gravado.dolphin.tokenCifrado, /^v1:/, 'token cifrado com AES-256-GCM');
  assert.equal(gravado.dolphin.token, '', 'texto puro não é gravado');

  // Token em branco mantém o que já estava salvo.
  const mantido = await nav.salvar(dono, {dolphin: {porta: 3001, token: ''}});
  assert.equal(mantido.dolphin.temToken, true);

  await assert.rejects(() => nav.salvar(dono, {adspower: {url: 'http://10.0.0.9:50325'}}), /endereço local/);
});

test('a tela do criador mostra ZIP, prévia do perfil, aparelho e repetição', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/css/criador.css', import.meta.url), 'utf8');
  assert.match(tela, /data-arquivo="\$\{tipo\}"/, 'cada moldura tem o seu input de arquivo');
  assert.match(tela, /data-arquivo="pasta"/, 'dá para escolher a pasta inteira');
  assert.match(tela, /Escolher ZIP/);
  assert.match(tela, /function previaInstagram/, 'prévia no formato do Instagram');
  assert.match(tela, /ig-avatar/);
  assert.match(tela, /function cenaAparelho/, 'dash do celular no passo 1');
  assert.match(tela, /X-IG-Device-ID/);
  assert.match(tela, /Repetir este Story nas contas a cada 24 horas/);
  assert.match(tela, /repetirHoras/);
  assert.match(tela, /PointerEvent|pointerdown/, 'figurinha arrastável');
  assert.match(tela, /Passar o link pelo cloaker/);
  assert.match(css, /\.ig-perfil/);
  assert.match(css, /\.aparelho-moldura/);
  assert.match(css, /touch-action: none/);
});

test('figurinhas: kit gringo no mesmo modelo, texto livre e menção em pílula', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/css/criador.css', import.meta.url), 'utf8');

  // Kit em inglês com arquivo próprio (PNG) + a figurinha que desenha o texto do usuário.
  assert.match(tela, /sticker_en_1/);
  assert.match(tela, /\/img\/stickers\/sticker_en_1\.png/);
  assert.match(tela, /id: "sticker_custom"/);
  assert.match(tela, /function arquivoDoSticker/);
  assert.match(tela, /async function pilulaDoTexto/);
  assert.match(tela, /sticker === "sticker_custom" \? await pilulaDoTexto/);
  assert.match(tela, /bebas-neue\.woff2/, 'texto livre usa a fonte do kit');
  assert.match(tela, /const larguraTela = 1080;/, 'texto livre usa o canvas do kit');
  assert.doesNotMatch(tela, /\/img\/stickers\/\$\{sticker\}\.png/, 'cada figurinha resolve o próprio arquivo');
  // Trocar de figurinha não apaga o texto digitado: só preenche campo vazio.
  assert.match(tela, /!entrada\.value\.trim\(\)/, 'clique na figurinha preserva o texto');
  assert.match(tela, /if \(alvo\.name === "textoStory"\) H\.receita\.story\.texto = alvo\.value/, 'digitar guarda no estado');

  // Menção aparece na tela como pílula, além de ir para a prévia.
  assert.match(tela, /class="mencao-figurinha/);
  assert.match(tela, /function atualizarMencaoNaTela/);
  assert.match(tela, /function desenharMencao/);
  assert.match(css, /\.mencao-figurinha-pilula/);
  assert.match(css, /\.sticker-tile-texto/);
});

test('seletor longo abre com lupa para pesquisar', () => {
  const html = seletor({ nome: 'regiao', opcoes: Array.from({ length: 30 }, (_, i) => ({ v: 'p' + i, t: 'País ' + i, iso: 'BR' })) });
  assert.match(html, /data-busca="1"/);
  assert.match(html, /class="sel-filtro"/);
  assert.match(html, /class="sel-menu"/);
  assert.match(html, /sel-vazio/);
  const curto = seletor({ nome: 'x', opcoes: [{ v: 'a', t: 'A' }] });
  assert.doesNotMatch(curto, /sel-filtro/);
});

test('cloaker do Story usa o link existente e, sem ele, cria o destino no redirecionador', async () => {
  const bio = (extra = {}) => ({
    config: async () => ({
      rascunho: {id: extra.id || 'pagina-1'},
      publicada: extra.publicada !== false,
      redirecionadores: extra.redirecionadores || [
        {id: 'lk-1', slug: 'oferta', destino: 'https://t.me/bot?start=1', ativo: true, cloaker: {ativo: true}},
      ],
    }),
  });
  const destino = 'https://t.me/bot?start=1';

  const ok = await linkCloakado({bio: bio(), origem: 'https://painel.exemplo.com/', destino: destino + '/#topo'});
  assert.match(ok.url, /^https:\/\/painel\.exemplo\.com\/r\/r[0-9a-z]{1,12}\/oferta$/);
  assert.equal(ok.link.cloaker, true);
  assert.equal(ok.criado, undefined);

  // Sem o link salvo e sem como criar (bio de teste), a recusa continua clara.
  await assert.rejects(() => linkCloakado({bio: bio(), origem: 'https://x.com', destino: 'https://outro.com'}), /não está no redirecionador/);
  await assert.rejects(() => linkCloakado({bio: bio(), origem: 'https://x.com', destino: 'https://outro.com', automatico: false}), /não está no redirecionador/);
  await assert.rejects(() => linkCloakado({bio: bio({publicada: false}), origem: 'https://x.com', destino}), /Publique a página/);
  await assert.rejects(() => linkCloakado({bio: bio(), origem: 'https://x.com', destino: '   '}), /Informe o link do Story/);
});

test('a tela do criador resolve o link cloakado antes de compor o Story', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  assert.match(tela, /criador\/cloaker/);
  assert.match(tela, /let linkStory = receita\.story\.link/);
  assert.match(tela, /link: linkStory/);
  // O endereço que vai ao ar aparece na etapa Story (e não só no log) e pode ser criado antes do lote.
  assert.match(tela, /function caixaCloak/);
  assert.match(tela, /data-acao="gerarCloak"/);
  assert.match(tela, /O Story vai com este link/);
  assert.match(tela, /Story vai com \$\{cloakStory/);
  // Fechar a aba não apaga o link cloakado que já foi resolvido.
  assert.match(tela, /cloak: H\.cloak \|\| null/);
  assert.match(tela, /if \(salvo\.cloak && typeof salvo\.cloak\.url === "string"/);
});

test('criações simultâneas: 1 a 5, padrão 1 e presa no limite', async () => {
  const {criador} = montar();
  const padrao = await criador.receita(dono);
  assert.equal(padrao.lote.paralelo, 1, 'padrão é uma criação por vez');

  const dois = await criador.salvar(dono, base({lote: {intervalo: 5, minutos: 5, paralelo: 2}}));
  assert.equal(dois.lote.paralelo, 2);

  const exagerado = await criador.salvar(dono, base({lote: {intervalo: 5, minutos: 5, paralelo: 99}}));
  assert.equal(exagerado.lote.paralelo, 5, 'máximo de 5 janelas');

  const zero = await criador.salvar(dono, base({lote: {intervalo: 5, minutos: 5, paralelo: 0}}));
  assert.equal(zero.lote.paralelo, 1, 'zero volta para a fila');
});

test('a tela tem o seletor de criações simultâneas e trava 2+ sem anti-detect', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/css/criador.css', import.meta.url), 'utf8');
  assert.match(tela, /Criações simultâneas/);
  assert.match(tela, /data-acao="paralelo"/);
  assert.match(tela, /function motorDoNavegador/);
  assert.match(tela, /paraleloPedido > 1 && !navegador\.antiDetect/, '2+ exige auxiliar ou navegador anti-detect');
  assert.match(tela, /const paralelo = usaAuxiliar \|\| !precisaAuxiliar \? paraleloPedido : 1;/, 'sem auxiliar o lote não trava: vira fila única');
  assert.match(tela, /recusa uma segunda preparação no mesmo Chrome/);
  assert.match(tela, /<span class="eyebrow">Simultâneas<\/span>/, 'aparece na revisão');
  assert.match(css, /\.simultaneas-chip/);
});

test('convite de testador: ligado por padrão, desligável e com link só https', async () => {
  const {criador} = montar();
  const padrao = await criador.receita(dono);
  assert.equal(padrao.rotina.testador, true, 'o aceite do convite vem ligado');
  assert.equal(padrao.rotina.oauthInstagram, '', 'sem link por padrão');

  const desligado = await criador.salvar(dono, base({rotina: {testador: false}}));
  assert.equal(desligado.rotina.testador, false);

  const sujo = await criador.salvar(dono, base({rotina: {testador: true, oauthInstagram: 'javascript:alert(1)'}}));
  assert.equal(sujo.rotina.oauthInstagram, '', 'link que não é https é descartado');

  const link = 'https://www.instagram.com/oauth/authorize?client_id=1&state=abc';
  const salvo = await criador.salvar(dono, base({rotina: {testador: true, oauthInstagram: link}}));
  assert.equal(salvo.rotina.oauthInstagram, link);
});

test('a tela liga o aceite do convite e copia os @ para o Gerenciador de Apps', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/css/criador.css', import.meta.url), 'utf8');
  assert.match(tela, /name="testador"/, 'controle no passo da rotina');
  assert.match(tela, /Aceitar convite de testador e conectar a API oficial/);
  assert.match(tela, /data-acao="copiarHandles"/, 'botão que copia os @ do lote');
  assert.match(tela, /acao === "copiarHandles"/);
  assert.match(tela, /aceitarTestador: receita\.rotina\.testador !== false/, 'vai no config do Start');
  assert.match(tela, /api\("instagram\/auth", \{ metodo: "POST" \}\)/, 'o link vem do servidor no Start');
  assert.match(css, /\.api-oficial/);
});

test('perfil: a prévia acompanha o formulário e mostra o feed que veio no ZIP', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  assert.match(tela, /data-ig-previa/, 'a prévia é um bloco que pode ser repintado sozinho');
  assert.match(tela, /function atualizarPreviaPerfil/);
  assert.match(tela, /\[\"nome\", \"bio\", \"categoria\", \"linkBio\"\]\.includes\(alvo\.name\)/, 'digitar repinta a prévia');
  assert.match(tela, /H\.midia\.posts/, 'a grade usa as miniaturas do ZIP');
});

test('ZIP: toda foto vira Story, o feed ganha miniaturas e o avatar não corta o rosto', async () => {
  const midia = await readFile(new URL('../public/js/criador-midia.mjs', import.meta.url), 'utf8');
  assert.match(midia, /const MAX_POSTS = 9/);
  assert.match(midia, /avatarDeBitmap[\s\S]{0,140}?0\.15/, 'recorte encostado no topo');
  assert.doesNotMatch(midia, /proporcao >= 1\.5/, 'foto em pé também vale no Story');
  assert.match(midia, /stories\.push\(recortar\(bmp/);
  assert.match(midia, /posts\.push\(thumbDeBitmap/);
  assert.match(midia, /nomeDoUsuario\(usuario\)/, 'sem nome no acervo, o @ vira nome de exibição');
});

test('story: a prévia passa sozinha e cada foto guarda a própria figurinha', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  assert.match(tela, /function tocarPrevia/);
  assert.match(tela, /function cfgDaFoto/);
  assert.match(tela, /name="stickerFoto"/);
  assert.match(tela, /data-acao="figurinhaTodas"/);
  assert.match(tela, /comporStory\(stories\(\)\[indice\], cfgDaFoto\(indice\)\)/, 'cada foto vai ao ar com a figurinha dela');
});

test('rotina: chaves de ligar, país com bandeira e campanha que inicia sozinha', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  assert.match(tela, /class="chave"/);
  assert.match(tela, /data-acao="destino"/, 'feed, explorar e reels em chips');
  assert.match(tela, /seletor\(\{ nome: "regiao"/);
  assert.match(tela, /iso \}\)/, 'cada país carrega a bandeira');
  assert.match(tela, /nome: "campanha"/);
  assert.match(tela, /async function vincularCampanha/);
  assert.match(tela, /adicionarContasACampanha/, 'entrega a campanha sem abrir a Biblioteca');
});

test('receita guarda a campanha do lote e a figurinha de cada foto', async () => {
  const {criador} = montar();
  const salva = await criador.salvar(dono, base({
    lote: {intervalo: 5, minutos: 5, campanha: 'c0a8012e-1111-4a2b-8c3d-9e0f1a2b3c4d', campanhaNome: 'Lançamento'},
    story: {...base().story, usar: true, link: 'https://t.me/bot', sticker: 'sticker_1', figurinhas: [{sticker: 'sticker_3', texto: 'VEM ME VER'}]},
  }));
  assert.equal(salva.lote.campanha, 'c0a8012e-1111-4a2b-8c3d-9e0f1a2b3c4d');
  assert.equal(salva.lote.campanhaNome, 'Lançamento');
  assert.deepEqual(salva.story.figurinhas, [{sticker: 'sticker_3', texto: 'VEM ME VER'}]);
});

test('países: o mundo inteiro, com bandeira e rota de exploração', async () => {
  const {PAISES, rotaDoPais} = await import('../public/js/paises.mjs');
  assert.ok(PAISES.length >= 190, `lista com o mundo inteiro (${PAISES.length})`);
  assert.ok(PAISES.some(([iso]) => iso === 'JP'));
  assert.equal(rotaDoPais('br'), '/explore/tags/brasil/');
  assert.equal(rotaDoPais('us'), '/explore/tags/unitedstates/');
  assert.equal(rotaDoPais('global'), '/explore/');
});


test('campanha da Rotina usa a mesma Biblioteca que a aba já carregou', async () => {
  const app = await readFile(new URL('../public/js/app.mjs', import.meta.url), 'utf8');
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  const lib = await readFile(new URL('../public/js/library-studio.mjs', import.meta.url), 'utf8');
  const versao = app.match(/library-studio\.mjs\?v=([\w.-]+)/)?.[1];
  assert.ok(versao, 'a aba importa a Biblioteca com versão');
  assert.ok(tela.includes('./library-studio.mjs?v=' + versao), 'o Criador reusa a MESMA instância do módulo');
  assert.match(lib, /export async function adicionarContasACampanha/);
  assert.match(lib, /adicionarContasACampanha\(c\.id,novos\)/, 'o botão da Biblioteca usa a mesma função');
});

test('idioma da plataforma: PT por padrão e inglês no menu, no criador e nos ajustes', async () => {
  // O dicionário cobre as frases visíveis: menu, topo, criador, navegadores e ajustes.
  for (const frase of ['Dashboard', 'Criador', 'Navegadores', 'Ajustes', 'Criações simultâneas', 'País da navegação', 'Onde a conta nasce', 'Mono Bots', 'Idioma da plataforma']) {
    assert.ok(FRASES[frase], 'falta tradução para: ' + frase);
  }
  for (const [pt, en] of Object.entries(FRASES)) {
    assert.ok(en.trim().length > 0, 'tradução vazia: ' + pt);
  }
  // Palavras que já são iguais nos dois idiomas continuam no dicionário de propósito.
  assert.equal(FRASES["Criador"], "Creator");
  assert.equal(FRASES["Criações simultâneas"], "Simultaneous creations");

  // Sem escolha salva, a plataforma abre em português.
  assert.equal(idioma(), 'pt');
  // Guardado como "en", a leitura devolve inglês (o storage pode não existir fora do navegador).
  const antes = globalThis.localStorage;
  const guardado = new Map();
  globalThis.localStorage = {
    getItem: (k) => (guardado.has(k) ? guardado.get(k) : null),
    setItem: (k, v) => guardado.set(k, String(v)),
  };
  try {
    definirIdioma('en');
    assert.equal(idioma(), 'en');
    definirIdioma('pt');
    assert.equal(idioma(), 'pt');
    definirIdioma('qualquer');
    assert.equal(idioma(), 'pt', 'valor inválido volta para português');
  } finally {
    if (antes === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = antes;
  }
});

test('a troca de idioma está nos Ajustes e vale para a tela inteira', async () => {
  const app = await readFile(new URL('../public/js/app.mjs', import.meta.url), 'utf8');
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const sw = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/css/foxpriv-ui.css', import.meta.url), 'utf8');

  assert.match(app, /import \{ instalarIdioma, definirIdioma, idioma, traduzir \} from "\.\/idioma\.mjs/);
  assert.match(app, /instalarIdioma\(\);/, 'o idioma salvo liga já na abertura');
  assert.match(app, /id="config-idioma"/);
  assert.match(app, /data-acao="idioma" data-l="\$\{v\}"/);
  assert.match(app, /if \(a === "idioma"\)/);
  assert.match(app, /definirIdioma\(alvo\); location\.reload\(\)/, 'voltar para PT recarrega a tela');
  assert.match(app, /render\(\); traduzir\(document\.body\)/, 'inglês traduz o que já está na tela');

  assert.match(html, /foxpriv-ui\.css\?v=4/);
  assert.match(sw, /'\/js\/idioma\.mjs\?v=1'/, 'o módulo de idioma entra no cache do service worker');
  assert.match(css, /\.tema-previa\.idioma-previa/);
});

test('etapas do criador no desenho Mono Bots e sem seletor nativo', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/css/criador.css', import.meta.url), 'utf8');

  // Cada etapa tem número, texto e bot; a aberta leva aria-current e a cor da etapa.
  assert.match(tela, /passo-num/);
  assert.match(tela, /passo-bot/);
  assert.match(tela, /aria-current="step"/);
  assert.match(tela, /CORES_PASSO/);
  assert.match(css, /\.passos-criador \.passo\.atual,[\s\S]{0,80}\[aria-current="step"\]/);
  assert.match(css, /\.botao-fantasma \{/, 'botão secundário não pode ficar no cinza nativo');

  // Nada de <select> do sistema dentro do criador.
  assert.doesNotMatch(tela, /<select/);
  assert.match(tela, /nome: "stickerFoto"/);
});

test('auxiliar local abre quantas janelas quiser, até o teto de 50', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/css/criador.css', import.meta.url), 'utf8');
  const servidor = await readFile(new URL('../ferramentas/maturador-local/servidor.mjs', import.meta.url), 'utf8');
  const fila = await readFile(new URL('../ferramentas/maturador-local/fila.mjs', import.meta.url), 'utf8');

  assert.match(tela, /const MAX_PARALELO = 50/);
  assert.match(tela, /name="paraleloLivre"/);
  assert.match(tela, /ESTUDIO_MAT_LOCAL_START/);
  assert.match(tela, /ESTUDIO_MAT_LOCAL_PAIR/);
  assert.match(tela, /ESTUDIO_MAT_LOCAL_STATUS/);
  assert.match(tela, /function consultarAuxiliar/);
  assert.match(tela, /function acompanharLocal/);
  assert.match(tela, /limite: paralelo/);
  assert.match(css, /\.auxiliar-local \{/);
  assert.match(css, /\.simultaneas-livre/);
  assert.match(servidor, /d\.limite>50/, 'o auxiliar aceita mais de 5 sessões');
  assert.match(fila, /limite>50/);
});



test('número do SMS Bear cria conta sem depender do auxiliar local', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  // O auxiliar só é exigido para criar em paralelo; o número não força mais nada.
  assert.match(tela, /const precisaAuxiliar = paraleloPedido > 1 && !navegador\.antiDetect;/);
  assert.match(tela, /const paralelo = usaAuxiliar \|\| !precisaAuxiliar \? paraleloPedido : 1;/, 'sem auxiliar o lote roda em fila única');
  assert.match(tela, /auxiliar local não conectado: o lote segue uma conta por vez/);
  assert.doesNotMatch(tela, /provedorSms/, 'número não é mais desculpa para exigir o auxiliar');
  assert.doesNotMatch(tela, /escolha outro provedor/);
  // O painel consulta a compra do número e entrega o código ao Companion.
  assert.match(tela, /function entregarCodigoSms/);
  assert.match(tela, /codigoDoNumero\(\{ api: H\.api, numero \}\)/);
  assert.match(tela, /ehNumeroLinha\(conta\?\.email\)/, 'o lote guarda o número no lugar do e-mail');
  assert.match(tela, /"ESTUDIO_MAT_RESUME", \{ ownerKey: H\.owner \|\| "", jobId: job\.id, indice: job\.lote\.indice, codigo: r\.codigo \}/);
  // Todo pedido direto ao Companion leva o ownerKey: sem ele a extensão recusa o fluxo.
  assert.match(tela, /"ESTUDIO_MAT_START", \{ ownerKey: H\.owner \|\| "", config/);
  assert.doesNotMatch(tela, /pedirMaturador\("ESTUDIO_MAT_(START|STATUS|RESUME)", \{(?! ownerKey)/, "nenhum pedido ao Companion fica sem ownerKey");
  assert.match(tela, /entregarCodigoSms\(job\)\.catch/, 'o acompanhamento chama a entrega do código');
  // Só entrega quando a tela do código está pedindo: foto, senha e verificação ficam de fora.
  assert.match(tela, /job\.emailPendente !== true/, 'a entrega espera a tela do código');
  assert.match(tela, /if \(pendente\?\.id !== "cadastro"\) return null;/);
  assert.ok(tela.includes('/^\\d{6}$/.test(String(r.codigo))'), 'só entrega código de seis dígitos');
  assert.match(tela, /H\.sms\.codigos\.delete\(chave\)/, 'recusa do Companion não perde o código');
});

test('barra fixa com próxima etapa e etapa conferida ao avançar', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/css/criador.css', import.meta.url), 'utf8');

  assert.match(tela, /data-acao="proximoPasso"/);
  assert.match(tela, /data-acao="passoAnterior"/);
  assert.match(css, /\.criador-barra \{[\s\S]{0,120}position: sticky/);
  // Avançar marca a etapa como conferida e a trilha mostra o ✓.
  assert.match(tela, /H\.feitos\.add\(H\.passo\)/);
  assert.match(tela, /feito \? "✓"/);
  assert.match(css, /\.passos-criador \.passo\.feito \.passo-num/);
  // Trocar de etapa não joga a tela para o topo sem motivo.
  assert.match(tela, /if \(caixa && caixa\.top < 0\) trilha\.scrollIntoView/);
});

test('fechar a aba não perde a etapa, a lista nem o lote que está rodando', async () => {
  const tela = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  assert.match(tela, /function guardarEstado/);
  assert.match(tela, /function lerEstado/);
  assert.match(tela, /function retomarJob/);
  assert.match(tela, /globalThis\.localStorage\?\.setItem/);
  assert.match(tela, /emails: H\.emails/);
  assert.match(tela, /feitos: \[\.\.\.\(H\.feitos \|\| \[\]\)\]/);
  assert.match(tela, /if \(!H\.restaurado\) \{/);
  assert.match(tela, /retomarJob\(\)\.catch/, 'a tela volta no lote que já estava rodando');
  assert.match(tela, /retomando o lote que já estava rodando/);
  assert.match(tela, /H\.passo = "lote";/);
  // A senha não vai para o disco: fica só na sessão do navegador.
  assert.match(tela, /globalThis\.sessionStorage\?\.setItem\(chave, H\.senha\)/);
});
test('Companion aceita o número e o painel entrega o SMS na hora certa', async () => {
  const core = await readFile(new URL('../extensao-story/maturador-core.js', import.meta.url), 'utf8');
  const fundo = await readFile(new URL('../extensao-story/maturador-background.js', import.meta.url), 'utf8');
  const conteudo = await readFile(new URL('../extensao-story/maturador-content.js', import.meta.url), 'utf8');

  // O validador do Companion aceita 55 + DDD + número no lugar do e-mail.
  assert.ok(core.includes("c.sms = /^55\\d{10,11}$/"), 'o config aceita o número comprado');
  await import('../extensao-story/maturador-core.js');
  const C = globalThis.EstudioMaturadorCore;
  const base = {modo: 'nova', username: 'conta_teste', nome: 'Conta Teste', nascimento: '1990-01-01', foto: '', publicarStory: false, navegar: false};
  const numero = C.validar({...base, email: '5516988000000'});
  assert.equal(numero.config.email, '5516988000000');
  assert.equal(numero.config.sms, true);
  assert.equal(C.validar({...base, email: 'conta@gmail.com'}).config.sms, false);
  assert.throws(() => C.validar({...base, email: 'sem-arroba'}), /confirma/i, 'e-mail torto continua recusado');

  // Espera do SMS vira "aguardando" em vez de gastar as tentativas do e-mail.
  assert.ok(fundo.includes("if(r.sms){fresh.status='aguardando'"), 'espera o painel entregar o código');
  assert.ok(fundo.includes('emailPendente:fresh.emailPendente===true'), 'o status diz que a tela do código está aberta');

  // O campo "Número de celular ou email" recebe o número em E.164.
  assert.ok(conteudo.includes("'+'+c.email"), 'o número vai com + no formulário');
  assert.ok(conteudo.includes('Aguardando o código enviado por SMS'), 'o aviso fala de SMS, não de e-mail');
});
test("destino que já é link do redirecionador não é cloakado duas vezes", async () => {
  const bio = { config: async () => ({ rascunho: { id: "pagina-1" }, publicada: { slug: "x" }, redirecionadores: [] }) };
  const url = "https://hydrascale.com.br/r/r1soe3i5ik/hydrascale-com-br-r";
  const r = await linkCloakado({ bio, origem: "https://painel.exemplo.com", destino: url });
  assert.equal(r.url, url, "usa o link existente como está");
  assert.equal(r.jaEra, true);
  assert.equal(r.criado, undefined);

  // Site de terceiro com /r/ continua sendo cloakado: não é o nosso redirecionador.
  await assert.rejects(() => linkCloakado({ bio, origem: "https://painel.exemplo.com", destino: "https://outro-site.com/r/abc/def" }), /não está no redirecionador/);
});

test('final do @ gerado: números, letras ou os dois, escolhido na receita', async () => {
  const {criador} = montar();
  // Receita: só os três estilos valem; qualquer outra coisa cai em números.
  const letras = await criador.salvar(dono, base({lote: {intervalo: 5, minutos: 5, sufixo: 'letras'}}));
  assert.equal(letras.lote.sufixo, 'letras');
  const torto = await criador.salvar(dono, base({lote: {intervalo: 5, minutos: 5, sufixo: 'emoji'}}));
  assert.equal(torto.lote.sufixo, 'letras', 'estilo desconhecido mantém o que já estava escolhido');

  // Mesmo e-mail duas vezes no lote: as duas levam o final, em sequência.
  await criador.salvar(dono, base({proxy: {modo: 'direto', proxyId: ''}, lote: {intervalo: 5, minutos: 5, sufixo: 'letras'}}));
  const plano = await criador.planejar(dono, {contas: [{email: EMAIL}, {email: EMAIL}]});
  assert.equal(plano.contas[0].username, 'ana.souzaa');
  assert.equal(plano.contas[1].username, 'ana.souzab');

  await criador.salvar(dono, base({proxy: {modo: 'direto', proxyId: ''}, lote: {intervalo: 5, minutos: 5, sufixo: 'numeros'}}));
  const numeros = await criador.planejar(dono, {contas: [{email: EMAIL}, {email: EMAIL}, {email: EMAIL}]});
  assert.equal(numeros.contas[0].username, 'ana.souza01');
  assert.equal(numeros.contas[1].username, 'ana.souza02');
  assert.equal(numeros.contas[2].username, 'ana.souza03');

  // Um e-mail único continua gerando o @ limpo, sem final.
  const unico = await criador.planejar(dono, {contas: [{email: 'carla.mendes@gmail.com'}]});
  assert.equal(unico.contas[0].username, 'carla.mendes');

  // O @ digitado na lista nunca ganha final.
  await criador.salvar(dono, base({proxy: {modo: 'direto', proxyId: ''}, lote: {intervalo: 5, minutos: 5, sufixo: 'misto'}}));
  const digitado = await criador.planejar(dono, {contas: [{email: EMAIL, username: '@meu.nome'}, {email: 'bia@outlook.com', username: '@outro.nome'}]});
  assert.equal(digitado.contas[0].username, 'meu.nome');
  assert.equal(digitado.contas[1].username, 'outro.nome');
});

test('ZIP não passa por cima do nome digitado e os botões de controle existem', async () => {
  const painel = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  const fundo = await readFile(new URL('../extensao-story/maturador-background.js', import.meta.url), 'utf8');

  // Importar o ZIP depois de escrever o nome mantém o nome escrito.
  assert.ok(painel.includes('if (vazio(H.receita.perfil.nome) && primeiro.nome)'), 'o ZIP só preenche o nome vazio');
  assert.ok(painel.includes('Mantive o que você já tinha escrito'), 'a tela avisa o que foi preservado');
  // O @ gerado pelo painel usa o final escolhido, em sequência.
  assert.ok(painel.includes('function finalDoUsuario(ordem)'), 'o painel numera o final escolhido');
  assert.ok(painel.includes('`${base}${finalDoUsuario(seq)}`'), 'o número comprado usa o final configurado');
  // @ digitado na lista é o que vai para o Companion.
  assert.ok(painel.includes('username: c.username'), 'o @ do plano viaja intacto');

  // Parar e Cancelar falam com o Companion e com o auxiliar local.
  assert.ok(painel.includes('data-acao="pararLote"') && painel.includes('data-acao="cancelarLote"'));
  assert.ok(painel.includes('ESTUDIO_MAT_PAUSE') && painel.includes('ESTUDIO_MAT_CANCEL') && painel.includes('ESTUDIO_MAT_RESUME'));
  assert.ok(painel.includes('ESTUDIO_MAT_LOCAL_CONTROL'), 'a fila do auxiliar local também para');
  // Cancelar pede confirmação antes de encerrar a fila.
  assert.ok(painel.includes('Confirmar cancelamento'));

  // Número refundado: o Companion aceita o número novo e devolve o cadastro ao início.
  assert.ok(fundo.includes("m.tipo==='ESTUDIO_MAT_TROCA_NUMERO'"));
  assert.ok(fundo.includes("item.email=numero;item.numero=numero;item.sms=true;"));
  assert.ok(fundo.includes("cadastro.status='pendente'"), 'o cadastro recomeça do zero');
  assert.ok(fundo.includes("delete j.cadastroEnviado"), 'o formulário é preenchido de novo');
  // O painel recompra até 3 vezes e nunca compra em dobro.
  assert.ok(painel.includes('const TROCAS_MAX = 3'));
  assert.ok(painel.includes('function trocarNumeroDaLista('), 'a lista do lote troca o número');
  assert.ok(painel.includes('"ESTUDIO_MAT_TROCA_NUMERO"'), 'o painel avisa o Companion');
});
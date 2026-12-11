// Navegadores anti-detect: Dolphin Anty e AdsPower rodam na máquina do dono, na
// API local (127.0.0.1). Este módulo guarda a configuração, criptografa o token
// com AES-256-GCM e chave local, testa a conexão, cria o perfil já com o proxy do
// pool e o fingerprint do aparelho escolhido, e abre/fecha o navegador.
// Nada daqui sai da máquina: só endereços locais são aceitos como destino.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pastas } from './util.mjs';
import { parseProxy } from './proxy-parse.mjs';

const CHAVE_CONFIG = 'navegadores-config';
const ARQUIVO_CHAVE = path.join(pastas().dados, 'navegadores.chave');
const MOTORES = new Set(['companion', 'dolphin', 'adspower']);
const ARQUIVO_LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?\/?$/i;

const falha = (mensagem, status = 400) => Object.assign(Error(mensagem), { status });
const texto = (valor, limite) => String(valor ?? '').trim().slice(0, limite);

// Perfis de aparelho: o mesmo UA e a mesma tela viajam para o perfil do
// navegador anti-detect. O hash da extensão usa a mesma semente.
export const APARELHOS = {
  ios: {
    rotulo: 'iPhone 15 Pro',
    familia: 'Apple',
    plataforma: 'macos',
    tela: [430, 932],
    escala: 3,
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  },
  macbook: {
    rotulo: 'MacBook Pro',
    familia: 'Apple',
    plataforma: 'macos',
    tela: [1512, 982],
    escala: 2,
    ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  },
  android: {
    rotulo: 'Galaxy S24',
    familia: 'samsung',
    plataforma: 'linux',
    tela: [412, 915],
    escala: 2.625,
    ua: 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  },
};

export const PADRAO = {
  motor: 'companion',
  aparelho: 'ios',
  extensao: true, // injeta a extensão do Companion no perfil criado
  cloaker: true, // extensão de cloaker em todo perfil (WebRTC, canvas, fontes)
  dolphin: { porta: 3001, token: '', conectado: false, nome: '' },
  adspower: { url: 'http://127.0.0.1:50325', chave: '', grupo: '0', retencao: 'keep', conectado: false, nome: '' },
};

// ── Criptografia local do token ─────────────────────────────────────────
async function chaveLocal() {
  try {
    const bruto = await fs.readFile(ARQUIVO_CHAVE);
    if (bruto.length === 32) return bruto;
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  const nova = crypto.randomBytes(32);
  await fs.mkdir(path.dirname(ARQUIVO_CHAVE), { recursive: true });
  await fs.writeFile(ARQUIVO_CHAVE, nova, { mode: 0o600 });
  return nova;
}

async function cifrar(valor) {
  if (!valor) return '';
  const chave = await chaveLocal();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', chave, iv);
  const dados = Buffer.concat([cipher.update(String(valor), 'utf8'), cipher.final()]);
  return `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${dados.toString('base64')}`;
}

async function decifrar(pacote) {
  const partes = String(pacote || '').split(':');
  if (partes.length !== 4 || partes[0] !== 'v1') return '';
  try {
    const chave = await chaveLocal();
    const decipher = crypto.createDecipheriv('aes-256-gcm', chave, Buffer.from(partes[1], 'base64'));
    decipher.setAuthTag(Buffer.from(partes[2], 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(partes[3], 'base64')), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

const ultimos4 = (valor) => (valor ? `••••${String(valor).slice(-4)}` : '');

// ── Cliente HTTP local ──────────────────────────────────────────────────
function baseLocal(endereco) {
  const alvo = String(endereco || '').trim().replace(/\/+$/, '');
  if (!ARQUIVO_LOCAL.test(alvo)) throw falha('O endereço precisa ser local (127.0.0.1 ou localhost).');
  return alvo;
}

async function pedir(url, { metodo = 'GET', token = '', corpo = null, tempo = 8000 } = {}) {
  let resposta;
  try {
    resposta = await fetch(url, {
      method: metodo,
      headers: {
        Accept: 'application/json',
        ...(corpo ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: corpo ? JSON.stringify(corpo) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(tempo),
    });
  } catch (e) {
    if (e.name === 'TimeoutError') throw falha('O navegador não respondeu em 8 segundos. Ele está aberto?', 504);
    throw falha(`Não achei o servidor local (${url}). Abra o aplicativo e confira a porta.`, 502);
  }
  const bruto = await resposta.text();
  let dados = null;
  try {
    dados = bruto ? JSON.parse(bruto) : null;
  } catch {
    dados = { texto: bruto.slice(0, 300) };
  }
  if (!resposta.ok) {
    const motivo = dados?.message || dados?.msg || dados?.error || `HTTP ${resposta.status}`;
    throw falha(`Recusado pelo navegador: ${motivo}`, resposta.status === 401 || resposta.status === 403 ? 401 : 502);
  }
  return dados || {};
}

// Dolphin e AdsPower têm formatos diferentes; os adaptadores devolvem o mesmo.
function adaptadorDolphin(config) {
  const base = baseLocal(`http://127.0.0.1:${config.porta}`);
  const token = config.tokenSegredo || '';
  return {
    motor: 'dolphin',
    base,
    async status() {
      const dados = await pedir(`${base}/v1.0/browser_profiles?limit=1&page=1`, { token });
      if (dados.success === false) throw falha(dados.error || 'O Dolphin recusou o token.', 401);
      return { nome: 'Dolphin Anty', versao: texto(dados?.data?.version || dados?.version, 40) };
    },
    async listar() {
      const dados = await pedir(`${base}/v1.0/browser_profiles?limit=50&page=1`, { token });
      const lista = dados?.data?.data || dados?.data || [];
      return (Array.isArray(lista) ? lista : []).map((p) => ({ id: String(p.id), nome: texto(p.name, 80), status: texto(p.status || '', 20) }));
    },
    async criar({ nome, aparelho, proxy }) {
      const a = APARELHOS[aparelho] || APARELHOS.ios;
      const corpo = {
        name: texto(nome, 60) || `Hydra ${a.rotulo}`,
        platform: a.plataforma,
        browserType: 'anty',
        useragent: { mode: 'manual', value: a.ua },
        fingerprint: {
          userAgent: a.ua,
          screenWidth: a.tela[0],
          screenHeight: a.tela[1],
          pixelRatio: a.escala,
          platform: a.plataforma === 'macos' ? 'MacIntel' : 'Linux aarch64',
        },
        ...(proxy ? { proxy: { type: proxy.scheme === 'socks5' ? 'socks5' : 'http', host: proxy.host, port: proxy.port, username: proxy.username || '', password: proxy.password || '' } } : {}),
      };
      const dados = await pedir(`${base}/v1.0/browser_profiles`, { metodo: 'POST', token, corpo });
      const id = dados?.data?.id ?? dados?.id;
      if (!id) throw falha('O Dolphin criou o perfil mas não devolveu o id.');
      return { id: String(id), nome: corpo.name, aparelho };
    },
    async abrir(id) {
      const dados = await pedir(`${base}/v1.0/browser_profiles/${encodeURIComponent(id)}/start?automation=1`, { token, tempo: 60000 });
      const auto = dados?.automation || dados?.data?.automation || {};
      if (!auto.wsEndpoint && !auto.port) throw falha('O Dolphin abriu o perfil sem devolver a porta de automação.');
      return { wsEndpoint: texto(auto.wsEndpoint, 300), porta: Number(auto.port) || 0 };
    },
    async fechar(id) {
      await pedir(`${base}/v1.0/browser_profiles/${encodeURIComponent(id)}/stop`, { token });
      return { fechado: true };
    },
  };
}

function adaptadorAdsPower(config) {
  const base = baseLocal(config.url);
  const token = config.tokenSegredo || '';
  const normal = (dados, acao) => {
    if (Number(dados?.code) !== 0) throw falha(`O AdsPower recusou ${acao}: ${dados?.msg || 'sem motivo informado'}`, 502);
    return dados?.data || {};
  };
  return {
    motor: 'adspower',
    base,
    async status() {
      const dados = await pedir(`${base}/api/v1/status`, { token });
      normal(dados, 'a conexão');
      return { nome: 'AdsPower', versao: texto(dados?.data?.version || '', 40) };
    },
    async listar() {
      const dados = await pedir(`${base}/api/v1/user/list?page=1&page_size=50`, { token });
      const lista = normal(dados, 'a lista').list || [];
      return (Array.isArray(lista) ? lista : []).map((p) => ({ id: String(p.user_id), nome: texto(p.name, 80), status: texto(p.status || '', 20) }));
    },
    async criar({ nome, aparelho, proxy }) {
      const a = APARELHOS[aparelho] || APARELHOS.ios;
      const corpo = {
        name: texto(nome, 60) || `Hydra ${a.rotulo}`,
        group_id: texto(config.grupo, 20) || '0',
        remark: `Hydra Scale · ${a.rotulo}`,
        user_proxy_config: proxy
          ? {
              proxy_soft: 'other',
              proxy_type: proxy.scheme === 'socks5' ? 'socks5' : 'http',
              proxy_host: proxy.host,
              proxy_port: String(proxy.port),
              proxy_user: proxy.username || '',
              proxy_password: proxy.password || '',
            }
          : { proxy_soft: 'no_proxy' },
        fingerprint_config: {
          automatic_timezone: '1',
          ua: a.ua,
          screen_resolution: `${a.tela[0]}_${a.tela[1]}`,
          platform: a.plataforma === 'macos' ? 'MacIntel' : 'Linux aarch64',
        },
      };
      const dados = normal(await pedir(`${base}/api/v1/user/create`, { metodo: 'POST', token, corpo, tempo: 30000 }), 'a criação do perfil');
      const id = dados.id || dados.user_id;
      if (!id) throw falha('O AdsPower criou o perfil mas não devolveu o id.');
      return { id: String(id), nome: corpo.name, aparelho };
    },
    async abrir(id) {
      const dados = normal(await pedir(`${base}/api/v1/browser/start?user_id=${encodeURIComponent(id)}`, { token, tempo: 90000 }), 'a abertura');
      const ws = dados?.ws?.puppeteer || dados?.ws?.selenium || '';
      const porta = Number(dados?.debug_port) || Number(String(ws).match(/:(\d+)\//)?.[1]) || 0;
      if (!ws && !porta) throw falha('O AdsPower abriu o perfil sem devolver a porta de automação.');
      return { wsEndpoint: texto(ws, 300), porta };
    },
    async fechar(id) {
      normal(await pedir(`${base}/api/v1/browser/stop?user_id=${encodeURIComponent(id)}`, { token }), 'o fechamento');
      return { fechado: true };
    },
  };
}

// ── Configuração ────────────────────────────────────────────────────────
function normalizar(entrada = {}, atual = PADRAO) {
  const motor = MOTORES.has(entrada.motor) ? entrada.motor : atual.motor;
  const aparelho = Object.hasOwn(APARELHOS, entrada.aparelho) ? entrada.aparelho : atual.aparelho;
  const dolphin = entrada.dolphin || {};
  const adspower = entrada.adspower || {};
  const porta = Number(dolphin.porta ?? atual.dolphin.porta);
  const urlAds = texto(adspower.url ?? atual.adspower.url, 120) || PADRAO.adspower.url;
  if (!ARQUIVO_LOCAL.test(urlAds)) throw falha('O AdsPower só aceita endereço local (http://127.0.0.1:50325).');
  return {
    motor,
    aparelho,
    extensao: entrada.extensao === undefined ? atual.extensao : entrada.extensao === true,
    cloaker: entrada.cloaker === undefined ? atual.cloaker : entrada.cloaker === true,
    dolphin: {
      porta: Number.isSafeInteger(porta) && porta > 0 && porta < 65536 ? porta : PADRAO.dolphin.porta,
      token: texto(dolphin.token ?? '', 400),
      conectado: atual.dolphin.conectado === true,
      nome: texto(atual.dolphin.nome, 60),
    },
    adspower: {
      url: urlAds.replace(/\/+$/, ''),
      chave: texto(adspower.chave ?? '', 400),
      grupo: texto(adspower.grupo ?? atual.adspower.grupo, 20) || '0',
      retencao: adspower.retencao === 'close' ? 'close' : 'keep',
      conectado: atual.adspower.conectado === true,
      nome: texto(atual.adspower.nome, 60),
    },
  };
}

export class Navegadores {
  constructor(workspace, proxies) {
    this.w = workspace;
    this.proxies = proxies;
  }

  async ler(owner) {
    const salvo = await this.w.ler(CHAVE_CONFIG, owner, null);
    const base = salvo && typeof salvo === 'object' ? salvo : structuredClone(PADRAO);
    return {
      ...base,
      dolphin: { ...PADRAO.dolphin, ...(base.dolphin || {}) },
      adspower: { ...PADRAO.adspower, ...(base.adspower || {}) },
    };
  }

  // O que a tela vê: token nunca volta inteiro, só os 4 últimos dígitos.
  async publico(owner) {
    const c = await this.ler(owner);
    const tokenDolphin = await decifrar(c.dolphin.tokenCifrado || '');
    const chaveAds = await decifrar(c.adspower.chaveCifrada || '');
    return {
      motor: c.motor,
      aparelho: c.aparelho,
      extensao: c.extensao === true,
      cloaker: c.cloaker === true,
      aparelhos: Object.fromEntries(Object.entries(APARELHOS).map(([id, a]) => [id, { rotulo: a.rotulo, familia: a.familia, tela: a.tela }])),
      dolphin: { porta: c.dolphin.porta, temToken: Boolean(tokenDolphin), fim: ultimos4(tokenDolphin), conectado: c.dolphin.conectado === true, nome: c.dolphin.nome || '' },
      adspower: {
        url: c.adspower.url,
        temChave: Boolean(chaveAds),
        fim: ultimos4(chaveAds),
        grupo: c.adspower.grupo,
        retencao: c.adspower.retencao,
        conectado: c.adspower.conectado === true,
        nome: c.adspower.nome || '',
      },
    };
  }

  async salvar(owner, corpo = {}) {
    const atual = await this.ler(owner);
    const nova = normalizar(corpo, atual);
    // Token em branco mantém o que já estava gravado; token novo derruba o "conectado".
    const tokenNovo = corpo.dolphin && Object.hasOwn(corpo.dolphin, 'token');
    if (tokenNovo) nova.dolphin.conectado = false;
    nova.dolphin.tokenCifrado = tokenNovo
      ? (nova.dolphin.token ? await cifrar(nova.dolphin.token) : atual.dolphin.tokenCifrado || '')
      : atual.dolphin.tokenCifrado || '';
    const chaveNova = corpo.adspower && Object.hasOwn(corpo.adspower, 'chave');
    if (chaveNova) nova.adspower.conectado = false;
    nova.adspower.chaveCifrada = chaveNova
      ? (nova.adspower.chave ? await cifrar(nova.adspower.chave) : atual.adspower.chaveCifrada || '')
      : atual.adspower.chaveCifrada || '';
    nova.dolphin.token = '';
    nova.adspower.chave = '';
    await this.w.salvar(CHAVE_CONFIG, owner, nova);
    return this.publico(owner);
  }

  async cliente(owner, motor) {
    const c = await this.ler(owner);
    const alvo = MOTORES.has(motor) ? motor : c.motor;
    if (alvo === 'dolphin') {
      const token = await decifrar(c.dolphin.tokenCifrado || '');
      if (!token) throw falha('Cole o token pessoal do Dolphin Anty antes de conectar.', 400);
      return adaptadorDolphin({ porta: c.dolphin.porta, tokenSegredo: token });
    }
    if (alvo === 'adspower') {
      const chave = await decifrar(c.adspower.chaveCifrada || '');
      if (!chave) throw falha('Cole a API Key do AdsPower antes de conectar.', 400);
      return adaptadorAdsPower({ url: c.adspower.url, tokenSegredo: chave, grupo: c.adspower.grupo });
    }
    throw falha('O motor escolhido é o próprio Companion (extensão no Chrome). Não há navegador externo para conectar.', 409);
  }

  // Testa a conexão e grava o estado no perfil do dono.
  async testar(owner, motor) {
    const c = await this.ler(owner);
    const cliente = await this.cliente(owner, motor);
    const info = await cliente.status();
    const campo = cliente.motor === 'dolphin' ? 'dolphin' : 'adspower';
    c[campo].conectado = true;
    c[campo].nome = info.nome || '';
    // Sem seletor de tipo: o motor é o anti-detect que acabou de responder.
    c.motor = campo;
    await this.w.salvar(CHAVE_CONFIG, owner, c);
    return { motor: cliente.motor, conectado: true, navegador: info.nome || '', versao: info.versao || '' };
  }

  async listarPerfis(owner, motor) {
    const cliente = await this.cliente(owner, motor);
    return { motor: cliente.motor, perfis: await cliente.listar() };
  }

  // Cria o perfil já com proxy do pool e o fingerprint do aparelho.
  async criarPerfil(owner, corpo = {}) {
    const c = await this.ler(owner);
    const motor = MOTORES.has(corpo.motor) ? corpo.motor : c.motor;
    const cliente = await this.cliente(owner, motor);
    let proxy = null;
    if (corpo.proxy) {
      const bruto = typeof corpo.proxy === 'string' ? corpo.proxy : corpo.proxy.endereco || '';
      const parsado = typeof corpo.proxy === 'object' && corpo.proxy.host ? corpo.proxy : bruto ? parseProxy(bruto) : null;
      if (parsado) proxy = { scheme: parsado.scheme, host: parsado.host, port: parsado.port, username: parsado.username, password: parsado.password };
    }
    const aparelho = Object.hasOwn(APARELHOS, corpo.aparelho) ? corpo.aparelho : c.aparelho;
    let proxyId = '';
    if (corpo.proxyId) {
      // A proxy vem do pool com as credenciais reais; a tela só conhece o id.
      const item = await this.proxies.detalhe(owner, texto(corpo.proxyId, 60)).catch(() => null);
      if (item?.proxy) {
        proxy = { scheme: item.proxy.scheme, host: item.proxy.host, port: item.proxy.port, username: item.proxy.username, password: item.proxy.password };
        proxyId = item.id;
      }
    }
    const perfil = await cliente.criar({ nome: texto(corpo.nome, 60), aparelho, proxy });
    return { motor: cliente.motor, perfil, proxy: proxy ? `${proxy.host}:${proxy.port}` : '' };
  }

  async abrirPerfil(owner, corpo = {}) {
    const cliente = await this.cliente(owner, corpo.motor);
    const id = texto(corpo.id, 120);
    if (!id) throw falha('Informe o id do perfil no navegador.');
    const aberto = await cliente.abrir(id);
    return { motor: cliente.motor, id, ...aberto, extensao: (await this.ler(owner)).extensao === true };
  }

  async fecharPerfil(owner, corpo = {}) {
    const cliente = await this.cliente(owner, corpo.motor);
    const id = texto(corpo.id, 120);
    if (!id) throw falha('Informe o id do perfil no navegador.');
    return { motor: cliente.motor, id, ...(await cliente.fechar(id)) };
  }
}

// Resumo usado pelo Criador: mostra o motor e se está conectado, sem segredo.
export async function resumoNavegador(navegadores, owner) {
  try {
    const p = await navegadores.publico(owner);
    const conectado = p.motor === 'dolphin' ? p.dolphin.conectado : p.motor === 'adspower' ? p.adspower.conectado : true;
    return { motor: p.motor, aparelho: p.aparelho, aparelhos: p.aparelhos, conectado, extensao: p.extensao, cloaker: p.cloaker };
  } catch {
    return { motor: 'companion', aparelho: PADRAO.aparelho, aparelhos: APARELHOS, conectado: true, extensao: true, cloaker: true };
  }
}

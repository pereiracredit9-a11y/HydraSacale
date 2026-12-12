// Pool de proxies por usuário: cadastro, importação em lote, teste de alcance,
// rotação de sessão e queima. Segredo nunca sai do servidor — a tela só recebe
// o endereço mascarado e a informação de que existe credencial.
import net from 'node:net';
import {randomUUID} from 'node:crypto';
import {parseProxy, parseLote, mascararProxy, proxyUrl, reconhecerPrefixoSessao, trocarSessao} from './proxy-parse.mjs';

const CHAVE_POOL = 'proxies-pool';
const CHAVE_ROTA = 'proxies-roteamento';
// Vínculo conta → proxy. A vaga é liberada no fim do lote, mas o vínculo fica:
// a mesma conta sempre volta para a mesma saída de IP, que é o que o Instagram
// usa para reconhecer o aparelho.
const CHAVE_VINC = 'proxies-vinculos';
const MAX_PROXIES = 200;
const MAX_VINCULOS = 5000;
const MAX_CONTAS = 50;
const TIPOS = new Set(['estatica', 'rotativa']);
const ROTEAMENTO_PADRAO = {modo: 'proxy', usarProxyCriacao: true, rotearGraphApi: true, fallbackPool: true};

const falha = (mensagem, status = 400) => Object.assign(Error(mensagem), {status});
const texto = (valor, limite) => String(valor ?? '').trim().slice(0, limite);
const contaInteira = (valor, minimo, maximo, campo) => {
  const n = Number(valor);
  if (!Number.isSafeInteger(n) || n < minimo || n > maximo) throw falha(`${campo} precisa ser um número entre ${minimo} e ${maximo}.`);
  return n;
};

function retrato(p) {
  return {
    id: p.id,
    nome: p.nome,
    endereco: mascararProxy(p.proxy),
    esquema: p.proxy.scheme,
    host: p.proxy.host,
    porta: p.proxy.port,
    temCredencial: Boolean(p.proxy.username || p.proxy.password),
    pais: p.pais,
    tipo: p.tipo,
    maxContas: p.maxContas,
    primario: p.primario === true,
    status: p.status,
    latenciaMs: Number.isFinite(p.latenciaMs) ? p.latenciaMs : null,
    ultimoIp: p.ultimoIp || '',
    testadoEm: p.testadoEm || null,
    queimadaEm: p.queimadaEm || null,
    queimadaMotivo: p.queimadaMotivo || '',
    criadaEm: p.criadaEm,
    contas: Array.isArray(p.contas) ? [...p.contas] : [],
    ocupacao: Array.isArray(p.contas) ? p.contas.length : 0,
  };
}

function montar(entrada, atual = {}) {
  const nome = texto(entrada.nome, 40) || atual.nome || 'Proxy';
  const alvo = entrada.proxy ?? entrada.servidor ?? entrada.endereco;
  const proxy = alvo ? parseProxy(alvo) : atual.proxy;
  if (!proxy) throw falha('Informe o servidor do proxy (host:porta, com ou sem usuário e senha).');
  const tipo = TIPOS.has(entrada.tipo) ? entrada.tipo : (atual.tipo || 'estatica');
  return {
    id: atual.id || randomUUID(),
    nome,
    proxy,
    pais: texto(entrada.pais ?? atual.pais, 30),
    tipo,
    maxContas: contaInteira(entrada.maxContas ?? atual.maxContas ?? 5, 1, MAX_CONTAS, 'Contas por proxy'),
    primario: entrada.primario === undefined ? atual.primario === true : entrada.primario === true,
    status: atual.status || 'ativa',
    latenciaMs: atual.latenciaMs ?? null,
    ultimoIp: atual.ultimoIp || '',
    testadoEm: atual.testadoEm || null,
    queimadaEm: atual.queimadaEm || null,
    queimadaMotivo: atual.queimadaMotivo || '',
    criadaEm: atual.criadaEm || new Date().toISOString(),
    contas: Array.isArray(atual.contas) ? [...atual.contas] : [],
  };
}

function erroDeRede(e) {
  const codigo = String(e?.code || '');
  const mapa = {
    ECONNREFUSED: 'A porta respondeu com recusa de conexão.',
    ENOTFOUND: 'O host do proxy não existe ou não resolve.',
    EHOSTUNREACH: 'O host do proxy está inacessível.',
    ENETUNREACH: 'A rede não alcança o host do proxy.',
    ETIMEDOUT: 'Sem resposta dentro do tempo limite.',
    ECONNRESET: 'A conexão foi encerrada pelo proxy.',
  };
  return mapa[codigo] || `Falha de conexão${codigo ? ` (${codigo})` : ''}.`;
}

// Teste de alcance: abre TCP até host:porta e mede o tempo. Não autentica no proxy —
// alcance não é autorização, e a tela mostra exatamente isso.
export function testarTcp(host, porta, tempoLimiteMs = 6000) {
  return new Promise((resolve) => {
    const inicio = Date.now();
    const socket = net.connect({host, port: porta});
    let encerrado = false;
    const fim = (resultado) => {
      if (encerrado) return;
      encerrado = true;
      try {
        socket.destroy();
      } catch {}
      resolve(resultado);
    };
    socket.setTimeout(tempoLimiteMs);
    socket.once('connect', () => fim({ok: true, latenciaMs: Date.now() - inicio}));
    socket.once('timeout', () => fim({ok: false, latenciaMs: null, erro: erroDeRede({code: 'ETIMEDOUT'})}));
    socket.once('error', (e) => fim({ok: false, latenciaMs: null, erro: erroDeRede(e)}));
  });
}

export class Proxies {
  constructor(workspace) {
    this.w = workspace;
  }

  async ler(owner) {
    const lista = await this.w.ler(CHAVE_POOL, owner, []);
    return Array.isArray(lista) ? lista : [];
  }

  async gravar(owner, lista) {
    await this.w.salvar(CHAVE_POOL, owner, lista.slice(0, MAX_PROXIES));
  }

  // Contas que já saíram por um proxy. Serve só para reencontrar a mesma saída.
  async vinculos(owner) {
    const salvo = await this.w.ler(CHAVE_VINC, owner, {});
    return salvo && typeof salvo === 'object' && !Array.isArray(salvo) ? salvo : {};
  }

  async gravarVinculos(owner, mapa) {
    const chaves = Object.keys(mapa || {});
    const cortado = chaves.length > MAX_VINCULOS
      ? Object.fromEntries(chaves.slice(-MAX_VINCULOS).map((k) => [k, mapa[k]]))
      : mapa;
    await this.w.salvar(CHAVE_VINC, owner, cortado);
  }

  // Sai o vínculo de quem aponta para uma proxy que não existe mais ou foi queimada.
  async limparVinculos(owner, lista, mapa) {
    const validas = new Set((lista || []).filter((p) => p.status === 'ativa').map((p) => p.id));
    let mudou = false;
    for (const [conta, id] of Object.entries(mapa || {})) {
      if (!validas.has(id)) {
        delete mapa[conta];
        mudou = true;
      }
    }
    if (mudou) await this.gravarVinculos(owner, mapa);
    return mapa;
  }

  // Uso interno do servidor (navegadores anti-detect): item completo, com credencial.
  async detalhe(owner, id) {
    const lista = await this.ler(owner);
    return lista.find((p) => p.id === id) || null;
  }

  async listar(owner) {
    const lista = await this.ler(owner);
    return {
      proxies: lista.map(retrato),
      roteamento: await this.roteamento(owner),
      resumo: {
        total: lista.length,
        ativas: lista.filter((p) => p.status === 'ativa').length,
        queimadas: lista.filter((p) => p.status === 'queimada').length,
        rotativas: lista.filter((p) => p.tipo === 'rotativa').length,
        capacidade: lista.filter((p) => p.status !== 'queimada').reduce((n, p) => n + p.maxContas, 0),
      },
    };
  }

  async criar(owner, corpo = {}) {
    const lista = await this.ler(owner);
    if (lista.length >= MAX_PROXIES) throw falha(`O pool aceita até ${MAX_PROXIES} proxies.`, 409);
    const novo = montar(corpo);
    const repetido = lista.find((p) => p.proxy.host === novo.proxy.host && p.proxy.port === novo.proxy.port && p.proxy.username === novo.proxy.username);
    if (repetido) throw falha('Este proxy já está no pool.', 409);
    lista.unshift(novo);
    await this.gravar(owner, lista);
    return retrato(novo);
  }

  async atualizar(owner, id, corpo = {}) {
    const lista = await this.ler(owner);
    const indice = lista.findIndex((p) => p.id === id);
    if (indice < 0) throw falha('Proxy não encontrado.', 404);
    const atualizado = montar({...corpo, proxy: corpo.proxy === undefined ? undefined : corpo.proxy}, lista[indice]);
    lista[indice] = atualizado;
    await this.gravar(owner, lista);
    return retrato(atualizado);
  }

  async remover(owner, id) {
    const lista = await this.ler(owner);
    const restante = lista.filter((p) => p.id !== id);
    if (restante.length === lista.length) throw falha('Proxy não encontrado.', 404);
    await this.gravar(owner, restante);
    return {ok: true};
  }

  async importar(owner, textoLote) {
    const lista = await this.ler(owner);
    const {proxies, invalidas} = parseLote(textoLote);
    if (!proxies.length) throw falha('Nenhuma linha válida para importar.');
    const vistos = new Set(lista.map((p) => `${p.proxy.host}|${p.proxy.port}|${p.proxy.username}`));
    let adicionadas = 0;
    let repetidas = 0;

    for (const proxy of proxies) {
      if (lista.length >= MAX_PROXIES) break;
      const chave = `${proxy.host}|${proxy.port}|${proxy.username}`;
      if (vistos.has(chave)) {
        repetidas += 1;
        continue;
      }
      vistos.add(chave);
      lista.push(montar({nome: `Proxy ${lista.length + 1}`, proxy: proxy.url}));
      adicionadas += 1;
    }

    await this.gravar(owner, lista);
    return {adicionadas, repetidas, invalidas, total: lista.length};
  }

  async testar(owner, id) {
    const lista = await this.ler(owner);
    const alvo = lista.find((p) => p.id === id);
    if (!alvo) throw falha('Proxy não encontrado.', 404);
    const resultado = await testarTcp(alvo.proxy.host, alvo.proxy.port);
    alvo.latenciaMs = resultado.latenciaMs;
    alvo.testadoEm = new Date().toISOString();
    if (resultado.ok) {
      alvo.status = 'ativa';
    } else {
      alvo.status = 'queimada';
      alvo.queimadaEm = new Date().toISOString();
      alvo.queimadaMotivo = resultado.erro;
    }
    await this.gravar(owner, lista);
    return {ok: resultado.ok, erro: resultado.erro || '', latenciaMs: resultado.latenciaMs, proxy: retrato(alvo)};
  }

  async rotacionar(owner, id) {
    const lista = await this.ler(owner);
    const alvo = lista.find((p) => p.id === id);
    if (!alvo) throw falha('Proxy não encontrado.', 404);
    if (alvo.tipo !== 'rotativa') throw falha('Só proxy rotativo troca de sessão. Mude o tipo ou edite a credencial.');
    reconhecerPrefixoSessao(alvo.proxy.username);
    alvo.proxy.username = trocarSessao(alvo.proxy.username);
    // A URL é o que vai para o navegador/publicação: precisa refletir a sessão nova.
    alvo.proxy.url = proxyUrl(alvo.proxy);
    alvo.status = 'ativa';
    alvo.testadoEm = null;
    alvo.latenciaMs = null;
    await this.gravar(owner, lista);
    return retrato(alvo);
  }

  async queimar(owner, id, motivo = '') {
    const lista = await this.ler(owner);
    const alvo = lista.find((p) => p.id === id);
    if (!alvo) throw falha('Proxy não encontrado.', 404);
    alvo.status = 'queimada';
    alvo.queimadaEm = new Date().toISOString();
    alvo.queimadaMotivo = texto(motivo, 120) || 'Queimada manualmente.';
    await this.gravar(owner, lista);
    return retrato(alvo);
  }

  // Reserva uma vaga no proxy para a conta que vai nascer. A conta é o @ (ou um
  // apelido do lote) e fica registrada no proxy até ser liberada — é o que impede
  // duas contas saírem pelo mesmo IP além da capacidade. A saída escolhida fica
  // gravada em vínculo: a mesma conta sempre volta para o mesmo IP.
  async reservar(owner, {conta, proxyId = null} = {}) {
    const nome = texto(conta, 40);
    if (!nome) throw falha('Informe a conta que vai usar o proxy.');
    const lista = await this.ler(owner);
    const vinculos = await this.limparVinculos(owner, lista, await this.vinculos(owner));
    const vaga = (p) => p.status === 'ativa' && (p.contas || []).length < p.maxContas;
    let alvo = proxyId ? lista.find((p) => p.id === proxyId) : null;
    if (proxyId && !alvo) throw falha('Proxy não encontrada.', 404);
    if (proxyId && !vaga(alvo)) throw falha(`A proxy "${alvo.nome}" não tem vaga livre (${alvo.contas.length}/${alvo.maxContas}).`, 409);
    // Conta conhecida: volta para a saída que ela já usou, mesmo que a vaga tenha
    // sido liberada no fim do lote anterior.
    if (!alvo) alvo = lista.find((p) => p.id === vinculos[nome] && p.status === 'ativa') || null;
    if (!alvo) {
      const livres = lista.filter(vaga).sort((a, b) => (a.contas.length - b.contas.length) || (b.primario - a.primario));
      alvo = livres[0] || null;
    }
    if (!alvo) throw falha('Nenhuma proxy do pool tem vaga livre. Teste o pool ou aumente a capacidade.', 409);
    alvo.contas = alvo.contas || [];
    if (!alvo.contas.includes(nome)) alvo.contas.push(nome);
    await this.gravar(owner, lista);
    if (vinculos[nome] !== alvo.id) {
      vinculos[nome] = alvo.id;
      await this.gravarVinculos(owner, vinculos);
    }
    return retrato(alvo);
  }

  async liberar(owner, {conta, proxyId = null} = {}) {
    const nome = texto(conta, 40);
    const lista = await this.ler(owner);
    const alvos = proxyId ? lista.filter((p) => p.id === proxyId) : lista;
    let liberadas = 0;
    for (const p of alvos) {
      const antes = (p.contas || []).length;
      p.contas = (p.contas || []).filter((c) => c !== nome);
      if (p.contas.length !== antes) liberadas += 1;
    }
    await this.gravar(owner, lista);
    return {liberadas};
  }

  async limparQueimadas(owner) {
    const lista = await this.ler(owner);
    const restante = lista.filter((p) => p.status !== 'queimada');
    const removidas = lista.length - restante.length;
    await this.gravar(owner, restante);
    return {removidas, total: restante.length};
  }

  async roteamento(owner) {
    const salvo = await this.w.ler(CHAVE_ROTA, owner, null);
    return {...ROTEAMENTO_PADRAO, ...(salvo && typeof salvo === 'object' ? salvo : {})};
  }

  async salvarRoteamento(owner, corpo = {}) {
    const atual = await this.roteamento(owner);
    const novo = {
      modo: corpo.modo === 'direto' ? 'direto' : 'proxy',
      usarProxyCriacao: corpo.usarProxyCriacao === undefined ? atual.usarProxyCriacao : corpo.usarProxyCriacao === true,
      rotearGraphApi: corpo.rotearGraphApi === undefined ? atual.rotearGraphApi : corpo.rotearGraphApi === true,
      fallbackPool: corpo.fallbackPool === undefined ? atual.fallbackPool : corpo.fallbackPool === true,
    };
    await this.w.salvar(CHAVE_ROTA, owner, novo);
    return novo;
  }
}

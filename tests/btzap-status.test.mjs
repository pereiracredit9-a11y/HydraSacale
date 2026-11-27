// Testes de ferramentas/btzap-status.mjs com fetch e leitura de arquivo simulados.
// Nenhuma chamada de rede real e nenhum arquivo real de configuração é lido.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  parseEnv,
  validarConfig,
  lerConfig,
  consultarStatus,
  resumirStatus,
  executar,
  caminhoEnvPadrao,
  CAMINHO_STATUS,
} from '../ferramentas/btzap-status.mjs';

const TOKEN = 'tok-ficticio-1234567890abcdef';
const ENV_OK = `# config de teste\nBTZAP_URL=https://server.btzap.com.br\nBTZAP_INSTANCIA=minha-instancia\nBTZAP_TOKEN="${TOKEN}"\n`;

const RESPOSTA_OK = {
  instance: {
    id: 'r183e2ef9597845',
    token: TOKEN,
    name: 'minha-instancia',
    status: 'connected',
    profileName: 'Meu WhatsApp',
    qrcode: 'data:image/png;base64,QRSECRETO',
    paircode: 'PAIR-SECRETO',
    owner: '5511999998888',
    isBusiness: false,
  },
  status: { connected: true, loggedIn: true, jid: { user: '5511999998888', server: 's.whatsapp.net' } },
};

function respostaJson(corpo, status = 200, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k) => headers[k.toLowerCase()] ?? null },
    json: async () => corpo,
  };
}

function fetchFalso(resposta) {
  const chamadas = [];
  const fn = async (url, opcoes) => {
    chamadas.push({ url, opcoes });
    if (typeof resposta === 'function') return resposta(url, opcoes);
    return resposta;
  };
  fn.chamadas = chamadas;
  return fn;
}

const lerArquivoFalso = (texto) => async () => texto;

async function rodar({ env = ENV_OK, fetchImpl, timeoutMs } = {}) {
  const out = [];
  const err = [];
  const codigo = await executar({
    caminho: 'C:/falso/.btzap/btzap.env',
    lerArquivo: lerArquivoFalso(env),
    fetchImpl,
    timeoutMs,
    saida: (t) => out.push(t),
    erro: (t) => err.push(t),
  });
  return { codigo, out: out.join('\n'), err: err.join('\n') };
}

test('caminho padrão fica em USERPROFILE/.btzap/btzap.env', () => {
  assert.equal(caminhoEnvPadrao({ USERPROFILE: 'C:/Users/x' }), path.join('C:/Users/x', '.btzap', 'btzap.env'));
});

test('parseEnv entende comentários, aspas, export, BOM e CRLF', () => {
  const v = parseEnv(`\uFEFF# c\r\nexport BTZAP_URL=https://server.btzap.com.br\r\nBTZAP_INSTANCIA='a b'\r\nBTZAP_TOKEN="x=y"\r\n`);
  assert.deepEqual(v, { BTZAP_URL: 'https://server.btzap.com.br', BTZAP_INSTANCIA: 'a b', BTZAP_TOKEN: 'x=y' });
});

test('faz somente GET em /instance/status com header token, HTTPS e redirect bloqueado', async () => {
  const f = fetchFalso(respostaJson(RESPOSTA_OK));
  const { codigo } = await rodar({ fetchImpl: f });
  assert.equal(codigo, 0);
  assert.equal(f.chamadas.length, 1);
  const { url, opcoes } = f.chamadas[0];
  assert.equal(url, `https://server.btzap.com.br${CAMINHO_STATUS}`);
  assert.equal(opcoes.method, 'GET');
  assert.equal(opcoes.headers.token, TOKEN);
  assert.equal(opcoes.body, undefined);
  assert.equal(opcoes.redirect, 'error');
  assert.ok(opcoes.signal instanceof AbortSignal);
  assert.ok(!url.includes(TOKEN), 'token não vai na URL');
});

test('ignora caminho extra em BTZAP_URL e mantém o endpoint de status', () => {
  const c = validarConfig({ BTZAP_URL: 'https://server.btzap.com.br/send/text?x=1', BTZAP_INSTANCIA: 'i', BTZAP_TOKEN: 't' });
  assert.equal(c.endpoint.href, 'https://server.btzap.com.br/instance/status');
});

test('saída mostra só campos permitidos e nunca token, qrcode, paircode, owner ou jid', async () => {
  const { out, err } = await rodar({ fetchImpl: fetchFalso(respostaJson(RESPOSTA_OK)) });
  const tudo = out + err;
  assert.match(out, /Estado:\s+connected/);
  assert.match(out, /Conectado:\s+sim/);
  assert.match(out, /WhatsApp vinculado:\s+sim/);
  for (const proibido of [TOKEN, 'QRSECRETO', 'PAIR-SECRETO', '5511999998888']) {
    assert.ok(!tudo.includes(proibido), `não pode aparecer: ${proibido.slice(0, 6)}…`);
  }
});

test('desconectado retorna código 2', async () => {
  const corpo = { instance: { name: 'minha-instancia', status: 'disconnected', lastDisconnectReason: 'logout' }, status: { connected: false, loggedIn: false, jid: null } };
  const { codigo, out } = await rodar({ fetchImpl: fetchFalso(respostaJson(corpo)) });
  assert.equal(codigo, 2);
  assert.match(out, /Conectado:\s+não/);
  assert.match(out, /Motivo:\s+logout/);
});

test('avisa quando o token é de outra instância', async () => {
  const corpo = { instance: { id: 'outra', name: 'outra', status: 'connected' }, status: { connected: true } };
  const { out } = await rodar({ fetchImpl: fetchFalso(respostaJson(corpo)) });
  assert.match(out, /não pertence à instância/);
});

test('recusa HTTP e domínio fora da BTZap sem chamar fetch', async () => {
  for (const url of ['http://server.btzap.com.br', 'https://evil.example.com', 'https://btzap.com.br.evil.com', 'https://u:p@server.btzap.com.br', 'nao-e-url']) {
    const f = fetchFalso(respostaJson(RESPOSTA_OK));
    const { codigo, err } = await rodar({ env: `BTZAP_URL=${url}\nBTZAP_INSTANCIA=i\nBTZAP_TOKEN=${TOKEN}`, fetchImpl: f });
    assert.equal(codigo, 1, url);
    assert.equal(f.chamadas.length, 0, url);
    assert.ok(!err.includes(TOKEN));
  }
});

test('variáveis ausentes e token com quebra de linha são recusados', async () => {
  const f = fetchFalso(respostaJson(RESPOSTA_OK));
  const r = await rodar({ env: 'BTZAP_URL=https://server.btzap.com.br\nBTZAP_INSTANCIA=i\n', fetchImpl: f });
  assert.equal(r.codigo, 1);
  assert.match(r.err, /BTZAP_TOKEN/);
  assert.throws(() => validarConfig({ BTZAP_URL: 'https://server.btzap.com.br', BTZAP_INSTANCIA: 'i', BTZAP_TOKEN: 'ab\tcd' }), /controle/);
  assert.equal(f.chamadas.length, 0);
});

test('erros HTTP não expõem corpo nem token', async () => {
  const corpoEcoado = { error: `token ${TOKEN} inválido` };
  for (const [status, re] of [[401, /401/], [404, /404/], [500, /HTTP 500/]]) {
    const { codigo, err } = await rodar({ fetchImpl: fetchFalso(respostaJson(corpoEcoado, status)) });
    assert.equal(codigo, 1);
    assert.match(err, re);
    assert.ok(!err.includes(TOKEN));
  }
  const r = await rodar({ fetchImpl: fetchFalso(respostaJson({}, 429, { 'retry-after': '3' })) });
  assert.match(r.err, /429.*3 s/);
});

test('falha de rede com token na mensagem não vaza o token', async () => {
  const f = fetchFalso(() => {
    throw Object.assign(new TypeError(`fetch failed para ${TOKEN}`), { cause: { code: 'ENOTFOUND' } });
  });
  const { codigo, err } = await rodar({ fetchImpl: f });
  assert.equal(codigo, 1);
  assert.match(err, /ENOTFOUND/);
  assert.ok(!err.includes(TOKEN));
});

test('timeout aborta a chamada', async () => {
  const f = fetchFalso((url, { signal }) => new Promise((_, rej) => {
    signal.addEventListener('abort', () => rej(signal.reason));
  }));
  const { codigo, err } = await rodar({ fetchImpl: f, timeoutMs: 30 });
  assert.equal(codigo, 1);
  assert.match(err, /timeout/);
});

test('resposta não JSON vira erro limpo', async () => {
  const resp = { ok: true, status: 200, headers: { get: () => null }, json: async () => { throw new SyntaxError(TOKEN); } };
  const { codigo, err } = await rodar({ fetchImpl: fetchFalso(resp) });
  assert.equal(codigo, 1);
  assert.match(err, /JSON/);
  assert.ok(!err.includes(TOKEN));
});

test('arquivo de configuração ausente dá mensagem clara', async () => {
  const lerArquivo = async () => { throw Object.assign(new Error('nope'), { code: 'ENOENT' }); };
  await assert.rejects(lerConfig('C:/falso/btzap.env', { lerArquivo }), /não encontrado/);
});

test('consultarStatus recusa endpoint sem HTTPS', async () => {
  const f = fetchFalso(respostaJson(RESPOSTA_OK));
  await assert.rejects(consultarStatus({ endpoint: new URL('http://server.btzap.com.br/instance/status'), token: TOKEN }, { fetchImpl: f }), /HTTPS/);
  assert.equal(f.chamadas.length, 0);
});

test('resumirStatus tolera resposta vazia', () => {
  const r = resumirStatus({}, 'x');
  assert.equal(r.conectado, null);
  assert.equal(r.instanciaConfere, null);
});

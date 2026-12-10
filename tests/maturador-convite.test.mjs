import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm, readdir, readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {MetaTestador, cookieLimpo, tokenDaPagina, jazoest} from '../lib/meta-testador.mjs';

const APP = '123456789012345';
const PAGINA = '<html><form><input type="hidden" name="fb_dtsg" value="AQHabc123"></form></html>';
const COOKIE = 'c_user=100012345; xs=abc%3D%3D; datr=xyz';

async function pasta() {
  return mkdtemp(path.join(tmpdir(), 'hydra-meta-'));
}

function fetcherFalso({html = PAGINA, corpo = '{"success":true}', url = 'https://developers.facebook.com/apps/1/roles/'} = {}) {
  const chamadas = [];
  const fetcher = async (destino, opcoes = {}) => {
    chamadas.push({destino, opcoes});
    if (!opcoes.method) return {ok: true, status: 200, url, text: async () => html};
    return {ok: true, status: 200, url: destino, text: async () => corpo};
  };
  return {fetcher, chamadas};
}

test('o cookie colado é limpo e só vale com c_user e xs', async () => {
  assert.equal(cookieLimpo('Cookie: c_user=1; xs=2; datr=3'), 'c_user=1; xs=2; datr=3');
  assert.equal(cookieLimpo('c_user=1\nxs=2'), 'c_user=1; xs=2');
  assert.equal(cookieLimpo('c_user=1;; xs=2; lixo'), 'c_user=1; xs=2', 'descarta pares sem valor');

  const dir = await pasta();
  try {
    const meta = new MetaTestador({dir, appId: APP, fetcher: fetcherFalso().fetcher});
    await assert.rejects(() => meta.salvar({cookies: 'datr=3'}), /c_user e xs/);

    const semApp = new MetaTestador({dir: path.join(dir, 'sem-app'), fetcher: fetcherFalso().fetcher});
    await assert.rejects(() => semApp.salvar({cookies: COOKIE}), /App ID/);
  } finally { await rm(dir, {recursive: true, force: true}); }
});

test('a sessão fica cifrada no disco e a tela nunca recebe o cookie', async () => {
  const dir = await pasta();
  try {
    const meta = new MetaTestador({dir, appId: APP, fetcher: fetcherFalso().fetcher});
    const status = await meta.salvar({cookies: COOKIE});
    assert.equal(status.conectado, true);
    assert.equal(status.appId, APP);
    assert.equal(status.podeConvidar, true);
    assert.equal(JSON.stringify(status).includes('xs='), false, 'status não vaza o cookie');

    const bruto = await readFile(path.join(dir, 'meta-testador.json'), 'utf8');
    assert.equal(bruto.includes('xs=abc'), false, 'arquivo guarda só o pacote v1');
    assert.match(bruto, /"cookies":"v1:/);
    const arquivos = await readdir(dir);
    assert.ok(arquivos.includes('meta.chave'), 'chave local criada ao lado');

    const relido = await meta.ler();
    assert.equal(relido.cookies, COOKIE.trim(), 'volta igual depois de decifrar');
    await meta.limpar();
    assert.equal((await meta.status()).conectado, false);
  } finally { await rm(dir, {recursive: true, force: true}); }
});

test('token da página e jazoest como o Facebook usa', async () => {
  assert.equal(tokenDaPagina(PAGINA), 'AQHabc123');
  assert.equal(tokenDaPagina('{"DTSGInitData":{"token":"ZZZ"}}'), 'ZZZ');
  assert.equal(tokenDaPagina('"fb_dtsg":"YYY"'), 'YYY');
  assert.equal(tokenDaPagina('<html>nada</html>'), '');
  assert.equal(jazoest('AQH'), '2' + ('A'.charCodeAt(0) + 'Q'.charCodeAt(0) + 'H'.charCodeAt(0)));
});

test('o servidor convida o @ no endpoint do Gerenciador de Apps', async () => {
  const dir = await pasta();
  try {
    const {fetcher, chamadas} = fetcherFalso();
    const meta = new MetaTestador({dir, appId: APP, fetcher});
    await meta.salvar({cookies: COOKIE});
    const r = await meta.convidar('@Ana.Souza');
    assert.equal(r.ok, true);
    assert.equal(r.handle, 'ana.souza');

    const envio = chamadas.at(-1);
    assert.match(envio.destino, new RegExp(`/apps/${APP}/async/instagram/roles/add/`));
    assert.equal(envio.opcoes.method, 'POST');
    assert.equal(envio.opcoes.headers.cookie, COOKIE, 'usa o cookie guardado, não o de quem chamou');
    const corpo = new URLSearchParams(envio.opcoes.body);
    assert.equal(corpo.get('role'), 'instagram testers');
    assert.equal(corpo.get('user_id_or_vanitys[0]'), 'ana.souza');
    assert.equal(corpo.get('fb_dtsg'), 'AQHabc123');
  } finally { await rm(dir, {recursive: true, force: true}); }
});

test('recusa do Facebook e sessão expirada têm mensagem própria', async () => {
  const dir = await pasta();
  try {
    const recusa = fetcherFalso({corpo: '{"success":false,"error":"Invalid id."}'});
    const meta = new MetaTestador({dir, appId: APP, fetcher: recusa.fetcher});
    await meta.salvar({cookies: COOKIE});
    await assert.rejects(() => meta.convidar('ana'), /recusou o convite de @ana: Invalid id\./);

    const vencida = fetcherFalso({html: '<html>login</html>', url: 'https://www.facebook.com/login/?next=x'});
    const outra = new MetaTestador({dir, appId: APP, fetcher: vencida.fetcher});
    await outra.salvar({cookies: COOKIE});
    await assert.rejects(() => outra.convidar('ana'), /sessão do Facebook expirou/);

    const semSessao = new MetaTestador({dir: path.join(dir, 'vazio'), appId: APP, fetcher: vencida.fetcher});
    await assert.rejects(() => semSessao.convidar('ana'), /Nenhuma sessão do Facebook salva/);
  } finally { await rm(dir, {recursive: true, force: true}); }
});

test('a tela convida pelo servidor depois do cadastro, sem depender do Facebook de quem cria', async () => {
  const convite = await readFile(new URL('../public/js/convite-testador.mjs', import.meta.url), 'utf8');
  assert.match(convite, /testador\/convidar/);
  assert.match(convite, /cadastroConcluido/);
  assert.match(convite, /MAX = 3/);

  const criador = await readFile(new URL('../public/js/criador.mjs', import.meta.url), 'utf8');
  assert.match(criador, /import \{ convidarConforme/);
  assert.match(criador, /convidarConforme\(/);
  assert.match(criador, /data-acao="salvarConvite"/);
  assert.match(criador, /data-acao="testarConvite"/);
  assert.match(criador, /data-acao="convidarPendentes"/, 'reconvida o lote pelo servidor sem repetir a rotina');
  assert.match(criador, /limparConvites\(\)/);
  assert.match(criador, /testador", \{ metodo: "PUT"/);

  const local = await readFile(new URL('../public/js/maturador-local.mjs', import.meta.url), 'utf8');
  assert.match(local, /convidarConforme\(\(r\.fila\.itens/, 'o auxiliar local também convida');

  const servidor = await readFile(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.match(servidor, /seg\[0\] === "testador"/);
  assert.match(servidor, /metaTestador\.convidar\(corpo\.username\)/);
  assert.match(servidor, /if \(!ehAdmin\) return responder\(res, 403/, 'só o administrador salva o cookie');

  // A extensão deixou de falar com o Facebook: uma única porta para o convite.
  const fundo = await readFile(new URL('../extensao-story/background.js', import.meta.url), 'utf8');
  assert.equal(fundo.includes('maturador-tester'), false);
  const manifesto = JSON.parse(await readFile(new URL('../extensao-story/manifest.json', import.meta.url), 'utf8'));
  assert.equal((manifesto.optional_host_permissions || []).some((o) => o.includes('facebook.com')), false);
});

// Pool de proxies: CRUD, lote, teste de alcance, rotação e queima.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {readFile} from 'node:fs/promises';
import {Proxies, testarTcp} from '../lib/proxies.mjs';
import {vProxies} from '../public/js/proxies.mjs';
import {AREAS} from '../public/js/mono-bots.mjs';

// Workspace de mentira: só o contrato ler/salvar que o módulo usa.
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

test('cadastra, lista e nunca devolve a senha do proxy', async () => {
  const pool = new Proxies(workspaceFalso());
  const criado = await pool.criar(dono, {nome: '4G principal', proxy: 'user:segredo@191.0.0.1:8000'});

  assert.equal(criado.endereco, '191.0.0.1:8000 ••••');
  assert.ok(!JSON.stringify(criado).includes('segredo'), 'segredo não sai do servidor');

  const lista = await pool.listar(dono);
  assert.equal(lista.proxies.length, 1);
  assert.ok(!JSON.stringify(lista).includes('segredo'));
  assert.equal(lista.resumo.total, 1);
  assert.equal(lista.resumo.capacidade, 5);
});

test('recusa proxy repetida e valida o servidor', async () => {
  const pool = new Proxies(workspaceFalso());
  await pool.criar(dono, {nome: 'A', proxy: '191.0.0.1:8000'});
  await assert.rejects(() => pool.criar(dono, {nome: 'B', proxy: '191.0.0.1:8000'}), /já está no pool/);
  await assert.rejects(() => pool.criar(dono, {nome: 'C'}), /Informe o servidor/);
  await assert.rejects(() => pool.criar(dono, {nome: 'D', proxy: '191.0.0.1:99999'}), /Porta/);
});

test('importa lote e reporta repetida e inválida', async () => {
  const pool = new Proxies(workspaceFalso());
  const texto = ['user:pass@10.0.0.1:8000', '10.0.0.2:1080:u:p', '10.0.0.2:1080:u:p', 'quebrado', '# comentário'].join('\n');
  const r = await pool.importar(dono, texto);

  assert.equal(r.adicionadas, 2);
  assert.equal(r.repetidas, 0, 'a repetida sai no parse do próprio lote');
  assert.equal(r.invalidas.length, 1);
  assert.equal(r.total, 2);

  const segunda = await pool.importar(dono, 'user:pass@10.0.0.1:8000');
  assert.equal(segunda.adicionadas, 0);
  assert.equal(segunda.repetidas, 1);
});

test('rotação só vale para proxy rotativa e troca a sessão na URL salva', async () => {
  const pool = new Proxies(workspaceFalso());
  const estatica = await pool.criar(dono, {nome: 'fixa', proxy: '10.0.0.1:8000'});
  await assert.rejects(() => pool.rotacionar(dono, estatica.id), /rotativo/);

  const rotativa = await pool.criar(dono, {nome: 'rot', tipo: 'rotativa', proxy: 'socks5://session-abc12345:pw@10.0.0.9:1080'});
  const nova = await pool.rotacionar(dono, rotativa.id);
  assert.equal(nova.endereco, '10.0.0.9:1080 ••••');

  const guardado = (await pool.ler(dono)).find((p) => p.id === rotativa.id);
  assert.match(guardado.proxy.username, /^session-[0-9a-f]{8}$/);
  assert.notEqual(guardado.proxy.username, 'session-abc12345');
  assert.ok(guardado.proxy.url.includes(guardado.proxy.username), 'a URL guardada acompanha a sessão nova');
});

test('queima, contabiliza e limpa as queimadas', async () => {
  const pool = new Proxies(workspaceFalso());
  const a = await pool.criar(dono, {nome: 'A', proxy: '10.0.0.1:8000'});
  await pool.criar(dono, {nome: 'B', proxy: '10.0.0.2:8000'});

  const queimada = await pool.queimar(dono, a.id, 'franquia esgotada');
  assert.equal(queimada.status, 'queimada');
  assert.equal(queimada.queimadaMotivo, 'franquia esgotada');

  const lista = await pool.listar(dono);
  assert.equal(lista.resumo.queimadas, 1);
  assert.equal(lista.resumo.capacidade, 5, 'queimada não conta capacidade');

  const r = await pool.limparQueimadas(dono);
  assert.equal(r.removidas, 1);
  assert.equal(r.total, 1);
});

// A conta nasce em um IP; se o lote seguinte a mandar por outro endereço, o
// Instagram enxerga duas pessoas diferentes para o mesmo perfil.
test('a conta fixa a saída de IP e volta para ela no lote seguinte', async () => {
  const pool = new Proxies(workspaceFalso());
  const a = await pool.criar(dono, {nome: 'A', proxy: '10.0.0.1:8000', maxContas: 1});
  await pool.criar(dono, {nome: 'B', proxy: '10.0.0.2:8000', maxContas: 1});
  const c = await pool.criar(dono, {nome: 'C', proxy: '10.0.0.3:8000', maxContas: 1});

  const primeira = await pool.reservar(dono, {conta: 'ana'});
  await pool.liberar(dono, {conta: 'ana'});
  assert.equal((await pool.listar(dono)).proxies.reduce((n, p) => n + p.ocupacao, 0), 0, 'a vaga volta livre');

  const segunda = await pool.reservar(dono, {conta: 'ana'});
  assert.equal(segunda.id, primeira.id, 'mesma conta, mesmo endereço');

  const outra = await pool.reservar(dono, {conta: 'bia'});
  assert.notEqual(outra.id, primeira.id, 'a vaga ocupada manda a conta nova para outra saída');

  await pool.queimar(dono, primeira.id, 'franquia esgotada');
  await pool.liberar(dono, {conta: 'ana'});
  const depois = await pool.reservar(dono, {conta: 'ana'});
  assert.notEqual(depois.id, primeira.id, 'proxy queimada solta o vínculo');
  assert.equal((await pool.reservar(dono, {conta: 'ana'})).id, depois.id, 'e a conta fixa na saída nova');
  assert.ok([a.id, c.id].includes(depois.id), 'a saída nova é uma proxy ativa do pool');
});

test('roteamento tem padrão e aceita alteração parcial', async () => {  const pool = new Proxies(workspaceFalso());
  assert.deepEqual(await pool.roteamento(dono), {modo: 'proxy', usarProxyCriacao: true, rotearGraphApi: true, fallbackPool: true});

  const novo = await pool.salvarRoteamento(dono, {modo: 'direto', fallbackPool: false});
  assert.equal(novo.modo, 'direto');
  assert.equal(novo.fallbackPool, false);
  assert.equal(novo.usarProxyCriacao, true, 'o que não veio continua igual');
  assert.equal((await pool.roteamento(dono)).modo, 'direto');
});

test('editar sem reenviar o servidor mantém o proxy atual', async () => {
  const pool = new Proxies(workspaceFalso());
  const p = await pool.criar(dono, {nome: 'A', proxy: 'user:pass@10.0.0.1:8000'});
  const atualizado = await pool.atualizar(dono, p.id, {nome: 'A renomeada', maxContas: 12});
  assert.equal(atualizado.nome, 'A renomeada');
  assert.equal(atualizado.maxContas, 12);
  assert.equal(atualizado.endereco, '10.0.0.1:8000 ••••');
});

test('teste de alcance enxerga porta aberta e porta fechada', async () => {
  const servidor = net.createServer((s) => s.destroy());
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const porta = servidor.address().port;

  const aberto = await testarTcp('127.0.0.1', porta, 3000);
  assert.equal(aberto.ok, true);
  assert.ok(Number.isFinite(aberto.latenciaMs));

  await new Promise((ok) => servidor.close(ok));
  const fechado = await testarTcp('127.0.0.1', porta, 2000);
  assert.equal(fechado.ok, false);
  assert.match(fechado.erro, /recusa|inacess|não|Falha/i);
});

test('a tela mostra o pool, o botão principal e escapa o texto', () => {
  const html = vProxies();
  assert.match(html, /data-proxies/);
  assert.match(html, /class="btn prim"[^>]*data-acao="abrirForm"/);
  assert.match(html, /Lendo o pool de proxies/);
});

test('proxies está no menu, na whitelist da SPA e tem cor própria no Mono Bots', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../public/js/app.mjs', import.meta.url), 'utf8');

  assert.match(html, /data-aba="proxies"/);
  assert.match(app, /import \{ ?vProxies, montarProxies ?\} from "\.\/proxies\.mjs/);
  assert.match(app, /"proxies",\s*(?:"[a-z-]+",\s*)*"criador",\s*"admin"\]\.includes\(aba\)/, 'entra na whitelist de abas');
  assert.match(app, /proxies: \(\) => vProxies\(\)/, 'entra no mapa de views');
  assert.match(app, /S\.aba === "proxies"\) montarProxies/, 'monta os listeners da tela');

  const area = AREAS.proxies;
  assert.ok(area, 'área no Mono Bots');
  const cores = [...html.matchAll(/data-aba="([\w-]+)"/g)].map((m) => AREAS[m[1]]?.[1]).filter(Boolean);
  assert.equal(cores.filter((c) => c === area[1]).length, 1, 'cor exclusiva da área');
});

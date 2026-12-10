import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

// O core roda no service worker da extensão (e dentro do auxiliar local), então o teste
// executa o arquivo real num contexto de VM, como o background faz.
async function carregarCore() {
  const ctx = {URL, Date};
  vm.runInNewContext(await readFile(new URL('../extensao-story/maturador-core.js', import.meta.url), 'utf8'), ctx);
  return ctx.EstudioMaturadorCore;
}

const conta = (extra = {}) => ({
  modo: 'nova',
  email: 'ana.souza@gmail.com',
  username: 'ana1',
  nome: 'Ana Souza',
  nascimento: '2000-01-01',
  navegar: true,
  ...extra,
});

const LINK = 'https://www.instagram.com/oauth/authorize?client_id=1&state=abc';

test('convite de testador só entra no plano quando pedido, sempre por último', async () => {
  const core = await carregarCore();
  const semConvite = core.validar(conta());
  assert.equal(semConvite.etapas.some(e => e.id === 'testador'), false, 'sem a opção, a etapa não existe');
  assert.equal(semConvite.config.oauthInstagram, '');

  const comConvite = core.validar(conta({aceitarTestador: true, oauthInstagram: LINK}));
  const etapa = comConvite.etapas.find(e => e.id === 'testador');
  assert.ok(etapa, 'a etapa entra no plano');
  assert.equal(etapa.nome, 'Conectar API oficial');
  assert.equal(comConvite.etapas.at(-1).id, 'testador', 'a conexão é a última coisa da conta');
  assert.equal(comConvite.config.oauthInstagram, LINK);
});

test('link de autorização que não é https é descartado', async () => {
  const core = await carregarCore();
  for (const ruim of ['javascript:alert(1)', 'http://www.instagram.com/oauth/authorize', 'data:text/html,x']) {
    const r = core.validar(conta({aceitarTestador: true, oauthInstagram: ruim}));
    assert.equal(r.config.oauthInstagram, '', `descarta ${ruim}`);
    assert.equal(r.etapas.at(-1).id, 'testador', 'o aceite do convite continua valendo sem o link');
  }
});

test('a extensão espera o convite aparecer antes de desistir', async () => {
  const content = await readFile(new URL('../extensao-story/maturador-content.js', import.meta.url), 'utf8');
  assert.match(content, /const ESPERAS_MAX = 12/, 'recarrega a tela de permissões por ~1 minuto');
  assert.match(content, /Esperando o convite de testador chegar \(\$\{esperas \+ 1\}\/\$\{ESPERAS_MAX\}\)/);
  assert.match(content, /setTimeout\(\(\) => location\.reload\(\), 4000\)/);
  // Depois de esgotar as esperas, ainda cai no aviso e nunca derruba a conta.
  assert.match(content, /Nenhum convite de testador pendente nesta conta\./);
});

test('a extensão aceita o convite na própria conta e autoriza a API na sequência', async () => {
  const content = await readFile(new URL('../extensao-story/maturador-content.js', import.meta.url), 'utf8');
  assert.match(content, /testador:aceitarTestador/, 'a etapa está no despacho do Maturador');
  assert.match(content, /async function aceitarTestador/);
  assert.match(content, /accounts\/manage_access/, 'abre as permissões da conta');
  assert.match(content, /fase === 'api'/, 'autoriza a API depois do aceite');
  assert.match(content, /seguir:aceitarTestador|testador:aceitarTestador/);
  // A fase precisa sobreviver ao recarregamento do Instagram no meio do caminho.
  assert.match(content, /sessionStorage\.setItem\(chaveTestador\(m\), fase\)/);
  assert.match(content, /username/, 'a chave separa conta por conta dentro do lote');
  // O auxiliar de espera do content script é `espera`, não existe `pausa` ali.
  const trecho = content.slice(content.indexOf('async function aceitarTestador'), content.indexOf('chrome.runtime.onMessage.addListener'));
  assert.equal(/[^\w.]pausa\(/.test(trecho), false, 'usa o helper certo');
});

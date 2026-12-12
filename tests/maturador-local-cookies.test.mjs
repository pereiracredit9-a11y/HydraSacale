import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chaveDaConta, gravarCookies, lerCookies, apagarCookies, renomearCookies, pastaDeCookies} from '../ferramentas/maturador-local/cofre-cookies.mjs';

const vivos = [
  {name: 'sessionid', value: '1234567890%3Ateste', domain: '.instagram.com', path: '/', secure: true, httpOnly: true, sameSite: 'None', expires: -1, size: 30, priority: 'Medium', session: true},
  {name: 'ds_user_id', value: '1234567890', domain: '.instagram.com', path: '/', secure: true, expires: 1900000000, size: 12, priority: 'Medium'},
  {name: 'csrftoken', value: 'csrf-1', domain: 'www.instagram.com', path: '/', secure: true, expires: 1900000000},
];

test('chave da conta é estável, ignora arroba e caixa, e separa contas diferentes', () => {
  const a = chaveDaConta('Ana@Gmail.com', '@ana');
  assert.equal(a, chaveDaConta('ana@gmail.com', 'ana'));
  assert.notEqual(a, chaveDaConta('ana@gmail.com', 'ana2'));
  assert.notEqual(a, chaveDaConta('bia@gmail.com', 'ana'));
  assert.match(a, /^[a-f0-9]{32}$/);
  assert.equal(chaveDaConta('', '').length, 32);
});

test('cookies ficam em disco e voltam inteiros depois de "fechar o navegador"', async () => {
  const raiz = await mkdtemp(path.join(tmpdir(), 'hydra-cookies-'));
  try {
    const chave = chaveDaConta('ana@gmail.com', 'ana');
    assert.deepEqual(await lerCookies(chave, raiz), []);

    assert.equal(await gravarCookies(chave, vivos, raiz), 3);
    const lidos = await lerCookies(chave, raiz);
    assert.equal(lidos.length, 3);
    const sessao = lidos.find((c) => c.name === 'sessionid');
    assert.equal(sessao.value, '1234567890%3Ateste');
    assert.equal(sessao.expires, -1, 'cookie de sessão também é guardado');
    assert.equal(sessao.domain, '.instagram.com');
    assert.equal(sessao.size, undefined, 'campo que o Chrome recusa não é reenviado');
    assert.equal(sessao.session, undefined);

    // Sobrevive à releitura como se o processo tivesse encerrado.
    const outraLeitura = JSON.parse(await readFile(path.join(pastaDeCookies(raiz), `${chave}.json`), 'utf8'));
    assert.equal(outraLeitura.cookies.length, 3);
    assert.ok(outraLeitura.salvoEm);

    // Sem chave ou sem cookie válido não cria arquivo.
    assert.equal(await gravarCookies('', vivos, raiz), 0);
    assert.equal(await gravarCookies(chaveDaConta('x@y.com', 'x'), [{name: ''}], raiz), 0);
  } finally {
    await rm(raiz, {recursive: true, force: true});
  }
});

test('conta diferente não enxerga a sessão da outra e apagar remove o arquivo', async () => {
  const raiz = await mkdtemp(path.join(tmpdir(), 'hydra-cookies-'));
  try {
    const ana = chaveDaConta('ana@gmail.com', 'ana'), bia = chaveDaConta('bia@gmail.com', 'bia');
    await gravarCookies(ana, vivos, raiz);
    assert.equal((await lerCookies(bia, raiz)).length, 0);
    assert.equal(await apagarCookies(ana, raiz), true);
    assert.equal((await lerCookies(ana, raiz)).length, 0);
    assert.equal(await apagarCookies(ana, raiz), false);
  } finally {
    await rm(raiz, {recursive: true, force: true});
  }
});

test('o pote acompanha o @ final da conta', async () => {
  const raiz = await mkdtemp(path.join(tmpdir(), 'hydra-cookies-'));
  try {
    const inicial = chaveDaConta('ana@gmail.com', 'ana'), final = chaveDaConta('ana@gmail.com', 'ana.real');
    await gravarCookies(inicial, vivos, raiz);
    assert.equal(await renomearCookies(inicial, final, raiz), true);
    assert.equal((await lerCookies(inicial, raiz)).length, 0);
    assert.equal((await lerCookies(final, raiz)).length, 3);
    assert.equal(await renomearCookies(inicial, final, raiz), false, 'origem que não existe não inventa arquivo');
    assert.equal(await renomearCookies(final, final, raiz), false);
  } finally {
    await rm(raiz, {recursive: true, force: true});
  }
});

test('auxiliar restaura e regrava o pote de cookies em cada contexto', async () => {
  const worker = await readFile(new URL('../ferramentas/maturador-local/worker.mjs', import.meta.url), 'utf8');
  const chromium = await readFile(new URL('../ferramentas/maturador-local/chromium.mjs', import.meta.url), 'utf8');
  assert.match(worker, /const chaveCookies=chaveDaConta\(item\.email/);
  assert.match(worker, /cookiesKey:chaveCookies/);
  assert.match(worker, /renomearCookies\(chaveCookies/);
  assert.match(chromium, /lerCookies\(chaveCookies\)/);
  assert.match(chromium, /Storage\.setCookies/);
  assert.match(chromium, /gravarCookies\(chave,/);
  assert.match(chromium, /salvarCookies\(\{forcar:true\}\)/);
  assert.match(chromium, /setInterval\(\(\)=>\{salvarTudo/);
});

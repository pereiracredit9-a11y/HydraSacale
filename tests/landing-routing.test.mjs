import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';

process.env.ESTUDIO_PASTA = await mkdtemp(path.join(tmpdir(), 'estudio-landing-routing-'));
process.env.ESTUDIO_SEM_SUPABASE = '1';
process.env.NAO_ABRIR = '1';

test('domínio abre a landing; painel e cadastro abrem o aplicativo', async () => {
  const { iniciar } = await import('../server.mjs');
  const { srv, porta } = await iniciar(0);
  try {
    const base = `http://127.0.0.1:${porta}`;
    for (const pathname of ['/', '/conheca.html', '/conheca-mono.html']) {
      const response = await fetch(base + pathname);
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.match(html, /Você cria\. Hydra Scale cuida\./);
      assert.match(html, /href="\/painel"/);
      assert.match(html, /href="\/painel\?cadastro=1"/);
      assert.doesNotMatch(html, /src="\/js\/app\.mjs/);
    }
    for (const pathname of ['/painel', '/painel/', '/painel?cadastro=1', '/index.html']) {
      const response = await fetch(base + pathname);
      assert.equal(response.status, 200);
      assert.match(await response.text(), /src="\/js\/app\.mjs/);
    }
    const response = await fetch(base + '/js/entrada-estudio.js');
    assert.equal(response.status, 200);
  } finally {
    await new Promise(resolve => srv.close(resolve));
  }
});

const entrada = await readFile(new URL('../public/js/entrada-estudio.js', import.meta.url), 'utf8');
function destino(address, standalone = false) {
  const url = new URL(address, 'https://seuestudio.vercel.app');
  let next = null;
  vm.runInNewContext(entrada, {
    location: { pathname:url.pathname, search:url.search, hash:url.hash, replace(value) { next = value; } },
    URLSearchParams, matchMedia:() => ({ matches:standalone }), navigator:{},
  });
  return next;
}

test('atalhos antigos, retorno OAuth e PWA preservam parâmetros e seção', () => {
  for (const address of ['/#posts/123', '/#ajustes', '/#mensagens', '/?app=1#semana', '/?cadastro=1', '/?integracaoRetorno=abc&redeRetorno=instagram&voltou=1', '/?instagram=connected', '/?code=oauth-code']) {
    assert.equal(destino(address), '/painel' + address.slice(1));
  }
  assert.equal(destino('/', true), '/painel');
  for (const address of ['/', '/?utm_source=instagram', '/#como-funciona', '/conheca.html', '/painel', '/painel?cadastro=1']) assert.equal(destino(address), null);
});

test('Vercel usa as mesmas entradas e mantém API e arquivos estáticos', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const destinoVercel = pathname => config.routes.find(route => !route.has && new RegExp('^' + route.src + '$').test(pathname))?.dest;
  assert.equal(destinoVercel('/'), '/public/conheca-mono.html');
  assert.equal(destinoVercel('/painel'), '/public/index.html');
  assert.equal(destinoVercel('/painel/'), '/public/index.html');
  assert.equal(destinoVercel('/privado'), '/public/index.html');
  assert.equal(destinoVercel('/privado/'), '/public/index.html');
  assert.equal(destinoVercel('/guarda/_t'), '/server.mjs');
  assert.equal(destinoVercel('/.well-known/security.txt'), '/server.mjs');
  assert.equal(destinoVercel('/.env'), '/server.mjs');
  assert.equal(destinoVercel('/wp-login.php'), '/server.mjs');
  assert.equal(destinoVercel('/wp-admin/index.php'), '/server.mjs');
  assert.equal(destinoVercel('/phpmyadmin/index.php'), '/server.mjs');
  assert.equal(destinoVercel('/server-status'), '/server.mjs');
  assert.equal(destinoVercel('/db.sql'), '/server.mjs');
  assert.equal(destinoVercel('/api/auth/estado'), '/server.mjs');
  assert.equal(destinoVercel('/bio/perfil'), '/server.mjs');
  assert.equal(destinoVercel('/landing/estudio.css'), '/public/$1');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { vContaAtiva } from '../public/js/account-switcher.mjs';

test('cadastro volta ao login sem abrir o painel nem marcar a sessão como autenticada', async () => {
  let enviar, recargas = 0, destino;
  const elementos = {
    '#loginForm': { addEventListener: (tipo, fn) => { enviar = fn; } },
    '#lgEmail': { value: 'nova@example.com' }, '#lgSenha': { value: 'senha-de-teste', addEventListener() {} },
    '#lgNome': { value: 'Nova pessoa' },
    '#lgTermos': { checked: true },
  };
  const contexto = vm.createContext({
    location: { search: '?cadastro=1', href: 'https://estudio.test/painel?cadastro=1' },
    history: { replaceState: (_, __, url) => { destino = url; } }, URL, URLSearchParams, vLogoAnimada: () => '',
    document: { querySelector: s => elementos[s] || null, querySelectorAll: () => [] },
    fetch: async () => ({ ok: true, json: async () => ({ email: 'nova@example.com', precisaConfirmar: false }) }),
  });
  const fonte = (await readFile(new URL('../public/js/login.mjs', import.meta.url), 'utf8'))
    .replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '');
  vm.runInContext(fonte, contexto);
  vm.runInContext('S.estado={supabase:true,logado:false}; atualizarLogin=()=>{};', contexto);
  contexto.recarregar = () => recargas++;
  vm.runInContext('montarLogin(recarregar)', contexto);
  await enviar({ preventDefault() {} });
  assert.equal(vm.runInContext('S.modo', contexto), 'entrar');
  assert.equal(vm.runInContext('S.estado.logado', contexto), false);
  assert.equal(recargas, 0);
  assert.equal(destino, '/painel');
  assert.match(vm.runInContext('vLogin()', contexto), /Entre com seu email e senha/);
});

test('contas vazias, inativas e de demonstração mostram o nome do usuário e o caminho do Criador, sem conectar conta', () => {
  for (const estado of [
    { contas: [] },
    { contas: [{ id: 'inativa', ativa: false }] },
    { demo: true, contas: [{ id: 'exemplo', ativa: true, usuario: 'exemplo' }] },
  ]) {
    const html = vContaAtiva({ estado, integracoes: [], loginUsuario: { nome: 'Cleidson Pereira', email: 'cleidson@example.com' } }, String);
    assert.match(html, /SUA CONTA/);
    assert.match(html, /Cleidson Pereira/);
    assert.match(html, /Nenhuma rede conectada/);
    assert.match(html, /href="#criador"[^>]*>Criar conta/);
    assert.doesNotMatch(html, /href="#ajustes"[^>]*>Conectar/);
    assert.doesNotMatch(html, /CONTA ATIVA|@exemplo/);
  }
});

test('conta real conectada continua disponível após entrar no Estúdio', () => {
  const html = vContaAtiva({ estado: { contas: [{ id: 'real', ativa: true, rede: 'youtube', usuario: 'canal' }] } }, String);
  assert.match(html, /CONTA ATIVA/);
  assert.match(html, /@canal/);
  assert.doesNotMatch(html, /Conta desconectada/);
});

// Prévia local da janela da extensão com dados fictícios. Não é a extensão: o "chrome" aqui é de mentira.
//   node docs/mono-bots/extensao/previa.mjs              → serve em http://127.0.0.1:4761
//   node docs/mono-bots/extensao/previa.mjs --capturas   → grava os PNGs nesta pasta (Chrome headless) e imprime as conferências
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url)), EXT = path.resolve(AQUI, '../../../extensao-story');
const TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', png: 'image/png', svg: 'image/svg+xml' };
const ESTADOS = ['verificando', 'pronto', 'vazio', 'erro', 'trava'];
// Respostas fictícias. A tela de ativação só é carregada no estado "trava"; nos demais ela fica fora da prévia.
const falso = (estado) => `(() => { const nunca = () => new Promise(() => {}), conta = { id: 1, username: 'loja.exemplo' };
  const resposta = { pronto: { abas: [conta], selecionada: 1, username: conta.username, sessionLooksActive: true, note: 'Conta identificada na aba aberta.' }, vazio: { abas: [], note: 'Abra o Instagram para verificar a sessão.' } };
  const guardado = {};
  window.chrome = { runtime: { id: 'previa', getURL: (p) => '/' + p, sendMessage: (m) => '${estado}' === 'trava' ? Promise.resolve({ liberado: false }) : '${estado}' === 'verificando' ? nunca() : '${estado}' === 'erro' ? Promise.reject(Error('x')) : Promise.resolve(resposta['${estado}']) },
    storage: { local: { get: (k, f) => { f?.(guardado); return Promise.resolve(guardado); }, set: async () => {} } },
    tabs: { query: async () => [], sendMessage: async () => null, create: async () => {}, onUpdated: { addListener() {} } }, windows: { getCurrent: async () => ({ id: 1 }) }, permissions: { request: async () => false } }; })();`;

const servidor = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), nome = path.basename(u.pathname);
  if (u.pathname === '/') { res.writeHead(200, { 'content-type': TIPOS.html }); return res.end('<!doctype html><meta charset="utf-8"><title>Prévia da extensão</title><body style="background:#000;color:#fff;font:14px system-ui;display:flex;flex-wrap:wrap;gap:16px">' + ESTADOS.map((e) => `<figure style="margin:0"><figcaption>${e}</figcaption><iframe src="/popup.html?estado=${e}" width="366" height="600" style="border:1px solid #2a2a2f"></iframe></figure>`).join('')); }
  if (u.pathname === '/falso.js') { res.writeHead(200, { 'content-type': TIPOS.js }); return res.end(falso(ESTADOS.includes(u.searchParams.get('estado')) ? u.searchParams.get('estado') : 'pronto')); }
  let corpo; try { corpo = fs.readFileSync(path.join(EXT, nome)); } catch { res.writeHead(404); return res.end(); }
  if (nome === 'popup.html') {
    const estado = u.searchParams.get('estado') || 'pronto';
    corpo = corpo.toString().replace('<meta charset="utf-8">', `<meta charset="utf-8"><script src="/falso.js?estado=${encodeURIComponent(estado)}"></script>`);
    if (estado !== 'trava') corpo = corpo.replace('<script src="licenca-ui.js"></script>', '');
  }
  res.writeHead(200, { 'content-type': TIPOS[nome.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(corpo);
});

const capturar = process.argv.includes('--capturas');
await new Promise((ok) => servidor.listen(capturar ? 0 : 4761, '127.0.0.1', ok));
const BASE = 'http://127.0.0.1:' + servidor.address().port;
if (!capturar) console.log('Prévia em ' + BASE);
else {
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms)), perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'previa-ext-'));
  const chrome = spawn(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + perfil, '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  let n = 0, buf = ''; const espera = new Map(), erros = [];
  chrome.stdio[4].setEncoding('utf8').on('data', (t) => { buf += t; let i; while ((i = buf.indexOf('\0')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (m.method === 'Runtime.exceptionThrown') erros.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); const e = espera.get(m.id); if (e) { espera.delete(m.id); m.error ? e[1](Error(m.error.message)) : e[0](m.result); } } });
  const cdp = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++n; espera.set(id, [ok, no]); chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  await cdp('Page.enable', {}, s); await cdp('Runtime.enable', {}, s);
  const js = async (expression) => (await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, s)).result.value;
  const clique = (sel) => `document.querySelector('${sel}').click();`;
  const tracker = clique('#modoBtnClonador');
  const ir = (v) => tracker + clique(`[data-trk="${v}"]`);
  const aviso = (id, t, erro = false) => `{const e=document.getElementById('${id}');e.textContent=${JSON.stringify(t)};e.dataset.error='${erro}';}`;
  const cenas = [
    ['01-verificando', 'verificando', ''], ['02-pronto', 'pronto', ''], ['03-vazio-convite', 'vazio', ''], ['04-erro', 'erro', ''],
    ['05-foco-no-botao', 'pronto', `document.querySelector('#abrirEstudio').focus({focusVisible:true});`],
    ['06-tracker-menu', 'pronto', tracker + `document.querySelector('[data-trk="funil"]').focus({focusVisible:true});`],
    ['07-funil-vazio', 'pronto', ir('funil')],
    ['08-funil-gravando', 'pronto', ir('funil') + `setTimeout(()=>{const b=document.getElementById('tgGravar');b.classList.add('gravando');b.textContent='Parar gravação';},300);`],
    ['09-concluido', 'pronto', ir('shark') + `setTimeout(()=>${aviso('status2', 'Código copiado: 12 blocos.')},300);`],
    ['10-aviso-erro', 'pronto', ir('shark') + `setTimeout(()=>${aviso('status2', 'Abra o Shark Bot e tente de novo.', true)},300);`],
    ['11-midias-sem-telegram', 'pronto', ir('import')], ['12-tela-ativacao', 'trava', ''],
    ['13-menos-movimento', 'pronto', '', true],
  ];
  console.log('cena | estado | fala | rolagem lateral | altura | animações ativas');
  for (const [nome, estado, acao, calmo] of cenas) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: 366, height: 600, deviceScaleFactor: 2, mobile: false }, s);
    await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: calmo ? 'reduce' : 'no-preference' }] }, s);
    await cdp('Page.navigate', { url: `${BASE}/popup.html?estado=${estado}` }, s); await dormir(700);
    if (acao) await js(acao);
    await dormir(1700);
    console.log(nome + ' | ' + await js(`(()=>{const p=[...document.querySelectorAll('.mb-palco')].pop(),d=document.documentElement;return [p.dataset.estado,p.querySelector('.mb-fala').textContent,d.scrollWidth-d.clientWidth,d.scrollHeight,document.getAnimations().filter(a=>a.playState==='running').length].join(' | ')})()`));
    fs.writeFileSync(path.join(AQUI, nome + '.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64'));
  }
  // Olhos seguindo o ponteiro: o deslocamento muda de lado quando o ponteiro muda de lado.
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }, s);
  await cdp('Page.navigate', { url: `${BASE}/popup.html?estado=pronto` }, s); await dormir(1200);
  const olhar = [];
  for (const x of [2, 354]) { await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: 300 }, s); await dormir(300); olhar.push(await js(`document.querySelector('body > .mb-palco .mb-bot').style.getPropertyValue('--ox')`)); }
  await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', ...await js(`(()=>{const r=document.querySelector('#verificar').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`) }, s); await dormir(300);
  console.log('olhos (esquerda, direita):', olhar.join(' , '), '| fala no hover:', await js(`document.querySelector('body > .mb-palco .mb-fala').textContent`));
  console.log('erros de script:', erros.length, erros.slice(0, 3));
  await cdp('Browser.close').catch(() => {}); await dormir(500); chrome.kill(); try { fs.rmSync(perfil, { recursive: true, force: true }); } catch {}
  servidor.closeAllConnections(); servidor.close();
}

import {readFileSync} from 'node:fs';
const p = 'saas_instagram/resources/views/criador/index.blade.php';
const t = readFileSync(p, 'utf8');
const l = t.split(/\r?\n/);
const alvo = /segr|sugest|figurinha|destaque|avatar|story/i;
for (const [n, x] of l.entries()) {
  if (alvo.test(x)) console.log((n + 1) + ': ' + x.trim().slice(0, 200));
}

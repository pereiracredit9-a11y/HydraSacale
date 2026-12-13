// Prévia local do extrato de transações com os dados REAIS da conta (somente leitura).
// Serve para conferir o desenho e o cálculo sem abrir sessão no navegador.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {readFileSync} from 'node:fs';
import {BioGrowth} from '../lib/bio-growth.mjs';
import {vTransacoesPriv} from '../public/js/bio-transacoes-view.mjs';

const env = readFileSync('.env.local', 'utf8');
const pegar = (n) => (env.match(new RegExp('^' + n + '=(.*)$', 'm')) || [])[1].trim();
const base = pegar('NEXT_PUBLIC_SUPABASE_URL');
const chave = pegar('ESTUDIO_SUPABASE_SERVICE_ROLE_KEY');
const cab = {apikey: chave, Authorization: 'Bearer ' + chave};
const DONO_PREFIXO = process.argv[2] || 'f6f1424c';
const todasPaginas = await (await fetch(base + '/rest/v1/estudio_bio_paginas?select=id,usuario_id', {headers: cab})).json();
const alvo = todasPaginas.find((p) => String(p.usuario_id).startsWith(DONO_PREFIXO));
if (!alvo) throw new Error('conta não encontrada para ' + DONO_PREFIXO);
const DONO = alvo.usuario_id;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

// Shim mínimo do cliente Supabase: o método real de resumo pede só id, slug, ativa e nome.
const db = {
  from: () => ({
    select: (cols) => ({
      eq: async (col, valor) => {
        const q = `?select=${encodeURIComponent(cols)}&${col}=eq.${encodeURIComponent(valor)}`;
        const rows = await (await fetch(base + '/rest/v1/estudio_bio_paginas' + q, {headers: cab})).json();
        return {data: rows, error: null};
      },
    }),
  }),
};
const g = new BioGrowth({cloud: true, base: {dados: '.'}, db});
const desde = new Date(Date.now() - 30 * 86400000).toISOString();
const pedidos = await (await fetch(base + `/rest/v1/estudio_pagamento_pedidos?select=*&usuario_id=eq.${encodeURIComponent(DONO)}&ambiente=eq.producao&criado_em=gte.${encodeURIComponent(desde)}&order=criado_em.desc&limit=400`, {headers: cab})).json();
if (!Array.isArray(pedidos)) throw new Error('pedidos: ' + JSON.stringify(pedidos).slice(0, 200));
const transacoes = await g.listarTransacoes(DONO, {pedidos});

const estilo = `<style>
@font-face{font-family:Onest;src:url(/fonts/manrope-latin-variable.woff2)}
:root{--texto:#f4f2f5;--texto-2:#c4bfc7;--texto-3:#99939f;--marca:#ed2336;--linha:#ffffff17;--superficie-2:#1b1b1f;--fundo:#0c0d12;--linha-forte:#ffffff30;--f-titulo:'Bricolage Grotesque',Onest,Arial}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 95% 0,#3b222b,transparent 60%),#0c0d12;color:var(--texto);font:14px Onest,Arial;padding:14px}
.aviso{max-width:1560px;margin:0 auto 14px;padding:9px 14px;border:1px solid #ffb45d50;border-radius:9px;font-size:11px;color:#ffd0a0}
</style>`;

const html = (rota) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Transações · Hydra Priv</title>
<link rel="stylesheet" href="/css/painel-bots.css?v=5"><link rel="stylesheet" href="/css/mono-bots.css?v=6"><link rel="stylesheet" href="/css/bio-dashboard.css?v=desc2">${estilo}
<body><div class="aviso">PRÉVIA LOCAL · DADOS REAIS DA CONTA ${esc(DONO)} · modo somente leitura</div>
${vTransacoesPriv({transacoes, transacoesDias: 30, transacoesFiltro: 'todos'}, esc)}
<script type="module" src="/js/mono-bots.mjs?v=28"></script></body></html>`;

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (['/', '/transacoes', '/painel'].includes(u.pathname)) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(html(u.pathname));
    return;
  }
  if (!/^\/(css|js|fonts|img)\/[\w./-]+$/.test(u.pathname) || u.pathname.includes('..')) { res.writeHead(404); res.end(); return; }
  try {
    const file = path.join(process.cwd(), 'public', u.pathname);
    res.setHeader('Content-Type', ({'.css': 'text/css', '.mjs': 'text/javascript', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png'})[path.extname(file)] || 'application/octet-stream');
    res.end(await fs.readFile(file));
  } catch { res.writeHead(404); res.end(); }
}).listen(4801, '127.0.0.1', () => console.log('Prévia: http://127.0.0.1:4801'));

console.log('resumo:', JSON.stringify(transacoes.resumo));
console.log('linhas:', transacoes.transacoes.length);

// Prévia do menu do celular na área privada. Só desenho: nada é publicado.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {readFileSync} from 'node:fs';

const html = readFileSync('public/index.html', 'utf8');
const topo = html.slice(html.indexOf('<header class="topo"'), html.indexOf('</header>') + 9);
const folhas = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => `<link rel="stylesheet" href="${m[1]}">`).join('\n');

const conta = `<div class="conta-card conta-desconectada"><div class="conta-resumo"><b>Nenhuma conta conectada</b></div><a class="btn" href="#">Criar conta</a></div>`;

const pagina = `<!doctype html><html lang="pt-BR" data-theme="monobots" data-area="privada"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Menu privado</title>${folhas}
<style>
body{background:#07070a;color:#fff;font:14px Onest,system-ui,sans-serif;margin:0;padding-left:0;padding-top:var(--altura-menu-mobile)}
main{padding:18px;color:#8b8b95}
</style></head><body class="menu-aberto">
${topo.replace('<div id="contaAtiva"></div>', `<div id="contaAtiva">${conta}</div>`).replace('id="chipDemo" hidden', 'id="chipDemo"')}
<button class="menu-lateral-fundo" id="fundoMenuLateral" hidden></button>
<main><h1 style="font-size:34px;letter-spacing:-.04em">Sua operação,<br><em style="color:#c9b6ff;font-style:normal">em tempo real.</em></h1><p>Prévia do menu.</p></main>
<script>
// imita o que o app faz na área privada: menu curto, sem grupos, com a volta
const PRIV = ["priv-painel", "transacoes", "bio-priv", "remarketing", "machine", "telegram", "ferramentas", "integracoes"];
document.querySelectorAll(".aba").forEach((b) => { b.hidden = !PRIV.includes(b.dataset.aba); b.removeAttribute("data-grupo"); });
document.querySelectorAll(".nav-grupo").forEach((g) => (g.style.display = "none"));
["priv-painel", "transacoes", "bio-priv", "remarketing", "machine", "telegram", "ferramentas", "integracoes"].forEach((a) => { const b = document.querySelector('.aba[data-aba="' + a + '"]'); if (b) document.querySelector("#menuLateral").appendChild(b); });
const voltar = document.createElement("a");
voltar.className = "privado-voltar";
voltar.href = "#";
voltar.innerHTML = '<span class="pv-seta">←</span><span class="pv-txt">Voltar ao Estúdio</span>';
document.querySelector("#menuLateral").appendChild(voltar);
document.querySelector(".marca-nome").textContent = "Hydra Priv";
document.querySelector(".marca-sub").textContent = "Seu território de criação.";
</script>
<script type="module" src="/js/mono-bots.mjs?v=28"></script>
</body></html>`;

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(pagina); return; }
  if (!/^\/(css|js|fonts|img)\/[\w./-]+$/.test(u.pathname) || u.pathname.includes('..')) { res.writeHead(404); res.end(); return; }
  try {
    const f = path.join(process.cwd(), 'public', u.pathname);
    res.setHeader('Content-Type', ({'.css': 'text/css', '.mjs': 'text/javascript', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png'})[path.extname(f)] || 'application/octet-stream');
    res.end(await fs.readFile(f));
  } catch { res.writeHead(404); res.end(); }
}).listen(4803, '127.0.0.1', () => console.log('menu: http://127.0.0.1:4803'));

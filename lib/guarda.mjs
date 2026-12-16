// Guarda do site.
//
// Tudo que chega com cara de varredura, robô de IA, link-armadilha ou assinatura de ataque
// para aqui: página escura, nenhuma informação do sistema, e o aviso escrito na cara —
// IP COLETADO, CLOAKER DO EXU ATIVO, "se você avançar você será infectado pelo Exu Belzebu".
//
// O texto é parte da defesa: quem varre lê, se assusta e vai embora. Quem continua é
// registrado e condenado. O que nunca sai daqui é versão, stack, rota real, JSON de framework
// ou qualquer dica de que existe um sistema por baixo.
import { createHmac } from "node:crypto";

// Robô de IA: não indexa, não respeita robots, treina com o que encontra. Recebe a página da guarda.
export const ROBO_IA = new RegExp([
  "gptbot", "chatgpt-user", "oai-searchbot", "claude-web", "claudebot", "anthropic-ai",
  "perplexitybot", "perplexity-user", "ccbot", "cohere-ai", "youbot", "diffbot",
  "bytespider", "amazonbot", "applebot-extended", "google-extended", "googleother",
  "meta-externalagent", "meta-externalfetcher", "petalbot", "img2dataset", "omgilibot",
  "omgili", "webzio", "timpibot", "ai2bot", "ai2bot-dolma", "friendlycrawler",
  "scrapy", "httpx", "python-requests", "python-urllib", "aiohttp", "go-http-client",
  "libwww-perl", "wget", "curl/", "node-fetch", "undici", "axios", "okhttp",
].join("|"), "i");

// Caminho que visitante nenhum pede. Se pediu, é scanner.
export const SONDAGEM = new RegExp([
  "^/(wp-admin|wp-login\\.php|wp-content|wp-includes|wp-config|xmlrpc\\.php|wp-json|wordpress)",
  "^/(phpmyadmin|pma|adminer|myadmin|mysql|sqladmin|dbadmin|pgadmin)",
  "^/(\\.env|\\.git|\\.svn|\\.hg|\\.aws|\\.ssh|\\.docker|\\.kube|\\.npmrc|\\.bash_history|\\.DS_Store)",
  "^/(config|configuration|settings|secrets?|credentials?|passwd|shadow)\\.(php|json|ya?ml|ini|env|txt|bak|old|sql)",
  "^/(backup|backups|bak|old|dump|db|database|data|export|site|www|public_html)(\\.|/|$)",
  "^/(server-status|server-info|actuator|solr|jenkins|console|manager/html|jmx-console|web-console)",
  "^/(owa|autodiscover|exchange|ecp|cgi-bin|vendor/phpunit|telescope|graphql|debug|__debug__|_profiler)",
  "^/(admin|administrator|adminpanel|admin-console|painel-admin|login-admin)",
  "^/(api/v1|api/v2|api/admin|api/internal|swagger|openapi|api-docs)",
  "^/(composer\\.(json|lock)|package\\.json|yarn\\.lock|Gemfile|Dockerfile|docker-compose)",
  "^/(phpinfo\\.php|info\\.php|test\\.php|shell|cmd|exec|upload|webshell|backdoor)",
  "^/(auth|sso|oauth|token|jwt|session|sessions)(\\.|/|$)",
].join("|"), "i");

// Assinatura de ataque na URL/query: SQLi, XSS, traversal, injeção de template/comando.
export const ASSINATURA_ATAQUE = new RegExp([
  "(\\bunion\\b[^a-z]{0,8}\\bselect\\b)", "(\\bselect\\b[^a-z]{0,20}\\bfrom\\b)",
  "(\\bor\\b[^a-z]{0,4}1[^a-z]{0,4}=[^a-z]{0,4}1)", "(--\\s|/\\*!?)[^\\n]{0,40}$",
  "(<script|javascript:|onerror\\s*=|onload\\s*=|%3cscript)", "(\\.\\./|\\.\\.\\\\|%2e%2e%2f)",
  "(\\$\\{jndi:|\\$\\{.*\\}|\\{\\{.*\\}\\}|<%=|<%|\\bexec\\s*\\(|\\bsystem\\s*\\()",
  "(;\\s*(cat|ls|id|whoami|wget|curl|nc|bash|sh)\\b)", "(\\betc/passwd|/proc/self|boot\\.ini)",
].join("|"), "i");

const CONDENADOS = new Map(); // ip -> quando expira
const GOLPES = new Map(); // ip|tipo -> {n, desde}
const TETO_CONDENADOS = 20000;

// IP que o proxy assinou. X-Forwarded-For é falsificável na primeira posição; o último salto é o
// que o proxy escreveu. Se existir x-real-ip, ele vale mais que tudo.
export function ipConfiavel(req) {
  const real = String(req?.headers?.["x-real-ip"] || "").trim();
  if (real) return real.slice(0, 64);
  const lista = String(req?.headers?.["x-forwarded-for"] || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (lista.length) return lista[lista.length - 1].slice(0, 64);
  return String(req?.socket?.remoteAddress || "?").slice(0, 64);
}

function agora() { return Date.now(); }

export function marcarCondenado(ip, ms = 6 * 3600 * 1000) {
  const chave = String(ip || "?").slice(0, 64);
  if (!chave || chave === "?") return false;
  if (CONDENADOS.size > TETO_CONDENADOS) CONDENADOS.clear();
  CONDENADOS.set(chave, agora() + ms);
  return true;
}
export function estaCondenado(ip) {
  const chave = String(ip || "?").slice(0, 64), fim = CONDENADOS.get(chave);
  if (!fim) return false;
  if (fim <= agora()) { CONDENADOS.delete(chave); return false; }
  return true;
}
// Conta batidas por motivo (armadilha, varredura, IA). Cada motivo tem seu próprio teto:
// uma visita curiosa na armadilha não pode gastar a cota de varredura de um scanner.
export function golpe(ip, tipo = "geral") {
  const chave = String(ip || "?").slice(0, 64) + "|" + String(tipo || "geral").slice(0, 16), t = agora(), atual = GOLPES.get(chave);
  if (!atual || t - atual.desde > 10 * 60 * 1000) { GOLPES.set(chave, { n: 1, desde: t }); return 1; }
  atual.n += 1;
  if (GOLPES.size > TETO_CONDENADOS) GOLPES.clear();
  return atual.n;
}
export function limparMemoriaGuarda() { CONDENADOS.clear(); GOLPES.clear(); RAJADA.clear(); }

// Rajada: quantas páginas (não arquivos) um IP abre por minuto. Navegador de gente não chega perto.
const RAJADA = new Map(); // ip -> {minuto, n}
export function rajadaOk(ip, { limite = 600, janelaMs = 60_000, agoraMs = agora() } = {}) {
  const chave = String(ip || "?").slice(0, 64);
  if (!chave || chave === "?") return true;
  const janela = Math.floor(agoraMs / janelaMs), atual = RAJADA.get(chave);
  if (!atual || atual.janela !== janela) {
    if (RAJADA.size > TETO_CONDENADOS * 2) RAJADA.clear();
    RAJADA.set(chave, { janela, n: 1 });
    return true;
  }
  atual.n += 1;
  return atual.n <= limite;
}

const FRASES = [
  "Se você avançar, você será infectado pelo Exu Belzebu.",
  "O cloaker do Exu já está com o seu endereço. Não há para onde correr.",
  "Tem coisa que não se procura. Esta é uma delas.",
  "Quem cava onde não foi chamado sai com o nome na lista.",
  "Você não encontrou uma porta. Encontrou o guarda.",
  "Cada requisição sua acende uma vela. Já são muitas velas.",
];
function fraseDa(ip, caminho) {
  const h = createHmac("sha256", "exu-guarda").update(String(ip) + "|" + String(caminho)).digest()[0];
  return FRASES[h % FRASES.length];
}
function esc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function quando(ms) {
  try { return new Date(ms).toISOString().replace("T", " ").slice(0, 19) + " UTC"; } catch { return "—"; }
}
function assinatura(agente) {
  const a = String(agente || "").trim();
  if (!a) return "sem assinatura (biblioteca crua)";
  const nome = a.split(/[;(]/)[0].trim().slice(0, 60);
  const versao = /(Chrome|Firefox|Safari|Edg|OPR)\/(\d+)/.exec(a);
  return versao ? nome + " · " + versao[1] + " " + versao[2] : nome;
}

// Página da guarda. Sem script, sem link para o site, sem dica de rota. Só o aviso e o registro.
export function paginaGuarda({ ip = "?", caminho = "/", agente = "", motivo = "varredura", agoraMs = agora() } = {}) {
  const i = esc(ip), c = esc(String(caminho).slice(0, 180)), m = esc(motivo), f = esc(fraseDa(ip, caminho));
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive,nosnippet,noimageindex">
<title>ACESSO REGISTRADO</title>
<style>
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#08070a;
background-image:radial-gradient(circle at 20% 10%,rgba(190,20,20,.22),transparent 45%),radial-gradient(circle at 85% 90%,rgba(90,0,0,.25),transparent 50%);
color:#e8e2e2;font:15px/1.6 "SFMono-Regular",Consolas,"Liberation Mono",monospace}
main{width:min(680px,92vw);padding:34px 30px;border:1px solid #4a1113;border-radius:14px;
background:rgba(12,8,10,.92);box-shadow:0 0 0 1px rgba(255,60,60,.06),0 24px 80px rgba(0,0,0,.7)}
.selo{display:inline-block;padding:4px 10px;border:1px solid #7d1a1a;border-radius:999px;color:#ff6b6b;
font-size:11px;letter-spacing:.18em;text-transform:uppercase}
h1{margin:16px 0 6px;font-size:clamp(22px,4.4vw,32px);letter-spacing:.02em;color:#fff}
h1 span{color:#ff3b3b}
p{margin:10px 0;color:#c9bfbf}
b{color:#ff8a8a;font-weight:600}
dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:18px 0 4px;padding:14px;border:1px dashed #3d1416;border-radius:10px;background:rgba(255,0,0,.03)}
dt{color:#8f8080;font-size:12px;text-transform:uppercase;letter-spacing:.1em}
dd{margin:0;color:#f0e6e6;word-break:break-all;font-size:13px}
.exu{margin:18px 0 0;padding:14px 16px;border-left:3px solid #ff2b2b;background:rgba(255,20,20,.06);
color:#ffd7d7;font-size:15px}
footer{margin-top:20px;color:#6f6363;font-size:12px}
.t{position:fixed;left:-10000px;top:auto;width:1px;height:1px;overflow:hidden}
</style></head>
<body><main>
<span class="selo">acesso registrado · protocolo exu</span>
<h1>Você foi <span>visto</span>.</h1>
<p><b>IP COLETADO.</b> O endereço abaixo é seu, e ficou gravado com hora, caminho e assinatura do que veio junto.</p>
<dl>
<dt>IP</dt><dd>${i}</dd>
<dt>Hora</dt><dd>${esc(quando(agoraMs))}</dd>
<dt>Caminho</dt><dd>${c}</dd>
<dt>Assinatura</dt><dd>${esc(assinatura(agente))}</dd>
<dt>Motivo</dt><dd>${m}</dd>
</dl>
<p class="exu">CLOAKER DO EXU — ativo. Se você avançar, você será infectado pelo Exu Belzebu.</p>
<p>${f}</p>
<footer>Nada aqui é o que você procura. Tudo aqui é registro. ${esc(motivo === "ia" ? "Modelo de IA não entra: dado não autorizado, treino não autorizado." : "Varredura não é visita.")}</footer>
<a class="t" href="/guarda/_t" rel="nofollow" aria-hidden="true" tabindex="-1">.</a>
</main></body></html>`;
}

export function cabecalhosGuarda(extra = {}) {
  return {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store, private, max-age=0",
    "Pragma": "no-cache",
    "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet, noimageindex",
    "X-Guarda": "exu",
    "X-Content-Type-Options": "nosniff",
    ...extra,
  };
}

// Responde a página da guarda. status 404 em varredura (não confirma que existe sistema) e
// 403 em robô de IA ou IP condenado. HEAD recebe só os cabeçalhos.
export function responderGuarda(res, { status = 404, ip, caminho, agente, motivo, semCorpo = false } = {}) {
  if (!res || res.headersSent) return;
  res.writeHead(status, cabecalhosGuarda());
  res.end(semCorpo ? undefined : paginaGuarda({ ip, caminho, agente, motivo }));
}

export function assinaturaDeAtaque(alvo) {
  try { return ASSINATURA_ATAQUE.test(String(alvo || "").slice(0, 600)); } catch { return false; }
}
// Rotas reais deste app que um scanner também pede pelo nome. `/api/admin` é a
// nossa API de administração: a guarda tratava como varredura e devolvia a página
// de 404 em toda chamada, deixando o painel do administrador sem dados.
export const ROTAS_REAIS = /^\/api\/(admin|telegram|estudio|licenca)(\/|$)/i;

export function ehSondagem(caminho) {
  const p = String(caminho || "");
  if (ROTAS_REAIS.test(p)) return false;
  try { return SONDAGEM.test(p); } catch { return false; }
}
export function ehRoboIA(agente) {
  try { return ROBO_IA.test(String(agente || "")); } catch { return false; }
}

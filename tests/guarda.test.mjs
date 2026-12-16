// Guarda do site: quem varre ou chega como IA recebe o aviso do Exu, com IP, hora e caminho.
import test from "node:test";
import assert from "node:assert/strict";
import {
  ehRoboIA, ehSondagem, assinaturaDeAtaque, paginaGuarda, cabecalhosGuarda,
  ipConfiavel, marcarCondenado, estaCondenado, golpe, limparMemoriaGuarda, responderGuarda,
} from "../lib/guarda.mjs";

test("robô de IA é reconhecido; navegador e cron com curl assinado não", () => {
  for (const ua of [
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot",
    "Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
    "Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
    "CCBot/2.0 (https://commoncrawl.org/faq/)",
    "Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)",
    "python-requests/2.31.0",
    "curl/8.4.0",
    "node-fetch/1.0 (+https://github.com/bitinn/node-fetch)",
  ]) assert.equal(ehRoboIA(ua), true, ua);
  for (const ua of [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS]",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "",
  ]) assert.equal(ehRoboIA(ua), false, ua);
});

test("caminho de varredura é reconhecido e página normal não", () => {
  for (const p of ["/.env", "/.git/config", "/wp-login.php", "/wp-admin/", "/phpmyadmin/index.php",
    "/server-status", "/config.php", "/backup.zip", "/db.sql", "/.aws/credentials", "/graphql",
    "/api/v1/users", "/swagger.json", "/phpinfo.php", "/actuator/health"]) {
    assert.equal(ehSondagem(p), true, p);
  }
  for (const p of ["/", "/privado", "/painel", "/bio/minha-bio", "/r/abc123/minha-bio",
    "/robots.txt", "/convite", "/ranking", "/js/app.mjs", "/img/biblioteca/a.jpg",
    // rotas reais do app: parecem alvo de scanner, mas são nossas
    "/api/admin/resumo", "/api/admin/usuarios", "/api/telegram", "/api/estudio"]) {
    assert.equal(ehSondagem(p), false, p);
  }
});

test("assinatura de ataque pega SQLi, XSS, traversal e template", () => {
  for (const q of ["?id=1 union select senha from usuarios", "?q=' or 1=1 --",
    "?nome=<script>alert(1)</script>", "?arquivo=../../etc/passwd",
    "?tpl=${jndi:ldap://x/a}", "?cmd=;cat /etc/passwd"]) {
    assert.equal(assinaturaDeAtaque(q), true, q);
  }
  for (const q of ["?utm_source=instagram", "?plano=p1", "?pagina=2", "/bio/perfil#planos"]) {
    assert.equal(assinaturaDeAtaque(q), false, q);
  }
});

test("página da guarda diz o que importa e não entrega o sistema", () => {
  const html = paginaGuarda({ ip: "189.34.10.7", caminho: "/wp-admin/x.php", agente: "GPTBot/1.2", motivo: "ia" });
  assert.match(html, /IP COLETADO/);
  assert.match(html, /189\.34\.10\.7/);
  assert.match(html, /Exu Belzebu/);
  assert.match(html, /CLOAKER DO EXU/);
  assert.match(html, /\/wp-admin\/x\.php/);
  assert.match(html, /noindex,nofollow/);
  // Armadilha invisível para quem segue link.
  assert.match(html, /href="\/guarda\/_t"/);
  // Nada de framework, versão, script ou JSON.
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /express|next\.js|node\.js|nodejs|vercel|supabase|stack trace/i);
  assert.doesNotMatch(html, /\{[^}]*"(erro|stack|status)"/i);
});

test("cabeçalhos da guarda proíbem cache e indexação", () => {
  const h = cabecalhosGuarda();
  assert.match(h["Cache-Control"], /no-store/);
  assert.match(h["X-Robots-Tag"], /noindex/);
  assert.equal(h["X-Guarda"], "exu");
  assert.equal(h["X-Content-Type-Options"], "nosniff");
});

test("IP confiável: x-real-ip vence, X-Forwarded-For usa o último salto", () => {
  assert.equal(ipConfiavel({ headers: { "x-real-ip": "203.0.113.9", "x-forwarded-for": "1.1.1.1" }, socket: {} }), "203.0.113.9");
  assert.equal(ipConfiavel({ headers: { "x-forwarded-for": "1.1.1.1, 198.51.100.7" }, socket: {} }), "198.51.100.7",
    "primeira posição do XFF é falsificável; vale o salto do proxy");
  assert.equal(ipConfiavel({ headers: {}, socket: { remoteAddress: "127.0.0.1" } }), "127.0.0.1");
});

test("condenação expira e três toques na armadilha condenam", () => {
  limparMemoriaGuarda();
  assert.equal(estaCondenado("198.51.100.1"), false);
  marcarCondenado("198.51.100.1", 60_000);
  assert.equal(estaCondenado("198.51.100.1"), true);
  marcarCondenado("198.51.100.2", -1);
  assert.equal(estaCondenado("198.51.100.2"), false, "prazo vencido libera");
  assert.equal(golpe("198.51.100.3"), 1);
  assert.equal(golpe("198.51.100.3"), 2);
  assert.equal(golpe("198.51.100.3"), 3);
  assert.equal(golpe("198.51.100.3", "ia"), 1, "cota separada por motivo");
  assert.equal(estaCondenado("198.51.100.3"), false, "o golpe só conta; quem condena é a rota");
  limparMemoriaGuarda();
});

test("resposta da guarda usa o status certo e não escreve duas vezes", () => {
  const saidas = [];
  const res = { headersSent: false, writeHead(s, h) { saidas.push([s, h]); }, end(b) { saidas.push(["corpo", b]); } };
  responderGuarda(res, { status: 403, ip: "1.2.3.4", caminho: "/bio/x", agente: "ClaudeBot", motivo: "ia" });
  assert.equal(saidas[0][0], 403);
  assert.match(String(saidas[1][1]), /IP COLETADO/);

  const head = [];
  const resHead = { headersSent: false, writeHead(s) { head.push(s); }, end(b) { head.push(b); } };
  responderGuarda(resHead, { status: 404, semCorpo: true });
  assert.deepEqual(head, [404, undefined], "HEAD recebe só cabeçalho");
});

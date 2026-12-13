// Área privada: entrada personalizada, fim do /privado, robôs de varredura e CSRF do subdomínio.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { request } from "node:http";

const pedir = (base, caminho, { metodo = "GET", cabecalhos = {} } = {}) =>
  new Promise((ok, falha) => {
    const u = new URL(base + caminho);
    const q = request({ hostname: u.hostname, port: u.port, path: u.pathname + u.search, method: metodo, headers: cabecalhos }, (res) => {
      let corpo = ""; res.setEncoding("utf8"); res.on("data", (d) => (corpo += d)); res.on("end", () => ok({ status: res.statusCode, headers: res.headers, corpo }));
    });
    q.on("error", falha); q.end();
  });

test("entrada personalizada, 404 liso para varredura e cabeçalhos de segurança", async (t) => {
  const raiz = await mkdtemp(path.join(os.tmpdir(), "estudio-seguranca-"));
  process.env.ESTUDIO_PASTA = raiz;
  process.env.ESTUDIO_DEV_HOT = "1";
  process.env.ESTUDIO_SEM_SUPABASE = "1";
  process.env.ESTUDIO_ENTRADA = "/hydra-entrada-teste";
  process.env.ESTUDIO_OCULTAR_PRIVADO = "1";
  const { iniciar } = await import("../server.mjs");
  const { srv, porta } = await iniciar(0);
  const base = `http://127.0.0.1:${porta}`;
  t.after(async () => {
    srv.closeAllConnections(); await new Promise((r) => srv.close(r)); await rm(raiz, { recursive: true, force: true });
    delete process.env.ESTUDIO_PASTA; delete process.env.ESTUDIO_SEM_SUPABASE; delete process.env.ESTUDIO_ENTRADA; delete process.env.ESTUDIO_OCULTAR_PRIVADO;
  });

  const cards = ["/privado", "/privado/"];
  for (const c of cards) assert.equal((await pedir(base, c)).status, 404, c);

  const entrada = await pedir(base, "/hydra-entrada-teste");
  assert.equal(entrada.status, 200);
  assert.match(entrada.headers["content-type"], /text\/html/);
  assert.match(entrada.corpo, /\/js\/app\.mjs/);
  assert.match(entrada.headers["x-robots-tag"], /noindex/);

  for (const alvo of ["/.env", "/wp-login.php", "/.git/config", "/phpmyadmin/index.php", "/server-status", "/backup.zip", "/api/v1/users"]) {
    const r = await pedir(base, alvo);
    assert.equal(r.status, 404, alvo);
    assert.match(r.corpo, /IP COLETADO/, alvo);
    assert.match(r.corpo, /Exu Belzebu/, alvo);
    assert.match(r.corpo, new RegExp(alvo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 12)), alvo);
    assert.doesNotMatch(r.corpo, /root:|DB_|express|supabase|stack/i, alvo);
    assert.equal(r.headers["x-guarda"], "exu", alvo);
    assert.match(String(r.headers["cache-control"]), /no-store/, alvo);
  }

  const robos = await pedir(base, "/robots.txt");
  assert.equal(robos.status, 200);
  assert.match(robos.corpo, /Disallow: \/privado/);
  assert.match(robos.corpo, /Disallow: \/api\//);

  for (const cab of [entrada, robos, await pedir(base, "/")]) {
    assert.equal(cab.headers["x-content-type-options"], "nosniff");
    assert.match(String(cab.headers["referrer-policy"]), /strict-origin/);
    assert.match(String(cab.headers["permissions-policy"]), /camera=\(\)/);
  }

  // CSRF: outro site não passa; subdomínio próprio da área privada passa na origem.
  const alheio = await pedir(base, "/api/login", { metodo: "POST", cabecalhos: { origin: "https://evil.example", "x-estudio": "1", "content-type": "application/json" } });
  assert.equal(alheio.status, 403);
  const proprio = await pedir(base, "/api/login", { metodo: "POST", cabecalhos: { host: "privado.hydrascale.com.br", origin: "https://privado.hydrascale.com.br", "x-estudio": "1", "content-type": "application/json" } });
  assert.notEqual(proprio.status, 403, "área privada no subdomínio precisa conseguir entrar");
});

test("sem configuração secreta, /privado continua abrindo", async (t) => {
  const raiz = await mkdtemp(path.join(os.tmpdir(), "estudio-seguranca-"));
  await mkdir(path.join(raiz, "x"), { recursive: true });
  process.env.ESTUDIO_PASTA = raiz;
  process.env.ESTUDIO_DEV_HOT = "1";
  process.env.ESTUDIO_SEM_SUPABASE = "1";
  delete process.env.ESTUDIO_ENTRADA;
  delete process.env.ESTUDIO_OCULTAR_PRIVADO;
  const { iniciar } = await import("../server.mjs");
  const { srv, porta } = await iniciar(0);
  const base = `http://127.0.0.1:${porta}`;
  t.after(async () => {
    srv.closeAllConnections(); await new Promise((r) => srv.close(r)); await rm(raiz, { recursive: true, force: true });
    delete process.env.ESTUDIO_PASTA; delete process.env.ESTUDIO_SEM_SUPABASE;
  });
  const r = await pedir(base, "/privado");
  assert.equal(r.status, 200);
  assert.match(r.corpo, /\/js\/app\.mjs/);
});

test("subdomínio da área privada: raiz abre a tela e o POST da própria origem passa", async (t) => {
  const raiz = await mkdtemp(path.join(os.tmpdir(), "estudio-seguranca-"));
  process.env.ESTUDIO_PASTA = raiz;
  process.env.ESTUDIO_DEV_HOT = "1";
  process.env.ESTUDIO_SEM_SUPABASE = "1";
  process.env.SITE_URL = "https://www.hydrascale.com.br";
  delete process.env.ESTUDIO_ENTRADA;
  delete process.env.ESTUDIO_OCULTAR_PRIVADO;
  const { iniciar } = await import("../server.mjs");
  const { srv, porta } = await iniciar(0);
  const base = `http://127.0.0.1:${porta}`;
  t.after(async () => {
    srv.closeAllConnections(); await new Promise((r) => srv.close(r)); await rm(raiz, { recursive: true, force: true });
    delete process.env.ESTUDIO_PASTA; delete process.env.ESTUDIO_SEM_SUPABASE;
    delete process.env.SITE_URL; delete process.env.ESTUDIO_HOST_PRIVADO;
  });

  // O subdomínio nasce do domínio da casa, com ou sem www. Oficial: hydrapriv. Atalho: privado.
  for (const host of ["hydrapriv.hydrascale.com.br", "hydrapriv.www.hydrascale.com.br",
    "privado.hydrascale.com.br", "privado.www.hydrascale.com.br"]) {
    const r = await pedir(base, "/", { cabecalhos: { host } });
    assert.equal(r.status, 200, host);
    assert.match(r.corpo, /\/js\/app\.mjs/, host);
    assert.match(String(r.headers["x-robots-tag"]), /noindex/, host);
  }

  // POST vindo da própria tela no subdomínio oficial não pode cair no CSRF.
  const postOficial = await pedir(base, "/api/login", {
    metodo: "POST",
    cabecalhos: { host: "hydrapriv.hydrascale.com.br", origin: "https://hydrapriv.hydrascale.com.br", "x-estudio": "1", "content-type": "application/json" },
  });
  assert.notEqual(postOficial.status, 403, "hydrapriv precisa conseguir entrar");

  // Nome diferente escolhido depois: uma variável resolve, sem mexer no código.
  process.env.ESTUDIO_HOST_PRIVADO = "app.hydrascale.com.br";
  const app = await pedir(base, "/", { cabecalhos: { host: "app.hydrascale.com.br" } });
  assert.equal(app.status, 200);
  assert.match(app.corpo, /\/js\/app\.mjs/);
  const post = await pedir(base, "/api/login", {
    metodo: "POST",
    cabecalhos: { host: "app.hydrascale.com.br", origin: "https://app.hydrascale.com.br", "x-estudio": "1", "content-type": "application/json" },
  });
  assert.notEqual(post.status, 403, "POST da própria origem no subdomínio precisa passar");
  const alheio = await pedir(base, "/api/login", {
    metodo: "POST",
    cabecalhos: { host: "app.hydrascale.com.br", origin: "https://evil.example", "x-estudio": "1", "content-type": "application/json" },
  });
  assert.equal(alheio.status, 403, "origem alheia continua barrada");
});

test("guarda: IA barrada, varredura no aviso do Exu e três batidas condenam", async (t) => {
  const raiz = await mkdtemp(path.join(os.tmpdir(), "estudio-guarda-"));
  process.env.ESTUDIO_PASTA = raiz;
  process.env.ESTUDIO_DEV_HOT = "1";
  process.env.ESTUDIO_SEM_SUPABASE = "1";
  process.env.CRON_SECRET = "segredo-de-teste-123";
  delete process.env.ESTUDIO_ENTRADA;
  delete process.env.ESTUDIO_OCULTAR_PRIVADO;
  const { iniciar } = await import("../server.mjs");
  const { limparMemoriaGuarda } = await import("../lib/guarda.mjs");
  const { srv, porta } = await iniciar(0);
  const base = `http://127.0.0.1:${porta}`;
  limparMemoriaGuarda();
  t.after(async () => {
    limparMemoriaGuarda();
    srv.closeAllConnections(); await new Promise((r) => srv.close(r)); await rm(raiz, { recursive: true, force: true });
    delete process.env.ESTUDIO_PASTA; delete process.env.ESTUDIO_SEM_SUPABASE; delete process.env.CRON_SECRET;
  });

  // A partir daqui o visitante tem IP público (o proxy da Vercel manda o último salto),
  // porque localhost é isento de condenação para não travar o desenvolvimento.
  const ip = { "x-forwarded-for": "198.51.100.9" };
  const humanoUa = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", ...ip };

  // Robô de IA: 403 com a página da guarda, nunca o HTML do site.
  const gpt = await pedir(base, "/", { cabecalhos: { "user-agent": "Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)", ...ip } });
  assert.equal(gpt.status, 403);
  assert.match(gpt.corpo, /IP COLETADO/);
  assert.match(gpt.corpo, /198\.51\.100\.9/);
  assert.match(gpt.corpo, /Exu Belzebuu?/);
  assert.doesNotMatch(gpt.corpo, /app\.mjs|data-bio-pix/);

  // Navegador normal continua entrando.
  const humano = await pedir(base, "/privado", { cabecalhos: humanoUa });
  assert.equal(humano.status, 200);
  assert.match(humano.corpo, /app\.mjs/);

  // Cron assinado com curl passa mesmo tendo UA de biblioteca (GET, como o workflow usa).
  const cron = await pedir(base, "/api/cron?pendentes=1", { cabecalhos: { "user-agent": "curl/8.4.0", authorization: "Bearer segredo-de-teste-123", ...ip } });
  assert.doesNotMatch(cron.corpo, /IP COLETADO/, "cron assinado não pode cair na guarda");

  // Armadilha e varredura: aviso, sem vazar nada do sistema.
  const trap = await pedir(base, "/guarda/_t", { cabecalhos: { "user-agent": "sqlmap/1.7", ...ip } });
  assert.equal(trap.status, 404);
  assert.match(trap.corpo, /IP COLETADO/);

  const scan = await pedir(base, "/.env", { cabecalhos: ip });
  assert.equal(scan.status, 404);
  assert.match(scan.corpo, /IP COLETADO/);

  // Três batidas na armadilha condenam: agora até a raiz recebe a guarda.
  await pedir(base, "/guarda/_t", { cabecalhos: ip });
  await pedir(base, "/guarda/_t", { cabecalhos: ip });
  const depois = await pedir(base, "/", { cabecalhos: humanoUa });
  assert.equal(depois.status, 403);
  assert.match(depois.corpo, /IP COLETADO/);
  assert.match(depois.corpo, /ip condenado/);
  // O cron assinado continua passando mesmo com o IP condenado.
  const cronDepois = await pedir(base, "/api/cron?pendentes=1", { cabecalhos: { "user-agent": "curl/8.4.0", authorization: "Bearer segredo-de-teste-123", ...ip } });
  assert.doesNotMatch(cronDepois.corpo, /IP COLETADO/, "cron assinado segue de pé");
});

// Testes do login de usuários (Supabase Auth) — rota /api/auth/*.
// Sem Supabase configurado: estado deve responder supabase:false e logado:false, e as rotas
// que exigem login respondem 401/503 com mensagem clara (modo local continua funcionando).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

process.env.ESTUDIO_PASTA = mkdtempSync(path.join(tmpdir(), "estudio-auth-"));
process.env.NAO_ABRIR = "1";
process.env.ESTUDIO_SEM_SUPABASE = "1"; // testes rodam sem Supabase: modo local com login desligado
delete process.env.SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_PUBLISHABLE_KEY;
delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const server = await import("../server.mjs");
const handler = server.default;
const estudio = server.estudio;

function pedido(metodo, url, { corpo, cookie } = {}) {
  return new Promise((resolve, reject) => {
    const b = corpo ? Buffer.from(JSON.stringify(corpo)) : null;
    // req precisa ser async iterable (lerCorpo faz for await)
    const req = {
      method: metodo,
      url,
      headers: {
        host: "127.0.0.1:4747",
        "x-estudio": "1",
        ...(cookie ? { cookie } : {}),
        ...(corpo ? { "content-type": "application/json" } : {}),
      },
      async *[Symbol.asyncIterator]() { if (b) yield b; },
    };
    const res = {
      statusCode: 0,
      headers: {},
      body: null,
      writeHead(status, headers) { this.statusCode = status; this.headers = headers || {}; return this; },
      setHeader(k, v) { this.headers[k] = v; },
      end(b) { this.body = b ? String(b) : ""; resolve(this); },
    };
    Promise.resolve(handler(req, res)).catch(reject);
  });
}

const corpo = (r) => JSON.parse(r.body || "{}");

test("auth: estado sem Supabase responde supabase:false e logado:false", async () => {
  const r = await pedido("GET", "/api/auth/estado");
  const d = corpo(r);
  if (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL) return; // ambiente com supabase: pula
  assert.equal(d.supabase, false);
  assert.equal(d.logado, false);
  assert.equal(r.statusCode, 200);
});

test("auth: entrar sem corpo válido responde erro claro", async () => {
  const r = await pedido("POST", "/api/auth/entrar", { corpo: {} });
  const d = corpo(r);
  assert.ok(d.erro, "devia responder com mensagem de erro");
  assert.ok([400, 401, 500, 503].includes(r.statusCode));
});

test("auth: cadastrar sem email responde erro claro", async () => {
  const r = await pedido("POST", "/api/auth/cadastrar", { corpo: {} });
  const d = corpo(r);
  assert.ok(d.erro, "devia responder com mensagem de erro");
  assert.ok([400, 500, 503].includes(r.statusCode));
});

test("auth: eventos sem login responde 401", async () => {
  const r = await pedido("GET", "/api/auth/eventos");
  assert.equal(r.statusCode, 401);
  const d = corpo(r);
  assert.ok(d.erro);
});

test("auth: registrar-zernio sem login responde 401", async () => {
  const r = await pedido("POST", "/api/auth/registrar-zernio", { corpo: {} });
  assert.equal(r.statusCode, 401);
});

test("auth: sair responde ok mesmo sem estar logado", async () => {
  const r = await pedido("POST", "/api/auth/sair");
  assert.equal(r.statusCode, 200);
  assert.equal(corpo(r).ok, true);
});

test("auth: cookie de sessão não é exposto nas respostas de estado", async () => {
  const r = await pedido("GET", "/api/auth/estado");
  const texto = r.body || "";
  assert.ok(!texto.includes("access_token"), "estado nunca deve conter token");
  assert.ok(!texto.includes("refresh_token"), "estado nunca deve conter refresh token");
});

test('biblioteca exige autenticação sem aceitar sessão inválida',async()=>{
 const r=await pedido('GET','/api/videos-locais/');assert.equal(r.statusCode,401);
 const s=await pedido('GET','/api/videos-locais/kit',{cookie:'estudio_sessao=invalida'});assert.equal(s.statusCode,401);
});

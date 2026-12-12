import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { LicencaExtensao, gerarChave, FORMATO_CHAVE } from "../lib/extensao-licenca.mjs";

const dev = (n) => String(n).padStart(20, "d");
function novo() {
  const dados = fs.mkdtempSync(path.join(os.tmpdir(), "licenca-"));
  return new LicencaExtensao({ cloud: false, db: null, base: { dados } });
}

test("chaves seguem o formato SEU-XXXX-XXXX-XXXX-XXXX e não se repetem", () => {
  const a = new Set(Array.from({ length: 200 }, gerarChave));
  assert.equal(a.size, 200);
  for (const k of a) assert.match(k, FORMATO_CHAVE);
});

test("cada conta tem uma chave fixa e limite de computadores", async () => {
  const l = novo(), m1 = await l.minha("u1", "ana@exemplo.com"), m2 = await l.minha("u1", "ana@exemplo.com");
  assert.equal(m1.chave, m2.chave);
  assert.equal((await l.minha("u2", "bia@exemplo.com")).chave === m1.chave, false);
  assert.equal((await l.verificar({ chave: m1.chave, deviceId: dev(1) })).ok, true);
  assert.equal((await l.verificar({ chave: m1.chave, deviceId: dev(2) })).usados, 2);
  await assert.rejects(l.verificar({ chave: m1.chave, deviceId: dev(3) }), (e) => e.status === 403);
  assert.equal((await l.verificar({ chave: m1.chave, deviceId: dev(1) }, "x", { registrar: false })).ok, true);
  await assert.rejects(l.verificar({ chave: m1.chave, deviceId: dev(9) }, "x", { registrar: false }), (e) => e.status === 403);
});

test("chave nova invalida a anterior e os computadores ativados", async () => {
  const l = novo(), a = await l.minha("u1", "ana@exemplo.com");
  await l.verificar({ chave: a.chave, deviceId: dev(1) });
  const b = await l.regenerar("u1", "ana@exemplo.com");
  assert.notEqual(a.chave, b.chave);
  await assert.rejects(l.verificar({ chave: a.chave, deviceId: dev(1) }), (e) => e.status === 401);
  assert.equal((await l.verificar({ chave: b.chave, deviceId: dev(1) })).ok, true);
});

test("tentativas erradas seguidas bloqueiam a origem por um tempo", async () => {
  const l = novo();
  for (let i = 0; i < 8; i++) await assert.rejects(l.verificar({ chave: "SEU-AAAA-AAAA-AAAA-AAAA", deviceId: dev(1) }, "9.9.9.9"), (e) => e.status === 401);
  await assert.rejects(l.verificar({ chave: "SEU-AAAA-AAAA-AAAA-AAAA", deviceId: dev(1) }, "9.9.9.9"), (e) => e.status === 429);
});

test("só o administrador revoga, reativa, libera computadores e muda o limite", async () => {
  const l = novo(), antes = process.env.ESTUDIO_ADMIN_EMAILS;
  process.env.ESTUDIO_ADMIN_EMAILS = "dono@exemplo.com";
  try {
    const a = await l.minha("u1", "ana@exemplo.com"); await l.verificar({ chave: a.chave, deviceId: dev(1) });
    const id = (await l.painel("dono@exemplo.com"))[0].id;
    await assert.rejects(l.painel("ana@exemplo.com"), (e) => e.status === 403);
    await assert.rejects(l.admin("ana@exemplo.com", id, "revogar"), (e) => e.status === 403);
    await l.admin("dono@exemplo.com", id, "revogar");
    await assert.rejects(l.verificar({ chave: a.chave, deviceId: dev(1) }), (e) => e.status === 401);
    await l.admin("dono@exemplo.com", id, "reativar");
    await l.admin("dono@exemplo.com", id, "limite", 1);
    await assert.rejects(l.verificar({ chave: a.chave, deviceId: dev(2) }), (e) => e.status === 403);
    await l.admin("dono@exemplo.com", id, "redefinir");
    assert.equal((await l.verificar({ chave: a.chave, deviceId: dev(2) })).ok, true);
    await assert.rejects(l.admin("dono@exemplo.com", id, "limite", 99), (e) => e.status === 400);
    assert.doesNotMatch(JSON.stringify(await l.painel("dono@exemplo.com")), new RegExp(a.chave.slice(9)));
  } finally { if (antes === undefined) delete process.env.ESTUDIO_ADMIN_EMAILS; else process.env.ESTUDIO_ADMIN_EMAILS = antes; }
});

test("portão da extensão bloqueia mensagens sem licença e libera com chave validada", async () => {
  const src = fs.readFileSync(new URL("../extensao-story/licenca-gate.js", import.meta.url), "utf8");
  for (const [registro, liberado] of [[undefined, false], [{ ok: true, chave: "SEU-AAAA-AAAA-AAAA-AAAA", deviceId: dev(1), validadoEm: Date.now() }, true], [{ ok: true, chave: "x", deviceId: dev(1), validadoEm: Date.now() - 4 * 86400000 }, false]]) {
    const ouvintes = [], chrome = { storage: { local: { get: async () => ({ "estudio-licenca": registro }) }, onChanged: { addListener() {} } }, runtime: { onMessage: { addListener: (f) => ouvintes.push(f) } } };
    const ctx = vm.createContext({ chrome, globalThis: null, Date, Promise }); ctx.globalThis = ctx;
    vm.runInContext(src, ctx);
    let executou = 0; ctx.chrome.runtime.onMessage.addListener((m, s, r) => { executou++; r({ ok: true }); return false; });
    const licenca = (m, s, r) => r({ ok: true, licenca: true }); licenca.__licenca = true; ctx.chrome.runtime.onMessage.addListener(licenca);
    const enviar = (tipo) => new Promise((resolve) => { let resp; for (const f of ouvintes) { const r = f({ tipo }, {}, (x) => { resp = x; resolve(x); }); if (r === true) break; } if (resp) resolve(resp); });
    const r = await enviar("ESTUDIO_QUALQUER");
    assert.equal(r.ok, liberado); assert.equal(executou, liberado ? 1 : 0);
    if (!liberado) assert.equal(r.licenca, "bloqueada");
    assert.equal((await enviar("ESTUDIO_LICENCA_STATUS")).licenca, true);
  }
});

// A extensão fala com o Estúdio onde ele está aberto: painel local x produção. Sem isso a
// chave mostrada em Story com link era recusada (a produção está fora do ar).
function carregarLicenca({ respostas = {}, guardado = {} } = {}) {
  const src = fs.readFileSync(new URL("../extensao-story/licenca.js", import.meta.url), "utf8");
  const store = { ...guardado }, chamadas = [], ouvintes = [];
  const chrome = {
    runtime: { id: "ext", getURL: (p) => "chrome-extension://ext/" + p, getManifest: () => ({ version: "1.1.5" }), onMessage: { addListener: (f) => ouvintes.push(f) }, onStartup: { addListener() {} }, onInstalled: { addListener() {} } },
    storage: { local: { get: async (k) => ({ [k]: store[k] }), set: async (o) => Object.assign(store, o), remove: async (k) => { delete store[k]; } } },
    alarms: { onAlarm: { addListener() {} }, get: async () => null, create() {} },
  };
  const fetch = async (url) => {
    const { origin, pathname } = new URL(url); chamadas.push(origin + pathname);
    const resposta = respostas[origin];
    if (resposta === undefined) throw Error("rede fora");
    return { ok: resposta.status === 200, status: resposta.status, json: async () => resposta.corpo };
  };
  const ctx = vm.createContext({ chrome, fetch, crypto, navigator: { platform: "Win32" }, AbortSignal, Date, Promise, URL, Error, console });
  ctx.globalThis = ctx;
  vm.runInContext(src, ctx);
  const enviar = (msg, remetente = { id: "ext", url: "chrome-extension://ext/popup.html" }) =>
    new Promise((resolve) => { for (const f of ouvintes) { let resp; const r = f(msg, remetente, (x) => { resp = x; resolve(x); }); if (resp) return; if (r === true) return; } resolve(undefined); });
  return { store, chamadas, enviar };
}

test("a chave é validada no endereço do painel aberto, e o local atende quando a produção cai", async () => {
  const { store, chamadas, enviar } = carregarLicenca({
    respostas: {
      "https://hydra-sacale.vercel.app": { status: 402, corpo: { erro: "DEPLOYMENT_DISABLED" } },
      "http://127.0.0.1:4747": { status: 200, corpo: { ok: true, max: 2, usados: 1, titular: "de•••@estudio.com" } },
    },
  });
  // O painel avisa onde está; endereço estranho é ignorado.
  await enviar({ tipo: "ESTUDIO_LICENCA_BASE", origem: "http://127.0.0.1:4747" }, { url: "http://127.0.0.1:4747/painel" });
  await enviar({ tipo: "ESTUDIO_LICENCA_BASE", origem: "https://exemplo-malicioso.com" }, { url: "https://exemplo-malicioso.com/" });
  assert.equal(store["estudio-licenca-base"], "http://127.0.0.1:4747");

  const r = await enviar({ tipo: "ESTUDIO_LICENCA_ATIVAR", chave: "SEU-KUFY-NL56-DRNK-7NNY", manter: true });
  assert.equal(r.liberado, true);
  assert.equal(r.titular, "de•••@estudio.com");
  assert.equal(store["estudio-licenca"].base, "http://127.0.0.1:4747", "guarda o servidor que aceitou a chave");
  assert.ok(chamadas.includes("http://127.0.0.1:4747/api/extensao-licenca/ativar"));

  // Revalidação usa o mesmo servidor, sem voltar para a produção.
  chamadas.length = 0;
  const v = await enviar({ tipo: "ESTUDIO_LICENCA_VALIDAR" });
  assert.equal(v.liberado, true);
  assert.equal(chamadas[0].startsWith("http://127.0.0.1:4747/"), true);
});

test("chave recusada em todos os endereços não libera a extensão", async () => {
  const { store, enviar } = carregarLicenca({
    respostas: {
      "https://hydra-sacale.vercel.app": { status: 401, corpo: { erro: "Chave inválida." } },
      "http://127.0.0.1:4747": { status: 401, corpo: { erro: "Chave inválida." } },
      "http://localhost:4747": { status: 401, corpo: { erro: "Chave inválida." } },
    },
  });
  const r = await enviar({ tipo: "ESTUDIO_LICENCA_ATIVAR", chave: "SEU-AAAA-AAAA-AAAA-AAAA", manter: true });
  assert.equal(r.ok, false);
  assert.match(r.erro, /Chave inválida/);
  assert.equal(store["estudio-licenca"], undefined, "nada fica guardado");
});
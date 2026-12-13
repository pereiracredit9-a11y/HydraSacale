import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import vm from "node:vm";
import { gerarExtensaoStory, ARQUIVOS_EXTENSAO } from "../lib/story-extension.mjs";
import { vStoryLink } from "../public/js/story-link.mjs";

function abrirZip(bytes) {
  const files = new Map(); let i = 0;
  while (bytes.readUInt32LE(i) === 0x04034b50) {
    const size = bytes.readUInt32LE(i + 18), n = bytes.readUInt16LE(i + 26), extra = bytes.readUInt16LE(i + 28), begin = i + 30 + n + extra;
    files.set(bytes.subarray(i + 30, i + 30 + n).toString(), bytes.subarray(begin, begin + size)); i = begin + size;
  }
  assert.equal(bytes.readUInt32LE(i), 0x02014b50); return files;
}
test("pacote de Stories contém manifesto na raiz e todos os recursos referenciados", async () => {
  const pacote = await gerarExtensaoStory(), files = abrirZip(pacote.bytes), m = JSON.parse(files.get("manifest.json"));
  assert.equal(m.version, "1.1.7"); assert.equal(m.version_name, "1.1.7 OFICIAL"); assert.equal(pacote.versao, m.version);
  assert.equal(m.manifest_version, 3); assert.deepEqual([...files.keys()], ARQUIVOS_EXTENSAO);
  for (const f of [m.action.default_popup, m.background.service_worker, ...m.content_scripts.flatMap(c => c.js)]) assert.ok(files.has(f), f);
  for (const f of ["telegram-midias-core.js", "telegram-midias.js", "popup-midias-view.js", "TRANSFERIR-MIDIAS.md"]) assert.ok(files.has(f), f);
  assert.match(files.get("popup.html").toString(), /src="popup-midias-view\.js"/);
  for (const [, nome] of files.get("popup.html").toString().matchAll(/(?:src|href)="([^"#:]+)"/g)) assert.ok(files.has(nome), nome);
  assert.ok(m.content_scripts.some(s => s.matches.includes("https://web.telegram.org/*") && s.js.includes("telegram-clonador.js") && s.js.includes("telegram-midias.js")));
  assert.ok(files.has("telegram-downloads.js"));
  assert.ok(!files.has("importador-telegram.zip"));
  assert.ok(files.has("telegram-direct-page.js")); assert.ok(files.has("telegram-direct-background.js"));
  assert.doesNotMatch(files.get("popup-midias-view.js").toString(), /mm-chave|Baixar importador|legenda\.txt/);
  assert.ok(m.host_permissions.includes("https://hydrascale.vercel.app/*"));
  assert.ok(m.host_permissions.includes("https://hydra-sacale.vercel.app/*"));
  assert.ok(m.content_scripts.some(s => s.matches.includes("https://hydrascale.vercel.app/*")));
  assert.ok(m.content_scripts.some(s => s.matches.includes("https://hydra-sacale.vercel.app/*")));
  assert.ok(![...files.keys()].some(f => /\.env|vinculo|dados\/|node_modules/.test(f)));
  assert.match(files.get("content-bridge.js").toString(), /VERSAO = "1.1.7"/);
  assert.match(files.get("popup.js").toString(), /abrirNoEstudio\("\/painel#storylink"\)/, "o popup abre o Estúdio onde ele está aberto");
  assert.match(files.get("licenca.js").toString(), /estudio-licenca-base/, "a licença segue o endereço do painel");
  assert.ok(files.get("content-bridge.js").toString().includes("ESTUDIO_LICENCA_BASE"), "o painel avisa o próprio endereço");
});
test("a tela identifica a versão nova e evita o link antigo de download", () => {
  const html = vStoryLink({ storyLink: { textoBotao: "Ver mais" } }, s => String(s ?? ""), {});
  assert.match(html, /Companion disponível · 1.1.7 OFICIAL/);
  assert.match(html, /href="\/api\/extensao-story\/download\?v=1.1.7"/);
  assert.doesNotMatch(html, /href="\/extensao-story-teste-1\.2\.0\.zip"/);
});
test("configuração padrão publica no Hobby sem cron de execução intradiária", async () => {
  const config = JSON.parse(await fs.readFile(new URL("../vercel.json", import.meta.url), "utf8"));
  for (const cron of config.crons || []) assert.match(cron.schedule, /^\d{1,2} \d{1,2} \* \* \*$/);
  const index = await fs.readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(index, /app\.mjs\?v=[\w.-]+/);
});
test("bridge responde ao ping no domínio novo e ignora origens externas", async () => {
  const script = await fs.readFile(new URL("../extensao-story/content-bridge.js", import.meta.url), "utf8");
  const eventos = [], listeners = {}, window = { dispatchEvent() {}, postMessage(p) { eventos.push(p); }, addEventListener(tipo, cb) { listeners[tipo] = cb; } };
  const sandbox = { window, location: { origin: "https://hydrascale.vercel.app", protocol: "https:", hostname: "hydrascale.vercel.app" }, document: { documentElement: { dataset: {} } }, CustomEvent: class {}, chrome: { runtime: {id: "ext"} } };
  vm.runInNewContext(script, sandbox);
  listeners.message({ source: window, origin: "https://externo.example", data: { tipo: "ESTUDIO_COMPANION_PING" } }); assert.equal(eventos.length, 0);
  listeners.message({ source: window, origin: sandbox.location.origin, data: { tipo: "ESTUDIO_COMPANION_PING" } }); assert.equal(eventos[0].tipo, "ESTUDIO_COMPANION_PONG"); assert.equal(eventos[0].versao, "1.1.7");
});
test("bridge inicia antes do elemento raiz e marca a instalação quando o DOM fica pronto", async () => {
  const script = await fs.readFile(new URL("../extensao-story/content-bridge.js", import.meta.url), "utf8");
  const listeners = {}, domListeners = {}, respostas = [];
  const window = { dispatchEvent() {}, postMessage(p) { respostas.push(p); }, addEventListener(t, cb) { listeners[t] = cb; } };
  const document = { documentElement: null, addEventListener(t, cb) { domListeners[t] = cb; } };
  const location = { origin: "https://hydrascale.vercel.app", protocol: "https:", hostname: "hydrascale.vercel.app" };
  vm.runInNewContext(script, { window, document, location, CustomEvent: class {}, chrome: { runtime: {id: "ext"} } });
  listeners.message({ source: window, origin: location.origin, data: { tipo: "ESTUDIO_COMPANION_PING" } });
  assert.equal(respostas[0].versao, "1.1.7"); document.documentElement = { dataset: {} }; domListeners.DOMContentLoaded();
  assert.equal(document.documentElement.dataset.estudioCompanion, "1.1.7");
});
test("download público e links antigos retornam um ZIP instalável, incluindo HEAD", async t => {
  const raiz = await fs.mkdtemp(path.join(os.tmpdir(), "estudio-story-download-"));
  process.env.ESTUDIO_PASTA = raiz; process.env.ESTUDIO_SEM_SUPABASE = "1";
  const { iniciar } = await import("../server.mjs"); const { srv, porta } = await iniciar(0);
  t.after(async () => { srv.closeAllConnections(); await new Promise(r => srv.close(r)); await fs.rm(raiz, { recursive: true, force: true }); delete process.env.ESTUDIO_PASTA; delete process.env.ESTUDIO_SEM_SUPABASE; });
  const base = `http://127.0.0.1:${porta}`;
  for (const rota of ["/api/extensao-story/download", "/extensao-story.zip", "/HydraScale-Story-Companion-4.100.0.zip", "/Foxpriv-Story-Companion-4.100.0.zip", "/Seu-Estudio-Story-Companion-1.0.0.zip", "/extensao-story-teste-1.2.0.zip", "/extensao-story-teste-2.4.0.zip", "/extensao-story-teste-4.33.0.zip", "/extensao-story-teste-4.120.0.zip", "/extensao-story-teste-4.121.0.zip", "/extensao-story-teste-4.122.0.zip", "/extensao-story-teste-4.125.0.zip", "/extensao-story-teste-4.130.0.zip", "/extensao-story-teste-4.131.0.zip", "/extensao-story-teste-4.132.0.zip", "/extensao-story-teste-4.192.2.zip", "/extensao-story-teste-4.193.0.zip", "/extensao-story-teste-4.194.0.zip", "/extensao-story-teste-1.0.0.zip"]) {
    const r = await fetch(base + rota); assert.equal(r.status, 200, rota); assert.equal(r.headers.get("content-type"), "application/zip"); assert.match(r.headers.get("content-disposition"), /attachment;.*1.1.7.zip/);
    const b = Buffer.from(await r.arrayBuffer()); assert.equal(Number(r.headers.get("content-length")), b.length); assert.equal(JSON.parse(abrirZip(b).get("manifest.json")).version, "1.1.7");
    const head = await fetch(base + rota, { method: "HEAD" }); assert.equal(head.status, 200); assert.equal((await head.arrayBuffer()).byteLength, 0);
  }
  const config = JSON.parse(await fs.readFile(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.ok(config.builds.find(b => b.src === "server.mjs").config.includeFiles.includes("extensao-story/**"));
  const legada = config.routes.find(r => r.dest && new RegExp("^" + r.src + "$").test("/extensao-story-teste-1.2.0.zip")); assert.equal(legada.dest, "/server.mjs");
  assert.ok(config.routes.some(r => new RegExp("^" + r.src + "$").test("/extensao-story-teste-1.0.0.zip") && r.dest === "/server.mjs"));
});

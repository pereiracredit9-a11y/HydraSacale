import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
const ctx = vm.createContext({ chrome: { runtime: { id: "x", onMessage: { addListener() {} }, getURL: () => "chrome-extension://x/" }, tabs: { onUpdated: { addListener() {} } }, storage: { local: { get: async () => ({}), set: async () => {}, remove: async () => {} } } }, crypto: { getRandomValues: (a) => a, randomUUID: () => "u" }, setTimeout, Date, Number, String, Error, Promise, Set, Map, JSON, BigInt, Uint32Array, Math });
ctx.globalThis = ctx; vm.runInContext(readFileSync(new URL("../extensao-story/telegram-direct-background.js", import.meta.url), "utf8"), ctx);
const { unidades: unidadesVm, planejar: planejarVm } = ctx.EstudioTelegramDiretoPlano, deVm = (v) => JSON.parse(JSON.stringify(v)), unidades = (i) => deVm(unidadesVm(i)), planejar = (i, q) => deVm(planejarVm(i, q));
const itens = [{ id: "1", tipo: "video" }, { id: "2", tipo: "imagem", grupo: "A" }, { id: "3", tipo: "video", grupo: "A" }, { id: "4", tipo: "imagem", grupo: "A" }, { id: "5", tipo: "video" }, { id: "6", tipo: "imagem", grupo: "B" }, { id: "7", tipo: "video", grupo: "B" }];

test("mídias do mesmo grupo viram uma unidade só e as soltas ficam sozinhas, na ordem", () => {
  assert.deepEqual(unidades(itens).map((u) => u.ids.join("+")), ["1", "2+3+4", "5", "6+7"]);
  assert.equal(unidades(itens)[1].grupo, "A"); assert.equal(unidades(itens)[0].grupo, undefined);
});
test("a quantidade conta mídias mas nunca corta um álbum no meio", () => {
  assert.deepEqual(planejar(itens, "").plano.length, 4); assert.equal(planejar(itens, "").escolhidas, 7);
  const p2 = planejar(itens, "2"); assert.deepEqual(p2.plano.map((u) => u.ids.join("+")), ["1", "2+3+4"]); assert.equal(p2.escolhidas, 4); // passa um pouco para não partir o álbum
  assert.equal(planejar(itens, "1").escolhidas, 1);
});

// ---------- Caminho completo: popup -> serviço de fundo -> página ----------
const SNAP = "estudio-telegram-job-v1", MARKER = "estudio-telegram-envio-pendente-v1";
function fundoComPagina({ inicial = {}, responder, relogio } = {}) {
  const enviados = [], chamadas = [], armazenado = { ...inicial }; let ouvinte, injecoes = 0;
  const chrome = {
    runtime: { id: "x", getURL: () => "chrome-extension://x/", onMessage: { addListener: (f) => (ouvinte = f) } },
    tabs: { get: async () => ({ url: "https://web.telegram.org/k/" }), onUpdated: { addListener() {} } },
    storage: { local: {
      get: async (k) => { const ks = Array.isArray(k) ? k : [k]; return Object.fromEntries(ks.filter((x) => x in armazenado).map((x) => [x, armazenado[x]])); },
      set: async (v) => Object.assign(armazenado, JSON.parse(JSON.stringify(v))), remove: async (k) => { delete armazenado[k]; } } },
    scripting: { executeScript: async (o) => {
      if (o.files) { injecoes++; return []; }
      const [acao, d] = o.args; chamadas.push(acao); const n = chamadas.filter((x) => x === acao).length;
      const sob = responder?.(acao, d, n); if (sob) return [{ result: sob }];
      let r = { ok: true };
      if (acao === "conectar") r = { ok: true, contexto: "ctx", grupos: [] };
      else if (acao === "pagina") r = { ok: true, contexto: "ctx", total: 1, itens: [{ id: "10", tipo: "video" }], offset: 0 };
      else if (acao === "enviar") { enviados.push(d.mid); r = { ok: true, id: 5, destino: d.destino, legenda: "x" }; }
      return [{ result: r }];
    } },
  };
  const ctx = vm.createContext({ chrome, crypto: { getRandomValues: (a) => { a[0] = 1; a[1] = 2; return a; }, randomUUID: () => "u" }, setTimeout, setInterval, clearInterval, Date: relogio || Date, Number, String, Error, Promise, Set, Map, JSON, BigInt, Uint32Array, Math, URL, __ESTUDIO_ATRASO_MS: 0, __ESTUDIO_FLOOD_MARGEM_S: 0 });
  ctx.globalThis = ctx; vm.runInContext(readFileSync(new URL("../extensao-story/telegram-direct-background.js", import.meta.url), "utf8"), ctx);
  const msg = (m) => new Promise((ok) => ouvinte({ tipo: "ESTUDIO_TELEGRAM_DIRETO", tabId: 1, ...m }, { id: "x", url: "chrome-extension://x/popup.html" }, ok));
  return { enviados, chamadas, armazenado, msg, chrome, injecoes: () => injecoes };
}
const ctxPlano = () => ctx.EstudioTelegramDiretoPlano;
const esperarFase = async (h, fase, vistas) => {
  for (let i = 0; i < 120; i++) { const r = await h.msg({ acao: "estado" }); vistas?.add(r.estado?.fase); if (r.estado?.fase === fase) return r; await new Promise((o) => setTimeout(o, 25)); }
  const u = await h.msg({ acao: "estado" }); throw new Error("fase não chegou: " + fase + " | agora: " + JSON.stringify(u.estado));
};
const tres = (ids = ["10", "11", "12"]) => (acao) => (acao === "pagina" ? { ok: true, contexto: "ctx", total: ids.length, itens: ids.map((id) => ({ id, tipo: "video" })), offset: 0 } : undefined);
const iniciar = { acao: "iniciar", origem: "-11", destino: "-22", filtro: "ambos", quantidade: "", legenda: "", legendaModo: "fixa", limpar: {}, pedido: "p" };
const lote = (ids, extra = {}) => ({ v: 1, tab: 1, contexto: "ctx", origem: "-11", filtro: "ambos", itens: ids.map((id) => ({ id, tipo: "video" })), enviados: [], pulados: [], plano: ids.map((id) => ({ id, ids: [id] })), escolhidas: ids.length, pedido: "p", params: { origem: "-11", filtro: "ambos", quantidade: "", destino: "-22", legenda: "", legendaModo: "fixa", limpar: {} }, fase: "enviando", texto: "", ...extra });

test("as opções de limpeza chegam do popup até o envio na página (modo original)", async () => {
  const h = fundoComPagina();
  assert.equal((await h.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "" })).ok, true); await esperarFase(h, "pronto");
  let capturado; const h2 = fundoComPagina({ responder: (acao, d) => { if (acao === "enviar") capturado = d; } });
  await h2.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "" }); await esperarFase(h2, "pronto");
  const r = await h2.msg({ ...iniciar, legendaModo: "original", limpar: { mencoes: true, valores: true, links: false, minhaMencao: "@minhaloja" } });
  assert.equal(r.ok, true); await esperarFase(h2, "concluido");
  assert.equal(capturado.legendaModo, "original"); assert.equal(capturado.limpar.valores, true); assert.equal(capturado.limpar.links, false); assert.equal(capturado.limpar.minhaMencao, "@minhaloja"); assert.equal(r.estado.params.legendaModo, "original");
});

test("limite do Telegram (FLOOD_WAIT): espera sozinho e repete a MESMA mídia, sem cair em 'incerto' nem pedir confirmação", async () => {
  const h = fundoComPagina({ responder: (acao, d, n) => { if (acao === "pagina") return tres()(acao); if (acao === "enviar" && d.mid === "11" && n >= 2 && n <= 3) return { ok: false, erro: "O Telegram pediu uma pausa de 1s (limite de envios).", espera: 1, rejeitado: true }; } });
  await h.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "" }); await esperarFase(h, "pronto");
  await h.msg(iniciar); const vistas = new Set(); const fim = await esperarFase(h, "concluido", vistas);
  assert.ok(vistas.has("aguardando")); assert.ok(!vistas.has("incerto")); assert.ok(!vistas.has("parado"));
  assert.deepEqual(h.enviados, ["10", "11", "12"]); assert.equal(fim.estado.enviadas, 3); assert.equal(h.chamadas.filter((x) => x === "enviar").length, 5); // 3 envios + 2 tentativas recusadas
  assert.equal(MARKER in h.armazenado, false);
});

test("fechar o popup não para o envio: não existe mais parada por falta de contato", async () => {
  let t = 1_700_000_000_000; class Relogio extends Date { static now() { t += 30000; return t; } } // cada leitura de hora avança 30 s
  const h = fundoComPagina({ responder: tres(), relogio: Relogio });
  await h.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "" }); await esperarFase(h, "pronto");
  await h.msg(iniciar); await esperarFase(h, "concluido");
  assert.deepEqual(h.enviados, ["10", "11", "12"]);
});

test("reiniciou o serviço de fundo no meio do envio: retoma sozinho de onde parou, sem repetir o que já foi", async () => {
  const h = fundoComPagina({ inicial: { [SNAP]: lote(["10", "11", "12"], { enviados: ["10"] }) } });
  await esperarFase(h, "concluido"); assert.deepEqual(h.enviados, ["11", "12"]);
});

test("envio sem confirmação (serviço caiu enviando): pede conferência e CONTINUA o mesmo lote, sem refazer a lista", async () => {
  const montar = () => fundoComPagina({ inicial: { [SNAP]: lote(["10", "11", "12"], { enviados: ["10"] }), [MARKER]: { mid: "11", ids: ["11"], origem: "-11", destino: "-22" } } });
  let h = montar(); let r = await esperarFase(h, "incerto"); assert.equal(r.estado.incerto, true); assert.equal(h.enviados.length, 0);
  assert.equal((await h.msg({ acao: "continuar", chegou: true })).ok, false); // exige "conferi"
  assert.equal((await h.msg({ acao: "continuar", chegou: true, conferido: true })).ok, true); await esperarFase(h, "concluido"); assert.deepEqual(h.enviados, ["12"]); // 11 chegou: não repete
  h = montar(); await esperarFase(h, "incerto"); await h.msg({ acao: "continuar", chegou: false, conferido: true }); await esperarFase(h, "concluido"); assert.deepEqual(h.enviados, ["11", "12"]); // não chegou: tenta de novo
});

test("uma mídia protegida ou indisponível é pulada e o resto segue sem parar", async () => {
  const h = fundoComPagina({ responder: (acao, d) => { if (acao === "pagina") return tres()(acao); if (acao === "enviar" && d.mid === "11") return { ok: false, erro: "Esta mídia possui restrição de cópia.", pre: true }; } });
  await h.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "" }); await esperarFase(h, "pronto");
  await h.msg(iniciar); const fim = await esperarFase(h, "concluido");
  assert.deepEqual(h.enviados, ["10", "12"]); assert.equal(fim.estado.pulados, 1); assert.match(fim.estado.texto, /1 foram puladas/);
});

test("rejeição definitiva antes de publicar (sem permissão, PEER_FLOOD) só pausa; depois continua de onde parou", async () => {
  const h = fundoComPagina({ responder: (acao, d, n) => { if (acao === "pagina") return tres()(acao); if (acao === "enviar" && d.mid === "11" && n === 2) return { ok: false, erro: "O Telegram limitou os envios desta conta por um tempo (PEER_FLOOD).", rejeitado: true }; } });
  await h.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "" }); await esperarFase(h, "pronto");
  await h.msg(iniciar); const p = await esperarFase(h, "parado"); assert.match(p.estado.texto, /PEER_FLOOD/); assert.equal(MARKER in h.armazenado, false); assert.deepEqual(h.enviados, ["10"]);
  await h.msg(iniciar); await esperarFase(h, "concluido"); assert.deepEqual(h.enviados, ["10", "11", "12"]);
});

test("Pausar envio para entre uma mídia e outra e Continuar segue do ponto", async () => {
  const h = fundoComPagina({ responder: (acao, d) => { if (acao === "pagina") return tres()(acao); if (acao === "enviar" && d.mid === "10") return undefined; } });
  await h.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "" }); await esperarFase(h, "pronto");
  await h.msg(iniciar); await h.msg({ acao: "parar" }); const p = await esperarFase(h, "parado"); assert.ok(p.estado.enviadas < 3);
  await h.msg(iniciar); await esperarFase(h, "concluido"); assert.deepEqual(h.enviados, ["10", "11", "12"]);
});

test("a aba do Telegram é silenciada durante o envio e volta ao normal no fim (só se fomos nós que silenciamos)", async () => {
  const h = fundoComPagina({ responder: tres() }); const marcas = [];
  // instrumenta chrome.tabs.update via o armazenamento do harness
  h.chrome.tabs.update = async (id, o) => { marcas.push(o.muted); }; h.chrome.tabs.get = async () => ({ url: "https://web.telegram.org/k/", mutedInfo: { muted: marcas.at(-1) === true } });
  await h.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "" }); await esperarFase(h, "pronto");
  await h.msg(iniciar); await esperarFase(h, "concluido"); await new Promise((o) => setTimeout(o, 30));
  assert.deepEqual(marcas, [true, false]);
});
test("não desliga o som que a pessoa já tinha silenciado", async () => {
  const h = fundoComPagina({ responder: tres(["10"]) }); const marcas = [];
  h.chrome.tabs.update = async (id, o) => { marcas.push(o.muted); }; h.chrome.tabs.get = async () => ({ url: "https://web.telegram.org/k/", mutedInfo: { muted: true } });
  await h.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "" }); await esperarFase(h, "pronto"); await h.msg(iniciar); await esperarFase(h, "concluido"); await new Promise((o) => setTimeout(o, 30));
  assert.deepEqual(marcas, []);
});
test("velocidade: troca na hora (inclusive rodando), valida o valor e a versão da página bate com o script", async () => {
  const h = fundoComPagina({ responder: tres() });
  await h.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "", velocidade: "seguro" });
  assert.equal((await esperarFase(h, "pronto")).estado.velocidade, "seguro");
  assert.equal((await h.msg({ acao: "velocidade", velocidade: "rapido" })).estado.velocidade, "rapido");
  assert.equal((await h.msg({ acao: "velocidade", velocidade: "turbo" })).ok, false);
  assert.deepEqual(JSON.parse(JSON.stringify(ctxPlano().VEL)), { seguro: 3000, normal: 1500, rapido: 500 });
  const pagina = readFileSync(new URL("../extensao-story/telegram-direct-page.js", import.meta.url), "utf8");
  assert.match(pagina, new RegExp("versao==='" + ctxPlano().PAGINA.replace(/\./g, "\\.") + "'")); assert.match(pagina, new RegExp("versao:'" + ctxPlano().PAGINA.replace(/\./g, "\\.") + "'"));
});
test("página recarregada (sem o script): injeta uma vez e repete a chamada, sem perder o envio", async () => {
  let primeira = true; const h = fundoComPagina({ responder: (acao) => { if (acao === "pagina" && primeira) { primeira = false; return { ok: false, semScript: true }; } } });
  await h.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "" }); await esperarFase(h, "pronto"); assert.equal(h.injecoes(), 1);
});

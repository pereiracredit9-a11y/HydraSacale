import test from "node:test";
import assert from "node:assert/strict";
import { SmsBear } from "../lib/smsbear.mjs";
const resp = (corpo, status = 200) => ({ ok: status < 400, status, json: async () => corpo });
function cliente(handler, env = { SMSBEAR_API_TOKEN: "token-de-teste" }, extra = {}) {
  const chamadas = [];
  return { c: new SmsBear({ env, ...extra, fetchImpl: async (url, init) => { chamadas.push({ url: String(url), init }); return handler(String(url), init); } }), chamadas };
}
test("sem token configurado, nada é chamado e o erro orienta a configurar", async () => {
  const { c, chamadas } = cliente(() => resp({}), {});
  assert.equal(c.configurado(), false);
  await assert.rejects(c.saldo(), (e) => e.status === 503 && /SMSBEAR_API_TOKEN/.test(e.message));
  assert.equal(chamadas.length, 0);
});
test("compra envia token e Idempotency-Key novos e devolve os dados do número", async () => {
  const { c, chamadas } = cliente(() => resp({ success: true, id: "69890e63f1ffd44e3472665d", number: "5521979051582", status: "awaiting_sms", cost: 132 }));
  const r = await c.comprarSms({ service: "WhatsApp", country: "brazil", maxPrice: "2.5" });
  assert.deepEqual([r.numero, r.centavos, r.tipo], ["5521979051582", 132, "sms"]);
  const h = chamadas[0].init.headers; assert.equal(h["x-api-token"], "token-de-teste"); assert.match(h["Idempotency-Key"], /^[0-9a-f-]{36}$/);
  assert.deepEqual(JSON.parse(chamadas[0].init.body), { service: "whatsapp", country: "brazil", maxPrice: 2.5 });
  await c.comprarSms({ service: "whatsapp", country: "brazil" });
  assert.notEqual(chamadas[1].init.headers["Idempotency-Key"], h["Idempotency-Key"]);
});
test("sem estoque vira erro 409 em português e erro da API usa o id, sem vazar o token", async () => {
  const { c } = cliente(() => resp({ success: false, code: "NO_STOCK", message: "x" }));
  await assert.rejects(c.comprarSms({ service: "whatsapp", country: "brazil" }), (e) => e.status === 409 && /estoque/i.test(e.message));
  const { c: c2 } = cliente(() => resp({ id: "INSUFFICIENT_BALANCE", message: "no balance" }, 400));
  await assert.rejects(c2.comprarEmail({ site: "instagram.com", domain: "gmail.com" }), (e) => /saldo/i.test(e.message) && !/token-de-teste/.test(e.message));
});
test("ids e campos inválidos são recusados antes de chamar a API", async () => {
  const { c, chamadas } = cliente(() => resp({}));
  await assert.rejects(c.pedidoSms("../x"), /inválido/);
  await assert.rejects(c.cancelarEmail("a b"), /inválido/);
  await assert.rejects(c.comprarSms({ service: "", country: "brazil" }), /serviço/i);
  await assert.rejects(c.precosEmail({ site: "" }), /site/i);
  assert.equal(chamadas.length, 0);
});
test("consulta de pedido de e-mail traz código e mensagem", async () => {
  const { c } = cliente(() => resp({ success: true, order: { id: "6a1f0e63f1ffd44e3472665d", status: "received", site: "instagram.com", domain: "gmail.com", email: "a@gmail.com", code: "482913", message: "Seu código é 482913", cost: 250 } }));
  const r = await c.pedidoEmail("6a1f0e63f1ffd44e3472665d");
  assert.deepEqual([r.status, r.codigo, r.centavos], ["received", "482913", 250]);
});

test("chave e webhook seguem na compra", async () => {
  const { c, chamadas } = cliente(() => resp({ success: true, id: "69890e63f1ffd44e3472665d", email: "a@outlook.com", status: "waiting", cost: 50 }));
  const pedido = { site: "instagram.com", domain: "outlook.com", chave: "k1", webhook: "https://x.test/w" };
  await c.comprarEmail(pedido); await c.comprarEmail(pedido); await c.comprarSms({ service: "whatsapp", country: "brazil", chave: "k1", webhook: "https://x.test/w" });
  await c.reutilizarEmail("69890e63f1ffd44e3472665d", { chave: "k1", webhook: "https://x.test/w" });
  for (const ch of chamadas) { assert.equal(ch.init.headers["Idempotency-Key"], "k1"); assert.equal(JSON.parse(ch.init.body).webhook, "https://x.test/w"); }
});

test("erro incerto só quando não dá para saber se cobrou", async () => {
  const semEspera = { espera: () => Promise.resolve() };
  const comprar = (h) => cliente(h, undefined, semEspera).c.comprarEmail({ site: "instagram.com", domain: "outlook.com" });
  await assert.rejects(comprar(() => resp({}, 503)), (e) => e.incerto === true);
  await assert.rejects(comprar(() => resp({}, 429)), (e) => e.incerto === true);
  await assert.rejects(comprar(() => { throw new Error("rede"); }), (e) => e.incerto === true);
  await assert.rejects(comprar(() => resp({ id: "INSUFFICIENT_BALANCE" }, 400)), (e) => !e.incerto && e.codigo === "INSUFFICIENT_BALANCE");
  await assert.rejects(comprar(() => resp({ success: false, code: "NO_STOCK" })), (e) => !e.incerto && e.codigo === "NO_STOCK");
});

test("rede, 429 e 5xx são repetidos com a mesma chave; 4xx de negócio não", async () => {
  const semEspera = { espera: () => Promise.resolve() };
  // Cai duas vezes e volta: a terceira tentativa devolve o número, sem cobrança dupla.
  let n = 0;
  const { c, chamadas } = cliente(() => (++n < 3 ? resp({}, 503) : resp({ success: true, id: "69890e63f1ffd44e3472665d", number: "5521979051582", status: "awaiting_sms", cost: 132 })), undefined, semEspera);
  const r = await c.comprarSms({ service: "whatsapp", country: "brazil" });
  assert.equal(r.numero, "5521979051582");
  assert.equal(chamadas.length, 3);
  const chaves = new Set(chamadas.map((x) => x.init.headers["Idempotency-Key"]));
  assert.equal(chaves.size, 1);
  // 429 também repete e respeita o limite de tentativas.
  let m = 0;
  const { c: c2, chamadas: ch2 } = cliente(() => (m++, resp({ success: false, code: "NO_STOCK" }, 400)), undefined, semEspera);
  await assert.rejects(c2.comprarSms({ service: "whatsapp", country: "brazil" }), (e) => e.codigo === "NO_STOCK");
  assert.equal(ch2.length, 1);
  let k = 0;
  const { c: c3, chamadas: ch3 } = cliente(() => (k++, resp({ id: "SERVICE_BUSY" }, 429)), undefined, semEspera);
  await assert.rejects(c3.saldo(), (e) => e.incerto === true && e.status === 429);
  assert.equal(ch3.length, 3);
});

test("resposta sem número de pedido é incerta, nunca vira pedido", async () => {
  for (const corpo of [{}, { success: true }]) {
    const { c } = cliente(() => resp(corpo));
    for (const f of [() => c.comprarEmail({ site: "instagram.com", domain: "mail.com" }), () => c.comprarSms({ service: "whatsapp", country: "brazil" }), () => c.reutilizarEmail("69890e63f1ffd44e3472665d")])
      await assert.rejects(f(), (e) => e.incerto === true);
  }
});
test("WEBHOOK_INVALID vira mensagem em português, tanto no id do erro HTTP quanto no code", async () => {
  const { c } = cliente(() => resp({ id: "WEBHOOK_INVALID", message: "Invalid webhook URL" }, 400));
  await assert.rejects(c.comprarSms({ service: "whatsapp", country: "brazil", webhook: "https://x.test/w" }), (e) => e.codigo === "WEBHOOK_INVALID" && /webhook/i.test(e.message) && /endereço/i.test(e.message) && !/Invalid/.test(e.message));
  const { c: c2 } = cliente(() => resp({ success: false, code: "WEBHOOK_INVALID", message: "Invalid webhook URL" }));
  await assert.rejects(c2.comprarEmail({ site: "instagram.com", domain: "gmail.com", webhook: "https://x.test/w" }), (e) => e.status === 409 && /endereço/i.test(e.message) && !/Invalid/.test(e.message));
});

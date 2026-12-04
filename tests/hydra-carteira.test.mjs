import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { HydraStore } from "../lib/hydra-store.mjs";
import { HydraCarteira } from "../lib/hydra-carteira.mjs";

const INTEG = "00000000-0000-4000-8000-0000000000a1";
const erro = (codigo, extra = {}) => Object.assign(Error(codigo), { status: 409, codigo, ...extra });
async function montar({ configurar = true } = {}) {
  const store = new HydraStore({ cloud: false, base: { dados: await mkdtemp(path.join(os.tmpdir(), "hc-")) } });
  const relogio = { t: Date.parse("2026-01-01T00:00:00Z") };
  const linha = { id: INTEG, usuario_id: "adm", provedor: "nxgate", ambiente: "producao", ativa: true };
  const nx = { criadas: [], consulta: {}, async criar(d) { this.criadas.push(d); return { idTransaction: "tx-" + d.pedido, paymentCode: "pix-copia" }; }, async consultar() { return this.consulta; } };
  const pagamentos = { linha, segredo: async () => "segredo-de-teste", store: { integracao: async (id) => id === linha.id ? linha : null }, propria: async (o, id) => { if (o !== linha.usuario_id || id !== linha.id) throw Object.assign(Error("não é sua"), { status: 404 }); return linha; }, credenciais: async () => ({ chave: "k" }), makeClient: () => nx };
  let n = 0;
  const forn = { chamadas: [], falhas: [], custo: 50, pedido: { status: "waiting" },
    async precosEmail({ domain }) { return { precos: [{ site: "instagram.com", domain: "gmail.com", centavos: 250, estoque: 9 }, { site: "instagram.com", domain: "mail.com", centavos: this.custo, estoque: 9 }].filter((p) => !domain || p.domain === domain) }; },
    async precosSms() { return { precos: [{ service: "whatsapp", country: "brazil", centavos: 200, estoque: 3 }] }; },
    async comprar(tipo, d) { this.chamadas.push([tipo, d]); const f = this.falhas.shift(); if (f) throw f; const id = "forn" + String(++n).padStart(8, "0"); return { id, email: "x@mail.com", numero: "5511", status: tipo === "sms" ? "awaiting_sms" : "waiting", centavos: this.cobrado ?? this.custo }; },
    comprarEmail(d) { return this.comprar("email", d); }, comprarSms(d) { return this.comprar("sms", d); },
    reutilizarEmail(id, d) { return this.comprar("reuso", { id, ...d }); },
    async pedidoEmail() { this.chamadas.push(["consulta"]); return { codigo: "", mensagem: "", ...this.pedido }; }, async pedidoSms() { return { codigos: [], ...this.pedido }; },
    async cancelarEmail() { const f = this.falhas.shift(); if (f) throw f; this.pedido = { status: "canceled" }; }, async cancelarSms() { this.pedido = { status: "canceled" }; } };
  const c = new HydraCarteira({ store, smsbear: forn, pagamentos, agora: () => relogio.t, espera: async () => {} });
  if (configurar) await c.definirRecebedor("adm", INTEG);
  return { c, store, forn, nx, relogio, linha };
}
const cadastro = (extra = {}) => ({ owner: "u1", tipo: "email", uso: "cadastro", origin: "https://x.test", ...extra });
const assinaturaDa = (url) => url.split("/").pop();

test('Yandex no cadastro compra somente yandex.com, preserva preço/teto e não cobra pedido repetido',async()=>{
  const s=await montar();await s.store.creditar('u1',1000,'teste-yandex');
  s.forn.precosEmail=async()=>({precos:[{domain:'mail.com',centavos:10,estoque:10},{domain:'yandex.com',centavos:45,estoque:10}]});
  s.forn.comprarEmail=async d=>{s.forn.chamadas.push(['email',d]);return {id:'yandex123456',email:'conta@yandex.com',status:'waiting',centavos:45};};
  assert.deepEqual(await s.c.precoCadastro(false,'yandex.com'),{domain:'yandex.com',centavos:50,tetoCusto:70,disponivel:true});
  const pedido=cadastro({domain:'yandex.com',chave:'00000000-0000-4000-8000-000000000099'});
  const r=await s.c.comprar(pedido);assert.equal(r.email,'conta@yandex.com');assert.equal(r.preco,50);
  assert.equal(s.forn.chamadas[0][1].domain,'yandex.com');assert.equal(s.forn.chamadas[0][1].maxPrice,.7);
  assert.equal((await s.c.comprar(pedido)).id,r.id);assert.equal(s.forn.chamadas.length,1);assert.equal(await s.store.saldo('u1'),950);
  s.forn.precosEmail=async()=>({precos:[{domain:'mail.com',centavos:10,estoque:10},{domain:'yandex.com',centavos:71,estoque:10}]});
  await assert.rejects(s.c.comprar(cadastro({domain:'yandex.com'})),/Sem yandex.com/);assert.equal(s.forn.chamadas.length,1);assert.equal(await s.store.saldo('u1'),950);
});

test('iCloud no cadastro compra somente icloud.com, preserva preço/teto e não cobra pedido repetido',async()=>{
  const s=await montar();await s.store.creditar('u1',1000,'teste-icloud');
  s.forn.precosEmail=async()=>({precos:[{domain:'mail.com',centavos:10,estoque:10},{domain:'icloud.com',centavos:45,estoque:10}]});
  s.forn.comprarEmail=async d=>{s.forn.chamadas.push(['email',d]);return {id:'icloud123456',email:'conta@icloud.com',status:'waiting',centavos:45};};
  assert.deepEqual(await s.c.precoCadastro(false,'icloud.com'),{domain:'icloud.com',centavos:50,tetoCusto:70,disponivel:true});
  const pedido=cadastro({domain:'icloud.com',chave:'00000000-0000-4000-8000-000000000099'});
  const r=await s.c.comprar(pedido);assert.equal(r.email,'conta@icloud.com');assert.equal(r.preco,50);
  assert.equal(s.forn.chamadas[0][1].domain,'icloud.com');assert.equal(s.forn.chamadas[0][1].maxPrice,.7);
  assert.equal((await s.c.comprar(pedido)).id,r.id);assert.equal(s.forn.chamadas.length,1);assert.equal(await s.store.saldo('u1'),950);
  s.forn.precosEmail=async()=>({precos:[{domain:'mail.com',centavos:10,estoque:10},{domain:'icloud.com',centavos:71,estoque:10}]});
  await assert.rejects(s.c.comprar(cadastro({domain:'icloud.com'})),/Sem icloud.com/);assert.equal(s.forn.chamadas.length,1);assert.equal(await s.store.saldo('u1'),950);
});

test("recarga: limites, recebedor obrigatório e só a NxGate ativa de produção do admin", async () => {
  const s = await montar({ configurar: false });
  await assert.rejects(s.c.recarregar("u1", 500, "https://x.test"), (e) => e.status === 409);
  s.linha.ambiente = "sandbox"; await assert.rejects(s.c.definirRecebedor("adm", INTEG), (e) => e.status === 400);
  s.linha.ambiente = "producao"; s.linha.provedor = "savagepay"; await assert.rejects(s.c.definirRecebedor("adm", INTEG), (e) => e.status === 400);
  s.linha.provedor = "nxgate"; await assert.rejects(s.c.definirRecebedor("outro", INTEG), (e) => e.status === 404);
  await s.c.definirRecebedor("adm", INTEG);
  for (const v of [149, 100001, 150.5, "x"]) await assert.rejects(s.c.recarregar("u1", v, "https://x.test"), (e) => e.status === 400);
});
test("recarga credita uma vez e só com pagamento confirmado e igual", async () => {
  const s = await montar();
  const r = await s.c.recarregar("u1", 500, "https://x.test");
  assert.deepEqual([r.centavos, r.codigo, r.status], [500, "pix-copia", "aguardando"]);
  const sig = assinaturaDa(s.nx.criadas[0].webhook), certo = { status: "paid", currency: "BRL", amount: 5, transaction_id: "tx-" + r.id };
  for (const ruim of [{ status: "waiting" }, { amount: 1 }, { currency: "USD" }, { transaction_id: "outra" }]) {
    s.nx.consulta = { ...certo, ...ruim }; await s.c.webhookRecarga(r.id, sig, { qualquer: 1 }); assert.equal(await s.store.saldo("u1"), 0);
  }
  await assert.rejects(s.c.webhookRecarga(r.id, "errada", {}), (e) => e.status === 401);
  await assert.rejects(s.c.conferirRecarga("u2", r.id), (e) => e.status === 404);
  s.nx.consulta = certo; s.relogio.t += 6000;
  await Promise.all([s.c.webhookRecarga(r.id, sig, {}), s.c.webhookRecarga(r.id, sig, {}), s.c.conferirRecarga("u1", r.id)]);
  assert.equal(await s.store.saldo("u1"), 500);
  assert.equal((await s.c.conferirRecarga("u1", r.id)).status, "paga");
});
test("cadastro cobra 0,50, teto 0,70 para mail.com e email.com; outros domínios fora do Gmail são recusados", async () => {
  const s = await montar(); await s.store.creditar("u1", 500, "t");
  const p = await s.c.comprar(cadastro());
  assert.deepEqual([p.preco, p.email, p.custo], [50, "x@mail.com", undefined]);
  const [, d] = s.forn.chamadas[0]; assert.deepEqual([d.site, d.domain, d.maxPrice, d.chave], ["instagram.com", "mail.com", 0.7, p.id]); assert.match(d.webhook, /^https:\/\/x\.test\/api\/webhooks\/hydrasms\/pedido\//);
  assert.equal(await s.store.saldo("u1"), 450);
  for (const domain of ["proton.me", "outlook.com"]) await assert.rejects(s.c.comprar(cadastro({ domain })), (e) => e.status === 400);
  s.forn.custo = 80; await assert.rejects(s.c.comprar(cadastro()), (e) => e.status === 409);
  assert.equal(await s.store.saldo("u1"), 450);
});
test("aba cobra o custo do fornecedor, sem margem, devolve a diferença e mostra o preço final", async () => {
  const s = await montar(); await s.store.creditar("u1", 1000, "t");
  assert.deepEqual((await s.c.precos(false, "email", { site: "instagram.com" })).precos.map((p) => p.centavos), [250, 50]);
  assert.deepEqual((await s.c.precos(true, "email", { site: "instagram.com" })).precos.map((p) => p.centavos), [250, 50]);
  s.forn.cobrado = 180;
  const p = await s.c.comprar({ owner: "u1", tipo: "sms", uso: "aba", service: "whatsapp", country: "brazil" });
  assert.equal(s.forn.chamadas[0][1].maxPrice, 2); assert.equal(p.preco, 180); assert.equal(await s.store.saldo("u1"), 820);
});
test("administrador compra sem saldo; sem saldo o fornecedor não é chamado", async () => {
  const s = await montar();
  await assert.rejects(s.c.comprar(cadastro()), (e) => e.status === 402); assert.equal(s.forn.chamadas.length, 0);
  const p = await s.c.comprar(cadastro({ owner: "adm", admin: true })); assert.equal(p.preco, 0); assert.equal(await s.store.saldo("adm"), 0);
});
test("recusa do fornecedor devolve o saldo", async () => {
  const s = await montar(); await s.store.creditar("u1", 500, "t");
  for (const cod of ["NO_STOCK", "MAX_PRICE_EXCEEDED", "INSUFFICIENT_BALANCE"]) {
    s.forn.falhas = [erro(cod)];
    await assert.rejects(s.c.comprar(cadastro()), (e) => cod !== "INSUFFICIENT_BALANCE" || e.message === "Compra indisponível agora. Seu saldo não foi descontado.");
    assert.equal(await s.store.saldo("u1"), 500);
  }
});
test("sem resposta repete com a mesma chave, fica pendente e é retomado depois", async () => {
  const s = await montar(); await s.store.creditar("u1", 500, "t");
  s.forn.falhas = [1, 2, 3].map(() => erro("", { incerto: true }));
  const p = await s.c.comprar(cadastro());
  assert.equal(p.status, "comprando"); assert.equal(s.forn.chamadas.length, 3); assert.equal(new Set(s.forn.chamadas.map((x) => x[1].chave)).size, 1); assert.equal(await s.store.saldo("u1"), 450);
  s.relogio.t += 61000; await s.c.resumo("u1");
  assert.equal(s.forn.chamadas[3][1].chave, p.id); assert.equal((await s.c.listar("u1"))[0].status, "waiting"); assert.equal(await s.store.saldo("u1"), 450);
});
test("expirado estorna uma vez, mesmo com webhook repetido; recebido nunca estorna", async () => {
  const s = await montar(); await s.store.creditar("u1", 500, "t");
  const p = await s.c.comprar(cadastro()), sig = assinaturaDa(s.forn.chamadas[0][1].webhook);
  await assert.rejects(s.c.webhookPedido(p.id, "errada", {}), (e) => e.status === 401);
  await s.c.webhookPedido(p.id, sig, { status: "refund" }); assert.equal(await s.store.saldo("u1"), 450); // o corpo não vale
  s.forn.pedido = { status: "refund" }; s.relogio.t += 6000;
  await Promise.all([s.c.webhookPedido(p.id, sig, {}), s.c.webhookPedido(p.id, sig, {}), s.c.consultar("u1", false, p.id)]);
  assert.equal(await s.store.saldo("u1"), 500);
  const q = await s.c.comprar(cadastro()); s.forn.pedido = { status: "received", codigo: "123456" }; s.relogio.t += 6000;
  assert.equal((await s.c.consultar("u1", false, q.id)).codigo, "123456");
  s.forn.pedido = { status: "refund" }; s.relogio.t += 6000; await s.c.consultar("u1", false, q.id); assert.equal(await s.store.saldo("u1"), 450);
});
test("pedido expirado com a página fechada volta ao abrir a carteira", async () => {
  const s = await montar(); await s.store.creditar("u1", 150, "t"); await s.c.comprar(cadastro());
  s.forn.pedido = { status: "refund" }; s.relogio.t += 61000;
  assert.equal((await s.c.resumo("u1")).saldo, 150);
});
test("consultas ao fornecedor respeitam 5 s", async () => {
  const s = await montar(); await s.store.creditar("u1", 150, "t"); const p = await s.c.comprar(cadastro());
  await s.c.consultar("u1", false, p.id); await s.c.consultar("u1", false, p.id);
  assert.equal(s.forn.chamadas.filter((x) => x[0] === "consulta").length, 1);
});
test("outra pessoa não vê, cancela nem reutiliza; cancelar cedo mantém o pedido", async () => {
  const s = await montar(); await s.store.creditar("u1", 500, "t"); const p = await s.c.comprar(cadastro());
  for (const f of [() => s.c.consultar("u2", false, p.id), () => s.c.cancelar("u2", false, p.id), () => s.c.reutilizar("u2", false, p.id)]) await assert.rejects(f(), (e) => e.status === 404);
  s.forn.falhas = [erro("TEMP_EMAIL_EARLY_CANCEL")]; await assert.rejects(s.c.cancelar("u1", false, p.id), (e) => e.codigo === "TEMP_EMAIL_EARLY_CANCEL"); assert.equal(await s.store.saldo("u1"), 450);
  await s.c.cancelar("u1", false, p.id); assert.equal(await s.store.saldo("u1"), 500);
});
test("novo código no mesmo e-mail cobra de novo só depois de recebido", async () => {
  const s = await montar(); await s.store.creditar("u1", 500, "t"); const p = await s.c.comprar(cadastro());
  await assert.rejects(s.c.reutilizar("u1", false, p.id), (e) => e.status === 409);
  s.forn.pedido = { status: "received", codigo: "111111" }; s.relogio.t += 6000; await s.c.consultar("u1", false, p.id);
  const n = await s.c.reutilizar("u1", false, p.id, "https://x.test");
  assert.notEqual(n.id, p.id); assert.equal(n.preco, 50); assert.equal(await s.store.saldo("u1"), 400);
});

test("depois de uma tentativa sem resposta, erro desconhecido não estorna", async () => {
  const s = await montar(); await s.store.creditar("u1", 500, "t");
  s.forn.falhas = [erro("", { incerto: true }), erro("PROCESSANDO"), erro("PROCESSANDO")];
  const p = await s.c.comprar(cadastro());
  assert.equal(p.status, "comprando"); assert.equal(await s.store.saldo("u1"), 450);
  s.forn.falhas = [erro("PROCESSANDO"), erro("PROCESSANDO"), erro("PROCESSANDO")]; s.relogio.t += 61000; await s.c.resumo("u1");
  assert.equal(await s.store.saldo("u1"), 450);
  s.forn.falhas = [erro("NO_STOCK")]; s.relogio.t += 61000; await s.c.resumo("u1");
  assert.equal(await s.store.saldo("u1"), 500);
});
test("compra que já volta cancelada devolve o saldo", async () => {
  const s = await montar(); await s.store.creditar("u1", 500, "t");
  s.forn.comprarEmail = async () => ({ id: "forn00000099", email: "x@mail.com", status: "canceled", centavos: 50 });
  const p = await s.c.comprar(cadastro()); assert.equal(p.estornado, true); assert.equal(await s.store.saldo("u1"), 500);
});
test("migração deixa excluir usuário com movimentos", async () => {
  const { readFile } = await import("node:fs/promises");
  const sql = await readFile(new URL("../supabase/migracao-023-hydrasms-saldo.sql", import.meta.url), "utf8");
  assert.equal(sql.match(/references auth\.users\(id\)/g).length, sql.match(/references auth\.users\(id\) on delete cascade/g)?.length);
});

test("a mesma chave não compra nem cobra duas vezes, e chave de outra pessoa não é entregue", async () => {
  const s = await montar(); await s.store.creditar("u1", 500, "t");
  const chave = "3f2b8c1a-9d4e-4a6b-8c2d-1e5f7a9b0c3d";
  const [a, b] = [await s.c.comprar(cadastro({ chave })), await s.c.comprar(cadastro({ chave }))];
  assert.equal(a.id, chave); assert.equal(b.id, chave);
  assert.equal(s.forn.chamadas.filter((x) => x[0] !== "consulta" && x[1]?.chave === chave).length, 1);
  assert.equal(await s.store.saldo("u1"), 450);
  await assert.rejects(s.c.comprar(cadastro({ owner: "u2", chave })), (e) => e.status === 404);
});

test("repetir a chave de uma compra sem resposta retoma a mesma compra depois de 60 s", async () => {
  const s = await montar(); await s.store.creditar("u1", 500, "t");
  const chave = "7a1c9e2b-4d5f-4b8a-9c3e-2f6a8b1d4e70";
  s.forn.falhas = [erro("", { incerto: true }), erro("", { incerto: true }), erro("", { incerto: true })];
  assert.equal((await s.c.comprar(cadastro({ chave }))).email, "");
  s.relogio.t += 61000;
  assert.equal((await s.c.comprar(cadastro({ chave }))).email, "x@mail.com");
  assert.equal(await s.store.saldo("u1"), 450);
});

test("cadastro com Gmail: não admin paga o custo, admin 0, teto de custo explícito e preço exposto antes de comprar", async () => {
  const s = await montar(); await s.store.creditar("u1", 1000, "t");
  assert.deepEqual(await s.c.precoCadastro(false, "gmail.com"), { domain: "gmail.com", centavos: 250, tetoCusto: 300, disponivel: true });
  assert.deepEqual(await s.c.precoCadastro(true, "gmail.com"), { domain: "gmail.com", centavos: 0, tetoCusto: 300, disponivel: true });
  assert.deepEqual(await s.c.precoCadastro(false), { domain: "mail.com", centavos: 50, tetoCusto: 70, disponivel: true });
  s.forn.cobrado = 250; const p = await s.c.comprar(cadastro({ domain: "gmail.com" }));
  const [, d] = s.forn.chamadas[0]; assert.deepEqual([d.site, d.domain, d.maxPrice], ["instagram.com", "gmail.com", 2.5]);
  assert.equal(p.preco, 250); assert.equal(p.uso, "cadastro"); assert.equal(await s.store.saldo("u1"), 750);
  const adm = await s.c.comprar({ ...cadastro({ domain: "gmail.com" }), owner: "adm", admin: true }); assert.equal(adm.preco, 0);
  // Acima do teto de custo: não compra nem cobra.
  const caro = await montar(); await caro.store.creditar("u1", 1000, "t"); caro.forn.precosEmail = async () => ({ precos: [{ site: "instagram.com", domain: "gmail.com", centavos: 301, estoque: 9 }] });
  await assert.rejects(caro.c.comprar(cadastro({ domain: "gmail.com" })), (e) => e.status === 409); assert.equal(caro.forn.chamadas.length, 0); assert.equal(await caro.store.saldo("u1"), 1000);
  assert.equal((await caro.c.precoCadastro(false, "gmail.com")).disponivel, false);
  // Cobrado abaixo do cotado: devolve a diferença, como na aba.
  const barato = await montar(); await barato.store.creditar("u1", 1000, "t"); barato.forn.cobrado = 200;
  const pb = await barato.c.comprar(cadastro({ domain: "gmail.com" })); assert.equal(pb.preco, 200); assert.equal(await barato.store.saldo("u1"), 800);
});

test("resumo da carteira traz precoCadastroGmail: custo, admin 0, null sem estoque ou com falha do fornecedor", async () => {
  const s = await montar();
  const r = await s.c.resumo("u1"); assert.equal(r.precoCadastroGmail, 250); assert.equal(r.precoCadastro, 50);
  assert.equal((await s.c.resumo("adm", true)).precoCadastroGmail, 0);
  s.forn.precosEmail = async () => ({ precos: [{ site: "instagram.com", domain: "gmail.com", centavos: 250, estoque: 0 }] });
  assert.equal((await s.c.resumo("u1")).precoCadastroGmail, null);
  s.forn.precosEmail = async () => { throw Object.assign(Error("fora do ar"), { status: 502 }); };
  const falhou = await s.c.resumo("u1"); assert.equal(falhou.precoCadastroGmail, null); assert.equal(falhou.precoCadastro, 50); assert.equal(typeof falhou.saldo, "number");
});

test("cadastro com domínio explícito compra só o escolhido; sem estoque avisa e não cobra",async()=>{
  const s=await montar();await s.store.creditar("u1",1000,"t");
  // fornecedor que ignora o filtro e devolve tudo, com o outro domínio mais barato
  const tudo=(estoqueEmail)=>async()=>({precos:[{site:"instagram.com",domain:"mail.com",centavos:30,estoque:9},{site:"instagram.com",domain:"email.com",centavos:60,estoque:estoqueEmail}]});
  s.forn.precosEmail=tudo(9);
  for(const domain of ["email.com","mail.com"]){s.forn.chamadas.length=0;await s.c.comprar(cadastro({domain}));assert.equal(s.forn.chamadas[0][1].domain,domain);}
  s.forn.precosEmail=tudo(0);s.forn.chamadas.length=0;const saldo=await s.store.saldo("u1");
  await assert.rejects(s.c.comprar(cadastro({domain:"email.com"})),(e)=>e.status===409&&/email\.com/.test(e.message)&&/não foi descontado/.test(e.message));
  assert.equal(s.forn.chamadas.length,0);assert.equal(await s.store.saldo("u1"),saldo);
  assert.deepEqual(await s.c.precoCadastro(false,"email.com"),{domain:"email.com",centavos:50,tetoCusto:70,disponivel:false});
});


test("preço do Gmail: acha a oferta mesmo se o filtro por domínio do fornecedor não devolver nada, e diz o motivo quando falta",async()=>{
  const s=await montar(),linha=(extra={})=>({site:"instagram.com",domain:"gmail.com",centavos:99,estoque:4,...extra});
  const lista=(precos)=>async({domain})=>({precos:domain?[]:precos});
  s.forn.precosEmail=lista([linha({domain:"Gmail.com"})]);
  let r=await s.c.resumo("u1");assert.equal(r.precoCadastroGmail,99);assert.ok(!("motivoGmail" in r));
  assert.equal((await s.c.resumo("adm",true)).precoCadastroGmail,0);
  await s.store.creditar("u1",500,"t");await s.c.comprar(cadastro({domain:"gmail.com"}));assert.equal(s.forn.chamadas[0][1].domain,"gmail.com");
  for(const [precos,motivo,admin] of [[[],/não listou gmail\.com/,false],[[linha({estoque:0})],/sem estoque/,false],[[linha({centavos:301})],/acima do limite/,false],[[linha({centavos:301})],/R\$ 3,01/,true]]){
    s.forn.precosEmail=lista(precos);r=await s.c.resumo("u1",admin);assert.equal(r.precoCadastroGmail,null);assert.match(r.motivoGmail,motivo);
  }
  s.forn.precosEmail=async()=>{throw Error("O token do SMSBear está errado ou foi revogado.");};
  assert.match((await s.c.resumo("u1",true)).motivoGmail,/token/);assert.doesNotMatch((await s.c.resumo("u1",false)).motivoGmail,/token/);
});

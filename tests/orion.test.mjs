import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { OrionClient, OrionService } from "../lib/orion.mjs";

const CHAVE = "orion_rt_abcdefgh12345678";
const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
const fakeOrion = ({ token = "orion_at_1", falhaToken = null } = {}) => {
  const chamadas = [];
  const f = async (url, init = {}) => {
    const u = new URL(url);
    chamadas.push({ rota: u.pathname.replace("/v1", ""), busca: u.search, auth: init.headers?.Authorization, corpo: init.body });
    if (u.pathname.endsWith("/auth/token")) return falhaToken ? json(401, { error: { code: "invalid_grant", message: "x", reason: falhaToken } }) : json(200, { data: { access_token: token, expires_at: new Date(Date.now() + 7 * 864e5).toISOString() } });
    if (u.pathname.endsWith("/me")) return json(200, { data: { account: { name: "lojadamaria", nickname: "Maria" } } });
    return json(200, { data: [{ id: "1" }], meta: { page: 1, per_page: 25, total: 1, total_pages: 1 } });
  };
  return { f, chamadas };
};
const novo = async (fake) => {
  const m = { cloud: false, base: { dados: await mkdtemp(path.join(os.tmpdir(), "orion-")) }, segredo: async () => "segredo-de-teste-com-mais-de-32-caracteres" };
  return { s: new OrionService(m, { makeClient: (c) => new OrionClient(c, { fetchFn: fake.f }) }), m };
};

test("cliente pede o token uma vez e reutiliza nas chamadas seguintes", async () => {
  const fake = fakeOrion(); const c = new OrionClient(CHAVE, { fetchFn: fake.f });
  await c.get("/bots"); await c.get("/leads", { page: 2 });
  assert.equal(fake.chamadas.filter((x) => x.rota === "/auth/token").length, 1);
  assert.equal(fake.chamadas[1].auth, "Bearer orion_at_1");
  assert.equal(fake.chamadas[2].busca, "?page=2");
});
test("só rotas de leitura conhecidas e parâmetros de nome seguro passam", async () => {
  const c = new OrionClient(CHAVE, { fetchFn: fakeOrion().f });
  await assert.rejects(c.get("/auth/revoke"), (e) => e.status === 404);
  await assert.rejects(c.get("/bots/../me/x"), (e) => e.status === 404);
  await assert.rejects(c.get("/bots", { "a=b&c": 1 }), (e) => e.status === 422);
});
test("conectar valida o formato, guarda criptografado e nunca devolve a chave", async () => {
  const fake = fakeOrion(); const { s, m } = await novo(fake);
  await assert.rejects(s.conectar("u1", { chave: "abc" }), (e) => e.status === 422);
  const st = await s.conectar("u1", { chave: CHAVE });
  assert.equal(st.conectada, true); assert.equal(st.conta, "Maria");
  assert.ok(!JSON.stringify(st).includes("orion_rt_"));
  const bruto = await readFile(path.join(m.base.dados, "orion-chaves.json"), "utf8");
  assert.ok(!bruto.includes(CHAVE));
  assert.equal((await s.status("u2")).conectada, false);
});
test("consulta usa a chave do próprio dono, faz cache de 30 s e depois de reiniciar abre a chave guardada", async () => {
  const fake = fakeOrion(); const { s, m } = await novo(fake);
  await assert.rejects(s.consultar("u1", "/bots"), (e) => e.status === 409);
  await s.conectar("u1", { chave: CHAVE });
  await s.consultar("u1", "/bots"); await s.consultar("u1", "/bots");
  assert.equal(fake.chamadas.filter((x) => x.rota === "/bots").length, 1);
  const outro = new OrionService(m, { makeClient: (c) => new OrionClient(c, { fetchFn: fake.f }) });
  assert.equal((await outro.consultar("u1", "/leads")).data.length, 1);
  assert.equal(JSON.parse(fake.chamadas.filter((x) => x.rota === "/auth/token").at(-1).corpo).refresh_token, CHAVE);
  await assert.rejects(outro.consultar("u2", "/leads"), (e) => e.status === 409);
});
test("chave revogada desconecta sozinha e desconectar apaga o registro", async () => {
  const ok = fakeOrion(); const { s, m } = await novo(ok);
  await s.conectar("u1", { chave: CHAVE });
  const morta = fakeOrion({ falhaToken: "revoked" });
  const s2 = new OrionService(m, { makeClient: (c) => new OrionClient(c, { fetchFn: morta.f }) });
  await assert.rejects(s2.consultar("u1", "/bots"), (e) => e.status === 401 && e.codigo === "invalid_grant");
  assert.equal((await s2.status("u1")).conectada, false);
  await s.conectar("u1", { chave: CHAVE });
  assert.deepEqual(await s.desconectar("u1"), { conectada: false });
  assert.equal((await s.status("u1")).conectada, false);
});


test('chaves longas e tokens opacos são validados pela Orion sem truncar nem exigir prefixo local',async()=>{
 const fake=fakeOrion(),{s,m}=await novo(fake);
 for(const chave of ['orion_rt_'+ 'a'.repeat(512),'eyJhbGciOiJIUzI1NiJ9.'+'b'.repeat(400)+'.'+'c'.repeat(64),'nova_chave_'+ 'd'.repeat(1200)]){
  const st=await s.conectar('u1',{chave:'  '+chave+'\n'});assert.equal(st.conectada,true);
  const pedido=fake.chamadas.filter(x=>x.rota==='/auth/token').at(-1);assert.equal(JSON.parse(pedido.corpo).refresh_token,chave);
  const salvo=await readFile(path.join(m.base.dados,'orion-chaves.json'),'utf8');assert.equal(salvo.includes(chave),false);assert.equal(JSON.stringify(st).includes(chave),false);
 }
});

test('entrada vazia, controles, espaços internos e tamanho excessivo falham antes de chamar a Orion',async()=>{
 const fake=fakeOrion(),{s}=await novo(fake);
 for(const chave of ['',null,{},'abc','orion_rt_abc defgh','orion_rt_abc\ndefgh','orion_rt_abc\u200bdefgh','a'.repeat(8193)])await assert.rejects(s.conectar('u1',{chave}),e=>e.status===422);
 assert.equal(fake.chamadas.length,0);
});

test('chave recusada pela Orion não substitui a conexão válida já salva',async()=>{
 const fake=fakeOrion(),{s,m}=await novo(fake);await s.conectar('u1',{chave:CHAVE});
 const antes=await readFile(path.join(m.base.dados,'orion-chaves.json'),'utf8'),rejeitada='novo_formato_'+ 'x'.repeat(400),ruim=fakeOrion({falhaToken:'revoked'});
 const outra=new OrionService(m,{makeClient:c=>new OrionClient(c,{fetchFn:ruim.f})});
 await assert.rejects(outra.conectar('u1',{chave:rejeitada}),e=>e.status===401&&e.codigo==='invalid_grant'&&!e.message.includes(rejeitada));
 assert.equal(ruim.chamadas.length,1,'a recusa vem da Orion, não do formato local');assert.equal(await readFile(path.join(m.base.dados,'orion-chaves.json'),'utf8'),antes);assert.equal((await outra.status('u1')).conectada,true);
});

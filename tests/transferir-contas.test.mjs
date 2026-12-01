import test from "node:test";
import assert from "node:assert/strict";
import { IntegrationManager } from "../lib/integration-manager.mjs";
import { InstagramProvider, OFFICIAL_MEDIA_BUCKET } from "../lib/instagram-provider.mjs";
import { cifrarSessaoMeta, decifrarSessaoMeta } from "../lib/meta-session.mjs";
import { previaTransferencia, rotaTransferencia, transferirContas } from "../lib/transferir-contas.mjs";

const SEG = "s".repeat(40), IGKEY = "k".repeat(40);
const DE = "11111111-1111-4111-8111-111111111111", PARA = "22222222-2222-4222-8222-222222222222";
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", Z = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

// Supabase em memória: só o que a transferência usa.
function banco(tabelas) {
  return {
    tabelas,
    from(nome) {
      const filtros = []; let op = "select", dados = null, unico = false;
      const q = {
        select() { return q; }, order() { return q; },
        update(d) { op = "update"; dados = d; return q; }, delete() { op = "delete"; return q; }, insert(d) { op = "insert"; dados = d; return q; },
        eq(c, v) { filtros.push((r) => r[c] === v); return q; }, in(c, v) { filtros.push((r) => v.includes(r[c])); return q; }, neq(c, v) { filtros.push((r) => r[c] !== v); return q; },
        maybeSingle() { unico = true; return q; },
        then(ok, erro) {
          if (!tabelas[nome]) return Promise.resolve({ data: null, error: { code: "42P01" } }).then(ok, erro);
          const achou = tabelas[nome].filter((r) => filtros.every((f) => f(r)));
          if (op === "update") for (const r of achou) Object.assign(r, structuredClone(dados));
          if (op === "delete") tabelas[nome] = tabelas[nome].filter((r) => !achou.includes(r));
          if (op === "insert") tabelas[nome].push(structuredClone(dados));
          const copia = structuredClone(achou);
          return Promise.resolve({ data: unico ? copia[0] || null : copia, error: null }).then(ok, erro);
        },
      };
      return q;
    },
  };
}

function cenario() {
  const integ = (id, token, contas) => ({ id, usuario_id: DE, nome: "n", mascara: "m", contas, token_ciphertext: cifrarSessaoMeta({ owner: DE, id, token }, SEG), criado_em: "2026-01-01" });
  const ctx = (id, conta) => ({ usuario_id: DE, integracao_id: id, conta_id: conta, revision: 3, state_ciphertext: cifrarSessaoMeta({ owner: DE, integracao: id, conta, config: { linha: "x" }, itens: [{ id: "post-1" }] }, SEG) });
  const db = banco({
    estudio_integracoes: [integ(A, "instagram-official-reference", [{ _id: "900", platform: "instagram", username: "oficial", officialConnectionId: A }]), integ(Z, "tok-zernio-1234567890", [{ _id: "z1", platform: "tiktok", username: "zer" }])],
    estudio_contextos: [ctx(A, "900"), ctx(Z, "z1")],
    estudio_contexto_agenda: [{ usuario_id: DE, integracao_id: A, conta_id: "900" }],
    instagram_connections: [{ id: A, usuario_id: DE, instagram_user_id: "900", username: "oficial", status: "connected", token_ciphertext: cifrarSessaoMeta({ owner: DE, account: "900", token: "ig-token" }, IGKEY) }],
    estudio_bio_paginas: [{ id: "p1", usuario_id: DE, integracao_id: A }],
    estudio_bio_leads: [{ id: "l1", usuario_id: DE, pagina_id: "p1" }],
    // estudio_bio_eventos ausente de propósito: migração não aplicada não pode travar a transferência
  });
  const official = { settings: { encryptionKey: IGKEY }, store: { list: async (o) => db.tabelas.instagram_connections.filter((c) => c.usuario_id === o) } };
  const m = new IntegrationManager({ dados: "." }, { env: { VERCEL: "1", ZERNIO_TOKEN_ENCRYPTION_KEY: SEG }, client: db, officialService: official });
  return { db, m };
}
const abre = (v, k = SEG) => decifrarSessaoMeta(v, k);

test("a prévia lista as contas da origem sem alterar o dono", async () => {
  const { db, m } = cenario();
  const p = await previaTransferencia(m, DE);
  assert.deepEqual(p.map((i) => i.id).sort(), [A, Z]);
  assert.ok(db.tabelas.estudio_integracoes.every((r) => r.usuario_id === DE));
});

test("move integrações, acesso do Instagram, histórico e páginas cifrando para o novo dono", async () => {
  const { db, m } = cenario(), t = db.tabelas;
  const r = await transferirContas(m, { de: DE, para: PARA, ids: [A, Z] });
  assert.equal(r.movidas, 2);
  for (const i of t.estudio_integracoes) { assert.equal(i.usuario_id, PARA); assert.equal(abre(i.token_ciphertext).owner, PARA); }
  assert.equal(abre(t.estudio_integracoes[1].token_ciphertext).token, "tok-zernio-1234567890");
  const c = t.instagram_connections[0];
  assert.equal(c.usuario_id, PARA);
  assert.deepEqual(abre(c.token_ciphertext, IGKEY), { owner: PARA, account: "900", token: "ig-token" });
  for (const x of t.estudio_contextos) { const e = abre(x.state_ciphertext); assert.equal(x.usuario_id, PARA); assert.equal(e.owner, PARA); assert.equal(e.itens[0].id, "post-1"); assert.equal(x.revision, 4); }
  assert.deepEqual(abre(t.estudio_contextos[0].state_ciphertext).config.donosAnteriores, [DE]);
  assert.equal(t.estudio_contexto_agenda[0].usuario_id, PARA);
  assert.equal(t.estudio_bio_paginas[0].usuario_id, PARA);
  assert.equal(t.estudio_bio_leads[0].usuario_id, PARA);
});

test("rodar de novo não estraga o que já foi movido", async () => {
  const { db, m } = cenario();
  await transferirContas(m, { de: DE, para: PARA, ids: [A, Z] });
  const antes = structuredClone(db.tabelas);
  await transferirContas(m, { de: DE, para: PARA, ids: [A, Z] });
  assert.deepEqual(db.tabelas, antes);
});

test("move só o que foi escolhido", async () => {
  const { db, m } = cenario();
  await transferirContas(m, { de: DE, para: PARA, ids: [Z] });
  assert.equal(db.tabelas.estudio_integracoes[0].usuario_id, DE);
  assert.equal(db.tabelas.instagram_connections[0].usuario_id, DE);
  assert.equal(db.tabelas.estudio_integracoes[1].usuario_id, PARA);
});

test("recusa antes de gravar quando o destino já tem a mesma conta conectada", async () => {
  const { db, m } = cenario();
  db.tabelas.instagram_connections.push({ id: "outra", usuario_id: PARA, instagram_user_id: "900", username: "oficial", status: "connected" });
  const antes = structuredClone(db.tabelas);
  await assert.rejects(transferirContas(m, { de: DE, para: PARA, ids: [Z, A] }), /já tem @oficial/);
  assert.deepEqual(db.tabelas, antes);
});

test("recusa antes de gravar quando algum dado não pode ser decifrado", async () => {
  const { db, m } = cenario();
  db.tabelas.estudio_contextos[1].state_ciphertext = "lixo";
  const antes = structuredClone(db.tabelas);
  await assert.rejects(transferirContas(m, { de: DE, para: PARA, ids: [A, Z] }), /Nada foi movido/);
  assert.deepEqual(db.tabelas, antes);
});

test("recusa destino igual à origem e integração de terceiro", async () => {
  const { m } = cenario();
  await assert.rejects(transferirContas(m, { de: DE, para: DE, ids: [A] }), /diferentes/);
  await assert.rejects(transferirContas(m, { de: DE, para: PARA, ids: ["cccccccc-cccc-4ccc-8ccc-cccccccccccc"] }), /não encontrada/);
});

test("a rota do admin acha os usuários pelo e-mail, mostra a prévia e só move quando pedido", async () => {
  const { db, m } = cenario();
  const admin = { listarAuth: async () => [{ id: DE, email: "dono@exemplo.com" }, { id: PARA, email: "Novo@Exemplo.com" }] };
  const pedido = { de: " DONO@exemplo.com ", para: "novo@exemplo.com" };
  const p = await rotaTransferencia(admin, m, pedido);
  assert.equal(p.integracoes.length, 2);
  assert.equal(db.tabelas.estudio_integracoes[0].usuario_id, DE);
  await assert.rejects(rotaTransferencia(admin, m, { ...pedido, para: "errado@exemplo.com" }), /não achei usuário/);
  assert.equal((await rotaTransferencia(admin, m, { ...pedido, acao: "mover", ids: [A] })).movidas, 1);
  assert.equal(db.tabelas.estudio_integracoes[0].usuario_id, PARA);
});

test("mídia agendada antes da transferência continua renovável pelo novo dono", async () => {
  const assinadas = [];
  const provider = new InstagramProvider({
    account: { _id: "900" }, connectionId: A, owner: PARA,
    service: { settings: { dataUrl: "https://x.supabase.co" } },
    estudio: { config: async () => ({ donosAnteriores: [DE] }) },
  });
  provider.bucket = async () => ({ createSignedUrl: async (p) => { assinadas.push(p); return { data: { signedUrl: "https://novo" } }; } });
  const url = (dono) => `https://x.supabase.co/storage/v1/object/sign/${OFFICIAL_MEDIA_BUCKET}/${dono}/${A}/v.mp4?token=1`;
  assert.equal(await provider.renewMedia(url(DE)), "https://novo");
  assert.deepEqual(assinadas, [`${DE}/${A}/v.mp4`]);
  const estranha = url("33333333-3333-4333-8333-333333333333");
  assert.equal(await provider.renewMedia(estranha), estranha);
});

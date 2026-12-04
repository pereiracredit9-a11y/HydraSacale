import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Admin } from "../lib/admin.mjs";
import { LicencaExtensao } from "../lib/extensao-licenca.mjs";

const ADMIN = "dono@exemplo.com", U1 = "11111111-1111-4111-8111-111111111111", U2 = "22222222-2222-4222-8222-222222222222";
function montar() {
  const dados = fs.mkdtempSync(path.join(os.tmpdir(), "admin-"));
  const m = { cloud: false, db: null, base: { dados } };
  let t = 1_700_000_000_000; const relogio = () => t;
  const lic = new LicencaExtensao(m, { relogio }), adm = new Admin(m, lic, { relogio });
  return { adm, lic, avanca: (ms) => (t += ms) };
}
const comAdmin = async (fn) => { const antes = process.env.ESTUDIO_ADMIN_EMAILS; process.env.ESTUDIO_ADMIN_EMAILS = ADMIN; try { await fn(); } finally { if (antes === undefined) delete process.env.ESTUDIO_ADMIN_EMAILS; else process.env.ESTUDIO_ADMIN_EMAILS = antes; } };

test("só o e-mail do administrador passa; os demais recebem 403", async () => comAdmin(async () => {
  const { adm } = montar();
  assert.equal(adm.ehAdmin("DONO@exemplo.com"), true); assert.equal(adm.ehAdmin("outro@exemplo.com"), false); assert.equal(adm.ehAdmin(""), false);
  for (const f of [() => adm.resumo("outro@exemplo.com"), () => adm.usuarios("outro@exemplo.com"), () => adm.seguranca("outro@exemplo.com"), () => adm.salvarConfig("outro@exemplo.com", {}), () => adm.acaoAviso("outro@exemplo.com", {}), () => adm.ip("outro@exemplo.com", "1.2.3.4", "bloquear"), () => adm.link("outro@exemplo.com", "senha", "a@b.co", "https://x/")])
    await assert.rejects(f(), (e) => e.status === 403);
}));

test("novo cadastro fica pendente, é barrado até aprovar e o admin nunca é barrado", async () => comAdmin(async () => {
  const { adm } = montar();
  assert.equal(await adm.aoCadastrar(U1, "ana@exemplo.com", "1.1.1.1"), "pendente");
  await assert.rejects(adm.checar({ id: U1, email: "ana@exemplo.com" }), (e) => e.status === 403 && e.codigo === "conta_pendente");
  assert.equal((await adm.checar({ id: "x", email: ADMIN })).admin, true);
  await adm.salvarConfig(ADMIN, { exigir_aprovacao: false });
  assert.equal(await adm.aoCadastrar(U2, "bia@exemplo.com", "1.1.1.1"), "aprovado");
  assert.equal((await adm.checar({ id: U2, email: "bia@exemplo.com" })).status, "aprovado");
}));

test("limite de requisições por minuto trava quem passa do teto e libera no minuto seguinte", async () => comAdmin(async () => {
  const { adm, avanca } = montar(); await adm.salvarConfig(ADMIN, { limite_padrao_min: 3 });
  const u = { id: U1, email: "ana@exemplo.com" };
  for (let i = 0; i < 3; i++) await adm.checar(u);
  await assert.rejects(adm.checar(u), (e) => e.status === 429);
  await assert.rejects(adm.salvarConfig(ADMIN, { limite_padrao_min: -1 }), (e) => e.status === 400);
  avanca(61000); adm.limpaCache(); await adm.checar(u);
  await adm.checar({ id: "x", email: ADMIN }); // admin não tem teto
}));

test("a extensão para de aceitar a chave de quem está pendente ou bloqueado", async () => comAdmin(async () => {
  const { adm, lic } = montar(), k = await lic.minha(U1, "ana@exemplo.com"), dev = "d".repeat(20);
  assert.equal((await lic.verificar({ chave: k.chave, deviceId: dev })).ok, true);
  await adm.aoCadastrar(U1, "ana@exemplo.com", "1.1.1.1"); adm.limpaCache(U1);
  await assert.rejects(lic.verificar({ chave: k.chave, deviceId: dev }), (e) => e.status === 401);
}));

test("login com muitas falhas bloqueia o IP por um tempo e tudo vai para o registro de segurança", async () => comAdmin(async () => {
  const { adm, avanca } = montar();
  for (let i = 0; i < 10; i++) adm.loginFalhou("9.9.9.9", "alvo@exemplo.com");
  assert.equal(await adm.loginBloqueado("9.9.9.9"), true); assert.equal(await adm.loginBloqueado("8.8.8.8"), false);
  avanca(601000); assert.equal(await adm.loginBloqueado("9.9.9.9"), false);
  await new Promise((r) => setTimeout(r, 30));
  const s = await adm.seguranca(ADMIN);
  assert.equal(s.porTipo["login.falha"], 10); assert.equal(s.suspeitos[0].ip, "9.9.9.9");
  assert.doesNotMatch(JSON.stringify(s.eventos), /alvo@exemplo\.com/); // e-mail mascarado
}));

test("admin bloqueia e libera IP; IP inválido é recusado", async () => comAdmin(async () => {
  const { adm } = montar();
  await adm.ip(ADMIN, "203.0.113.10", "bloquear"); adm.limpaCache(); assert.equal(await adm.ipBloqueado("203.0.113.10"), true);
  await assert.rejects(adm.ip(ADMIN, "não é ip", "bloquear"), (e) => e.status === 400);
  await adm.ip(ADMIN, "203.0.113.10", "liberar"); adm.limpaCache(); assert.equal(await adm.ipBloqueado("203.0.113.10"), false);
}));

test("avisos: só ativos e não vencidos chegam aos usuários", async () => comAdmin(async () => {
  const { adm, avanca } = montar();
  await adm.acaoAviso(ADMIN, { acao: "criar", titulo: "Manutenção", texto: "Hoje às 22h", tipo: "alerta", horas: 1 });
  await adm.acaoAviso(ADMIN, { acao: "criar", titulo: "Novidade", texto: "Chegou o Cofre", tipo: "qualquer" });
  await assert.rejects(adm.acaoAviso(ADMIN, { acao: "criar", titulo: "", texto: "" }), (e) => e.status === 400);
  let ativos = await adm.avisosAtivos(); assert.equal(ativos.length, 2); assert.ok(ativos.some((a) => a.tipo === "info"));
  const id = (await adm.listarAvisos(ADMIN)).find((a) => a.titulo === "Novidade").id;
  await adm.acaoAviso(ADMIN, { acao: "alternar", id }); ativos = await adm.avisosAtivos(); assert.equal(ativos.length, 1);
  avanca(2 * 3600000); assert.equal((await adm.avisosAtivos()).length, 0);
  await adm.acaoAviso(ADMIN, { acao: "remover", id }); assert.equal((await adm.listarAvisos(ADMIN)).length, 1);
}));

test("tráfego soma requisições e erros por hora e calcula taxa e latência", async () => comAdmin(async () => {
  const { adm, avanca } = montar();
  for (let i = 0; i < 8; i++) adm.contar(200, 100); adm.contar(500, 300); adm.contar(200, 2500);
  avanca(61000); adm.contar(200, 50);
  await new Promise((r) => setTimeout(r, 30));
  const t = await adm.trafegoResumo();
  assert.equal(t.total24h, 11); assert.equal(t.erros24h, 1); assert.equal(t.lentos24h, 1); assert.equal(t.horas.length, 24);
  assert.equal(t.horas.reduce((s, h) => s + h.req, 0), 11); assert.equal(t.taxaErro, 9.09); assert.ok(t.latenciaMediaMs > 0);
  await assert.rejects(adm.saude("outro@exemplo.com"), (e) => e.status === 403);
}));

test("último acesso é gravado no máximo a cada 5 minutos por pessoa e aparece no painel", async () => comAdmin(async () => {
  const { adm, avanca } = montar(), u = { id: U1, email: "ana@exemplo.com" };
  await adm.salvarConfig(ADMIN, { exigir_aprovacao: false });
  await adm.checar(u, "5.5.5.5"); await new Promise((r) => setTimeout(r, 30));
  const c1 = await adm.d.controle(U1); assert.equal(c1.ultimo_ip, "5.5.5.5"); const t1 = c1.ultimo_acesso;
  avanca(60000); await adm.checar(u, "6.6.6.6"); await new Promise((r) => setTimeout(r, 30));
  assert.equal((await adm.d.controle(U1)).ultimo_acesso, t1);
  avanca(301000); await adm.checar(u, "6.6.6.6"); await new Promise((r) => setTimeout(r, 30));
  assert.equal((await adm.d.controle(U1)).ultimo_ip, "6.6.6.6");
}));

test("saúde do banco funciona em modo local e diz que o detalhe por tabela precisa do Supabase", async () => comAdmin(async () => {
  const { adm } = montar(), b = await adm.banco();
  assert.equal(b.modo, "Arquivos locais"); assert.equal(b.estado, "ok"); assert.ok(b.pingMs >= 0); assert.deepEqual(b.tabelas, []);
}));

test("ações em usuários e links exigem Supabase administrativo (sem ele, erro claro e nada é alterado)", async () => comAdmin(async () => {
  const { adm } = montar();
  await assert.rejects(adm.usuarios(ADMIN), (e) => e.status === 503);
  await assert.rejects(adm.acaoUsuario(ADMIN, U1, "banir", {}), (e) => e.status === 503);
  await assert.rejects(adm.link(ADMIN, "senha", "a@b.co", "https://x/"), (e) => e.status === 503);
  const r = await adm.resumo(ADMIN); assert.ok(r.checagens.some((c) => c.nome === "Supabase administrativo" && !c.ok)); assert.equal(r.situacao, "critico");
}));

test("acesso com prazo vence sozinho e a extensão também para", async () => comAdmin(async () => {
  const { adm, lic, avanca } = montar(), u = { id: U1, email: "ana@exemplo.com" };
  const base = 1_700_000_000_000; await adm.d.salvarControle({ usuario_id: U1, status: "aprovado", motivo: "", acesso_ate: new Date(base + 86400000).toISOString() });
  adm.limpaCache(); assert.equal((await adm.checar(u)).status, "aprovado");
  const k = await lic.minha(U1, u.email); assert.equal((await lic.verificar({ chave: k.chave, deviceId: "d".repeat(20) })).ok, true);
  avanca(2 * 86400000); adm.limpaCache(); await assert.rejects(adm.checar(u), (e) => e.status === 403 && e.codigo === "conta_vencido");
  await assert.rejects(lic.verificar({ chave: k.chave, deviceId: "d".repeat(20) }), (e) => e.status === 401);
}));

test("modo manutenção barra todo mundo menos o admin e some quando desligado", async () => comAdmin(async () => {
  const { adm } = montar(), u = { id: U1, email: "ana@exemplo.com" };
  await adm.salvarConfig(ADMIN, { manutencao: true, manutencao_msg: "Voltamos às 22h" });
  await assert.rejects(adm.checar(u), (e) => e.status === 503 && e.codigo === "manutencao" && /22h/.test(e.message));
  assert.equal((await adm.checar({ id: "x", email: ADMIN })).admin, true);
  assert.match((await adm.manutencaoPara(u)).mensagem, /22h/); assert.equal(await adm.manutencaoPara({ id: "x", email: ADMIN }), null);
  await adm.salvarConfig(ADMIN, { manutencao: false }); assert.equal((await adm.checar(u)).status, "aprovado");
}));

test("backup traz os dados do painel, marca a data e nunca inclui endpoints de push", async () => comAdmin(async () => {
  const { adm } = montar(); await adm.pushAssinar(ADMIN, { endpoint: "https://push.exemplo/abc", keys: { p256dh: "x", auth: "y" } });
  await adm.acaoAviso(ADMIN, { acao: "criar", titulo: "Oi", texto: "Turma" });
  const b = await adm.backup(ADMIN);
  assert.equal(b.app, "seu-estudio-painel"); assert.equal(b.avisos.length, 1); assert.deepEqual(b.config.push_subs, []); assert.doesNotMatch(JSON.stringify(b), /push\.exemplo/);
  const r = await adm.resumo(ADMIN); assert.ok(r.ultimoBackup); assert.equal(r.checagens.find((c) => c.nome.startsWith("Backup")).ok, true); assert.equal(r.config.push_subs, undefined);
  await assert.rejects(adm.backup("outro@exemplo.com"), (e) => e.status === 403);
}));

test("alertas: avisam uma vez por janela e não repetem; push exige assinatura válida", async () => comAdmin(async () => {
  const { adm } = montar();
  await assert.rejects(adm.pushAssinar(ADMIN, { endpoint: "http://inseguro", keys: {} }), (e) => e.status === 400);
  const r1 = await adm.verificarAlertas(); assert.ok(r1.enviados >= 1); // backup nunca feito
  const r2 = await adm.verificarAlertas(); assert.equal(r2.enviados, 0);
  await new Promise((r) => setTimeout(r, 30)); const s = await adm.seguranca(ADMIN); assert.ok(s.eventos.some((e) => e.tipo === "alerta.backup"));
}));

test("rota pública de saúde responde ok sem expor detalhes e usa cache curto", async () => comAdmin(async () => {
  const { adm } = montar(), a = await adm.saudePublica();
  assert.equal(a.ok, true); assert.deepEqual(Object.keys(a).sort(), ["banco", "em", "manutencao", "ok", "pingMs"]); assert.equal(await adm.saudePublica(), a);
}));

test("LGPD: exporta os dados da própria conta e só exclui com o e-mail digitado", async () => comAdmin(async () => {
  const { adm } = montar(), u = { id: U1, email: "ana@exemplo.com", user_metadata: { nome: "Ana" }, created_at: "2026-01-01" };
  const x = await adm.exportarConta(u); assert.equal(x.conta.email, "ana@exemplo.com"); assert.match(x.aviso, /não são exportados/);
  await assert.rejects(adm.excluirConta(u, "outro@x.com"), (e) => e.status === 400);
  await assert.rejects(adm.excluirConta(u, "ana@exemplo.com"), (e) => e.status === 503); // sem Supabase administrativo
  await assert.rejects(adm.excluirConta({ id: "x", email: ADMIN }, ADMIN), (e) => e.status === 403);
}));

test("admin exclui usuário só com o e-mail digitado e nunca a própria conta de admin", async () => comAdmin(async () => {
  const apagados = [], usuarios = { [U1]: "ana@exemplo.com", [U2]: ADMIN };
  const { adm } = montar();
  adm.m.db = { auth: { admin: { getUserById: async (id) => ({ data: { user: { id, email: usuarios[id] } } }), deleteUser: async (id) => (apagados.push(id), { error: null }), updateUserById: async () => ({ error: null }) } } };
  await assert.rejects(adm.acaoUsuario(ADMIN, U1, "excluir", { valor: "errado@x.com" }), (e) => e.status === 400);
  await assert.rejects(adm.acaoUsuario("outro@exemplo.com", U1, "excluir", { valor: "ana@exemplo.com" }), (e) => e.status === 403);
  await assert.rejects(adm.acaoUsuario(ADMIN, U2, "excluir", { valor: ADMIN }), (e) => e.status === 403);
  assert.deepEqual(apagados, []);
  assert.equal((await adm.acaoUsuario(ADMIN, U1, "excluir", { valor: "ANA@exemplo.com" })).ok, true); assert.deepEqual(apagados, [U1]);
}));

test("painel conta contas por rede (ativas x desconectadas) e classifica cada função", async () => comAdmin(async () => {
  const { adm } = montar();
  const linhas = [{ usuario_id: U1, contas: [{ platform: "instagram", isActive: true }, { platform: "instagram", isActive: false }, { platform: "youtube", isActive: true }] }, { usuario_id: U2, contas: [{ platform: "instagram" }, { platform: "tiktok", isActive: false }] }];
  adm.m.db = { from: () => ({ select: () => Promise.resolve({ data: linhas, count: 0, error: null }) }), auth: { admin: { listUsers: async () => ({ data: { users: [{ id: U1, email: "a@x.com", created_at: "2026-01-01" }, { id: U2, email: "b@x.com", created_at: "2026-01-02" }] }, error: null }) } } };
  const c = await adm.conexoes();
  assert.deepEqual(c.totais.redes.instagram, { total: 3, ativas: 2 }); assert.deepEqual(c.totais.redes.tiktok, { total: 1, ativas: 0 }); assert.equal(c.totais.integracoes, 2); assert.equal(c.get(U1).instagramAtivas, 1);
  const r = await adm.resumo(ADMIN);
  assert.equal(r.instagram.contas, 3); assert.equal(r.instagram.desconectadas, 1); assert.equal(r.usuarios.total, 2);
  const f = Object.fromEntries(r.funcoes.map((x) => [x.id, x]));
  assert.equal(f.instagram.estado, "problema"); assert.match(f.instagram.detalhe, /Faltam/); // sem variáveis do Instagram neste teste
  assert.equal(f.ia.estado, "inativo"); assert.equal(f.manutencao.estado, "ok"); assert.equal(f.cron.estado === "ok", false);
  assert.equal(r.resumoFuncoes.ok + r.resumoFuncoes.atencao + r.resumoFuncoes.problema + r.resumoFuncoes.inativo, r.funcoes.length);
}));

test("cadastro guarda o @ do Instagram como pedido de testador; a pessoa atualiza e o admin libera", async () => comAdmin(async () => {
  const { adm } = montar();
  const { arrobaInstagram } = await import("../lib/admin.mjs");
  assert.equal(arrobaInstagram("@Meu.Perfil_1"), "Meu.Perfil_1"); assert.equal(arrobaInstagram("https://www.instagram.com/meu.perfil/?hl=pt"), "meu.perfil"); assert.equal(arrobaInstagram("com espaço e @@"), "com"); assert.equal(arrobaInstagram("<script>"), "");
  await adm.aoCadastrar(U1, "pessoa@exemplo.com", "1.1.1.1", true, "@pessoa.teste");
  let c = await adm.d.controle(U1); assert.equal(c.instagram, "pessoa.teste"); assert.equal(c.tester, "pedido");
  assert.deepEqual(await adm.meuTester({ id: U1, email: "pessoa@exemplo.com" }), { instagram: "pessoa.teste", tester: "pedido" });
  await adm.aoCadastrar(U2, "sem@exemplo.com", "1.1.1.1", true);
  assert.deepEqual(await adm.meuTester({ id: U2 }), { instagram: "", tester: "nenhum" });
  await assert.rejects(adm.definirInstagram({ id: U2, email: "sem@exemplo.com" }, "<x>"), /Informe só o @/);
  assert.deepEqual(await adm.definirInstagram({ id: U2, email: "sem@exemplo.com" }, "@sem.arroba"), { instagram: "sem.arroba", tester: "pedido" });
}));

test("admin gera nova senha: 12 caracteres legíveis, trocada no Supabase, só o admin pode e a senha não vai para o registro", async () => comAdmin(async () => {
  const trocas = [], usuarios = { [U1]: "ana@exemplo.com" };
  const { adm } = montar();
  adm.m.db = { auth: { admin: { getUserById: async (id) => ({ data: { user: { id, email: usuarios[id] } } }), updateUserById: async (id, d) => (trocas.push([id, d.password]), { error: null }) } } };
  const a = await adm.acaoUsuario(ADMIN, U1, "nova-senha", {}), b = await adm.acaoUsuario(ADMIN, U1, "nova-senha", {});
  assert.match(a.senha, /^[A-HJ-NP-Za-km-z2-9]{12}$/); assert.notEqual(a.senha, b.senha);
  assert.deepEqual(trocas[0], [U1, a.senha]);
  await assert.rejects(adm.acaoUsuario("outro@exemplo.com", U1, "nova-senha", {}), (e) => e.status === 403);
  assert.equal(trocas.length, 2);
  assert.ok(!JSON.stringify(await adm.auditoria?.(ADMIN) ?? "").includes(a.senha));
}));

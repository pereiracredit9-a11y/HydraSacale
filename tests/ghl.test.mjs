const consentimentoTikTok = () => ({privacy_level:"PUBLIC_TO_EVERYONE",allow_comment:true,allow_duet:true,allow_stitch:true,content_preview_confirmed:true,express_consent_given:true});
const autorizarFixtureTikTok = it => { if(it.redes?.tiktok)it.tiktok=consentimentoTikTok();return it;};
// Testes da linha GoHighLevel: cliente GHL contra um GHL de mentira, motor do estúdio na linha GHL,
// o que a linha não tem, resultados de 7 dias, troca de linha, servidor e CLI.
// Rodar: node --test tests/
import test from "node:test";
process.env.ESTUDIO_SEM_SUPABASE = "1";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { ghlFalso, TOKEN_OK, TOKEN_RUIM, TOKEN_SEM_ESCOPO, LOC, USUARIO, IG, TT } from "./ghl-falso.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEMO = path.join(RAIZ, "demo");
const { agoraNoFuso, somaMinutos, somaDias } = await import("../public/js/agenda.mjs");
const { GHL, paraUTC, separarId } = await import("../lib/ghl.mjs");
const { Estudio, RECURSOS } = await import("../lib/estudio.mjs");
const { conferir, temErro } = await import("../public/js/conferencia.mjs");

async function pastaTemp() {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "estudio-ghl-"));
  await fs.mkdir(path.join(base, "dados"), { recursive: true });
  await fs.mkdir(path.join(base, "conteudo"), { recursive: true });
  return base;
}
const pastasDe = (base) => ({ base, dados: path.join(base, "dados"), conteudo: path.join(base, "conteudo"), publico: path.join(RAIZ, "public"), demo: DEMO });

// estúdio já na linha GHL e conectado ao GHL falso
async function estudioGHL(g) {
  process.env.GHL_BASE = g.base;
  const base = await pastaTemp();
  const e = new Estudio(pastasDe(base));
  await e.primeiraVez();
  await e.trocarLinha("ghl");
  await e.salvarGHL({ token: TOKEN_OK, locationId: LOC });
  return { e, base };
}
// deixa um post de exemplo como se fosse do Claude (os exemplos não vão pra rede de verdade)
async function preparar(e, id, mudar = {}) {
  const it = await e.itens.ler(id);
  Object.assign(it, { origem: "claude" }, mudar);
  return e.itens.salvar(it);
}
const daqui = (dias, hora = "19:00") => `${somaDias(agoraNoFuso("America/Sao_Paulo").slice(0, 10), dias)}T${hora}`;
const posts = (g) => g.chamadas.filter((c) => c.metodo === "POST" && c.caminho === `/social-media-posting/${LOC}/posts`);

test("GHL: horário local + fuso vira UTC certo (sem biblioteca, com horário de verão)", () => {
  assert.equal(paraUTC("2026-10-20T19:00", "America/Sao_Paulo"), "2026-10-20T22:00:00.000Z");
  assert.equal(paraUTC("2026-10-20T23:30", "America/Sao_Paulo"), "2026-10-21T02:30:00.000Z", "vira o dia em UTC");
  assert.equal(paraUTC("2026-07-01T09:00", "America/New_York"), "2026-07-01T13:00:00.000Z", "verão nos EUA (-4)");
  assert.equal(paraUTC("2026-12-01T09:00", "America/New_York"), "2026-12-01T14:00:00.000Z", "inverno nos EUA (-5)");
  assert.equal(paraUTC("2026-10-20T19:00", "America/Manaus"), "2026-10-20T23:00:00.000Z");
  assert.equal(paraUTC("2026-07-01T10:00", "Europe/Lisbon"), "2026-07-01T09:00:00.000Z");
  // o corpo do GHL sai com esse horário
  const g = new GHL({ token: TOKEN_OK, locationId: LOC, userId: USUARIO }, "http://127.0.0.1:1");
  const [c] = g.traduzir({ content: "Oi", scheduledFor: "2026-10-20T19:00:00", timezone: "America/Sao_Paulo", mediaItems: [{ type: "video", url: "https://x/v.mp4", mime: "video/mp4" }], platforms: [{ platform: "instagram", accountId: IG }] });
  assert.deepEqual(c.corpo, { type: "post", userId: USUARIO, accountIds: [IG], summary: "Oi", media: [{ url: "https://x/v.mp4", type: "video/mp4" }], status: "scheduled", scheduleDate: "2026-10-20T22:00:00.000Z", instagramPostDetails: { type: "reel", showOnFeed: true } });
  // publicar agora: sem status e sem horário
  const [a] = g.traduzir({ content: "Oi", publishNow: true, mediaItems: [{ type: "image", url: "https://x/a.png" }], platforms: [{ platform: "tiktok", accountId: TT }] });
  assert.equal(a.corpo.scheduleDate, undefined);
  assert.equal(a.corpo.status, undefined);
  assert.deepEqual(a.corpo.tiktokPostDetails, { privacyLevel: "PUBLIC_TO_EVERYONE" });
  assert.equal(a.corpo.media[0].type, "image/png");
  assert.throws(() => g.traduzir({ platforms: [{ platform: "instagram", accountId: IG, platformSpecificData: { contentType: "story" } }], mediaItems: [] }), /Story não está disponível/);
  assert.deepEqual(separarId("ghl:instagram=abc,tiktok=?conta@123"), { instagram: "abc", tiktok: "?conta@123" });
});

test("GHL: ligar a linha, token e escopo errados traduzidos, usuário descoberto e token nunca volta inteiro", async (t) => {
  const g = await ghlFalso();
  t.after(() => g.srv.close());
  process.env.GHL_BASE = g.base;
  const base = await pastaTemp();
  const e = new Estudio(pastasDe(base));
  // config antiga, sem linha = Zernio
  await fs.writeFile(path.join(base, "dados", "config.json"), JSON.stringify({ fuso: "America/Sao_Paulo" }));
  assert.equal((await e.config()).linha, "zernio");
  const z = await e.estado();
  assert.equal(z.linha, "zernio");
  assert.deepEqual(z.recursos, RECURSOS.zernio);
  assert.equal(z.ghl, null);
  await assert.rejects(e.salvarGHL({ token: TOKEN_OK, locationId: LOC }), /linha Zernio/);

  const r = await e.trocarLinha("ghl");
  assert.equal(r.antes, "zernio");
  assert.equal(r.estado.linha, "ghl");
  assert.equal(r.estado.demo, true, "sem token ainda: demonstração");
  assert.equal(r.estado.recursos.direct, false);
  assert.equal(r.estado.recursos.comentarios, false);
  assert.equal(r.estado.recursos.story, false);
  assert.ok(r.estado.contas.some((c) => c.rede === "instagram"), "na demonstração GHL as contas aparecem de exemplo");
  assert.ok(r.estado.ghl.escopos.some((x) => x.escopo === "socialplanner/post.write"));
  await assert.rejects(e.trocarLinha("buffer"), /Linha inválida/);
  await assert.rejects(e.salvarChave("sk_chaveBoaBoaBoaBoaBoaBoa1234"), /linha GoHighLevel/);

  await assert.rejects(e.salvarGHL({ token: "abc", locationId: LOC }), /pit-/);
  await assert.rejects(e.salvarGHL({ token: TOKEN_OK, locationId: "x/y" }), /ID da subconta/);
  await assert.rejects(e.salvarGHL({ token: TOKEN_RUIM, locationId: LOC }), /token do GoHighLevel não vale/);
  await assert.rejects(e.salvarGHL({ token: TOKEN_SEM_ESCOPO, locationId: LOC }), (err) => /falta o escopo socialplanner\/account\.readonly/.test(err.message) && /medias\.write/.test(err.message) && /users\.readonly/.test(err.message));
  await assert.rejects(e.salvarGHL({ token: TOKEN_OK, locationId: "OutraSubconta1234567" }), /não tem acesso a essa subconta/);

  const est = await e.salvarGHL({ token: TOKEN_OK, locationId: LOC });
  assert.equal(est.demo, false);
  assert.equal(est.ghl.conectado, true);
  assert.equal(est.ghl.userId, USUARIO, "escolhe o admin da subconta");
  assert.equal(est.ghl.usuario, "Dona da Clínica");
  assert.equal(est.ghl.subconta, "Clínica Teste");
  assert.equal(est.chave, null);
  assert.ok(!JSON.stringify(est).includes(TOKEN_OK), "o token inteiro nunca volta pra tela");
  assert.match(est.ghl.token, /^pit-11…5555$/);
  assert.deepEqual(est.contas.filter((c) => ["instagram", "tiktok"].includes(c.rede)).map((c) => c.usuario), ["clinica.teste", "clinica.tt"]);
  const c0 = g.chamadas.find((c) => c.caminho === `/social-media-posting/${LOC}/accounts` && c.auth === `Bearer ${TOKEN_OK}`);
  assert.equal(c0.versao, "2021-07-28");

  // trocar só o usuário mantém o token guardado; usuário informado na mão
  const est2 = await e.salvarGHL({ userId: "UsuarioOutro12345678" });
  assert.equal(est2.ghl.userId, "UsuarioOutro12345678");
  assert.equal((await e.config()).ghl.token, TOKEN_OK);
  // voltar pra Zernio guarda o GHL; voltar pro GHL não pede o token de novo
  await e.trocarLinha("zernio");
  assert.equal((await e.estado()).ghl, null);
  const volta = await e.trocarLinha("ghl");
  assert.equal(volta.estado.ghl.conectado, true);
  assert.ok(volta.estado.contas.length >= 2, "atualiza as contas ao voltar");
  const sem = await e.removerGHL();
  assert.equal(sem.demo, true);
});

test("GHL: Reels agendado com mídia, reagendar, carrossel com TikTok, publicar agora, cópia publicada e cancelar", async (t) => {
  const g = await ghlFalso();
  t.after(() => g.srv.close());
  const { e } = await estudioGHL(g);

  // Reels só no Instagram, com direct e primeiro comentário ligados (a linha GHL ignora os dois)
  await preparar(e, "exemplo-reels-5-minutos", { redes: { instagram: true, tiktok: false }, primeiroComentario: "Link na bio",
    automacao: { ativa: true, palavra: "QUERO", mensagem: "Oi! Toma o material", link: "", textoBotao: "", exigirSeguir: false } });
  const quando = daqui(3);
  const ag = await e.agendar("exemplo-reels-5-minutos", { quando });
  assert.equal(ag.status, "agendado");
  assert.equal(ag.quando, quando);
  assert.equal(ag.zernio.linha, "ghl");
  assert.match(ag.zernio.postId, /^ghl:instagram=post\d+$/);
  assert.equal(ag.automacao.automacaoId, null, "direct automático não é criado na linha GHL");
  const up = g.chamadas.find((c) => c.caminho === "/medias/upload-file");
  assert.ok(up && up.tipo.includes("multipart/form-data") && up.bruto.includes('filename="video.mp4"') && up.bytes > 1000, "sobe o vídeo como multipart, campo file");
  assert.equal(ag.midias[0].urlDe, "ghl");
  const [c1] = posts(g);
  assert.equal(c1.corpo.type, "post");
  assert.equal(c1.corpo.userId, USUARIO);
  assert.deepEqual(c1.corpo.accountIds, [IG]);
  assert.equal(c1.corpo.scheduleDate, paraUTC(quando, "America/Sao_Paulo"));
  assert.equal(c1.corpo.status, "scheduled");
  assert.deepEqual(c1.corpo.media, [{ url: ag.midias[0].url, type: "video/mp4" }]);
  assert.deepEqual(c1.corpo.instagramPostDetails, { type: "reel", showOnFeed: true });
  assert.ok(!("followUpComment" in c1.corpo), "primeiro comentário não vai");
  assert.match(c1.corpo.summary, /Responda o cliente em até 5 minutos/);

  // reagendar: muda o mesmo post (PUT) e não sobe o vídeo de novo
  const nUp = g.chamadas.filter((c) => c.caminho === "/medias/upload-file").length;
  const quando2 = daqui(4, "11:30");
  const ag2 = await e.agendar("exemplo-reels-5-minutos", { quando: quando2 });
  assert.equal(ag2.zernio.postId, ag.zernio.postId);
  const put = g.chamadas.find((c) => c.metodo === "PUT");
  assert.equal(put.caminho, `/social-media-posting/${LOC}/posts/${separarId(ag.zernio.postId).instagram}`);
  assert.equal(put.corpo.scheduleDate, paraUTC(quando2, "America/Sao_Paulo"));
  assert.equal(g.chamadas.filter((c) => c.caminho === "/medias/upload-file").length, nUp);

  // a hora passa e o GHL cria a cópia publicada: sincronizar acha pela parentPostId
  const pai = separarId(ag.zernio.postId).instagram;
  g.publicar(pai);
  const it = await e.itens.ler("exemplo-reels-5-minutos");
  it.quando = somaMinutos(agoraNoFuso("America/Sao_Paulo"), -5);
  await e.itens.salvar(autorizarFixtureTikTok(it));
  assert.equal((await e.sincronizar()).mudou, 1);
  const pub = await e.itens.ler("exemplo-reels-5-minutos");
  assert.equal(pub.status, "publicado");
  assert.match(pub.zernio.plataformas.instagram.url, /instagram\.com\/reel\/COPIA/);
  assert.ok(g.chamadas.some((c) => c.caminho.endsWith("/posts/list") && c.corpo?.type === "all"));

  // carrossel no Instagram + TikTok com legenda própria: um post por rede, imagens com o tipo certo
  await preparar(e, "exemplo-carrossel-3-erros", { tiktok:consentimentoTikTok(), redes: { instagram: true, tiktok: true }, legenda: { instagram: "Carrossel no Instagram #dica", tiktok: "Legenda curta pro TikTok" } });
  const car = await e.agendar("exemplo-carrossel-3-erros", { quando: daqui(5) });
  assert.match(car.zernio.postId, /^ghl:instagram=post\d+,tiktok=post\d+$/);
  const [pIg, pTt] = posts(g).slice(-2);
  assert.equal(pIg.corpo.media.length, 4);
  assert.ok(pIg.corpo.media.every((m) => m.type === "image/png"));
  assert.equal(pIg.corpo.instagramPostDetails, undefined, "carrossel não é Reels");
  assert.deepEqual(pTt.corpo.accountIds, [TT]);
  assert.equal(pTt.corpo.summary, "Legenda curta pro TikTok");
  assert.deepEqual(pTt.corpo.tiktokPostDetails, { privacyLevel: "PUBLIC_TO_EVERYONE" });

  // cancelar apaga o post de cada rede no GHL
  const ids = Object.values(separarId(car.zernio.postId));
  const cancelado = await e.cancelar("exemplo-carrossel-3-erros");
  assert.equal(cancelado.status, "pronto");
  assert.equal(cancelado.zernio, null);
  for (const id of ids) assert.ok(g.chamadas.some((c) => c.metodo === "DELETE" && c.caminho.endsWith(`/posts/${id}`)), `apagou ${id}`);
  assert.ok(ids.every((id) => !g.posts[id]));

  // agendado com TikTok recusado: tudo ou nada (apaga o do Instagram que já tinha ido)
  await preparar(e, "exemplo-carrossel-3-erros", { legenda: { instagram: "Carrossel", tiktok: "Curto demais #recusar" } });
  const antes = Object.keys(g.posts).length;
  await assert.rejects(e.agendar("exemplo-carrossel-3-erros", { quando: daqui(6) }), /O GoHighLevel recusou o pedido: TikTok: video duration is too short/);
  assert.equal(Object.keys(g.posts).length, antes, "o post do Instagram foi desfeito");
  assert.equal((await e.itens.ler("exemplo-carrossel-3-erros")).status, "erro");

  // publicar agora: o GHL responde sem id; o estúdio acha o post pela conta + horário
  await preparar(e, "exemplo-foto-dica", { redes: { instagram: true, tiktok: false }, legenda: { instagram: "Dica rápida de hoje" } });
  const agora = await e.agendar("exemplo-foto-dica", { agora: true });
  const pAgora = posts(g).at(-1);
  assert.equal(pAgora.corpo.scheduleDate, undefined);
  assert.equal(pAgora.corpo.status, undefined);
  assert.equal(agora.status, "publicando");
  assert.match(agora.zernio.postId, /^ghl:instagram=post\d+$/, "achou o id pela lista");
  await e.sincronizar();
  const saiu = await e.itens.ler("exemplo-foto-dica");
  assert.equal(saiu.status, "publicado");
  assert.match(saiu.zernio.plataformas.instagram.url, /AGORA/);

  // cancelar um agendado cuja cópia já saiu: avisa que já foi publicado
  await preparar(e, "exemplo-carrossel-3-erros", { status: "pronto", zernio: null, legenda: { instagram: "Carrossel", tiktok: "TikTok" }, redes: { instagram: true, tiktok: false } });
  const ag3 = await e.agendar("exemplo-carrossel-3-erros", { quando: daqui(7) });
  g.publicar(separarId(ag3.zernio.postId).instagram);
  await assert.rejects(e.cancelar("exemplo-carrossel-3-erros"), /já foi publicado/);

  // apagado lá no GHL: volta pra Pronto com aviso
  await preparar(e, "exemplo-reels-5-minutos", { status: "pronto", zernio: null });
  const ag4 = await e.agendar("exemplo-reels-5-minutos", { quando: daqui(8) });
  delete g.posts[separarId(ag4.zernio.postId).instagram];
  const it4 = await e.itens.ler("exemplo-reels-5-minutos");
  it4.quando = somaMinutos(agoraNoFuso("America/Sao_Paulo"), -5);
  await e.itens.salvar(autorizarFixtureTikTok(it4));
  await e.sincronizar();
  const ap = await e.itens.ler("exemplo-reels-5-minutos");
  assert.equal(ap.status, "pronto");
  assert.match(ap.erro, /apagado no GoHighLevel/);
});

test("GHL: o que a linha não tem responde com erro claro (direct, comentários, Story, horários, conectar)", async (t) => {
  const g = await ghlFalso();
  t.after(() => g.srv.close());
  const { e } = await estudioGHL(g);
  const n = g.chamadas.length;
  await assert.rejects(e.automacoes(), /Workflows do GHL \(gatilho Instagram Comment\)/);
  await assert.rejects(e.criarAutomacao({ tipo: "story", mensagem: "oi" }), /Workflows/);
  await assert.rejects(e.usoDoMes(), /Workflows/);
  await assert.rejects(e.editarAutomacao("auto123456", { ativa: false }), /Workflows/);
  await assert.rejects(e.excluirAutomacao("auto123456"), /Workflows/);
  await assert.rejects(e.comentariosPosts(), /comentários são respondidos no próprio GHL/);
  await assert.rejects(e.comentariosDoPost("1789", IG), /comentários/);
  await assert.rejects(e.responderComentario("1789", { accountId: IG, texto: "oi" }), /comentários/);
  await assert.rejects(e.usarMelhoresHorarios(), /não calcula os melhores horários/);
  await assert.rejects(e.linkConectar("instagram", "http://127.0.0.1/"), /Social Planner/);
  assert.equal(g.chamadas.length, n, "nada disso chega no GHL");

  // Story: a conferência barra e explica
  await preparar(e, "exemplo-foto-dica", { story: true, redes: { instagram: true, tiktok: false } });
  await assert.rejects(e.agendar("exemplo-foto-dica", { quando: daqui(2) }), (err) => err.status === 422 && err.conferencia.some((c) => /Story não está disponível na linha GoHighLevel/.test(c.texto)));
  // direct ligado sem palavra não trava o post na linha GHL (lá o direct é no GHL)
  const it = { redes: { instagram: true }, midias: [{ tipo: "image", arquivo: "a.png" }], legenda: { instagram: "oi" }, automacao: { ativa: true, palavra: "", mensagem: "" } };
  assert.equal(temErro(conferir(it)), true);
  assert.equal(temErro(conferir(it, { recursos: RECURSOS.ghl })), false);
  // encaixar continua funcionando na linha GHL
  await preparar(e, "exemplo-foto-dica", { story: false, legenda: { instagram: "Dica" } });
  const enc = await e.encaixar();
  assert.ok(enc.ok.some((x) => x.id === "exemplo-foto-dica"));
});

test("GHL: resultados básicos de 7 dias (comparação pela % do GHL, série até hoje, posts da conta)", async (t) => {
  const g = await ghlFalso();
  t.after(() => g.srv.close());
  // antes de conectar: exemplo no formato da linha GHL
  process.env.GHL_BASE = g.base;
  const base = await pastaTemp();
  const e0 = new Estudio(pastasDe(base));
  await e0.trocarLinha("ghl");
  const demo = await e0.resultados(30);
  assert.equal(demo.linha, "ghl");
  assert.equal(demo.demo, true);
  assert.equal(demo.dias, 7);
  assert.ok(demo.serie.length === 7 && demo.totais.views > 0);
  assert.equal(demo.online, undefined, "sem mapa de calor");

  const { e } = await estudioGHL(g);
  // um post publicado da conta (cópia) e um de outra conta (não entra)
  await preparar(e, "exemplo-reels-5-minutos", { redes: { instagram: true, tiktok: false } });
  const ag = await e.agendar("exemplo-reels-5-minutos", { quando: daqui(2) });
  g.publicar(separarId(ag.zernio.postId).instagram);
  const it = await e.itens.ler("exemplo-reels-5-minutos");
  it.quando = somaMinutos(agoraNoFuso("America/Sao_Paulo"), -5);
  await e.itens.salvar(autorizarFixtureTikTok(it));
  await e.sincronizar(); // o link publicado liga o post do GHL ao post do estúdio
  g.posts.outro = { _id: "outro", accountIds: ["outra-conta"], status: "published", createdAt: new Date().toISOString(), publishedAt: new Date().toISOString(), summary: "De outra conta" };
  const r = await e.resultados(90);
  assert.equal(r.dias, 7, "o GHL só tem 7 dias");
  assert.equal(r.demo, false);
  assert.match(r.avisos.linha, /só os últimos 7 dias/);
  assert.deepEqual(r.comparacao.views, { agora: 1950, antes: 1500, dif: 450, pct: 30 });
  assert.deepEqual(r.comparacao.alcance, { agora: 1300, antes: 2000, dif: -700, pct: -35 });
  assert.equal(r.comparacao.posts.antes, 2);
  assert.equal(r.comparacao.interacoes.agora, 200);
  assert.equal(r.totais.engajamento, +((200 / 1950) * 100).toFixed(2));
  assert.equal(r.seguidores.ganho, 9);
  assert.equal(r.serie.length, 7);
  assert.equal(r.serie.at(-1).data, agoraNoFuso("America/Sao_Paulo").slice(0, 10), "a série termina hoje");
  assert.deepEqual(r.serie.map((x) => x.views), [120, 340, 210, 500, 90, 430, 260]);
  assert.equal(r.ganhosPerdas.saldo, 9);
  assert.equal(r.posts.length, 1, "só os posts da conta do Instagram");
  assert.equal(r.posts[0].tipo, "reels");
  assert.equal(r.posts[0].doEstudio, true);
  assert.deepEqual(r.posts[0].n, { curtidas: 12, comentarios: 3, compart: 2 });
  const st = g.chamadas.find((c) => c.caminho === "/social-media-posting/statistics");
  assert.equal(new URLSearchParams(st.busca).get("locationId"), LOC);
  assert.deepEqual(st.corpo, { profileIds: ["perfilIg0000000001"], platforms: ["instagram"] });
});

test("GHL: trocar de linha não mexe nos posts agendados pela outra", async (t) => {
  const g = await ghlFalso();
  t.after(() => g.srv.close());
  const { e } = await estudioGHL(g);
  await preparar(e, "exemplo-reels-5-minutos", { redes: { instagram: true, tiktok: false } });
  await e.agendar("exemplo-reels-5-minutos", { quando: daqui(2) });
  const it = await e.itens.ler("exemplo-reels-5-minutos");
  it.quando = somaMinutos(agoraNoFuso("America/Sao_Paulo"), -5);
  await e.itens.salvar(autorizarFixtureTikTok(it));
  const r = await e.trocarLinha("zernio");
  assert.equal(r.agendadosNaOutraLinha.length, 1);
  assert.equal(r.agendadosNaOutraLinha[0].linha, "ghl");
  const n = g.chamadas.length;
  assert.equal((await e.sincronizar()).mudou, 0);
  assert.equal((await e.itens.ler("exemplo-reels-5-minutos")).status, "agendado", "continua agendado lá no GHL");
  await assert.rejects(e.cancelar("exemplo-reels-5-minutos"), /agendado pela linha GoHighLevel/);
  await assert.rejects(e.agendar("exemplo-reels-5-minutos", { quando: daqui(3) }), /agendado pela linha GoHighLevel/);
  assert.equal(g.chamadas.length, n);
  await e.trocarLinha("ghl");
  const pai = separarId((await e.itens.ler("exemplo-reels-5-minutos")).zernio.postId).instagram;
  g.publicar(pai);
  await e.sincronizar();
  assert.equal((await e.itens.ler("exemplo-reels-5-minutos")).status, "publicado", "de volta no GHL, acompanha de novo");
});

test("GHL: saúde das contas a partir de isExpired", async (t) => {
  const g = await ghlFalso();
  t.after(() => g.srv.close());
  const { e } = await estudioGHL(g);
  g.estado.ttVencido = true;
  const s = await e.saude();
  assert.equal(s.linha, "ghl");
  const tt = s.contas.find((c) => c.rede === "tiktok"), ig = s.contas.find((c) => c.rede === "instagram");
  assert.equal(ig.ok, true);
  assert.equal(tt.ok, false);
  assert.equal(tt.reconectar, true);
  assert.match(tt.problemas.join(" "), /Social Planner do GHL/);
  assert.ok(!s.contas.some((c) => c.rede === "facebook"), "a tela só mostra Instagram e TikTok");
});

test("GHL: servidor (rotas /api/ghl, recursos no estado, direct e comentários recusados) e CLI linha", async (t) => {
  const g = await ghlFalso();
  t.after(() => g.srv.close());
  process.env.GHL_BASE = g.base;
  const base = await pastaTemp();
  // CLI: trocar a linha (é assim que o Claude liga a linha GHL; a tela não tem seletor)
  const cli = (...args) => new Promise((ok) => execFile(process.execPath, [path.join(RAIZ, "ferramentas", "estudio.mjs"), ...args], { env: { ...process.env, ESTUDIO_PASTA: base } }, (err, out, errOut) => ok({ code: err ? err.code : 0, json: JSON.parse((out || errOut).trim()) })));
  const l0 = await cli("linha");
  assert.equal(l0.json.linha, "zernio");
  const l1 = await cli("linha", "ghl");
  assert.equal(l1.code, 0);
  assert.equal(l1.json.linha, "ghl");
  assert.match(l1.json.oQueTem, /Workflows do GHL/);
  assert.match(l1.json.proximoPasso, /token/);
  const arq = path.join(base, "ghl.json");
  await fs.writeFile(arq, JSON.stringify({ token: TOKEN_OK, locationId: LOC }));
  const con = await cli("ghl-conectar", arq);
  assert.equal(con.code, 0);
  assert.equal(con.json.conectado, true);
  assert.ok(!JSON.stringify(con.json).includes(TOKEN_OK), "o CLI também não mostra o token inteiro");
  const dir = await cli("direct");
  assert.equal(dir.code, 1);
  assert.match(dir.json.erro, /Workflows do GHL/);
  const com = await cli("comentarios");
  assert.equal(com.code, 1);
  assert.match(com.json.erro, /comentários/);
  const res = await cli("resultados", "30");
  assert.equal(res.code, 0);
  assert.equal(res.json.linha, "ghl");
  assert.ok(res.json.comparacaoComOs7DiasAntes.views);

  process.env.ESTUDIO_PASTA = base;
  const mod = await import(`../server.mjs?ghl=${Date.now()}`);
  const { srv, porta } = await mod.iniciar(0);
  t.after(() => { srv.close(); delete process.env.ESTUDIO_PASTA; });
  const B = `http://127.0.0.1:${porta}`;
  const H = { "x-estudio": "1", "Content-Type": "application/json" };
  const est = await (await fetch(`${B}/api/estado`)).json();
  assert.equal(est.linha, "ghl");
  assert.equal(est.recursos.direct, false);
  assert.ok(!JSON.stringify(est).includes(TOKEN_OK));
  const ruim = await fetch(`${B}/api/ghl`, { method: "POST", headers: H, body: JSON.stringify({ token: TOKEN_RUIM, locationId: LOC }) });
  assert.equal(ruim.status, 400, "401 do GHL vira 400 pra tela (não é login do estúdio)");
  assert.match((await ruim.json()).erro, /não vale/);
  const bom = await (await fetch(`${B}/api/ghl`, { method: "POST", headers: H, body: JSON.stringify({ token: TOKEN_OK, locationId: LOC }) })).json();
  assert.equal(bom.ghl.conectado, true);
  assert.ok(!JSON.stringify(bom).includes(TOKEN_OK));
  for (const rota of ["automacoes", "automacoes/uso", "comentarios"]) {
    const r = await fetch(`${B}/api/${rota}`);
    assert.equal(r.status, 400, rota);
    assert.match((await r.json()).erro, /GoHighLevel/);
  }
  const bloqueado = await fetch(`${B}/api/ghl`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  assert.equal(bloqueado.status, 403, "sem o cabeçalho da tela não mexe no token");
  const { itens } = await (await fetch(`${B}/api/itens`)).json();
  assert.ok(itens.every((i) => Array.isArray(i.conferencia)));
  const fora = await (await fetch(`${B}/api/ghl`, { method: "DELETE", headers: H })).json();
  assert.equal(fora.demo, true);
});

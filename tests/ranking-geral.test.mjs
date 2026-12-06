// Ranking geral (troféu dourado): todos com conta conectada, contas e views do dia e do mês, nome/foto editáveis.
import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import { RankingGeral, anotarViews } from "../lib/ranking-geral.mjs";
import { vRankingGeral } from "../public/js/ranking-flutuante.mjs";

const FOTO = "data:image/jpeg;base64,AAAA";
function mundo({ donos = ["ana", "bia", "caio", "sem"], contas = { ana: 3, bia: 1, caio: 2, sem: 0 } } = {}) {
  const arquivos = new Map(), gravacoes = [], contagens = [];
  let t = Date.parse("2026-12-05T15:00:00-03:00");
  const workspace = {
    ler: async (tipo, owner, padrao) => structuredClone(arquivos.get(tipo + "/" + owner) ?? padrao),
    salvar: async (tipo, owner, dados) => { gravacoes.push(tipo + "/" + owner); arquivos.set(tipo + "/" + owner, structuredClone(dados)); return dados; },
  };
  const manager = {
    donos: async () => donos,
    listar: async (owner) => { contagens.push(owner); return [{ id: "i", contas: Array.from({ length: contas[owner] || 0 }, (_, n) => ({ id: "c" + n, ativa: true, rede: "instagram", usuario: "segredo" + n })) }]; },
  };
  const nomes = { ana: "Ana", bia: "Bia", caio: "Caio", sem: "Sem" };
  const ranking = new RankingGeral({ manager, workspace, agora: () => t, nomeDe: async (o) => ({ nick: nomes[o], foto: "" }) });
  return { ranking, workspace, arquivos, gravacoes, contagens, avancar: (ms) => { t += ms; } };
}

test("aparece todo mundo que tem conta conectada, com o nome da plataforma, sem foto, ordenado por views", async () => {
  const m = mundo();
  await anotarViews(m.workspace, "bia", { dia: "2026-12-05", views: 900, contas: 1 });
  await anotarViews(m.workspace, "caio", { dia: "2026-12-05", views: 100, contas: 2 });
  const r = await m.ranking.listar("dia", "caio");
  assert.deepEqual(r.linhas.map((l) => [l.posicao, l.nome, l.contas, l.views, l.foto, l.meu]), [[1, "Bia", 1, 900, "", false], [2, "Caio", 2, 100, "", true], [3, "Ana", 3, 0, "", false]]);
  assert.doesNotMatch(JSON.stringify(r.linhas), /segredo|"caio"|@/);
});

test("mês soma só os dias do mês corrente, guarda o maior valor de cada dia e mantém ~4 meses para o relatório do painel", async () => {
  const m = mundo();
  await anotarViews(m.workspace, "ana", { dia: "2026-11-30", views: 7000, contas: 3 });
  await anotarViews(m.workspace, "ana", { dia: "2026-12-04", views: 400, contas: 3 });
  await anotarViews(m.workspace, "ana", { dia: "2026-12-05", views: 600, contas: 3 });
  await anotarViews(m.workspace, "ana", { dia: "2026-12-05", views: 500, contas: 3 });
  assert.equal((await m.ranking.listar("mes", "ana")).linhas.find((l) => l.meu).views, 1000);
  assert.equal(Object.keys(m.arquivos.get("ranking-views/ana").dias).length, 3);
  await anotarViews(m.workspace, "ana", { dia: "2027-04-10", views: 1, contas: 3 });
  assert.equal(m.arquivos.get("ranking-views/ana").dias["2026-11-30"], undefined, "mais de 120 dias sai");
});

test("anotar sem novidade não regrava o arquivo", async () => {
  const m = mundo(), v = { dia: "2026-12-05", views: 10, contas: 1 };
  await anotarViews(m.workspace, "ana", v); await anotarViews(m.workspace, "ana", v);
  assert.equal(m.gravacoes.length, 1);
});

test("não pesa: resultado fica em memória por 5 minutos e a contagem de contas é reaproveitada", async () => {
  const m = mundo();
  await m.ranking.listar("dia", "ana"); await m.ranking.listar("mes", "bia");
  assert.equal(m.contagens.length, 4);
  m.avancar(6 * 60000);
  await m.ranking.listar("dia", "ana");
  assert.equal(m.contagens.length, 4);
});

test("engrenagem: nome e foto próprios valem na hora e dá para sair do ranking", async () => {
  const m = mundo();
  await m.ranking.listar("dia", "ana");
  await m.ranking.salvar("ana", { nome: "Rainha dos Cortes", foto: FOTO, aparecer: true });
  let r = await m.ranking.listar("dia", "ana");
  assert.deepEqual([r.eu.nome, r.eu.foto, r.linhas.find((l) => l.meu).nome], ["Rainha dos Cortes", FOTO, "Rainha dos Cortes"]);
  await m.ranking.salvar("ana", { nome: "", foto: "", aparecer: false });
  r = await m.ranking.listar("dia", "ana");
  assert.equal(r.linhas.some((l) => l.meu), false);
  assert.deepEqual([r.eu.nome, r.eu.aparecer], ["Ana", false]);
  await assert.rejects(m.ranking.salvar("ana", { foto: "https://x.com/a.png" }), /imagem/i);
  assert.equal(m.arquivos.has("perfis/ana"), false);
});

test("quem já tinha desligado o ranking de faturamento continua de fora até ligar na engrenagem", async () => {
  const m = mundo();
  m.arquivos.set("perfis/bia", { nick: "Bia B", participar: false });
  assert.equal((await m.ranking.listar("dia", "ana")).linhas.some((l) => l.nome === "Bia"), false);
  await m.ranking.salvar("bia", { aparecer: true });
  assert.equal((await m.ranking.listar("dia", "ana")).linhas.some((l) => l.nome === "Bia"), true);
});

test("tela: troféu fechado; aberta mostra dia e mês, contas, views, engrenagem e escapa o nome", () => {
  const dados = { linhas: [{ posicao: 1, nome: "<img>", foto: "", contas: 2, views: 45000, meu: true }], eu: { nome: "Eu", foto: "", aparecer: true } };
  const fechado = vRankingGeral({ aberto: false });
  assert.match(fechado, /data-rg="abrir"/); assert.match(fechado, /data-mono-bot/); assert.doesNotMatch(fechado, /rg-painel/);
  const aberto = vRankingGeral({ aberto: true, periodo: "dia", dados });
  assert.match(aberto, />Dia</); assert.match(aberto, />Mês</); assert.match(aberto, /2 contas/); assert.match(aberto, /45\.000/);
  assert.match(aberto, /data-rg="ajustes"/); assert.match(aberto, /&lt;img&gt;/);
  assert.match(vRankingGeral({ aberto: true, ajustes: true, dados, rascunho: dados.eu }), /type="file"[\s\S]*name="rg-nome"[\s\S]*Aparecer no ranking/);
  assert.match(vRankingGeral({ aberto: true, carregando: true }), /Carregando/);
  assert.match(vRankingGeral({ aberto: true, erro: "caiu" }), /caiu[\s\S]*data-rg="recarregar"/);
});

test("ligado no servidor, no resumo diário e no painel", async () => {
  const ler = (p) => fs.readFile(new URL(p, import.meta.url), "utf8");
  assert.match(await ler("../server.mjs"), /ranking-geral/);
  assert.match(await ler("../lib/push-dono.mjs"), /anotarViews\(/);
  assert.match(await ler("../public/js/app.mjs"), /instalarRankingGeral\(api\)/);
  assert.match(await ler("../public/index.html"), /ranking-flutuante\.css/);
});

const sete = (meu) => [1, 2, 3, 4, 5, 6, 7].map((posicao) => ({ posicao, nome: "P" + posicao, foto: "", contas: 2, posts: 10, views: 1000 - posicao * 100, meu: posicao === meu }));
const pedaco = (h, classe) => h.split('<li class="' + classe)[1].split("</li>")[0];

test("pódio Mono Bots: 2º, 1º e 3º com bonequinho da cor, troféu e medalhas, avatar, views, contas e posts", () => {
  const h = vRankingGeral({ aberto: true, periodo: "dia", dados: { linhas: sete(0), eu: {} } });
  assert.deepEqual([...h.matchAll(/<li class="rg-degrau d([123])/g)].map((m) => m[1]), ["1", "2", "3"]);
  for (const [n, cor, premio] of [[1, "#f7c21a", /rg-trofeu-ouro/], [2, "#d9dbe0", /rg-medalha prata/], [3, "#d98a4e", /rg-medalha bronze/]]) {
    const d = pedaco(h, "rg-degrau d" + n);
    assert.match(d, new RegExp('data-mono-bot="[a-z]+,' + cor)); assert.match(d, premio); assert.match(d, new RegExp(n + "º lugar"));
    assert.match(d, /rg-foto/); assert.match(d, /2 contas/); assert.match(d, /10 posts/); assert.match(d, new RegExp(">" + (1000 - n * 100) + "<"));
  }
  assert.doesNotMatch(h, /LÍDER DO|melhores players|rg-coroa|rg-barra|🏆|🥈|🥉/);
});

test("do 4º em diante lista compacta; você aparece destacado mesmo fora do top 5", () => {
  const h = vRankingGeral({ aberto: true, periodo: "mes", dados: { linhas: sete(7), eu: {} } });
  assert.equal((h.match(/<li class="rg-linha/g) || []).length, 3);
  assert.match(h, /rg-sep[^>]*>Sua posição<[^]*rg-linha meu fora/);
  const eu = pedaco(h, "rg-linha meu fora");
  assert.match(eu, />7</); assert.match(eu, /você/); assert.match(eu, /2 contas · 10 posts/);
  assert.doesNotMatch(vRankingGeral({ aberto: true, dados: { linhas: sete(4), eu: {} } }), /rg-sep/);
  assert.match(pedaco(vRankingGeral({ aberto: true, dados: { linhas: sete(2), eu: {} } }), "rg-degrau d2 meu"), /você/);
});

test("com menos de três pessoas o pódio mantém o 1º no meio, com lugares vagos", () => {
  const h = vRankingGeral({ aberto: true, dados: { linhas: sete(0).slice(0, 1), eu: {} } });
  assert.equal((h.match(/rg-degrau d[123] vago/g) || []).length, 2);
  assert.doesNotMatch(h, /rg-lista/);
});

test("vidro prisma: blur com alternativa opaca, temas, sem animação quando pedido e toque de 44 px", async () => {
  const css = await fs.readFile(new URL("../public/css/ranking-flutuante.css", import.meta.url), "utf8");
  assert.match(css, /backdrop-filter:\s*blur\([\d.]+px\) saturate/);
  assert.match(css, /@supports not \(\(backdrop-filter/);
  assert.match(css, /\[data-theme=["']?foxpriv/); assert.match(css, /\[data-theme=["']?light/);
  assert.match(css, /prefers-reduced-motion:\s*reduce\)\{[^}]*animation:none!important/);
  assert.match(css, /min-height:44px/); assert.match(css, /width:min\(\d+px,calc\(100% - 24px\)\)/);
});

test("posts do dia e do mês aparecem ao lado de contas e views", async () => {
  const m = mundo();
  await anotarViews(m.workspace, "bia", { dia: "2026-12-04", views: 300, posts: 10, contas: 1 });
  await anotarViews(m.workspace, "bia", { dia: "2026-12-05", views: 900, posts: 40, contas: 1 });
  await anotarViews(m.workspace, "bia", { dia: "2026-12-05", views: 950, posts: 35, contas: 1 });
  const dia = (await m.ranking.listar("dia", "bia")).linhas.find((l) => l.meu);
  assert.deepEqual([dia.contas, dia.posts, dia.views], [1, 40, 950]);
  m.ranking.cache = null;
  assert.equal((await m.ranking.listar("mes", "bia")).linhas.find((l) => l.meu).posts, 50);
  const html = vRankingGeral({ aberto: true, periodo: "dia", dados: { linhas: [{ posicao: 1, nome: "Bia", contas: 700, posts: 19319, views: 2565567 }] } });
  assert.match(html, /700 contas/); assert.match(html, /19\.319 posts/);
  assert.match(html, /2\.565\.567/);
});

test("posts de hoje pela agenda das campanhas em andamento (mesma base do Já postadas)", async () => {
  const { postsDaAgenda } = await import("../lib/push-dono.mjs");
  const agora = Date.parse("2026-12-05T16:30:00-03:00");
  const campanhas = [
    { status: "agendada", agenda: { "z/a": ["2026-12-04T20:00", "2026-12-05T13:00", "2026-12-05T16:00", "2026-12-05T17:00"], "z/b": ["2026-12-05T14:00"] } },
    { status: "parada", agenda: { "z/c": ["2026-12-05T10:00"] } },
    { status: "rascunho", agenda: { "z/d": ["2026-12-05T10:00"] } },
  ];
  assert.equal(postsDaAgenda(campanhas, agora), 3);
  assert.equal(postsDaAgenda(null, agora), 0);
});

test("quem desconectou todas as contas continua no ranking do dia com as views e o maior número de contas do dia", async () => {
  const m = mundo();
  await anotarViews(m.workspace, "ana", { dia: "2026-12-05", views: 113475, posts: 156, contas: 13 });
  await anotarViews(m.workspace, "ana", { dia: "2026-12-05", views: 3000, posts: 10, contas: 0 });
  const r = await m.ranking.listar("dia", "ana");
  const eu = r.linhas.find((l) => l.meu);
  assert.ok(eu, "continua aparecendo");
  assert.deepEqual([eu.views, eu.posts, eu.contas], [113475, 156, 13]);
});

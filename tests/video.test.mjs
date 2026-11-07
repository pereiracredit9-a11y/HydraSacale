// Testes da edição de vídeo que não precisam renderizar: cortes por fala, tempos, alinhamento e plano.
import test from "node:test";
import assert from "node:assert/strict";

const { blocosDeFala, remapear } = await import("../ferramentas/video/preparar.mjs");
const { alinhar } = await import("../ferramentas/video/narrar.mjs");
const { validarPlano, montarHtml } = await import("../ferramentas/video/montar.mjs");
const { frases } = await import("../ferramentas/video/transcrever.mjs");

const P = (w, s, e) => ({ w, s, e });

test("cortes: tira silêncio maior que 0,35 s e mantém a fala", () => {
  const ws = [P("Oi", 1.0, 1.3), P("tudo", 1.4, 1.7), P("bem", 1.75, 2.0), P("hoje", 4.0, 4.4), P("vamos", 4.5, 4.9)];
  const b = blocosDeFala(ws, 0, 10);
  assert.equal(b.length, 2);
  assert.ok(b[0][0] < 1.0 && b[0][1] > 2.0 && b[0][1] < 2.3);
  assert.ok(b[1][0] < 4.0 && b[1][1] > 4.9);
  const r = remapear(ws, b);
  assert.equal(r.length, 5);
  assert.ok(r[0].s >= 0 && r[0].s < 0.2, "começa quase no zero");
  assert.ok(r[3].s - r[2].e < 0.5, "o silêncio de 2 s sumiu");
  assert.deepEqual(blocosDeFala([], 0, 10), []);
});

test("cortes: respeita o trecho pedido (--de/--ate)", () => {
  const ws = [P("a", 1, 1.2), P("b", 5, 5.2), P("c", 9, 9.2)];
  const b = blocosDeFala(ws, 4, 8);
  assert.equal(b.length, 1);
  assert.ok(b[0][0] >= 4 && b[0][1] <= 8);
});

test("narração: devolve os acentos do roteiro pra legenda", () => {
  const t = [P("Seu", 0, .2), P("orcamento", .2, .6), P("e", .6, .7), P("atencao", .7, 1)];
  const r = alinhar(t, "Seu orçamento é atenção");
  assert.deepEqual(r.map((x) => x.w), ["Seu", "orçamento", "é", "atenção"]);
});

test("transcrição: agrupa palavras em frases com tempo", () => {
  const f = frases([P("Isso", 0, .3), P("é", .3, .4), P("muito", .4, .7), P("bom.", .7, 1), P("Depois", 3, 3.4)]);
  assert.equal(f.length, 2);
  assert.equal(f[0].texto, "Isso é muito bom.");
  assert.equal(f[1].de, 3);
});

const base = { id: "t", tipo: "camera", dur: 30 };
test("plano: aponta erro claro antes de renderizar", () => {
  assert.deepEqual(validarPlano({ cenas: [] }, base), []);
  const ruim = validarPlano({
    gancho: {},
    cenas: [
      { tipo: "explosao", de: 1, ate: 2 },
      { tipo: "bolha", de: 2, ate: 2.5, modelo: "numero" },
      { tipo: "bolha", de: 5, ate: 9, modelo: "lista", itens: [] },
      { tipo: "bolha", de: 8, ate: 12, modelo: "frase" },
      { tipo: "selo", em: 10, texto: "OI" },
      { tipo: "tela", de: 40, ate: 45, modelo: "frase" },
    ],
    cta: { de: 29, palavra: "QUERO" },
  }, base);
  const txt = ruim.join("\n");
  for (const esperado of ["gancho precisa", "explosao", "menos de 1 segundo", "lista sem itens", "se sobrepõem", "selo", "fora do vídeo", "3,5 s"]) {
    assert.ok(txt.includes(esperado), `faltou avisar: ${esperado}\n${txt}`);
  }
  assert.ok(validarPlano({ cenas: [{ tipo: "bolha", de: 1, ate: 3, modelo: "frase" }] }, { ...base, tipo: "narrado" }).some((e) => e.includes("só existe em vídeo gravado")));
});

test("montagem: gera a composição com câmera, bolha, legenda e chamada", () => {
  const palavras = [P("Oi", 1, 1.2), P("Comenta", 20, 20.4), P("Cloud", 20.4, 20.8), P("agora.", 20.8, 21.2)];
  const plano = {
    gancho: { linha1: "UMA SKILL", linha2: "QUE *MONTA*", ate: 2.5 },
    correcoes: { Cloud: "Claude", agora: "" },
    destaques: ["claude"],
    cenas: [{ tipo: "bolha", de: 4, ate: 9, modelo: "numero", numero: "5%", titulo: "TOP" }, { tipo: "zoom", em: 12 }, { tipo: "selo", em: 14, texto: "ERRO" }],
    cta: { de: 24, palavra: "quero", presente: "GRÁTIS" },
  };
  const html = montarHtml(base, plano, palavras, { cor: "#0E9F6E" }, {});
  for (const trecho of ['data-composition-id="main"', 'data-duration="30"', "assets/main.mp4", "assets/voz.wav", 'id="b0"', 'id="hook"', "QUERO", "Claude", "window.__timelines", 'class="w chip"', "#0E9F6E", "assets/sfx/whoosh_oco_"]) {
    assert.ok(html.includes(trecho), `faltou ${trecho}`);
  }
  assert.ok(!html.includes(">Cloud<"), "a correção de palavra foi aplicada");
  assert.ok(!html.includes(">agora<"), "correção vazia apaga a palavra");
  assert.ok(html.includes('id="c'), "legenda continua durante a chamada final");
  const narrado = montarHtml({ ...base, tipo: "narrado" }, { cenas: [{ tipo: "tela", de: 1, ate: 5, modelo: "lista", itens: ["a", { texto: "b", em: 3 }] }] }, palavras, {}, {});
  assert.ok(!narrado.includes("assets/main.mp4"), "narrado não tem câmera");
  assert.ok(narrado.includes("li1"));
});

test("estilos: plano errado avisa em português (estilo, caixinha, dividida, dupla, logo)", () => {
  const txt = (p, b = base) => validarPlano(p, b).join("\n");
  assert.ok(txt({ estilo: "neon" }).includes("estilo “neon” não existe"));
  assert.ok(txt({ estilo: "caixinha" }).includes("escreva a pergunta"));
  assert.ok(txt({ estilo: "caixinha", caixinha: { pergunta: "Oi?" }, gancho: { linha1: "X" } }).includes("não use gancho"));
  assert.ok(txt({ estilo: "real" }, { ...base, tipo: "narrado" }).includes("pra vídeo gravado"));
  const d = txt({ cenas: [{ tipo: "dividida", de: 2, ate: 6, caixas: [{ x: 900, y: 10, w: 400, h: 20, em: 9 }] }] });
  for (const e of ['precisa de "arquivo"', "sai da imagem", "fora da cena", 'precisa de "w"']) assert.ok(d.includes(e), `faltou: ${e}\n${d}`);
  assert.ok(txt({ cenas: [{ tipo: "dupla", em: 3, grande: "uma frase comprida demais pra serifa" }] }).includes("tem que ser curta"));
  assert.ok(txt({ cenas: [{ tipo: "bolha", de: 2, ate: 6, modelo: "frase" }, { tipo: "dupla", em: 3, grande: "oi" }] }).includes("a dupla"));
  assert.ok(txt({ cenas: [{ tipo: "logo", em: 3, rede: "orkut" }] }).includes("não tem logo"));
  assert.ok(txt({ cenas: [{ tipo: "vidro", de: 1, ate: 3, modelo: "frase" }] }, { ...base, tipo: "narrado" }).includes("só existe em vídeo gravado"));
  assert.deepEqual(validarPlano({ estilo: "premium", cenas: [{ tipo: "vidro", de: 2, ate: 6, modelo: "frase", titulo: "A" }, { tipo: "titulo", de: 6, ate: 8, nome: "Kommo", rede: "kommo" }, { tipo: "dupla", em: 9, ate: 11, grande: "rápido" }, { tipo: "logo", em: 12, rede: "whatsapp" }] }, base), []);
});

test("estilos: premium, real e caixinha montam cada um com a sua cara", () => {
  const palavras = [P("Oi", 1, 1.2), P("gente", 1.2, 1.5), P("o", 9, 9.1), P("segredo", 9.1, 9.5), P("é", 9.5, 9.6), P("responder", 9.6, 10.2), P("rápido.", 10.2, 10.8), P("Comenta", 26, 26.4)];
  const prem = montarHtml(base, {
    estilo: "premium", gancho: { linha1: "seu cliente", linha2: "some?", ate: 2.5 },
    cenas: [{ tipo: "vidro", de: 3, ate: 7, modelo: "lista", itens: ["a", "b"] }, { tipo: "dupla", em: 9.1, ate: 11, pequena: "o segredo é", grande: "responder rápido" }, { tipo: "tela", de: 12, ate: 15, modelo: "numero", numero: "5" }, { tipo: "titulo", de: 16, ate: 18, nome: "Kommo", sub: "CRM" }],
    cta: { de: 25, palavra: "quero" },
  }, palavras, { cor: "#E8743B" }, {});
  for (const t of ['class="est-premium"', 'class="B V"', 'class="B A"', 'class="dp cima"', "responder rápido", "blur(18px) brightness(.34)", "InstrumentSerif-Italic.ttf", 'class="tt semicone"']) assert.ok(prem.includes(t), `premium sem ${t}`);
  assert.ok(!prem.includes(">segredo<"), "a legenda some enquanto a dupla diz a frase");
  assert.ok(!prem.includes(">gente<"), "no premium a legenda some durante o gancho");
  assert.ok(!/tl\.set\("#w\d+_\d+",\{color/.test(prem), "sem karaokê fora do clássico");

  const real = montarHtml(base, {
    estilo: "real",
    cenas: [{ tipo: "dividida", de: 0.5, ate: 2.5, arquivo: "print.png", caixas: [{ em: 1.2, x: 80, y: 300, w: 420, h: 120, rotulo: "AGENDA" }] }, { tipo: "dupla", em: 9.1, grande: "rápido" }, { tipo: "logo", em: 12, rede: "whatsapp" }],
  }, palavras, {}, { 0: "assets/img0.png", 2: "assets/whatsapp-icon.svg" });
  for (const t of ['class="est-real"', 'class="dv"', "inset(700px 0px 0px 0px)", 'class="bx"', "AGENDA", 'class="cap seam"', 'class="dp peito"', 'id="icos"', "assets/whatsapp-icon.svg", 'id="camd"']) assert.ok(real.includes(t), `real sem ${t}`);

  const cx = montarHtml(base, { estilo: "caixinha", caixinha: { pergunta: "Integra com WhatsApp?" }, cenas: [{ tipo: "selo", em: 12, texto: "SIM" }], cta: { de: 25, palavra: "quero" } }, palavras, {}, {});
  for (const t of ['class="est-caixinha"', 'id="cxq"', "Integra com WhatsApp?", "Manda sua pergunta! Sobre qualquer coisa", 'class="selo meio"', 'tl.to("#cxq"']) assert.ok(cx.includes(t), `caixinha sem ${t}`);
});

test("som: 3 famílias, pico casado com o movimento, densidade e 1 sucesso por vídeo", async () => {
  const { desenhoDeSom } = await import("../ferramentas/video/som.mjs");
  const S = desenhoDeSom(30);
  S.som("mov", 5); // whoosh_oco_1 tem pico em 0,33 s
  for (let t = 6; t < 6.8; t += 0.1) S.som("ui", t); // 8 cliques colados: fica 1 (intervalo 0,9 s)
  S.som("sucesso", 20); S.som("sucesso", 25);
  S.virada(12); // riser termina em 12 e impacto grave em 12
  S.som("texto", 12.05); // pop no mesmo quadro de um som maior: sai
  const r = S.finalizar();
  const w = r.find(([f]) => f.startsWith("whoosh"));
  assert.ok(Math.abs(w[1] - (5 - 0.33)) < 0.001, "pico do whoosh cai no momento do movimento");
  assert.equal(r.filter(([f]) => f.startsWith("clique_ui")).length, 1);
  assert.equal(r.filter(([f]) => f === "sucesso.wav").length, 1);
  const riser = r.find(([f]) => f.startsWith("riser"));
  assert.ok(Math.abs(riser[1] - (12 - 2.0)) < 0.001, "riser termina na virada");
  assert.ok(r.some(([f, t]) => f.startsWith("impacto_grave") && Math.abs(t - 12) < 0.001));
  assert.ok(!r.some(([f]) => f.startsWith("pop")), "pop colado num som maior sai");
  const muitos = desenhoDeSom(10);
  for (let t = 0; t < 10; t += 0.05) muitos.som("impacto", t);
  assert.ok(muitos.finalizar().length <= 8, "no máximo ~0,8 som por segundo");
  const fs = await import("node:fs");
  for (const [f] of r) assert.ok(fs.existsSync(new URL(`../ferramentas/video/sfx/${f}`, import.meta.url)), `arquivo ${f} existe`);
});

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { Readable } from "node:stream";
import os from "node:os";
import path from "node:path";
import {
  Cloacker,
  CUSTOS,
  CUSTO_AUDIO,
  validarOpcoes,
  parametrosImagem,
  filtroAudio,
  filtroVisual,
  filtroTexto,
  quebrarTexto,
  custoDe,
  sondaPeloFFmpeg,
} from "../lib/cloacker.mjs";
import { disposicaoDownload } from "../lib/util.mjs";
const erroDe = (fn) => {
  try { fn(); } catch (e) { return e; }
  throw new Error("deveria ter dado erro");
};

// ---------- validação ----------

test("cloacker: tipo inválido é recusado antes de qualquer cobrança", () => {
  const e = erroDe(() => validarOpcoes("banner", {}));
  assert.equal(e.status, 400);
  assert.equal(e.codigo, "OPCAO_INVALIDA");
});

test("cloacker: força da imagem fora de 1..10 é recusada", () => {
  assert.equal(erroDe(() => validarOpcoes("imagem", { strength: 0 })).status, 400);
  assert.equal(erroDe(() => validarOpcoes("imagem", { strength: 11 })).status, 400);
  assert.equal(validarOpcoes("imagem", { strength: 7 }).strength, 7);
});

test("cloacker: opções fora da faixa são presas no limite em vez de estourar o FFmpeg", () => {
  const v = validarOpcoes("visual", {
    rgbShift: 99, jitter: -3, fps: 999, decoyOpacity: 3,
    introDuration: 40, tailDuration: -2, extendMinutes: 90, velocidade: 500,
  });
  assert.equal(v.rgbShift, 12);
  assert.equal(v.jitter, 0);
  assert.equal(v.fps, 60);
  assert.equal(v.decoyOpacity, 0.8);
  assert.equal(v.introDuration, 10);
  assert.equal(v.tailDuration, 0);
  assert.equal(v.extendMinutes, 15);
  assert.equal(v.velocidade, 10);
});

test("cloacker: zoom acima de 1,25 é recusado (não é cortado em silêncio)", () => {
  assert.equal(erroDe(() => validarOpcoes("visual", { zoom: 4 })).status, 400);
  assert.equal(validarOpcoes("visual", { zoom: 1.25 }).zoom, 1.25);
});

test("cloacker: fps 0 mantém o do arquivo e o preset só vale quando o zoom não vem explícito", () => {
  assert.equal(validarOpcoes("visual", {}).fps, 0);
  assert.equal(validarOpcoes("visual", { fps: "" }).fps, 0);
  assert.equal(validarOpcoes("visual", { preset: "super" }).zoom, 1.085);
  assert.equal(validarOpcoes("visual", { preset: "super", zoom: 1.01 }).zoom, 1.01);
});

test("cloacker: manter enquadramento zera o zoom pedido", () => {
  const v = validarOpcoes("visual", { zoom: 1.2, keepFraming: true });
  assert.equal(v.zoom, 1);
  assert.equal(v.keepFraming, true);
});

test("cloacker: modo e plataforma desconhecidos caem no padrão, sem 'hybrid' fantasma", () => {
  const v = validarOpcoes("audio", { modo: "hybrid2", plataforma: "orkut" });
  assert.equal(v.modo, "whitescript");
  assert.equal(v.plataforma, "tiktok");
  assert.equal(v.camuflarAudio, true);
});

test("cloacker: categoria desconhecida vira custom e o texto é limitado", () => {
  const v = validarOpcoes("imagem", { strength: 5, categoria: "naoexiste", texto: "x".repeat(5000) });
  assert.equal(v.categoria, "custom");
  assert.equal(v.texto.length, 1200);
});

// ---------- custos ----------

test("cloacker: custo por tipo e o áudio extra do visual", () => {
  assert.equal(custoDe("imagem"), 0.5);
  assert.equal(custoDe("audio"), 1);
  assert.equal(custoDe("video"), 1);
  assert.equal(custoDe("visual"), 2);
  assert.equal(custoDe("visual", { audioCloak: true }), 2 + CUSTO_AUDIO);
  assert.equal(custoDe("visual", { audioCloak: false }), 2);
  assert.equal(custoDe("nada"), 0);
  assert.deepEqual(Object.keys(CUSTOS).sort(), ["audio", "imagem", "video", "visual"]);
});

// ---------- imagem ----------

test("cloacker: mesma semente devolve os mesmos parâmetros de imagem", () => {
  const a = parametrosImagem("job-fixo", 6);
  const b = parametrosImagem("job-fixo", 6);
  assert.deepEqual(a, b);
  assert.notDeepEqual(parametrosImagem("outro-job", 6), a);
});

test("cloacker: força maior nunca enfraquece o efeito", () => {
  const forcas = [1, 3, 5, 7, 10].map((f) => parametrosImagem("semente", f));
  for (let i = 1; i < forcas.length; i++) {
    assert.ok(forcas[i].zoom >= forcas[i - 1].zoom, "zoom monotônico");
    assert.ok(forcas[i].alpha >= forcas[i - 1].alpha, "alpha monotônico");
    assert.ok(Math.abs(forcas[i].bdx) >= Math.abs(forcas[i - 1].bdx), "deslocamento monotônico");
    assert.ok(forcas[i].qualidade >= forcas[i - 1].qualidade);
  }
  assert.ok(forcas[0].zoom >= 1 && forcas.at(-1).zoom <= 1.12);
  assert.equal(forcas.at(-1).qualidade, 4);
});

// ---------- filtros ----------

test("cloacker: filtro de áudio monta antifase com canais opostos e limitador", () => {
  const f = filtroAudio({ x: "[0:a]", w: "[1:a]", alpha: 0.97, rev: -0.955, ganhoDb: -12.4, duracao: 30 });
  assert.match(f, /pan=mono\|c0=0\.97\*c0/);
  assert.match(f, /pan=mono\|c0=-0\.955\*c0/);
  assert.match(f, /volume=-12\.4dB/);
  assert.match(f, /atrim=duration=30/);
  assert.match(f, /join=inputs=2:channel_layout=stereo/);
  assert.match(f, /alimiter=limit=0\.97/);
  assert.ok(!f.includes("hybrid"));
});

test("cloacker: filtro de áudio sem duração não corta a voz", () => {
  assert.ok(!/atrim/.test(filtroAudio({ x: "[0:a]", w: "[1:a]" })));
});

test("cloacker: filtro visual aplica zoom, cores, ruído e espelho conforme as opções", () => {
  const comTudo = filtroVisual({ zoom: 1.1, rgbShift: 4, jitter: 6, randomize: true, hflip: true, seed: "s1" }, { largura: 1080, altura: 1920 });
  assert.match(comTudo, /^scale=trunc\(iw\*1\.1\/2\)\*2/);
  assert.match(comTudo, /crop=trunc\(iw\/1\.1\/2\)\*2/);
  assert.match(comTudo, /rgbashift=rh=-4:bh=4/);
  assert.match(comTudo, /noise=alls=6:allf=t\+u/);
  assert.match(comTudo, /hflip/);
  assert.match(comTudo, /format=yuv420p$/);

  const parado = filtroVisual({ zoom: 1, rgbShift: 0, jitter: 0, hflip: false, keepFraming: true }, { largura: 720, altura: 1280 });
  assert.equal(parado, "setsar=1,format=yuv420p");
});

test("cloacker: a semente do ruído é estável por job", () => {
  const a = filtroVisual({ jitter: 3, seed: "abc" }, { largura: 10, altura: 10 });
  const b = filtroVisual({ jitter: 3, seed: "abc" }, { largura: 10, altura: 10 });
  const c = filtroVisual({ jitter: 3, seed: "xyz" }, { largura: 10, altura: 10 });
  assert.equal(a, b);
  assert.notEqual(a, c);
});

// ---------- texto ----------

test("cloacker: texto é quebrado em no máximo 4 linhas curtas", () => {
  const frase = "Planejamento financeiro é o primeiro passo para realizar seus objetivos pessoais e familiares com calma";
  const t = quebrarTexto(frase, 30);
  const linhas = t.split("\n");
  assert.ok(linhas.length <= 4);
  for (const l of linhas) assert.ok(l.length <= 31, l);
  assert.equal(quebrarTexto("   "), "");
});

test("cloacker: texto vazio não gera drawtext", () => {
  assert.equal(filtroTexto({ texto: "", alpha: 0.2, largura: 1080 }), "");
  const f = filtroTexto({ texto: "conteudo protegido", alpha: 0.156, largura: 1080 });
  assert.match(f, /drawtext=/);
  assert.match(f, /textfile=texto\.txt/);
  assert.match(f, /fontcolor=0xEDEDED@0\.156/);
  assert.equal(f.split("drawtext=").length - 1, 8, "2 colunas x 4 linhas");
});

// ---------- estado e dono do job ----------

test("cloacker: sem ffprobe, a sonda sai do próprio FFmpeg", () => {
  const saida = `Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'entrada.mp4':
  Duration: 00:00:06.02, start: 0.000000, bitrate: 723 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p, 360x640, 723 kb/s, 25 fps, 25 tbr, 12800 tbn (default)
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, stereo, fltp, 194 kb/s (default)`;
  const info = sondaPeloFFmpeg(saida);
  assert.ok(Math.abs(info.format.duration - 6.02) < 0.01);
  const v = info.streams.find((s) => s.codec_type === "video");
  const a = info.streams.find((s) => s.codec_type === "audio");
  assert.equal(v.codec_name, "h264");
  assert.equal(v.width, 360);
  assert.equal(v.height, 640);
  assert.equal(a.codec_name, "aac");
  assert.equal(sondaPeloFFmpeg("").streams.length, 0);
});

test("cloacker: cabeçalho de download preserva acento e espaço", () => {
  const cab = disposicaoDownload("vídeo da praia 2.mp4");
  assert.match(cab, /^attachment; filename="video da praia 2\.mp4"; filename\*=UTF-8''/);
  assert.equal(decodeURIComponent(cab.split("filename*=UTF-8''")[1]), "vídeo da praia 2.mp4");
  assert.equal(disposicaoDownload('a"b\nc.mp4').includes("\n"), false);
  assert.match(disposicaoDownload(""), /filename="arquivo"/);
});

test("cloacker: saldo inicial, créditos e job de outro usuário não vaza", async (t) => {
  const base = await mkdtemp(path.join(os.tmpdir(), "cloacker-teste-"));
  t.after(() => rm(base, { recursive: true, force: true }));
  const clk = new Cloacker(base);

  const painel = await clk.painel("dono-a");
  assert.equal(painel.saldo, 300);
  assert.equal(painel.limiteMb > 0, true);
  assert.deepEqual(painel.jobs, []);

  await clk.adicionarCreditos("dono-a", 12.5);
  assert.equal((await clk.painel("dono-a")).saldo, 312.5);
  await assert.rejects(() => clk.adicionarCreditos("dono-a", 0), /inválido/);
  await assert.rejects(() => clk.adicionarCreditos("dono-a", -5), /inválido/);

  // job inexistente ou de outra conta responde 404 nas três rotas de leitura
  await assert.rejects(() => clk.status("dono-b", "00000000-0000-0000-0000-000000000000"), (e) => e.status === 404);
  await assert.rejects(() => clk.arquivoSaida("dono-a", "00000000-0000-0000-0000-000000000000"), (e) => e.status === 404);
  await assert.rejects(() => clk.excluir("dono-a", "00000000-0000-0000-0000-000000000000"), (e) => e.status === 404);

  // saldo de um não aparece no painel do outro
  assert.equal((await clk.painel("dono-b")).saldo, 300);
});

test("cloacker: extensão e id de asset inválidos são recusados antes de cobrar", async (t) => {
  const base = await mkdtemp(path.join(os.tmpdir(), "cloacker-teste-"));
  t.after(() => rm(base, { recursive: true, force: true }));
  const clk = new Cloacker(base);

  const req = { on() {}, pipe() {}, resume() {} };
  await assert.rejects(() => clk.criarArquivo("dono", req, { nome: "script.exe" }), (e) => e.status === 400 && e.codigo === "FORMATO");
  await assert.rejects(() => clk.criarJob("dono", { kind: "imagem", arquivo: "../../etc/passwd", opcoes: { strength: 5 } }), (e) => e.status === 400);
  assert.equal((await clk.painel("dono")).saldo, 300, "nada foi cobrado");

  await writeFile(path.join(base, "marca.txt"), "x");
});

test("cloacker: o arquivo final mantém o nome que a pessoa enviou", async (t) => {
  const base = await mkdtemp(path.join(os.tmpdir(), "cloacker-teste-"));
  t.after(async () => {
    // o job disparado pelo teste usa a pasta como cwd; espera o processo soltar.
    for (let i = 0; i < 30; i++) {
      try { await rm(base, { recursive: true, force: true }); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
  });
  const clk = new Cloacker(base);

  const asset = await clk.criarArquivo("dono", Readable.from([Buffer.from("conteudo")]), { nome: "minha foto.jpg" });
  assert.match(asset.nome, /^minha[ _]foto\.jpg$/);
  const job = await clk.criarJob("dono", { kind: "imagem", arquivo: asset.id, opcoes: { strength: 5 } });
  assert.equal(job.nome, asset.nome);
  assert.equal(job.nome.includes(asset.id), false, "o id não vaza para o nome do download");
});

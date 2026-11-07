// Pasta "postar": conteúdo pronto vira post sozinho.
import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEMO = path.join(RAIZ, "demo");

test("postar: arquivo solto, carrossel por subpasta, legenda, capa e espera a cópia terminar", async () => {
  const { importarPostar } = await import("../lib/postar.mjs");
  const { Itens } = await import("../lib/itens.mjs");
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "estudio-postar-"));
  const P = { base, dados: path.join(base, "dados"), conteudo: path.join(base, "conteudo") };
  await fs.mkdir(P.conteudo, { recursive: true });
  const pasta = path.join(base, "postar");
  await fs.mkdir(path.join(pasta, "Carrossel 3 erros"), { recursive: true });
  await fs.copyFile(path.join(DEMO, "exemplo-reels-5-minutos", "video.mp4"), path.join(pasta, "Responda em 5 minutos.mp4"));
  await fs.copyFile(path.join(DEMO, "exemplo-carrossel-3-erros", "02.png"), path.join(pasta, "Carrossel 3 erros", "2.png"));
  await fs.copyFile(path.join(DEMO, "exemplo-carrossel-3-erros", "01.png"), path.join(pasta, "Carrossel 3 erros", "1.png"));
  await fs.writeFile(path.join(pasta, "Carrossel 3 erros", "legenda.txt"), "Legenda do carrossel ✓ ção");
  await fs.writeFile(path.join(pasta, "anotacao.docx"), "não é mídia");

  // 1ª olhada só mede (pode estar copiando); 2ª importa
  assert.deepEqual(await importarPostar(P), []);
  const criados = await importarPostar(P);
  assert.equal(criados.length, 2);
  const itens = new Itens(P.conteudo);
  const lista = await itens.listar();
  const car = lista.find((i) => i.titulo === "Carrossel 3 erros");
  const reel = lista.find((i) => i.titulo === "Responda em 5 minutos");
  assert.equal(car.tipo, "carrossel");
  assert.deepEqual(car.midias.map((m) => m.arquivo), ["01.png", "02.png"], "ordem pelo nome");
  assert.equal(car.legenda.instagram, "Legenda do carrossel ✓ ção");
  assert.equal(reel.tipo, "reels");
  assert.equal(reel.origem, "pasta");
  // originais saem da pasta; o que não é mídia fica
  const sobrou = (await fs.readdir(pasta)).sort();
  assert.deepEqual(sobrou, ["anotacao.docx", "enviados"]);
  assert.deepEqual(await importarPostar(P), [], "não importa duas vezes");

  // arquivo ainda crescendo não entra
  const crescendo = path.join(pasta, "grande.mp4");
  await fs.writeFile(crescendo, Buffer.alloc(1000));
  await importarPostar(P);
  await fs.appendFile(crescendo, Buffer.alloc(1000));
  assert.deepEqual(await importarPostar(P), [], "tamanho mudou: espera");
  await fs.rm(base, { recursive: true, force: true });
});

test("conferência: legenda pede comentário com o direct desligado avisa; data de hoje no relógio local", async () => {
  const { conferir } = await import("../public/js/conferencia.mjs");
  const base = { redes: { instagram: true, tiktok: false }, midias: [{ arquivo: "01.png", tipo: "image", w: 1080, h: 1350, bytes: 1 }] };
  const sem = conferir({ ...base, legenda: { instagram: "Dica boa.\n\nComenta QUERO que eu te mando." }, automacao: { ativa: false } });
  assert.ok(sem.some((c) => c.nivel === "aviso" && /QUERO/.test(c.texto) && /desligada/.test(c.texto)));
  const com = conferir({ ...base, legenda: { instagram: "Comenta QUERO" }, automacao: { ativa: true, palavra: "QUERO", mensagem: "oi" } });
  assert.ok(!com.some((c) => /desligada/.test(c.texto)));
  const { hojeLocal } = await import("../lib/util.mjs");
  assert.equal(hojeLocal(new Date(2026, 9, 12, 23, 30)), "2026-10-12", "23h30 continua sendo hoje");
});

test("montar: correção numa ocorrência só (palavra@segundo)", async () => {
  const { montarHtml } = await import("../ferramentas/video/montar.mjs");
  const palavras = [{ w: "o", s: 1, e: 1.2 }, { w: "com", s: 1.3, e: 1.5 }, { w: "CRM", s: 1.6, e: 1.9 }, { w: "com", s: 5, e: 5.2 }, { w: "você.", s: 5.3, e: 5.6 }];
  const html = montarHtml({ dur: 8, tipo: "narrado" }, { correcoes: { "com@1.3": "Kommo," } }, palavras, {}, {});
  assert.ok(html.includes(">Kommo<"), "trocou a primeira");
  assert.ok(html.includes(">com<"), "manteve a segunda");
});

import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { zipArquivos } from "../lib/zip.mjs";
import { lerZip } from "../public/js/zip-leitor.mjs";
import { abrirFunilZip, converterFunil, midiasDoFunil, mimeDe } from "../public/js/telegram-clonar.mjs";
import { normalizarConfig } from "../lib/telegram-motor.mjs";
import { uploadMidiaFluxo } from "../lib/telegram-midia-upload.mjs";

const FOTO = "data:image/jpeg;base64," + "QUJD".repeat(30);
const PIX = "000201" + "26580014br.gov.bcb.pix0136abcdef".padEnd(60, "x");
const meta = {
  formato: "estudio-funil-telegram", versao: 2, bot: { nome: "ACESS - DANY", usuario: "danymartimns_bot", foto: "foto-bot.jpg" }, respostaImediata: false, latenciaMedianaSeg: 6,
  passos: [
    { ordem: 1, tipo: "voce", texto: "/start", pausaSegundos: 0 },
    { ordem: 2, tipo: "bot", pausaSegundos: 6, aposAcaoDoUsuario: true, texto: "Oi, amor! Que bom te ver por aqui", tipoMidia: "foto", arquivos: ["midias/002-foto.jpg"] },
    { ordem: 3, tipo: "bot", pausaSegundos: 3, texto: "Quer ver uma prévia?" },
    { ordem: 4, tipo: "bot", pausaSegundos: 1, texto: "Escolha seu acesso:", botoes: [{ texto: "Mensal R$ 29,90", url: "" }, { texto: "Anual R$ 99,90", url: "" }] },
    { ordem: 5, tipo: "clique", botao: "Mensal R$ 29,90", pausaSegundos: 12 },
    { ordem: 6, tipo: "bot", pausaSegundos: 2, texto: "Quer adicionar o Pack Extra por R$ 9,90?", botoes: [{ texto: "Sim", url: "" }, { texto: "Não", url: "" }] },
    { ordem: 7, tipo: "bot", pausaSegundos: 2, texto: "Pague agora, seu acesso é liberado na hora. Pix copia e cola:\n" + PIX },
    { ordem: 8, tipo: "bot", pausaSegundos: 40, texto: "Pagamento confirmado! Seu acesso liberado: https://t.me/+abc123", tipoMidia: "video", arquivos: ["midias/008-video.mp4"] },
    { ordem: 9, tipo: "bot", pausaSegundos: 4, texto: "Oferta única: o Pacote VIP por R$ 19,90?", botoes: [{ texto: "Quero o Pacote VIP", url: "" }, { texto: "Agora não", url: "" }] },
  ],
};

test("lê um ZIP gerado pelo kit (sem compressão) e também um ZIP com deflate", async () => {
  const zip = zipArquivos([["a.txt", Buffer.from("olá mundo")], ["pasta/b.txt", Buffer.from("x".repeat(500))]]);
  const itens = await lerZip(zip); assert.equal(Buffer.from(await itens.get("a.txt").ler()).toString(), "olá mundo"); assert.equal((await itens.get("pasta/b.txt").ler()).length, 500);
  // ZIP com deflate montado à mão (método 8)
  const nome = Buffer.from("d.txt"), dados = Buffer.from("deflate ".repeat(50)), comp = deflateRawSync(dados);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(dados.length, 22); lh.writeUInt16LE(nome.length, 26);
  const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(dados.length, 24); ch.writeUInt16LE(nome.length, 28); ch.writeUInt32LE(0, 42);
  const corpo = Buffer.concat([lh, nome, comp]), cd = Buffer.concat([ch, nome]), fim = Buffer.alloc(22); fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(1, 8); fim.writeUInt16LE(1, 10); fim.writeUInt32LE(cd.length, 12); fim.writeUInt32LE(corpo.length, 16);
  const d = await lerZip(Buffer.concat([corpo, cd, fim])); assert.equal(Buffer.from(await d.get("d.txt").ler()).toString(), dados.toString());
  await assert.rejects(lerZip(Buffer.from("isto não é zip")), /ZIP válido/);
});

test("ZIP que não é de funil é recusado com mensagem clara", async () => {
  await assert.rejects(abrirFunilZip(zipArquivos([["x.txt", Buffer.from("oi")]])), /funil\.json/);
  await assert.rejects(abrirFunilZip(zipArquivos([["funil.json", Buffer.from(JSON.stringify({ formato: "outro", passos: [] }))]])), /não é de um funil/);
  const ok = await abrirFunilZip(zipArquivos([["funil.json", Buffer.from(JSON.stringify(meta))], ["foto-bot.jpg", Buffer.from("FOTO")]]));
  assert.equal(ok.meta.bot.usuario, "danymartimns_bot"); assert.deepEqual(midiasDoFunil(meta).map((m) => m.arquivo), ["midias/002-foto.jpg", "midias/008-video.mp4"]);
  assert.equal(mimeDe("a/b.MP4"), "video/mp4"); assert.equal(mimeDe("x.exe"), "");
});

test("converte o funil gravado: pausas, mídias, planos, Pix, entrega, upsell e a identidade do bot", () => {
  const urls = new Map([["midias/002-foto.jpg", "https://cdn.exemplo.com/foto.jpg"], ["midias/008-video.mp4", "https://cdn.exemplo.com/video.mp4"]]);
  const r = converterFunil(meta, { urls, foto: FOTO }), c = r.config;
  // pausas: espera do atraso do bot (6 s), depois a mensagem; 3 s entre as mensagens seguintes
  assert.deepEqual(c.boasVindas.slice(0, 3).map((p) => p.tipo === "espera" ? "espera:" + p.segundos : p.tipo), ["espera:6", "midia", "espera:3"]);
  assert.equal(c.boasVindas[1].midia.url, "https://cdn.exemplo.com/foto.jpg");
  // cobrança: planos com preço e Pix
  assert.deepEqual(c.oferta.planos.map((p) => p.centavos).sort((a, b) => a - b), [2990, 9990]); assert.match(c.oferta.textoPix, /Pague agora/);
  assert.equal(c.oferta.bump.ativo, true); assert.equal(c.oferta.bump.centavos, 990);
  // entrega e upsell descobertos sozinhos, sem marcadores
  assert.match(c.oferta.aoPagar, /acesso liberado/i); assert.equal(c.upsell.ativo, true); assert.equal(c.upsell.centavos, 1990);
  assert.deepEqual(c.identidade, { nome: "ACESS - DANY", usuario: "danymartimns_bot", foto: FOTO, respostaImediata: false });
  assert.ok(r.avisos.some((a) => /demora para responder/.test(a))); assert.equal(r.nome, "ACESS - DANY");
  assert.equal(r.resumo.midiasSemArquivo, 0);
  // o servidor guarda tudo isso (nada some na normalização)
  const n = normalizarConfig(c);
  assert.equal(n.identidade.usuario, "danymartimns_bot"); assert.equal(n.identidade.foto, FOTO); assert.equal(n.boasVindas[1].midia.url, "https://cdn.exemplo.com/foto.jpg"); assert.equal(n.oferta.planos.length, 2);
  assert.equal(normalizarConfig({ ...c, identidade: { nome: "x", foto: "javascript:alert(1)" } }).identidade.foto, "");
});

test("bot que responde na hora não gera espera inicial e mídias sem upload viram aviso", () => {
  const rapido = { ...meta, respostaImediata: true, passos: meta.passos.map((p) => (p.ordem === 2 ? { ...p, pausaSegundos: 0.8 } : p)) };
  const r = converterFunil(rapido, {});
  assert.equal(r.config.boasVindas[0].tipo, "midia"); assert.equal(r.config.identidade.respostaImediata, true); assert.equal(r.config.identidade.foto, "");
  assert.equal(r.resumo.midiasSemArquivo, 2); assert.ok(r.avisos.some((a) => /sem o arquivo/.test(a)));
});

test("passos além de 15 em Boas-vindas passam para Prévias e o excedente é avisado", () => {
  const muitos = { ...meta, passos: [{ ordem: 1, tipo: "voce", texto: "/start", pausaSegundos: 0 }, ...Array.from({ length: 24 }, (_, i) => ({ ordem: i + 2, tipo: "bot", pausaSegundos: 3, texto: "Mensagem " + i }))] };
  const r = converterFunil(muitos, {});
  assert.equal(r.config.boasVindas.length, 15); assert.equal(r.config.previas.length > 0, true); assert.ok(r.avisos.some((a) => /15 passos/.test(a)));
});

test("upload de mídia do fluxo: só tipos aceitos, até 50 MB, e só na nuvem", async () => {
  await assert.rejects(uploadMidiaFluxo({ cloud: true, db: {} }, "u", { tipo: "application/x-msdownload", bytes: 10 }), (e) => e.status === 400);
  await assert.rejects(uploadMidiaFluxo({ cloud: true, db: {} }, "u", { tipo: "video/mp4", bytes: 60 * 1024 * 1024 }), (e) => e.status === 400);
  await assert.rejects(uploadMidiaFluxo({ cloud: false }, "u", { tipo: "video/mp4", bytes: 1000 }), (e) => e.status === 501);
  const db = { storage: { getBucket: async () => ({ error: null }), from: () => ({ createSignedUploadUrl: async (n) => ({ data: { signedUrl: "https://s.exemplo/up?" + n }, error: null }), getPublicUrl: (n) => ({ data: { publicUrl: "https://s.exemplo/pub/" + n } }) }) } };
  const r = await uploadMidiaFluxo({ cloud: true, db }, "dono", { tipo: "audio/ogg", bytes: 5000 });
  assert.match(r.uploadUrl, /^https:\/\/s\.exemplo\/up\?dono\/.+\.ogg$/); assert.match(r.publicUrl, /^https:\/\/s\.exemplo\/pub\/dono\/.+\.ogg$/);
});

test("identidade guarda a foto original (link https) ao lado da miniatura e descarta links inseguros", () => {
  const r = converterFunil(meta, { foto: FOTO, fotoUrl: "https://cdn.exemplo.com/foto-original.jpg" });
  assert.equal(r.config.identidade.fotoUrl, "https://cdn.exemplo.com/foto-original.jpg");
  const n = normalizarConfig(r.config); assert.equal(n.identidade.fotoUrl, "https://cdn.exemplo.com/foto-original.jpg"); assert.equal(n.identidade.foto, FOTO);
  assert.equal(normalizarConfig({ ...r.config, identidade: { nome: "x", fotoUrl: "http://inseguro/f.jpg" } }).identidade.fotoUrl, undefined);
});

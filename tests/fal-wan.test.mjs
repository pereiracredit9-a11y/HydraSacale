import test from "node:test";
import assert from "node:assert/strict";
import { montarPedidoWan, rodarWan, prepararUpload } from "../lib/fal-wan.mjs";
import { FalStudio } from "../lib/fal-studio.mjs";

const URL1 = "https://v3b.fal.media/files/b/x/video.mp4";
const CHAVE = "chave-de-teste-123456789";
const studio = (resposta, chamadas = []) => new FalStudio({ env: { FAL_KEY: CHAVE }, fetcher: async (url, op) => { chamadas.push({ url, op }); return new Response(JSON.stringify(resposta.corpo), { status: resposta.status || 200 }); } });

test("Wan: referência com vídeo monta o endpoint e todos os ajustes", () => {
  const { modelo, input } = montarPedidoWan({ modo: "referencia", prompt: "a pessoa da Image 1 no Video 1", videos: [URL1], imagens: [URL1], audios: [], resolucao: "720p", proporcao: "9:16", duracao: "8", audio: false, expandir: false, pensar: true, seed: "42" });
  assert.equal(modelo, "alibaba/wan-3.0/reference-to-video");
  assert.deepEqual(input, { resolution: "720p", aspect_ratio: "9:16", duration: 8, audio: false, enable_prompt_expansion: false, enable_thinking: true, seed: 42, prompt: "a pessoa da Image 1 no Video 1", reference_image_urls: [URL1], reference_video_urls: [URL1] });
});
test("Wan: duração automática vai como null e o padrão é 720p com 5 s", () => {
  assert.equal(montarPedidoWan({ modo: "texto", prompt: "x", duracao: "auto" }).input.duration, null);
  const { input } = montarPedidoWan({ modo: "texto", prompt: "x" });
  assert.equal(input.resolution, "720p"); assert.equal(input.duration, 5); assert.equal("seed" in input, false);
});
test("Wan: foto para vídeo e Prime usam o primeiro e o último quadro", () => {
  assert.equal(montarPedidoWan({ modo: "imagem", inicio: URL1, fim: URL1 }).input.end_image_url, URL1);
  assert.equal(montarPedidoWan({ modo: "prime", inicio: URL1 }).modelo, "alibaba/wan-3.0-prime/image-to-video");
});
test("Wan: recusa pedidos inválidos antes de gastar", () => {
  for (const [p, re] of [
    [{ modo: "outro" }, /modelo/], [{ modo: "texto" }, /descrição/], [{ modo: "imagem" }, /primeira foto/], [{ modo: "referencia" }, /referência/],
    [{ modo: "referencia", videos: Array(6).fill(URL1) }, /até 5/], [{ modo: "referencia", imagens: Array(11).fill(URL1) }, /até 10/],
    [{ modo: "referencia", videos: ["data:video/mp4;base64,AA"] }, /https/], [{ modo: "texto", prompt: "x", duracao: "31" }, /2 a 30/], [{ modo: "texto", prompt: "x", seed: "-1" }, /Seed/],
  ]) assert.throws(() => montarPedidoWan(p), re, JSON.stringify(p).slice(0, 60));
});
test("Wan: envia para a fila do fal com a chave só no cabeçalho", async () => {
  const chamadas = [];
  const r = await rodarWan(studio({ corpo: { request_id: "r1", status_url: "https://queue.fal.run/alibaba/wan-3.0/requests/r1/status", response_url: "https://queue.fal.run/alibaba/wan-3.0/requests/r1" } }, chamadas), { modo: "texto", prompt: "x" });
  assert.equal(chamadas.length, 1);
  assert.equal(chamadas[0].url, "https://queue.fal.run/alibaba/wan-3.0/text-to-video");
  assert.equal(chamadas[0].op.headers.Authorization, "Key " + CHAVE);
  assert.equal(r.requestId, "r1"); assert.doesNotMatch(JSON.stringify(r), /chave-de-teste/);
});
test("Wan: saldo esgotado e envio sem resposta têm aviso claro e nunca reenviam", async () => {
  await assert.rejects(rodarWan(studio({ status: 403, corpo: { detail: "User is locked. Reason: Exhausted balance." } }), { modo: "texto", prompt: "x" }), /saldo/i);
  let n = 0; const mudo = new FalStudio({ env: { FAL_KEY: CHAVE }, fetcher: async () => { n++; throw Error("timeout"); } });
  await assert.rejects(rodarWan(mudo, { modo: "texto", prompt: "x" }), /painel do fal/); assert.equal(n, 1);
});
test("Wan: upload pede o endereço ao fal e devolve só os dois links", async () => {
  const chamadas = [];
  const r = await prepararUpload(studio({ corpo: { upload_url: "https://armazem.exemplo/put", file_url: URL1 } }, chamadas), { nome: "../meu vídeo.mp4", tipo: "video/mp4", tamanho: 1000 });
  assert.deepEqual(r, { uploadUrl: "https://armazem.exemplo/put", fileUrl: URL1 });
  assert.equal(chamadas[0].url, "https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3");
  const corpo = JSON.parse(chamadas[0].op.body);
  assert.equal(corpo.content_type, "video/mp4"); assert.doesNotMatch(corpo.file_name, /[\/ ]/);
  await assert.rejects(prepararUpload(studio({ corpo: {} }), { nome: "a.exe", tipo: "application/x-msdownload", tamanho: 1 }), /Formato/);
  await assert.rejects(prepararUpload(studio({ corpo: {} }), { nome: "a.mp4", tipo: "video/mp4", tamanho: 91 * 1024 ** 2 }), /90 MB/);
});

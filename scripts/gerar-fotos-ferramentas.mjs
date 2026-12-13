// Fotos de exemplo da biblioteca de Ferramentas.
// Gera uma imagem por prompt (a mesma frase que o cartão entrega para copiar) e grava em
// public/img/biblioteca/<id>.jpg. Roda só quando falta arquivo: nunca sobrescreve o que existe.
//
// Modelo: FLUX.1-schnell no Space público da Black Forest Labs (sem chave e sem carimbo).
// Se o Space recusar, cai no Pollinations. WebP do FLUX vira JPG pelo ffmpeg do sistema.
// Uso: node scripts/gerar-fotos-ferramentas.mjs [id ...]
import {mkdir, writeFile, access, unlink} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
import {PROMPTS} from '../public/js/ferramentas-dados.mjs';

const rodar = promisify(execFile);
const RAIZ = path.resolve(import.meta.dirname, '..', 'public', 'img', 'biblioteca');
const HF = 'https://black-forest-labs-flux-1-schnell.hf.space/gradio_api/call/infer';
const POLL = 'https://image.pollinations.ai/prompt/';
const LARGURA = 832;
const ALTURA = 1040;
const PASSOS = 4;
const PAUSA_MS = 1200;

const existe = async (p) => access(p).then(() => true, () => false);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// A frase final é o prompt do cartão + a trava de texto, para a foto não vir com letreiro.
function montarPrompt(texto) {
  const trava = 'no text, no watermark, no logo, photorealistic, high detail';
  return /no text/i.test(texto) ? texto : texto + ', ' + trava;
}

async function peloFlux(prompt) {
  const post = await fetch(HF, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({data: [prompt, 0, true, LARGURA, ALTURA, PASSOS]}),
    signal: AbortSignal.timeout(60000)
  });
  if (!post.ok) throw new Error('HF HTTP ' + post.status);
  const {event_id: evento} = await post.json();
  if (!evento) throw new Error('HF sem event_id');
  const res = await fetch(`${HF}/${evento}`, {headers: {accept: 'text/event-stream'}, signal: AbortSignal.timeout(180000)});
  const corpo = await res.text();
  const linha = corpo.split('\n').find((l) => l.startsWith('data: ') && l.includes('"url"'));
  if (!linha) throw new Error('HF sem imagem: ' + corpo.slice(0, 120));
  const url = JSON.parse(linha.slice(6))?.[0]?.url;
  if (!url) throw new Error('HF sem url');
  const img = await fetch(url, {signal: AbortSignal.timeout(90000)});
  if (!img.ok) throw new Error('HF arquivo HTTP ' + img.status);
  const buf = Buffer.from(await img.arrayBuffer());
  if (buf.length < 8000) throw new Error('imagem pequena demais: ' + buf.length);
  return buf;
}

async function peloPollinations(prompt) {
  const url = POLL + encodeURIComponent(prompt) + `?width=${LARGURA}&height=${ALTURA}&model=turbo&nologo=true&seed=4107&referrer=hydra`;
  const r = await fetch(url, {signal: AbortSignal.timeout(180000)});
  if (!r.ok) throw new Error('Pollinations HTTP ' + r.status);
  const tipo = r.headers.get('content-type') || '';
  if (!tipo.startsWith('image/')) throw new Error('resposta não é imagem: ' + tipo);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 8000) throw new Error('imagem pequena demais: ' + buf.length);
  return buf;
}

// FLUX entrega WebP; o ffmpeg converte para o JPG que o cartão usa.
async function salvar(buf, destino) {
  const temp = destino.replace(/\.jpg$/, '.' + (buf.subarray(8, 12).toString() === 'WEBP' ? 'webp' : 'jpg') + '.tmp');
  await writeFile(temp, buf);
  try {
    await rodar('ffmpeg', ['-y', '-loglevel', 'error', '-i', temp, '-q:v', '3', destino]);
  } finally {
    await unlink(temp).catch(() => {});
  }
  const {size} = await import('node:fs/promises').then((fs) => fs.stat(destino));
  if (size < 8000) throw new Error('JPG final pequeno demais: ' + size);
  return size;
}

async function gerar(prompt, destino, tentativa = 1) {
  const fontes = tentativa % 2 === 1 ? [peloFlux, peloPollinations] : [peloPollinations, peloFlux];
  let ultimo;
  for (const fonte of fontes) {
    try {
      return await salvar(await fonte(prompt), destino);
    } catch (e) {
      ultimo = e;
    }
  }
  if (tentativa >= 4) throw ultimo;
  await espera(6000 * tentativa);
  return gerar(prompt, destino, tentativa + 1);
}

await mkdir(RAIZ, {recursive: true});
const pedidos = new Set(process.argv.slice(2));
const lista = pedidos.size ? PROMPTS.filter((p) => pedidos.has(p.id)) : PROMPTS;
if (!lista.length) {
  console.error('Nenhum prompt bate com os ids passados.');
  process.exit(1);
}

let feitas = 0, puladas = 0, falhas = 0;
for (const p of lista) {
  const destino = path.join(RAIZ, p.id + '.jpg');
  if (await existe(destino)) { puladas++; console.log('· já existe', p.id); continue; }
  try {
    const bytes = await gerar(montarPrompt(p.texto), destino);
    feitas++;
    console.log('✓', p.id, Math.round(bytes / 1024) + ' KB');
  } catch (e) {
    falhas++;
    console.error('✗', p.id, e.message);
  }
  await espera(PAUSA_MS);
}
console.log(`\nfotos: ${feitas} geradas, ${puladas} já existiam, ${falhas} falharam`);
if (falhas) process.exitCode = 1;

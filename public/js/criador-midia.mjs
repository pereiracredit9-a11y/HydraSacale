// Mídias do Criador: o ZIP e as fotos escolhidas vivem no IndexedDB deste navegador
// (a receita no servidor só guarda contagens). Toda imagem sai daqui re-codificada
// em JPEG — o canvas descarta EXIF/GPS — e todo vídeo passa pela limpeza de átomos
// antes de virar capa. É o mesmo caminho para avatar, story e vídeo.
import { organizarPerfis } from './profile-archive.mjs?v=2';
import { prepararMetadadosVideo, APARELHO_CRIADOR } from './video-metadata-options.mjs';

const DB = 'estudio-criador-midia';
const ST = 'midias';
const CHAVE = 'atual';
const MAX_AVATARES = 20;
const MAX_STORIES = 20;
const MAX_POSTS = 9;

function abrir() {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

const memoria = new Map();
async function operacao(modo, fn) {
  if (typeof indexedDB === 'undefined') return fn({ get: (k) => memoria.get(k), put: (v, k) => memoria.set(k, v), delete: (k) => memoria.delete(k) });
  const db = await abrir();
  return new Promise((ok, erro) => {
    const tx = db.transaction(ST, modo);
    const loja = tx.objectStore(ST);
    const pedido = fn(loja);
    tx.oncomplete = () => { db.close(); ok(pedido?.result); };
    tx.onerror = tx.onabort = () => { db.close(); erro(tx.error); };
  });
}

export const PACOTE_VAZIO = { versao: 1, zip: '', perfis: [], avatares: [], stories: [], posts: [], videos: 0 };

export async function lerMidias() {
  try {
    const dado = await operacao('readonly', (l) => l.get(CHAVE));
    if (!dado || dado.versao !== 1) return structuredClone(PACOTE_VAZIO);
    return { ...structuredClone(PACOTE_VAZIO), ...dado };
  } catch {
    return structuredClone(PACOTE_VAZIO);
  }
}

export async function salvarMidias(pacote) {
  await operacao('readwrite', (l) => l.put({ ...pacote, versao: 1, atualizadoEm: Date.now() }, CHAVE));
  return pacote;
}

export async function apagarMidias() {
  try { await operacao('readwrite', (l) => l.delete(CHAVE)); } catch { /* nada a apagar */ }
}

const tipoFoto = (f) => /^image\/(jpeg|png|webp)$/i.test(f?.type || '') || /\.(jpe?g|png|webp)$/i.test(f?.name || '');
const tipoVideo = (f) => /^video\/(mp4|quicktime)$/i.test(f?.type || '') || /\.(mp4|mov)$/i.test(f?.name || '');

// Aparelho para as etiquetas EXIF da foto (mesmo dispositivo escolhido na receita).
const APARELHO_FOTO = {
  ios: ['Apple', 'iPhone 15 Pro', 'iOS 17.5.1'],
  macbook: ['Apple', 'MacBook Pro', 'macOS 14.5'],
  android: ['samsung', 'SM-S928B', 'Android 14'],
};

// APP1 Exif mínimo e válido (TIFF little-endian): marca, modelo, software e data.
// Sem isso o JPEG sai "sem câmera" — o que o Instagram estranha em conta nova.
export function exifApp1(dispositivo) {
  const [marca, modelo, software] = APARELHO_FOTO[dispositivo] || APARELHO_FOTO.android;
  const agora = new Date();
  const dois = (n) => String(n).padStart(2, '0');
  const data = `${agora.getFullYear()}:${dois(agora.getMonth() + 1)}:${dois(agora.getDate())} ${dois(agora.getHours())}:${dois(agora.getMinutes())}:${dois(agora.getSeconds())}`;
  const campos = [[0x010f, marca], [0x0110, modelo], [0x0131, software], [0x0132, data]];
  const codificar = (texto) => new TextEncoder().encode(`${texto}\0`);
  const valores = campos.map(([, texto]) => codificar(texto));
  const inicioDados = 8 + 2 + 12 * campos.length + 4;
  let cursor = inicioDados;
  const entradas = campos.map(([tag], i) => {
    const entrada = { tag, tamanho: valores[i].length, offset: cursor };
    cursor += valores[i].length + (valores[i].length % 2);
    return entrada;
  });
  const tiff = new Uint8Array(cursor);
  const dv = new DataView(tiff.buffer);
  tiff[0] = 0x49; tiff[1] = 0x49; // "II" = little-endian
  dv.setUint16(2, 42, true);
  dv.setUint32(4, 8, true);
  dv.setUint16(8, campos.length, true);
  let p = 10;
  for (const e of entradas) {
    dv.setUint16(p, e.tag, true);
    dv.setUint16(p + 2, 2, true); // ASCII
    dv.setUint32(p + 4, e.tamanho, true);
    dv.setUint32(p + 8, e.offset, true);
    p += 12;
  }
  dv.setUint32(p, 0, true);
  valores.forEach((bytes, i) => tiff.set(bytes, entradas[i].offset));  const cabecalho = new TextEncoder().encode('Exif\0\0');
  const payload = new Uint8Array(cabecalho.length + tiff.length);
  payload.set(cabecalho, 0);
  payload.set(tiff, cabecalho.length);
  const segmento = new Uint8Array(4 + payload.length);
  segmento[0] = 0xff; segmento[1] = 0xe1;
  new DataView(segmento.buffer).setUint16(2, payload.length + 2, false);
  segmento.set(payload, 4);
  return segmento;
}

function base64ParaBytes(dataUrl) {
  const binario = atob(String(dataUrl).split(',')[1] || '');
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

function bytesParaBase64(bytes) {
  let texto = '';
  for (let i = 0; i < bytes.length; i += 0x8000) texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(texto);
}

// Re-codifica em JPEG, injeta o APP1 de aparelho e devolve o data URL pronto.
function jpegFinal(tela, qualidade, dispositivo, comExif = true) {
  const cru = tela.toDataURL('image/jpeg', qualidade);
  if (!comExif) return cru;
  try {
    const bytes = base64ParaBytes(cru);
    const app1 = exifApp1(dispositivo);
    const saida = new Uint8Array(bytes.length + app1.length);
    saida.set(bytes.subarray(0, 2), 0); // SOI
    saida.set(app1, 2);
    saida.set(bytes.subarray(2), 2 + app1.length);
    return `data:image/jpeg;base64,${bytesParaBase64(saida)}`;
  } catch {
    return cru;
  }
}

// Capa quadrada (avatar), 9:16 (story) ou miniatura do feed com micro-crop de
// 93,5–97,2% e variação sutil de brilho/contraste: dois recortes da mesma foto não
// saem com o mesmo hash. "foco" é onde o recorte encosta na vertical: 0 = topo,
// 0.5 = centro. Avatar usa perto do topo para não cortar o rosto de foto em pé.
function recortar(bmp, largura, altura, qualidade = 0.9, dispositivo = 'android', foco = 0.5, comExif = true) {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const ctx = tela.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  const variacao = 0.935 + Math.random() * 0.037;
  const escala = (Math.max(largura / bmp.width, altura / bmp.height)) / variacao;
  const w = bmp.width * escala;
  const h = bmp.height * escala;
  const brilho = 1 + (Math.random() - 0.5) * 0.03;
  const contraste = 1 + (Math.random() - 0.5) * 0.03;
  ctx.filter = `brightness(${brilho.toFixed(3)}) contrast(${contraste.toFixed(3)})`;
  ctx.drawImage(bmp, (largura - w) / 2, (altura - h) * foco, w, h);
  ctx.filter = 'none';
  return jpegFinal(tela, qualidade, dispositivo, comExif);
}

async function capaDoVideo(blob) {
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise((resolve, reject) => {
      const v = document.createElement('video');
      v.muted = true;
      v.preload = 'auto';
      v.playsInline = true;
      const timer = setTimeout(() => fim(Error('Não consegui abrir este vídeo.')), 15000);
      let encerrado = false;
      const fim = (erro, dados) => {
        if (encerrado) return;
        encerrado = true;
        clearTimeout(timer);
        v.onloadedmetadata = v.onseeked = v.onerror = null;
        v.removeAttribute('src');
        v.load();
        erro ? reject(erro) : resolve(dados);
      };
      v.onloadedmetadata = () => { v.currentTime = Math.min(0.6, Math.max(0, (v.duration || 1) / 3)); };
      v.onseeked = () => {
        try {
          if (!v.videoWidth || !v.videoHeight) throw Error('Vídeo sem imagem válida.');
          fim(null, v);
        } catch (e) { fim(e); }
      };
      v.onerror = () => fim(Error('Não consegui abrir este vídeo.'));
      v.src = url;
    }).then((v) => {
      const tela = document.createElement('canvas');
      tela.width = v.videoWidth;
      tela.height = v.videoHeight;
      tela.getContext('2d').drawImage(v, 0, 0);
      return { bitmap: tela, largura: v.videoWidth, altura: v.videoHeight };
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Imagem ou vídeo → bitmap + dimensões reais. Vídeo é limpo antes do quadro.
async function abrirMidia(arquivo, dispositivo) {
  if (tipoVideo(arquivo)) {
    const limpo = await prepararMetadadosVideo(arquivo, { limpar: true, aparelho: APARELHO_CRIADOR[dispositivo] || 's24' });
    const capa = await capaDoVideo(limpo);
    return { ...capa, video: true };
  }
  if (!tipoFoto(arquivo)) throw Error('Use JPG, PNG, WEBP, MP4 ou MOV.');
  const bmp = await createImageBitmap(arquivo);
  if (!bmp.width || !bmp.height || bmp.width * bmp.height > 60000000) { bmp.close?.(); throw Error('Esta imagem é grande demais.'); }
  return { bitmap: bmp, largura: bmp.width, altura: bmp.height, video: false };
}

// Avatar: quadrado 400 px, com o mesmo micro-crop e EXIF do Story. O recorte
// encosta no topo (foco 0.15) porque foto de corpo inteiro tem o rosto na parte
// de cima — centralizado, o círculo do Instagram comia a cabeça.
function avatarDeBitmap(bitmap, dispositivo = 'android') {
  return recortar(bitmap, 400, 400, 0.9, dispositivo, 0.15);
}

// Miniatura quadrada do feed para a prévia do perfil (sem EXIF: é só visual).
function thumbDeBitmap(bitmap, dispositivo = 'android') {
  return recortar(bitmap, 320, 320, 0.82, dispositivo, 0.42, false);
}

export async function prepararAvatar(arquivo, dispositivo = 'android') {
  const { bitmap } = await abrirMidia(arquivo, dispositivo);
  try { return avatarDeBitmap(bitmap, dispositivo); } finally { bitmap.close?.(); }
}

// Story: 1080×1920 (capa de vídeo ou foto), re-codificado (sem metadados).
export async function prepararStory(arquivo, dispositivo = 'android') {
  const { bitmap } = await abrirMidia(arquivo, dispositivo);
  try { return recortar(bitmap, 1080, 1920, 0.88, dispositivo); } finally { bitmap.close?.(); }
}

// Nome de exibição quando o acervo não traz full_name: @carol_paiva.s vira
// "Carol Paiva S", em vez de sobrar o nome da receita anterior na tela.
function nomeDoUsuario(usuario) {
  const partes = String(usuario || '')
    .replace(/^@/, '')
    .split(/[._\-]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return partes.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ').slice(0, 80);
}

// ZIP do perfil: identidade + acervo. Toda foto do ZIP vira avatar E Story (foto em
// pé é o material natural do Story), os posts do feed viram miniatura da prévia e
// só o primeiro perfil define nome, bio e categoria.
export async function lerZipPerfil(files, dispositivo = 'android', progresso = () => {}) {
  const pacotes = await organizarPerfis(files);
  if (!pacotes.length) throw Error('Não encontrei nenhum perfil no ZIP.');
  const avatares = [];
  const stories = [];
  const posts = [];
  let videos = 0;
  const perfis = [];
  for (const [indice, pacote] of pacotes.entries()) {
    const p = pacote.perfil || {};
    const usuario = String(p.usuario || '').replace(/^@/, '').toLowerCase();
    perfis.push({
      usuario,
      nome: String(p.nome || nomeDoUsuario(usuario)).slice(0, 80),
      bio: String(p.bio || '').slice(0, 150),
      categoria: String(p.categoria || p.category || '').slice(0, 80),
    });
    if (indice > 0 && avatares.length >= MAX_AVATARES && stories.length >= MAX_STORIES) continue;
    const fontes = [];
    if (p.foto) fontes.push(p.foto);
    for (const post of pacote.posts || []) for (const nome of post.midias || []) if (!fontes.includes(nome)) fontes.push(nome);
    for (const nome of fontes) {
      if (avatares.length >= MAX_AVATARES && stories.length >= MAX_STORIES) break;
      let arquivo;
      try { arquivo = await pacote.abrir(nome); } catch { continue; }
      // Vídeo: limpa os átomos e usa o mesmo quadro para avatar e Story.
      if (tipoVideo(arquivo)) {
        videos += 1;
        progresso(`Preparando vídeo ${videos}…`);
        let bitmap;
        try { bitmap = (await abrirMidia(arquivo, dispositivo)).bitmap; } catch { continue; }
        try {
          if (avatares.length < MAX_AVATARES) avatares.push(avatarDeBitmap(bitmap, dispositivo));
          if (stories.length < MAX_STORIES) stories.push(recortar(bitmap, 1080, 1920, 0.88, dispositivo));
        } catch { /* segue */ } finally { bitmap.close?.(); }
        continue;
      }
      if (!tipoFoto(arquivo)) continue;
      let bmp;
      try { bmp = await createImageBitmap(arquivo); } catch { continue; }
      if (avatares.length < MAX_AVATARES) {
        progresso(`Preparando avatar ${avatares.length + 1}/${MAX_AVATARES}…`);
        try { avatares.push(avatarDeBitmap(bmp, dispositivo)); } catch { /* segue */ }
      }
      if (stories.length < MAX_STORIES) {
        progresso(`Preparando Story ${stories.length + 1}/${MAX_STORIES}…`);
        try { stories.push(recortar(bmp, 1080, 1920, 0.88, dispositivo)); } catch { /* segue */ }
      }
      bmp.close?.();
    }
  }
  // Miniaturas do feed: é o que a prévia do perfil mostra na grade de posts.
  const primeiro = pacotes[0];
  for (const post of primeiro.posts || []) {
    if (posts.length >= MAX_POSTS) break;
    if (post.tipo && post.tipo !== 'post') continue;
    const nome = (post.midias || []).find((n) => tipoFoto({ name: n }));
    if (!nome) continue;
    let arquivo;
    try { arquivo = await primeiro.abrir(nome); } catch { continue; }
    let bmp;
    try { bmp = await createImageBitmap(arquivo); } catch { continue; }
    try { posts.push(thumbDeBitmap(bmp, dispositivo)); } catch { /* segue */ } finally { bmp.close?.(); }
  }
  return {
    versao: 1,
    zip: String(files?.[0]?.name || 'arquivos').slice(0, 120),
    perfis,
    avatares,
    stories,
    posts,
    videos,
  };
}

export const LIMITES_MIDIA = { MAX_AVATARES, MAX_STORIES, MAX_POSTS };

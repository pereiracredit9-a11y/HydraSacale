import {ehMidiaPagamento} from './telegram-pagamento-capturado.mjs';
// Clonar fluxo Telegram: lê o ZIP gerado pela extensão (Tracker > Telegram Funil) e monta a configuração do fluxo,
// com pausas reais, mídias, entregas, cobrança e a identidade do bot (nome, @, foto e se responde na hora).
import {converterCapturaFiel} from "./telegram-captura-fiel.mjs";
import { converter } from "./telegram-importar.mjs?v=4";
import { lerZip } from "./zip-leitor.mjs";

export const FORMATO = "estudio-funil-telegram";
const MIME = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", mp4: "video/mp4", webm: "video/webm", ogg: "audio/ogg", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac" };
export const mimeDe = (nome) => MIME[String(nome || "").split(".").pop().toLowerCase()] || "";

export async function abrirFunilZip(buffer) {
  const arq = await lerZip(buffer), j = arq.get("funil.json");
  if (!j) throw new Error("Este ZIP não tem o funil.json. Use o ZIP gerado pela extensão em Tracker > Telegram Funil.");
  let meta; try { meta = JSON.parse(new TextDecoder().decode(await j.ler())); } catch { throw new Error("Não consegui ler o funil.json deste ZIP."); }
  if (meta?.formato !== FORMATO || !Array.isArray(meta.passos)) throw new Error("Este ZIP não é de um funil gravado pela extensão do Hydra Scale.");
  return { meta, arq };
}

// Mídias que o funil usa (arquivo dentro do ZIP + tipo), sem repetir.
export function midiasDoFunil(meta) {
  const vistos = new Set(), lista = [];
  for (const p of (meta.passos || []).filter(p=>!ehMidiaPagamento(p))) for (const a of p.arquivos || []) if (!vistos.has(a)) { vistos.add(a); lista.push({ arquivo: a, tipo: p.tipoMidia || "" }); }
  return lista;
}

// Passos gravados -> formato de captura que o conversor já conhece, agora com a pausa de cada mensagem.
export function funilParaCaptura(meta, identidade) {
  const itens = []; let t = 0;
  for (const p of meta.passos || []) {
    if (p.tipo === "marca") { itens.push({ d: "marca", sec: p.secao }); continue; }
    const pausa = Math.max(0, Number(p.pausaSegundos) || 0); t += Math.round(pausa * 1000);
    if (p.tipo === "clique") itens.push({ d: "click", t, pausa, texto: String(p.botao || "") });
    else if (p.tipo === "voce") itens.push({ d: "out", t, pausa, texto: String(p.texto || "") });
    else itens.push({ d: "in", t, pausa, texto: String(p.texto || ""), botoes: Array.isArray(p.botoes) ? p.botoes : [], midia: p.tipoMidia || "", arquivos: Array.isArray(p.arquivos) ? p.arquivos : [] });
  }
  return { v: 1, bot: meta.bot?.nome || "", identidade, itens };
}

export function converterFunil(meta, { urls = new Map(), foto = "", fotoUrl = "" } = {}) {
  if(Array.isArray(meta.ramos)&&meta.ramos.length){
    // Cada mensagem já traz os próprios "arquivos" (formato do percorrer). Antes o
    // mapa por id vinha de meta.passos, que nesse formato não existe, e apagava os
    // arquivos de todas as mensagens — o fluxo nascia com as mídias pendentes.
    const porId=new Map((meta.passos||[]).filter(p=>p.id).map(p=>[p.id,p.arquivos||[]]));
    const comArquivo=m=>({...m,arquivos:(Array.isArray(m.arquivos)&&m.arquivos.length)?m.arquivos:(porId.get(m.id)||[])});
    const identidade={nome:meta.bot?.nome||'',usuario:meta.bot?.usuario||'',foto,...(fotoUrl?{fotoUrl}:{}),respostaImediata:meta.respostaImediata??null};
    const r=converter({raiz:(meta.raiz||[]).map(comArquivo),ramos:meta.ramos.map(ramo=>({...ramo,respostas:(ramo.respostas||[]).map(comArquivo)}))},{urls});
    return {...r,nome:identidade.nome||'Funil capturado',config:{...r.config,identidade}};
  }
  if(meta.modo==="fiel")return converterCapturaFiel(meta,{urls,foto,fotoUrl});
  const identidade = { nome: meta.bot?.nome || "", usuario: meta.bot?.usuario || "", foto, ...(fotoUrl ? { fotoUrl } : {}), respostaImediata: typeof meta.respostaImediata === "boolean" ? meta.respostaImediata : null };
  const r = converter(funilParaCaptura(meta, identidade), { pausas: true, auto: true, urls });
  const avisos = [...r.avisos];
  if (!identidade.foto && meta.bot?.foto) avisos.push("A foto do bot não pôde ser lida do ZIP.");
  if (!identidade.usuario) avisos.push("O @ do bot não foi capturado. Abra a conversa pelo link do bot (web.telegram.org/k/#@usuario) ao gravar.");
  if (identidade.respostaImediata === false) avisos.push("O bot original demora para responder: as pausas dele foram copiadas como esperas.");
  return { config: { versao: 2, ...r.config }, avisos, resumo: r.resumo, nome: identidade.nome || "Fluxo clonado" };
}

// Miniatura (até 256 px, JPEG) para o cartão do fluxo. A foto original vai para o armazenamento. Só no navegador.
export async function fotoPequena(bytes, mime) {
  try {
    const bmp = await createImageBitmap(new Blob([bytes], { type: mime })), L = Math.min(256, Math.min(bmp.width, bmp.height)), c = document.createElement("canvas"); c.width = c.height = L;
    const s = Math.min(bmp.width, bmp.height); c.getContext("2d").drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, L, L);
    return c.toDataURL("image/jpeg", 0.9);
  } catch { return ""; }
}

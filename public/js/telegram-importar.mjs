import {ehMidiaPagamento} from './telegram-pagamento-capturado.mjs';
// Converte uma conversa capturada de um bot de Telegram (pela extensão, ou exportada do Telegram Desktop)
// numa configuração de fluxo do Hydra Scale. Sem dependências: roda no navegador e no Node (testes).
//
// Formato da captura (extensão): { v: 1, bot: "Nome", itens: [ { d, t, texto, botoes, midia, sec } ] }
//   d = "in" (bot -> pessoa) | "out" (pessoa -> bot) | "click" (botão tocado) | "marca" (seção escolhida na extensão)
//   botoes = [{ texto, url }] · midia = "foto" | "video" | "audio" | "documento" · sec = boas | previas | planos | bump | upsell | downsell | packs | entrega | assinatura
export const PREFIXO = "STG1.";
const SECOES = ["boas", "previas", "planos", "bump", "upsell", "downsell", "packs", "entrega", "assinatura"];
const RS = /R\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/g;
const EMOJI = /[\p{Extended_Pictographic}️‍]/gu;

// ---------- código de transporte ----------
const bytesParaB64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
export const codificar = (cap) => PREFIXO + bytesParaB64(new TextEncoder().encode(JSON.stringify(cap)));
function b64ParaBytes(s) { const b = atob(s.replace(/-/g, "+").replace(/_/g, "/")); const o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; }

// Aceita o código gerado pela extensão ou o JSON exportado pelo Telegram Desktop ("Exportar histórico de conversa").
export function lerEntrada(entrada) {
  const t = String(entrada || "").trim();
  if (!t) throw new Error("Cole o código do fluxo (ou o arquivo JSON exportado).");
  let obj;
  try { obj = t.startsWith(PREFIXO) ? JSON.parse(new TextDecoder().decode(b64ParaBytes(t.slice(PREFIXO.length)))) : JSON.parse(t); }
  catch { throw new Error("Não consegui ler esse código. Copie de novo, inteiro, a partir de " + PREFIXO); }
  if (Array.isArray(obj?.itens)) return obj;
  if (Array.isArray(obj?.messages)) return deExportacao(obj);
  throw new Error("Formato não reconhecido. Use o código da extensão ou o JSON exportado do Telegram Desktop.");
}

// Exportação do Telegram Desktop (result.json de uma conversa com o bot).
function deExportacao(j) {
  const texto = (m) => Array.isArray(m.text) ? m.text.map((p) => typeof p === "string" ? p : p?.text || "").join("") : String(m.text || "");
  const midia = (m) => m.photo ? "foto" : ["video_file", "video_message", "animation"].includes(m.media_type) ? "video" : ["voice_message", "audio_file"].includes(m.media_type) ? "audio" : m.file || m.media_type === "document" ? "documento" : "";
  const itens = [];
  for (const m of arrayDe(j.messages)) {
    if (m.type !== "message") continue;
    const t = Date.parse(m.date) || 0, dele = m.from === j.name; // numa conversa com um bot, o nome da conversa é o nome do bot
    if (!dele) { itens.push({ d: "out", t, texto: texto(m) }); continue; }
    itens.push({ d: "in", t, texto: texto(m), midia: midia(m), botoes: arrayDe(m.inline_bot_buttons).flat().map((b) => ({ texto: String(b?.text || ""), url: b?.type === "url" ? String(b?.data || b?.url || "") : "" })).filter((b) => b.texto) });
  }
  return { v: 1, bot: j.name || "", itens, deExportacao: true };
}
const arrayDe = (v) => Array.isArray(v) ? v : [];

// ---------- leitura de textos ----------
export const centavosDe = (s) => { const m = new RegExp(RS.source).exec(String(s || "")); return m ? Math.round(parseFloat(m[1].replace(/\./g, "").replace(",", ".")) * 100) : 0; };
const todosValores = (s) => [...String(s || "").matchAll(RS)].map((m) => Math.round(parseFloat(m[1].replace(/\./g, "").replace(",", ".")) * 100));
const limpar = (s) => String(s || "").replace(EMOJI, "").replace(RS, "").replace(/\s+/g, " ").replace(/^[\s\-–—:|·()\[\]]+|[\s\-–—:|·()\[\]]+$/g, "").trim();
export function diasDe(s) {
  const t = String(s || "").toLowerCase(), n = /(\d+)\s*(?:dias?|d[ií]as?|days?)\b/.exec(t);
  if (n) return Number(n[1]);
  // Também em inglês e espanhol: "3 MONTH VIP", "2 semanas", "1 year".
  const q = /(\d+)\s*(months?|m[eê]s(?:es)?|weeks?|semanas?|years?|años?|anos?)(?![a-z])/.exec(t);
  if (q) return Number(q[1]) * (/^(?:week|semana)/.test(q[2]) ? 7 : /^(?:year|año|ano)/.test(q[2]) ? 365 : 30);
  if (/forever|de por vida/.test(t)) return 0;
  if (/weekly/.test(t)) return 7; if (/monthly|mensual/.test(t)) return 30; if (/yearly|annual/.test(t)) return 365;
  if (/vital[ií]cio|para sempre|lifetime/.test(t)) return 0;
  if (/semanal|semana/.test(t)) return 7; if (/quinzenal/.test(t)) return 15; if (/mensal|mês|mes\b/.test(t)) return 30; if (/trimestral/.test(t)) return 90; if (/semestral/.test(t)) return 180; if (/anual|ano\b/.test(t)) return 365;
  return 30;
}
// Nome da oferta: do botão ("Quero o Pacote Extra" -> "Pacote Extra") ou da frase ("... o pacote extra por R$ 29,90?").
const nomeOferta = (sim, texto) => {
  const dobotao = limpar(sim).replace(/^(?:quero|sim,?|aceito|comprar|adicionar|levar|garantir)\s+(?:o|a|os|as|já)?\s*/i, "").trim();
  if (dobotao && dobotao.length >= 3) return dobotao.slice(0, 80);
  const dafrase = /(?:\b(?:o|a|os|as)\s+)([^?\n.!]{3,60}?)\s+(?:por|\bpor apenas|com)\b/i.exec(texto)?.[1];
  return limpar(dafrase).slice(0, 60) || "Oferta";
};
const ehPix = (t) => /000201[0-9A-Za-z.]{20,}/.test(String(t || "")) || /pix\s*copia\s*e\s*cola/i.test(String(t || ""));
const trocarLinks = (t) => String(t || "").replace(/https?:\/\/t\.me\/\S+/g, "{link}");
const passoMidia = (tipo, texto, url = "") => ({ tipo: "midia", texto: String(texto || "").slice(0, 1024), midia: { tipo, url, fileId: "" } });
const LIM_PASSOS = 15; // o motor guarda até 15 passos em Boas-vindas e 15 em Prévias

// A exploração automática traz uma árvore de escolhas. Mantém cada ramo no
// canvas em vez de achatar várias visitas a /start numa conversa linear.
function converterRamos(cap,opc={}){
  const ramos=arrayDe(cap.ramos).filter(r=>Array.isArray(r.caminho)&&r.caminho.length),avisos=[];
  const nos=[{id:'inicio',tipo:'inicio',x:0,y:0}],arestas=[],grupos=new Map(),menus=new Map();let seq=0;
  const chave=p=>JSON.stringify(p.map(x=>[x.mensagem,x.indice,x.texto]));
  for(const ramo of ramos){const pai=chave(ramo.caminho.slice(0,-1));if(!grupos.has(pai))grupos.set(pai,[]);grupos.get(pai).push(ramo);}
  const novo=(tipo,extra,prof)=>{const id='cap'+(++seq);nos.push({id,tipo,x:prof*330,y:seq*110,...extra});return id;};
  const ligar=(de,para,porta='')=>{if(de&&para)arestas.push({de,para,porta});};
  const montarBotoes=(parentPath,texto,prof,originais=[])=>{
    const filhos=(grupos.get(chave(parentPath))||[]).filter(r=>!texto||r.caminho.at(-1)?.mensagem===String(texto).replace(/\s+/g,' ').trim().slice(0,240));
    if(!filhos.length&&!originais.length)return null;
    const botoes=(originais.length?originais:filhos.map(r=>r.caminho.at(-1))).slice(0,12).map((p,indice)=>({id:'b'+(indice+1),texto:String(p.texto||'Opção').slice(0,60),url:String(p.url||filhos.find(r=>r.caminho.at(-1).indice===indice)?.url||'')}));
    const id=novo('botoes',{texto:String(texto||'Escolha uma opção').slice(0,1000),botoes},prof);
    menus.set(chave(parentPath)+'|'+String(texto).replace(/\s+/g,' ').trim().slice(0,240),id);
    return id;
  };
  const visitar=(parentPath,entrada,prof)=>{
    const filhos=grupos.get(chave(parentPath))||[];
    for(const ramo of filhos){
      const ultimo=ramo.caminho.at(-1),porta='b'+(ultimo.indice+1);
      if(ramo.url)continue;
      let anterior=menus.get(chave(parentPath)+'|'+ultimo.mensagem)||entrada,primeiro=true;
      const respostas=arrayDe(ramo.respostas).filter(m=>m.texto||m.midia||arrayDe(m.botoes).length);
      if(!respostas.length){const id=novo('mensagem',{texto:'Resposta não capturada: '+String(ultimo.texto||'opção').slice(0,120)},prof);ligar(anterior,id,porta);continue;}
      for(const m of respostas){
        let id;if(arrayDe(m.botoes).length)id=montarBotoes(ramo.caminho,m.texto,prof+1,m.botoes)||novo('mensagem',{texto:String(m.texto||'Opções do bot').slice(0,4096)},prof);
        else if(m.midia){const arquivo=arrayDe(m.arquivos)[0],url=opc.urls?.get?.(arquivo)||'';id=novo('midia',{texto:String(m.texto||'').slice(0,1024),midia:{tipo:m.midia,url,fileId:'',nome:arquivo||''}},prof);}
        else id=novo('mensagem',{texto:String(m.texto||'').slice(0,4096)},prof);
        ligar(anterior,id,primeiro?porta:'');anterior=id;primeiro=false;
      }
      if(grupos.has(chave(ramo.caminho))&&!arrayDe(respostas.at(-1)?.botoes).length){const id=montarBotoes(ramo.caminho,'Continue no bot',prof+1);ligar(anterior,id);anterior=id;}
      if(nos.length<590)visitar(ramo.caminho,anterior,prof+1);
    }
  };
  const raiz=grupos.get(chave([]))||[],mensagensRaiz=arrayDe(cap.raiz).filter(m=>m.texto||m.midia||arrayDe(m.botoes).length);
  let menu=null,anterior='inicio';
  for(const m of mensagensRaiz){const arquivo=arrayDe(m.arquivos)[0],url=opc.urls?.get?.(arquivo)||'';const id=arrayDe(m.botoes).length?montarBotoes([],m.texto,1,m.botoes):m.midia?novo('midia',{texto:String(m.texto||'').slice(0,1024),midia:{tipo:m.midia,url,fileId:'',nome:arquivo||''}},1):novo('mensagem',{texto:String(m.texto||'').slice(0,4096)},1);if(id){ligar(anterior,id);anterior=id;if(arrayDe(m.botoes).length)menu=id;}}
  if(!menu){const texto=raiz[0]?.caminho?.[0]?.mensagem||'Escolha uma opção';menu=montarBotoes([],texto,1);if(menu)ligar(anterior,menu);}
  visitar([],menu,2);
  if(ramos.some(r=>r.estado==='não concluído'||r.estado==='sem resposta visível'))avisos.push('Alguns caminhos não responderam ou exigem texto, pagamento ou outra ação no bot. Revise os blocos marcados.');
  if(nos.some(n=>n.tipo==='midia'&&!n.midia?.url))avisos.push('Algumas mídias capturadas não têm arquivo disponível. Anexe os arquivos antes de ativar o fluxo.');
  avisos.push('Preços e cobranças capturados precisam ser configurados com o seu gateway antes de ativar este fluxo.');
  return {config:{versao:3,grafo:{inicio:'inicio',nos,arestas}},avisos,resumo:{passos:nos.length,planos:0,packs:0,upsell:0,downsell:0,bump:0,midiasSemArquivo:nos.filter(n=>n.tipo==='midia'&&!n.midia?.url).length,ramificacoes:ramos.length}};
}

// ---------- conversão ----------
export function converter(cap, opc = {}) {
  if(arrayDe(cap?.ramos).length)return converterRamos(cap,opc);
  const itens = arrayDe(cap?.itens), avisos = [], urlDe = (it) => (opc.urls?.get?.(arrayDe(it.arquivos)[0]) || "");
  const c = { boasVindas: [], previas: [], oferta: { texto: "", textoPix: "", aoPagar: "", planos: [], packs: [], followups: [], bump: { ativo: false } }, upsell: {}, downsell: {}, assinatura: { renovar: false } };
  const comMarca = itens.some((i) => i.d === "marca"), usados = new Set();
  let sec = "boas", alvo = "", viuMenu = false, ultimoIn = 0, houveAcao = true, semMidia = 0, jaAvisouPrevia = false, viuPix = false, nExtras = 0;
  const passos = () => sec === "previas" ? c.previas : c.boasVindas;

  for (const it of itens) {
    if (it.d === "marca") { if (SECOES.includes(it.sec)) { sec = it.sec; if (["planos", "bump", "upsell", "downsell", "packs"].includes(sec)) alvo = sec; } continue; }
    if(ehMidiaPagamento(it)){avisos.push("QR Code do pagamento original excluído; use a cobrança do seu gateway.");continue;}
    if (it.d !== "in") { houveAcao = true; continue; }
    const texto = String(it.texto || "").trim(), botoes = arrayDe(it.botoes).filter((b) => b?.texto), midia = it.midia || "", t = Number(it.t) || 0;
    if ((sec === "boas" || sec === "previas") && !viuMenu && botoes.some((b) => centavosDe(b.texto))) { sec = "planos"; alvo = "planos"; } // menu com preços: começa a seção de planos, mesmo sem marcador
    if (opc.pausas) { if ((sec === "boas" || sec === "previas") && Number(it.pausa) >= 2) passos().push({ tipo: "espera", segundos: Math.min(3600, Math.round(Number(it.pausa))) }); }
    else if ((sec === "boas" || sec === "previas") && ultimoIn && t && !houveAcao && t - ultimoIn >= 45000) passos().push({ tipo: "espera", segundos: Math.max(1, Math.round((t - ultimoIn) / 1000)) });
    // Sem marcadores, descobre sozinho onde começam o order bump, o upsell/downsell e a entrega (heurística: texto, preço e botões).
    if (opc.auto && !comMarca) {
      if (sec === "planos" && viuMenu && !viuPix && /adicion|levar tamb|incluir|aproveit/i.test(texto) && centavosDe(texto)) { sec = "bump"; alvo = "bump"; }
      else if ((sec === "planos" || sec === "bump") && viuPix && /pagamento (?:confirmado|aprovado|recebido)|acesso liberado|parab[eé]ns|aqui est[aá] (?:o |seu )?(?:link|acesso)|t\.me\/(?:\+|joinchat)/i.test(texto + " " + botoes.map((b) => b.url).join(" "))) { sec = "entrega"; alvo = "planos"; }
      else if (sec === "entrega" && centavosDe(texto) && botoes.length >= 2) { nExtras++; sec = nExtras === 1 ? "upsell" : "downsell"; alvo = sec; }
    }
    ultimoIn = t || ultimoIn; houveAcao = false;
    if (ehPix(texto)) { viuPix = true; if (opc.auto && !comMarca) { sec = "planos"; alvo = "planos"; } if (alvo === "planos" && !c.oferta.textoPix) c.oferta.textoPix = texto.split(/000201/)[0].replace(/pix\s*copia\s*e\s*cola\s*:?\s*$/i, "").trim().slice(0, 1000); continue; }

    if (sec === "boas" || sec === "previas") {
      if (midia) { passos().push(passoMidia(midia, texto, urlDe(it))); if (!urlDe(it)) semMidia++; } else if (texto) passos().push({ tipo: "mensagem", texto: texto.slice(0, 4000) });
      if (botoes.length && !botoes.some((b) => b.url)) usados.add("botao-continuar");
    } else if (sec === "planos") {
      const vals = todosValores(texto), porBotao = botoes.some((b) => centavosDe(b.texto)), porTexto = !porBotao && botoes.length >= 2 && vals.length === botoes.length;
      if (porBotao || porTexto) {
        c.oferta.texto ||= texto.slice(0, 1000); viuMenu = true;
        botoes.forEach((b, i) => {
          const centavos = porBotao ? centavosDe(b.texto) : vals[i]; if (!centavos) return;
          const nome = limpar(b.texto) || "Plano";
          if (/pack/i.test(b.texto)) c.oferta.packs.push({ nome, centavos, texto: "", midias: [] }); else c.oferta.planos.push({ nome, centavos, dias: diasDe(b.texto + " " + (porTexto ? texto.split("\n").find((l) => l.toLowerCase().includes(b.texto.toLowerCase())) || "" : "")) });
        });
        usados.add("planos");
      } else if (!viuMenu && (texto || midia)) {
        if (!jaAvisouPrevia) { avisos.push("Mensagens antes do menu de planos foram colocadas em Prévias."); jaAvisouPrevia = true; }
        if (midia) { c.previas.push(passoMidia(midia, texto, urlDe(it))); if (!urlDe(it)) semMidia++; } else c.previas.push({ tipo: "mensagem", texto: texto.slice(0, 4000) });
      }
    } else if (sec === "bump") {
      if (!c.oferta.bump.ativo && texto) {
        const nome = /(?:adicionar|levar|incluir|aproveitar)\s+(?:também\s+)?(?:o|a|os|as)?\s*([^?\n.!]{3,60}?)\s+(?:por|\bpor apenas|com)\b/i.exec(texto)?.[1];
        c.oferta.bump = { ativo: true, texto: texto.slice(0, 1000), centavos: centavosDe(texto) || botoes.map((b) => centavosDe(b.texto)).find(Boolean) || 990, nome: limpar(nome) || "Bônus", entrega: "", midias: [] };
      }
    } else if (sec === "upsell" || sec === "downsell") {
      const x = c[sec];
      if (!x.ativo && (texto || botoes.length)) {
        const sim = botoes[0]?.texto || "", nao = botoes.length > 1 ? botoes[botoes.length - 1].texto : "";
        Object.assign(x, { ativo: true, texto: texto.slice(0, 1000), centavos: centavosDe(texto) || centavosDe(sim) || 1990, botaoSim: sim.slice(0, 40), botaoNao: nao.slice(0, 40), nome: nomeOferta(sim, texto), entrega: "", midias: [], followups: [] });
        if (sec === "downsell") x.apos = 0;
      }
    } else if (sec === "packs") {
      const centavos = centavosDe(texto) || botoes.map((b) => centavosDe(b.texto)).find(Boolean);
      if (centavos) c.oferta.packs.push({ nome: limpar(texto.split("\n")[0]).slice(0, 60) || "Pack", centavos, texto: "", midias: midia ? [{ tipo: midia, url: urlDe(it), fileId: "" }] : [] });
      if (midia && !urlDe(it)) semMidia++;
    } else if (sec === "entrega") {
      const midiaItem = midia ? { tipo: midia, url: urlDe(it), fileId: "" } : null;
      if (midia && !urlDe(it)) semMidia++;
      if (alvo === "planos") { if (texto && !c.oferta.aoPagar) c.oferta.aoPagar = trocarLinks(texto).slice(0, 1000); }
      else if (alvo === "packs") { const p = c.oferta.packs.at(-1); if (p) { if (texto && !p.texto) p.texto = texto.slice(0, 2000); if (midiaItem) p.midias.push(midiaItem); } }
      else if (alvo === "bump") { const b = c.oferta.bump; if (texto && !b.entrega) b.entrega = texto.slice(0, 2000); if (midiaItem) (b.midias ||= []).push(midiaItem); }
      else if (alvo === "upsell" || alvo === "downsell") { const x = c[alvo]; if (texto && !x.entrega) x.entrega = texto.slice(0, 2000); if (midiaItem) (x.midias ||= []).push(midiaItem); }
    } else if (sec === "assinatura") {
      if (texto && !c.assinatura.renovar) c.assinatura = { renovar: true, avisoDias: 3, texto: texto.slice(0, 1000) };
    }
  }

  // O motor guarda no máximo 15 passos em cada uma das duas listas: o que passar de 15 em Boas-vindas vai para Prévias.
  if (c.boasVindas.length > LIM_PASSOS) { c.previas.unshift(...c.boasVindas.splice(LIM_PASSOS)); avisos.push("Boas-vindas passou de 15 passos: o excedente foi para Prévias."); }
  if (c.previas.length > LIM_PASSOS) { avisos.push(`${c.previas.length - LIM_PASSOS} passo(s) além do limite de 15 em Prévias ficaram de fora. Divida em mais fluxos se precisar.`); c.previas.length = LIM_PASSOS; }
  if (cap?.identidade) c.identidade = cap.identidade;
  if (!comMarca && !opc.auto) avisos.push("Sem marcadores: só as mensagens até o menu de planos foram aproveitadas. Na extensão, use os botões de seção para marcar upsell, downsell, packs e entrega.");
  if (semMidia) avisos.push(`${semMidia} mídia${semMidia > 1 ? "s" : ""} (foto/vídeo/áudio) vieram sem o arquivo: envie de novo no fluxo, nas seções com mídia.`);
  if (!c.oferta.planos.length && !c.oferta.packs.length) avisos.push("Nenhum plano com preço foi encontrado. Cadastre os planos na seção Planos.");
  const passosTotal = c.boasVindas.length + c.previas.length;
  return { config: c, avisos, resumo: { passos: passosTotal, planos: c.oferta.planos.length, packs: c.oferta.packs.length, upsell: !!c.upsell.ativo, downsell: !!c.downsell.ativo, bump: !!c.oferta.bump.ativo, midiasSemArquivo: semMidia } };
}

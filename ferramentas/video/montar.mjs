// Monta a edição com motion (HyperFrames + GSAP), renderiza e entrega no estúdio.
//
//   node ferramentas/video/montar.mjs <projeto> [--rascunho] [--sem-entregar]
//
// Lê do projeto: base.json, palavras.json e edicao.json (o plano que o Claude escreve).
// Gera hf/index.html, confere, renderiza final.mp4 (-14 LUFS, < 100 MB), tira a folha de conferência
// e cria o post no estúdio (conteudo/<id>/video.mp4 + item.json), pronto pra agendar.
//
// edicao.json (tempos em segundos do vídeo JÁ cortado, tirados de palavras.json):
// {
//   "titulo": "Responda em 5 minutos",
//   "gancho": { "linha1": "SEU CLIENTE SOME?", "linha2": "FAZ ISSO HOJE", "ate": 3.5 },
//   "cenas": [
//     { "tipo": "bolha", "de": 4.1, "ate": 9.8, "modelo": "numero", "numero": "5 MIN", "titulo": "TEMPO DE RESPOSTA", "texto": "a primeira que responde leva" },
//     { "tipo": "bolha", "de": 12, "ate": 17, "modelo": "lista", "titulo": "O QUE MANDAR", "itens": ["Nome de quem atende", { "texto": "O próximo passo", "em": 15.2 }] },
//     { "tipo": "zoom", "em": 20.1, "ate": 21.3 },
//     { "tipo": "selo", "em": 22.4, "ate": 23.8, "texto": "ERRO CLÁSSICO", "cor": "vermelho" }
//   ],
//   "capa": { "em": 4.2, "linha1": "SEU CLIENTE SOME?", "linha2": "FAZ ISSO HOJE" },  (opcional; false = sem capa)
//   "cta": { "de": 40.2, "titulo": "COMENTA A PALAVRA", "palavra": "QUERO", "presente": "MODELO GRÁTIS" },
//   "destaques": ["orçamento", "cliente"],
//   "legenda": { "instagram": "…", "tiktok": "…" },
//   "redes": { "instagram": true, "tiktok": true },
//   "automacao": { "ativa": true, "palavra": "QUERO", "mensagem": "Oi! Aqui está…" },
//   "pauta": "id da ideia da Pauta (opcional)",
//   "story": false   (true = sai como Story do Instagram: só Instagram, até 60 s, sem legenda, some em 24 h)
// }
// Tipos de cena: "bolha" (câmera vira bolha no canto e o conteúdo entra no fundo; só vídeo gravado),
// "tela" (conteúdo em tela cheia escura; padrão no narrado), "zoom", "selo".
// Modelos de conteúdo: numero, frase, lista, passos, comparacao, imagem. Texto entre *asteriscos* sai destacado.
//
// "estilo" (opcional) muda a cara do vídeo inteiro: "classico" (padrão), "premium" (cor de cinema, legenda no topo,
// gancho e dupla em serifa itálica), "real" (imagem de verdade em cima e rosto embaixo, legenda com tarja) e
// "caixinha" (resposta de caixinha de pergunta: caixinha fixa no topo, legenda limpa; pede "caixinha": { "pergunta": "…" }).
// Peças que valem em qualquer estilo:
//   { "tipo": "vidro", "de", "ate", "modelo", … }  conteúdo num cartão de vidro sobre o rosto desfocado (só gravado)
//   { "tipo": "dividida", "de", "ate", "arquivo": "print.png" | "video.mp4",
//     "caixas": [{ "em": 12.3, "x": 80, "y": 300, "w": 420, "h": 120, "rotulo": "AGENDA CHEIA" }] }
//       imagem REAL em cima (área 1080×960) e o rosto embaixo; as caixas de detecção entram na palavra (só gravado)
//   { "tipo": "titulo", "de", "ate", "nome": "GoHighLevel", "sub": "CRM COMPLETO", "icone": "logo.png" | "rede": "kommo" }
//       cartão preto com ícone, nome e subtítulo
//   { "tipo": "dupla", "em", "ate", "pequena": "o segredo é", "grande": "responder rápido" }
//       frase pequena + palavra grande em serifa itálica (topo no premium, peito nos outros); a legenda some enquanto ela está na tela
//   { "tipo": "logo", "em", "ate", "rede": "whatsapp" | "arquivo": "logo.png" }  logo oficial quando ela cita a ferramenta
import path from "node:path";
import { promises as fs, existsSync } from "node:fs";
import { rodar, ffmpeg, sondar, folha, acharProjeto, lerJSON, gravarJSON, P, AQUI, HYPERFRAMES } from "./comum.mjs";
import { novoId } from "../../lib/util.mjs";
import { gerarCapa } from "./capa.mjs";
import { desenhoDeSom } from "./som.mjs";
import { Pauta } from "../../lib/pauta.mjs";

const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const marcar = (t) => esc(t).replace(/\*([^*]+)\*/g, '<span class="hl">$1</span>').replace(/\n/g, "<br/>");
const num = (v, nome) => { const n = Number(v); if (!isFinite(n)) throw new Error(`Tempo inválido em ${nome}: ${v}`); return +n.toFixed(3); };
const CORES = { vermelho: "#EF4444", verde: "#22C55E", amarelo: "#FFD24A", azul: "#3B82F6", roxo: "#8B5CF6", preto: "#0B0F19" };
export const ESTILOS = ["classico", "premium", "real", "caixinha"];
const TELAS = ["bolha", "tela", "vidro", "dividida", "titulo"]; // ocupam a tela: não podem se sobrepor
const SO_CAMERA = ["bolha", "vidro", "dividida"];
const PONTUAIS = ["zoom", "selo", "dupla", "logo"];
export const LOGOS = {
  whatsapp: "whatsapp-icon.svg", instagram: "instagram-icon.svg", tiktok: "tiktok-icon-dark.svg", facebook: "facebook-icon.svg",
  messenger: "messenger.svg", github: "github.svg", claude: "svgl_claude-ai-icon.svg", chatgpt: "svgl_openai.svg",
  gohighlevel: "ghl_app.jpg", kommo: "kommo_app.jpg",
};
const ehVideo = (f) => /\.(mp4|mov|webm)$/i.test(f || "");

function girarCor(hex, graus) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return "#FFD24A";
  let [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  h = (h + graus / 360) % 1;
  const f = (n) => { const k = (n + h * 12) % 12; const a = s * Math.min(l, 1 - l); return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255); };
  return `#${[f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

function rgb(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || "") || [0, "2952e3"]; return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)); }
function luminancia(hex) { const [r, g, b] = rgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
function clarear(hex, t) { return `#${rgb(hex).map((v) => Math.round(v + (255 - v) * t).toString(16).padStart(2, "0")).join("")}`; }

// ---------- validação do plano ----------
export function validarPlano(plano, base) {
  const D = base.dur;
  const erros = [];
  const dentro = (t, nome) => { if (t < 0 || t > D + 0.01) erros.push(`${nome} = ${t}s está fora do vídeo (0 a ${D}s).`); };
  const arquivoOk = (f, nome) => { if (f && !/^https?:/.test(f) && !existsSync(f)) erros.push(`${nome}: arquivo não encontrado: ${f}`); };
  const estilo = plano.estilo || "classico";
  if (!ESTILOS.includes(estilo)) erros.push(`estilo “${plano.estilo}” não existe (use ${ESTILOS.join(", ")}).`);
  if ((estilo === "real" || estilo === "caixinha") && base.tipo !== "camera") erros.push(`O estilo ${estilo} é pra vídeo gravado (tem rosto). No narrado use classico ou premium.`);
  if (estilo === "caixinha") {
    if (!plano.caixinha?.pergunta) erros.push('No estilo caixinha, escreva a pergunta: "caixinha": { "pergunta": "…" }.');
    if (plano.gancho) erros.push("No estilo caixinha não use gancho: a caixinha já é o gancho (ela fica no topo desde o primeiro segundo).");
  }
  if (plano.gancho) {
    if (!plano.gancho.linha1 && !plano.gancho.linha2) erros.push("O gancho precisa de linha1 ou linha2.");
    dentro(num(plano.gancho.ate ?? 3.5, "gancho.ate"), "gancho.ate");
  }
  const cenas = plano.cenas || [];
  for (const [i, c] of cenas.entries()) {
    const nome = `cenas[${i}]`;
    if (![...TELAS, ...PONTUAIS].includes(c.tipo)) { erros.push(`${nome}: tipo “${c.tipo}” não existe (use ${[...TELAS, ...PONTUAIS].join(", ")}).`); continue; }
    if (SO_CAMERA.includes(c.tipo) && base.tipo !== "camera") erros.push(`${nome}: “${c.tipo}” só existe em vídeo gravado; no narrado use “tela”.`);
    if (TELAS.includes(c.tipo)) {
      const de = num(c.de, `${nome}.de`), ate = num(c.ate, `${nome}.ate`);
      dentro(de, `${nome}.de`); dentro(ate, `${nome}.ate`);
      if (ate - de < 1) erros.push(`${nome}: dura menos de 1 segundo.`);
      if (["bolha", "tela", "vidro"].includes(c.tipo)) {
        if (!["numero", "frase", "lista", "passos", "comparacao", "imagem"].includes(c.modelo)) erros.push(`${nome}: modelo “${c.modelo}” não existe.`);
        if (["lista", "passos"].includes(c.modelo) && !(c.itens || []).length) erros.push(`${nome}: ${c.modelo} sem itens.`);
        if ((c.itens || []).length > 5) erros.push(`${nome}: no máximo 5 itens por cena.`);
        if (c.modelo === "comparacao" && !(c.esquerda && c.direita)) erros.push(`${nome}: comparação precisa de "esquerda" e "direita".`);
        if (c.modelo === "imagem" && !c.arquivo) erros.push(`${nome}: imagem sem "arquivo".`);
        if (c.modelo === "imagem") arquivoOk(c.arquivo, `${nome}`);
      }
      if (c.tipo === "dividida") {
        if (!c.arquivo) erros.push(`${nome}: a tela dividida precisa de "arquivo" (print, foto ou vídeo de verdade pra metade de cima).`);
        arquivoOk(c.arquivo, nome);
        const cx = c.caixas || [];
        if (cx.length > 3) erros.push(`${nome}: no máximo 3 caixas por imagem (mais que isso vira poluição).`);
        cx.forEach((b, k) => {
          const n2 = `${nome}.caixas[${k}]`;
          if (!(Number(b.w) >= 40 && Number(b.h) >= 30)) erros.push(`${n2}: caixa precisa de "w" e "h" (largura e altura em pixels).`);
          if (Number(b.x) < 0 || Number(b.x) + Number(b.w) > 1080 || Number(b.y) < 50 || Number(b.y) + Number(b.h) > 900) erros.push(`${n2}: a caixa sai da imagem (x de 0 a 1080, y de 50 a 900 na metade de cima).`);
          if (b.em != null && (Number(b.em) < de || Number(b.em) > ate)) erros.push(`${n2}: "em" = ${b.em}s fica fora da cena (${de}s a ${ate}s).`);
        });
      }
      if (c.tipo === "titulo") {
        if (!c.nome) erros.push(`${nome}: o título precisa de "nome".`);
        if (c.rede && !LOGOS[c.rede]) erros.push(`${nome}: rede “${c.rede}” não tem logo (tem: ${Object.keys(LOGOS).join(", ")}).`);
        arquivoOk(c.icone, nome);
      }
    } else {
      const em = num(c.em, `${nome}.em`);
      dentro(em, `${nome}.em`);
      if (c.tipo === "selo" && !c.texto) erros.push(`${nome}: selo sem texto.`);
      if (c.tipo === "dupla") {
        if (!c.grande) erros.push(`${nome}: a dupla precisa da palavra "grande".`);
        if (String(c.grande || "").length > 22) erros.push(`${nome}: a palavra grande tem que ser curta (até 22 letras); o resto vai na "pequena".`);
        if (c.ate != null && Number(c.ate) - em < 0.8) erros.push(`${nome}: a dupla precisa ficar pelo menos 0,8 s na tela.`);
      }
      if (c.tipo === "logo") {
        if (!c.rede && !c.arquivo) erros.push(`${nome}: logo precisa de "rede" (${Object.keys(LOGOS).join(", ")}) ou "arquivo".`);
        if (c.rede && !LOGOS[c.rede]) erros.push(`${nome}: rede “${c.rede}” não tem logo (tem: ${Object.keys(LOGOS).join(", ")}).`);
        arquivoOk(c.arquivo, nome);
      }
    }
  }
  const telas = cenas.filter((c) => TELAS.includes(c.tipo)).map((c) => [Number(c.de), Number(c.ate)]).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < telas.length; i++) if (telas[i][0] < telas[i - 1][1] - 0.01) erros.push(`Duas cenas se sobrepõem perto de ${telas[i][0]}s. Uma precisa acabar antes da outra começar.`);
  for (const [i, c] of cenas.entries()) {
    if (c.tipo !== "selo" && c.tipo !== "dupla") continue;
    const em = Number(c.em), ate = Number(c.ate ?? em + (c.tipo === "dupla" ? 2 : 1.4));
    const bate = telas.find(([a, b]) => em < b && ate > a);
    const oque = c.tipo === "selo" ? "o selo" : "a dupla";
    if (bate) erros.push(`cenas[${i}]: ${oque} (${em}s a ${ate}s) cai em cima de uma cena (${bate[0]}s a ${bate[1]}s). ${c.tipo === "selo" ? "Selo" : "Dupla"} só funciona com a câmera em tela cheia: mude o tempo ou tire.`);
    if (plano.cta && ate > Number(plano.cta.de)) erros.push(`cenas[${i}]: ${oque} passa do começo da chamada final.`);
  }
  if (plano.cta) {
    const de = num(plano.cta.de, "cta.de");
    dentro(de, "cta.de");
    if (D - de < 3.5) erros.push(`A chamada final (cta) precisa de pelo menos 3,5 s até o fim do vídeo (hoje tem ${(D - de).toFixed(1)} s). Comece a cta mais cedo, logo depois da última frase importante.`);
    if (!plano.cta.palavra && !plano.cta.titulo) erros.push("A chamada final precisa de palavra ou título.");
    if (telas.some(([a, b]) => b > de + 0.01)) erros.push("Nenhuma cena pode passar do começo da chamada final (cta.de).");
  }
  return erros;
}

// ---------- montagem ----------
function montarHtml(base, plano, palavras, marca, imagens) {
  const D = base.dur;
  const camera = base.tipo === "camera";
  const COR = /^#[0-9a-f]{6}$/i.test(marca.cor || "") ? marca.cor : "#2952E3";
  const COR2 = /^#[0-9a-f]{6}$/i.test(marca.cor2 || "") ? marca.cor2 : clarear(girarCor(COR, 14), 0.38);
  const TXT_GANCHO = luminancia(COR) > 0.45 ? "#0b0620" : "#ffffff";
  const DEST = /^#[0-9a-f]{6}$/i.test(plano.corDestaque || "") ? plano.corDestaque : "#FFD24A";
  const rosto = { x: 540, y: 760, ...(base.rosto || {}), ...(plano.rosto || {}) };
  const FX = rosto.x, FY = rosto.y;
  const BX = 220, BY = 1610, BS = 0.46, BR = 330;
  const estilo = ESTILOS.includes(plano.estilo) ? plano.estilo : "classico";
  const PREM = estilo === "premium", CAIXA = estilo === "caixinha";
  const js = [], INIT = [], html = [], ov = [], logos = [];
  const J = (s) => js.push(s);
  const SOM = desenhoDeSom(D); // regras de densidade e posição em som.mjs
  const som = (fam, t) => SOM.som(fam, t);
  const pop = (sel, t, frm = "scale:0,opacity:0", to = "scale:1,opacity:1", d = 0.5, ease = "back.out(2)") => {
    INIT.push(`gsap.set("${sel}",{opacity:0});`);
    J(`ft("${sel}",{${frm}},{${to},duration:${d},ease:"${ease}"},${t.toFixed(3)});`);
  };
  const sai = (sel, t, d = 0.3) => J(`tl.to("${sel}",{opacity:0,scale:.9,y:-24,duration:${d},ease:"power2.in"},${t.toFixed(3)});`);

  // câmera <-> bolha
  const naBolha = (t) => {
    J(`tl.to("#camw",{x:${BX - FX},y:${BY - FY},scale:${BS},clipPath:"circle(${BR}px at ${FX}px ${FY}px)",duration:.7,ease:"back.out(1.25)"},${t.toFixed(3)});` +
      `tl.to("#bg",{opacity:1,duration:.45},${t.toFixed(3)});tl.to("#ring",{opacity:1,scale:1,duration:.5,ease:"back.out(2)"},${(t + 0.35).toFixed(3)});` +
      `tl.to("#caps",{y:-150,duration:.5,ease:"power3.inOut"},${t.toFixed(3)});`);
    som("mov", t + 0.2);
  };
  const cheia = (t) => {
    J(`tl.to("#ring",{opacity:0,scale:.6,duration:.25},${t.toFixed(3)});` +
      `tl.to("#camw",{x:0,y:0,scale:1,clipPath:"circle(1500px at ${FX}px ${FY}px)",duration:.65,ease:"power3.inOut"},${t.toFixed(3)});` +
      `tl.to("#bg",{opacity:0,duration:.45},${(t + 0.2).toFixed(3)});tl.to("#caps",{y:0,duration:.5,ease:"power3.inOut"},${t.toFixed(3)});`);
    som("mov", t + 0.22);
  };

  // gancho
  if (plano.gancho) {
    const g = plano.gancho, ate = num(g.ate ?? 3.5, "gancho.ate");
    html.push(`<div id="hook" class="${camera ? "" : "meio"}">${g.linha1 ? `<div id="hk1">${marcar(g.linha1)}</div>` : ""}${g.linha2 ? `<div id="hk2">${marcar(g.linha2)}</div>` : ""}</div>`);
    if (g.linha1) pop("#hk1", 0.12, "y:-60,opacity:0", "y:0,opacity:1", 0.45, "back.out(2)");
    if (g.linha2) { pop("#hk2", 0.42, "scale:1.8,opacity:0", "scale:1,opacity:1", 0.4, "power4.out"); J(`tl.to("#hk2",{scale:1.04,duration:.5,yoyo:true,repeat:${Math.max(1, Math.floor((ate - 1) / 0.5))},ease:"sine.inOut"},.9);`); }
    sai("#hook", ate - 0.3);
    som("movCurto", 0.25); som("impacto", 0.45);
  }

  // cenas
  const cenas = (plano.cenas || []).map((c, i) => ({ ...c, i })).sort((a, b) => Number(a.de ?? a.em) - Number(b.de ?? b.em));
  const telas = cenas.filter((c) => TELAS.includes(c.tipo));
  if (!camera) INIT.push('gsap.set("#bg",{opacity:1});');
  let bolhaAte = -1, vidroAte = -1;
  telas.forEach((c, k) => {
    const de = num(c.de), ate = num(c.ate), id = `b${c.i}`;
    const prox = telas[k + 1];
    if (c.tipo === "dividida") return dividida(c, id, de, ate);
    if (c.tipo === "titulo") return titulo(c, id, de, ate);
    if (c.tipo === "bolha") {
      if (de > bolhaAte + 0.05) naBolha(de);
      const encadeia = prox && prox.tipo === "bolha" && Number(prox.de) - ate < 0.6;
      const viraCta = !prox && plano.cta && Number(plano.cta.de) - ate < 0.6;
      if (!encadeia && !viraCta) cheia(ate);
      bolhaAte = encadeia ? Number(prox.de) : viraCta ? Number(plano.cta.de) : ate;
    }
    if (c.tipo === "vidro") {
      // o rosto desfoca e escurece e o conteúdo entra num cartão de vidro por cima
      if (de > vidroAte + 0.05) { J(`tl.to("#camw",{filter:"blur(18px) brightness(.34)",duration:.45,ease:"power2.out"},${de.toFixed(3)});`); som("mov", de + 0.2); }
      const encadeia = prox && prox.tipo === "vidro" && Number(prox.de) - ate < 0.6;
      if (!encadeia) J(`tl.to("#camw",{filter:"blur(0px) brightness(1)",duration:.45,ease:"power2.inOut"},${ate.toFixed(3)});`);
      vidroAte = encadeia ? Number(prox.de) : ate;
    }
    INIT.push(`gsap.set("#${id}",{opacity:0});`);
    const cheiaCam = c.tipo === "tela" && camera; // cena cheia escura por cima da câmera
    if (cheiaCam) {
      J(`ft("#${id}",{opacity:0,scale:1.12,filter:"blur(26px)"},{opacity:1,scale:1,filter:"blur(0px)",duration:.5,ease:"power3.out"},${de.toFixed(3)});`);
      J(`tl.to("#${id}",{opacity:0,scale:1.06,duration:.35,ease:"power2.in"},${Math.max(de + 0.5, ate - 0.35).toFixed(3)});`);
      som("movGrande", de + 0.25);
    } else {
      J(`tl.set("#${id}",{opacity:1},${de.toFixed(3)});`);
      J(`tl.to("#${id}",{opacity:0,duration:.25},${Math.max(de + 0.3, ate - 0.25).toFixed(3)});`);
    }
    const div = `<div class="B${c.tipo === "vidro" ? " V" : cheiaCam ? " A" : ""}" id="${id}">${conteudo(c, id, de, ate)}</div>`;
    (c.tipo === "vidro" || cheiaCam ? ov : html).push(div);
  });

  // tela dividida: imagem REAL em cima (com caixas de detecção que entram na palavra) e o rosto embaixo
  function dividida(c, id, de, ate) {
    const desce = Math.round(1440 - FY); // o rosto vai pro meio da metade de baixo
    J(`tl.set("#cam",{clipPath:"inset(700px 0px 0px 0px)"},${de.toFixed(3)});tl.set("#camd",{y:${desce}},${de.toFixed(3)});` +
      `tl.set("#cam",{clipPath:"inset(0px 0px 0px 0px)"},${ate.toFixed(3)});tl.set("#camd",{y:0},${ate.toFixed(3)});`);
    const src = imagens[c.i];
    const midia = ehVideo(c.arquivo)
      ? `<video id="${id}v" class="mv" src="${esc(src)}" muted playsinline data-start="${de.toFixed(3)}" data-duration="${(ate - de).toFixed(3)}" data-track-index="${30 + c.i}"></video>`
      : `<img class="mv" src="${esc(src)}" alt=""/>`;
    const caixas = (c.caixas || []).map((b, j) => {
      const bid = `${id}c${j}`, tb = Math.max(de + 0.15, Number(b.em ?? de + 0.6));
      INIT.push(`gsap.set("#${bid}",{opacity:0});`);
      J(`ft("#${bid}",{opacity:0,scale:1.35},{opacity:1,scale:1,duration:.22,ease:"power3.out"},${tb.toFixed(3)});tl.to("#${bid}",{opacity:.35,duration:.06,yoyo:true,repeat:3},${(tb + 0.22).toFixed(3)});`);
      som("muda", tb);
      return `<div class="bx" id="${bid}" style="left:${Number(b.x)}px;top:${Number(b.y)}px;width:${Number(b.w)}px;height:${Number(b.h)}px"><i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>${b.rotulo ? `<span class="lab">${esc(b.rotulo)}</span>` : ""}</div>`;
    }).join("");
    INIT.push(`gsap.set("#${id}",{opacity:0});`);
    J(`tl.set("#${id}",{opacity:1},${de.toFixed(3)});tl.set("#${id}",{opacity:0},${ate.toFixed(3)});ft("#${id}kb",{scale:1},{scale:1.09,duration:${(ate - de).toFixed(2)},ease:"none"},${de.toFixed(3)});`);
    J(`ft("#flash",{opacity:.2},{opacity:0,duration:.16},${de.toFixed(3)});`);
    som("movCurto", de);
    ov.push(`<div class="dv" id="${id}"><div class="kb" id="${id}kb">${midia}</div>${caixas}</div>`);
  }

  // cartão preto com ícone, nome e subtítulo
  function titulo(c, id, de, ate) {
    const ic = imagens[`${c.i}_icone`];
    INIT.push(`gsap.set("#${id}",{opacity:0});`);
    J(`tl.set("#${id}",{opacity:1},${de.toFixed(3)});tl.to("#${id}",{opacity:0,duration:.2},${Math.max(de + 0.5, ate - 0.2).toFixed(3)});`);
    if (ic) {
      J(`ft("#${id}i",{scale:.6,rotationY:-50},{scale:1,rotationY:0,duration:.6,ease:"back.out(1.6)"},${de.toFixed(3)});`);
      J(`tl.fromTo("#${id}i",{rotationY:-10,y:-6},{rotationY:10,y:6,duration:1.4,yoyo:true,repeat:${Math.max(1, Math.floor((ate - de - 0.6) / 1.4))},ease:"sine.inOut",immediateRender:false},${(de + 0.6).toFixed(3)});`);
    }
    pop(`#${id}n`, de + 0.15, "y:30,opacity:0", "y:0,opacity:1", 0.35, "power3.out");
    if (c.sub) pop(`#${id}s`, de + 0.45, 'opacity:0,letterSpacing:"2px"', 'opacity:1,letterSpacing:"10px"', 0.5, "power2.out");
    SOM.virada(de);
    if (c.sub) som("ui", de + 0.45);
    ov.push(`<div class="tt${ic ? "" : " semicone"}" id="${id}"><div class="tglow"></div>${ic ? `<div class="ticonw" id="${id}i"><img src="${esc(ic)}" alt=""/></div>` : ""}<div class="tname" id="${id}n">${marcar(c.nome)}</div>${c.sub ? `<div class="tsub" id="${id}s">${marcar(c.sub)}</div>` : ""}</div>`);
  }

  function tempos(itens, de, ate) {
    const n = itens.length;
    const passo = Math.min(0.9, Math.max(0.35, (ate - de - 1.2) / Math.max(1, n)));
    return itens.map((it, k) => (typeof it === "object" && it.em != null ? num(it.em) : +(de + 0.7 + k * passo).toFixed(3)));
  }
  function conteudo(c, id, de, ate) {
    const t0 = de + 0.2;
    if (c.modelo === "numero") {
      pop(`#${id} .n-num`, t0 + 0.1, "scale:2.2,opacity:0", "scale:1,opacity:1", 0.45, "power4.out");
      if (c.titulo) pop(`#${id} .n-tit`, t0 + 0.5, "y:40,opacity:0", "y:0,opacity:1", 0.4, "power3.out");
      if (c.texto) pop(`#${id} .n-txt`, t0 + 0.85, "y:30,opacity:0", "y:0,opacity:1", 0.4, "power3.out");
      som("impacto", t0 + 0.12); som("texto", t0 + 0.85);
      return `<div class="cx centro"><div class="n-num">${marcar(c.numero ?? "")}</div>${c.titulo ? `<div class="n-tit">${marcar(c.titulo)}</div>` : ""}${c.texto ? `<div class="n-txt">${marcar(c.texto)}</div>` : ""}</div>`;
    }
    if (c.modelo === "frase") {
      pop(`#${id} .f-t`, t0, "y:60,opacity:0", "y:0,opacity:1", 0.5, "back.out(1.6)");
      if (c.texto) pop(`#${id} .f-s`, t0 + 0.5, "y:30,opacity:0", "y:0,opacity:1", 0.4, "power3.out");
      som("texto", t0);
      return `<div class="cx centro"><div class="f-t">${marcar(c.titulo ?? c.frase ?? "")}</div>${c.texto ? `<div class="f-s">${marcar(c.texto)}</div>` : ""}</div>`;
    }
    if (c.modelo === "lista" || c.modelo === "passos") {
      const itens = c.itens || [];
      const ts = tempos(itens, de, ate);
      if (c.titulo) pop(`#${id} .l-tit`, t0, "y:-40,opacity:0", "y:0,opacity:1", 0.4, "power3.out");
      itens.forEach((_, k) => { pop(`#${id} .li${k}`, ts[k], "x:-420,opacity:0", "x:0,opacity:1", 0.45, "back.out(1.5)"); som("ui", ts[k]); });
      const linhas = itens.map((it, k) => `<div class="l-it li${k}"><b>${c.modelo === "passos" ? k + 1 : "✓"}</b><span>${marcar(typeof it === "object" ? it.texto : it)}</span></div>`).join("");
      return `<div class="cx">${c.titulo ? `<div class="l-tit">${marcar(c.titulo)}</div>` : ""}<div class="l-box ${c.modelo}">${linhas}</div></div>`;
    }
    if (c.modelo === "comparacao") {
      const lado = (l, cls, ic) => `<div class="cmp ${cls}"><div class="cmp-t">${marcar(l.titulo || "")}</div>${(l.itens || []).slice(0, 4).map((x) => `<div class="cmp-i"><b>${ic}</b>${marcar(x)}</div>`).join("")}</div>`;
      pop(`#${id} .cmp.ruim`, t0, "x:-400,opacity:0", "x:0,opacity:1", 0.5, "back.out(1.4)");
      pop(`#${id} .cmp.bom`, t0 + 0.8, "x:400,opacity:0", "x:0,opacity:1", 0.5, "back.out(1.4)");
      if (c.titulo) pop(`#${id} .l-tit`, t0, "y:-40,opacity:0", "y:0,opacity:1", 0.4, "power3.out");
      som("ui", t0); som("muda", t0 + 0.85);
      return `<div class="cx">${c.titulo ? `<div class="l-tit">${marcar(c.titulo)}</div>` : ""}<div class="cmp-w">${lado(c.esquerda, "ruim", "✗")}${lado(c.direita, "bom", "✓")}</div></div>`;
    }
    if (c.modelo === "imagem") {
      pop(`#${id} .im`, t0, "scale:.6,opacity:0,rotation:-4", "scale:1,opacity:1,rotation:0", 0.55, "back.out(1.6)");
      if (c.titulo) pop(`#${id} .l-tit`, t0 + 0.3, "y:-40,opacity:0", "y:0,opacity:1", 0.4, "power3.out");
      som("impacto", t0 + 0.1);
      return `<div class="cx centro">${c.titulo ? `<div class="l-tit">${marcar(c.titulo)}</div>` : ""}<div class="im"><img src="${esc(imagens[c.i])}" alt=""/></div>${c.texto ? `<div class="n-txt">${marcar(c.texto)}</div>` : ""}</div>`;
    }
    return "";
  }

  // expectativa nº 1: do gancho pra primeira cena grande (se ela vier depois de uns 3,5 s)
  const primeira = telas.find((c) => Number(c.de) >= 3.5 && (!plano.cta || Number(c.de) < Number(plano.cta.de) - 3));
  if (primeira) SOM.virada(num(primeira.de));

  // zoom e selos
  for (const c of cenas) {
    if (c.tipo === "zoom" && camera) {
      const em = num(c.em), ate = num(c.ate ?? em + 1.2);
      J(`tl.to("#cam",{scale:${Number(c.escala) || 1.14},duration:.22,ease:"power2.out"},${em.toFixed(3)});tl.to("#cam",{scale:1,duration:.45,ease:"power2.inOut"},${ate.toFixed(3)});`);
      som("movCurto", em + 0.1);
    }
    if (c.tipo === "selo") {
      const em = num(c.em), ate = num(c.ate ?? em + 1.4), id = `s${c.i}`;
      const cor = CORES[c.cor] || (c.cor === "marca" || !c.cor ? COR : /^#[0-9a-f]{6}$/i.test(c.cor) ? c.cor : COR);
      html.push(`<div class="selo ${c.onde === "meio" || CAIXA ? "meio" : ""}" data-layout-allow-overlap id="${id}" style="background:${cor};${cor === CORES.amarelo ? "color:#2a1d00" : ""}">${marcar(c.texto)}</div>`);
      pop(`#${id}`, em, "scale:0,rotation:-14,opacity:0", "scale:1,rotation:-4,opacity:1", 0.38, "back.out(3)");
      sai(`#${id}`, ate);
      som("muda", em + 0.05);
    }
    if (c.tipo === "dupla") {
      // frase pequena + palavra grande em serifa itálica, entrando no tempo exato da palavra
      const em = num(c.em), ate = num(c.ate ?? em + 2), id = `d${c.i}`, g = String(c.grande);
      const cima = PREM && camera;
      const fs = Math.max(72, Math.min(cima ? 156 : 180, Math.floor(930 / Math.max(1, g.length * 0.43))));
      html.push(`<div class="dp ${cima ? "cima" : "peito"}" id="${id}">${c.pequena ? `<div class="dp-p">${marcar(c.pequena)}</div>` : ""}<div class="dp-g" style="font-size:${fs}px">${esc(g)}</div></div>`);
      pop(`#${id}`, em, 'opacity:0,y:30,scale:.92,filter:"blur(16px)"', 'opacity:1,y:0,scale:1,filter:"blur(0px)"', 0.32, "power3.out");
      J(`tl.to("#${id}",{opacity:0,duration:.18},${Math.max(em + 0.5, ate - 0.18).toFixed(3)});`);
      som("corte", em);
    }
    if (c.tipo === "logo") {
      const em = num(c.em), ate = num(c.ate ?? em + 3), id = `l${c.i}`;
      logos.push(`<div class="ico" id="${id}"><img src="${esc(imagens[c.i])}" alt=""/></div>`);
      pop(`#${id}`, em, "scale:.3,opacity:0,y:30", "scale:1,opacity:1,y:0", 0.35, "back.out(2)");
      J(`tl.to("#${id}",{opacity:0,y:-20,duration:.25},${ate.toFixed(3)});`);
      som("texto", em);
    }
  }

  // caixinha de pergunta (copiada da caixinha real do Instagram): fixa no topo desde o 1º quadro
  if (CAIXA) {
    const cx = plano.caixinha || {};
    html.push(`<div id="cxq"><div class="hd"><span>${esc(cx.pedido || "Manda sua pergunta! Sobre qualquer coisa")}</span></div><div class="q">${esc(cx.pergunta || "")}</div></div>`);
    if (plano.cta) J(`tl.to("#cxq",{opacity:0,y:-30,duration:.3},${(num(plano.cta.de) - 0.05).toFixed(3)});`);
  }

  // chamada final
  if (plano.cta) {
    const c = plano.cta, de = num(c.de), palavra = String(c.palavra || "").toUpperCase().slice(0, 16);
    SOM.virada(de); // expectativa: o riser termina na entrada da chamada
    if (camera && de > bolhaAte + 0.05) naBolha(de);
    if (!camera) J(`tl.to("#bg",{opacity:1,duration:.3},${de.toFixed(3)});`);
    INIT.push('gsap.set("#bc",{opacity:0});');
    J(`tl.set("#bc",{opacity:1},${de.toFixed(3)});`);
    html.push(`<div class="B" id="bc"><div id="cta1">${marcar(c.titulo || "COMENTA A PALAVRA")}</div>${palavra ? `<div id="cword"><b>${esc(palavra)}</b></div>` : ""}${c.presente ? `<div id="gift">${marcar(c.presente)}</div>` : ""}${c.texto ? `<div id="ctxt">${marcar(c.texto)}</div>` : ""}</div>`);
    pop("#cta1", de + 0.15, "y:-60,opacity:0", "y:0,opacity:1", 0.45, "back.out(2)");
    if (palavra) {
      pop("#cword", de + 0.5, "scale:2.5,opacity:0", "scale:1,opacity:1", 0.4, "power4.out");
      som("impacto", de + 0.55);
      html.push(`<div id="cbox"><div id="cav"></div><div id="cin"><span id="cph">Adicione um comentário…</span><span id="ctext"></span></div><div id="csend">Publicar</div></div><div id="arrow" data-layout-allow-overlap>⬇</div>`);
      pop("#cbox", de + 0.9, "y:120,opacity:0", "y:0,opacity:1", 0.45, "back.out(1.8)");
      INIT.push('gsap.set("#ctext",{textContent:""});');
      const t1 = de + 1.5;
      for (let k = 0; k <= palavra.length; k++) {
        J(`tl.set("#ctext",{textContent:${JSON.stringify(palavra.slice(0, k))}},${(t1 + k * 0.08).toFixed(3)});`);
      }
      som("digitar", t1); // 1 som por trecho digitado, nunca 1 por letra
      const fimDig = t1 + palavra.length * 0.08 + 0.15;
      J(`tl.set("#cph",{opacity:0},${t1.toFixed(3)});tl.fromTo("#csend",{scale:1},{scale:1.35,duration:.15,yoyo:true,repeat:1,immediateRender:false},${fimDig.toFixed(3)});`);
      som("sucesso", fimDig);
      J(`tl.to("#arrow",{opacity:1,duration:.2},${(de + 1.2).toFixed(3)});tl.to("#arrow",{y:18,duration:.3,yoyo:true,repeat:${Math.max(1, Math.floor((D - de - 1.4) / 0.3))},ease:"sine.inOut"},${(de + 1.4).toFixed(3)});`);
      INIT.push('gsap.set("#arrow",{opacity:0});');
    }
    if (c.presente) { pop("#gift", de + 1.6, "y:-160,rotation:-20,opacity:0", "y:0,rotation:-5,opacity:1", 0.5, "bounce.out"); som("texto", de + 1.6); }
    if (c.texto) pop("#ctxt", de + 1.1, "y:30,opacity:0", "y:0,opacity:1", 0.4, "power3.out");
  }

  // legenda palavra a palavra (com as correções que o Claude passou: "Cloud" → "Claude")
  const corr = plano.correcoes || {};
  // "palavra@segundo" troca só aquela ocorrência (a palavra que começa perto desse segundo)
  const pontuais = Object.entries(corr).filter(([k]) => /@\d+(?:[.,]\d+)?$/.test(k)).map(([k, v]) => { const [w, t] = k.split("@"); return { w: w.toLowerCase(), t: Number(t.replace(",", ".")), v }; });
  palavras = palavras.map((w) => {
    const limpa0 = w.w.replace(/[.,?!:;]+$/, "").toLowerCase();
    const pt = pontuais.find((c) => c.w === limpa0 && Math.abs(w.s - c.t) <= 0.6);
    if (pt) return { ...w, w: pt.v };
    if (corr[w.w] !== undefined) return { ...w, w: corr[w.w] };
    const limpa = w.w.replace(/[.,?!:;]+$/, ""), pont = w.w.slice(limpa.length);
    return corr[limpa] !== undefined ? { ...w, w: corr[limpa] === "" ? "" : corr[limpa] + pont } : w;
  }).filter((w) => w.w.trim());
  const dest = new Set((plano.destaques || []).map((x) => String(x).toLowerCase()));
  const chips = (w) => dest.has(w.toLowerCase().replace(/[^\p{L}\p{N}%]/gu, ""));
  const blocos = [];
  let cur = [];
  for (const w of palavras) {
    if (cur.length && (cur.length === 3 || w.s - cur.at(-1).e > 0.5)) { blocos.push(cur); cur = []; }
    cur.push(w);
    if (/[.,?!:;]$/.test(w.w)) { blocos.push(cur); cur = []; }
  }
  if (cur.length) blocos.push(cur);
  const caps = [];
  const fimLeg = D;
  // a legenda some quando a dupla ou o título já estão dizendo a frase (e, no premium, durante o gancho)
  const mudo = cenas.filter((c) => c.tipo === "dupla" || c.tipo === "titulo").map((c) => [Number(c.em ?? c.de), Number(c.ate ?? (c.tipo === "dupla" ? Number(c.em) + 2 : c.ate))]);
  if (PREM && plano.gancho) mudo.push([0, Number(plano.gancho.ate ?? 3.5)]);
  const divididas = cenas.filter((c) => c.tipo === "dividida").map((c) => [Number(c.de), Number(c.ate)]);
  const dentroDe = (t, faixas) => faixas.some(([a, b]) => t >= a - 0.05 && t < b);
  blocos.forEach((b, i) => {
    const st = b[0].s;
    if (st >= fimLeg || dentroDe(st + 0.05, mudo)) return;
    let en = blocos[i + 1] ? blocos[i + 1][0].s : Math.min(D, b.at(-1).e + 0.4);
    en = Math.min(Math.max(en, st + 0.2), b.at(-1).e + 0.6, fimLeg);
    const fim = mudo.find(([a]) => a > st && a < en); // corta a legenda quando a dupla entra
    if (fim) en = Math.max(st + 0.15, fim[0]);
    const costura = estilo === "real" && dentroDe(st + 0.05, divididas) ? " seam" : "";
    caps.push(`<div class="cap${costura}" id="c${i}"><span class="ln">${b.map((w, j) => `<span class="w${chips(w.w) ? " chip" : ""}" id="w${i}_${j}">${esc(w.w.replace(/[,;]+$/, ""))}</span>`).join(" ")}</span></div>`);
    J(`tl.set("#c${i}",{opacity:1},${st.toFixed(3)});tl.fromTo("#c${i}",{y:14,scale:.94},{y:0,scale:1,duration:.13,ease:"back.out(3)",immediateRender:false},${st.toFixed(3)});tl.set("#c${i}",{opacity:0},${en.toFixed(3)});`);
    if (estilo !== "classico") return; // karaokê amarelo só no clássico; os outros estilos têm legenda limpa
    b.forEach((w, j) => {
      if (chips(w.w)) return;
      const nx = b[j + 1] ? b[j + 1].s : en;
      J(`tl.set("#w${i}_${j}",{color:"${DEST}"},${w.s.toFixed(3)});tl.set("#w${i}_${j}",{color:"#FFFFFF"},${nx.toFixed(3)});`);
    });
  });
  INIT.push('gsap.set(".cap",{opacity:0});');

  // fundo vivo + barra de progresso
  J(`tl.fromTo("#bar",{scaleX:0},{scaleX:1,duration:${D},ease:"none",immediateRender:false},0);` +
    `tl.fromTo("#g1",{x:0,y:0},{x:180,y:140,duration:${(D / 2).toFixed(2)},yoyo:true,repeat:1,ease:"sine.inOut",immediateRender:false},0);` +
    `tl.fromTo("#g2",{x:0,y:0},{x:-160,y:-180,duration:${(D / 2).toFixed(2)},yoyo:true,repeat:1,ease:"sine.inOut",immediateRender:false},0);`);
  if (camera) INIT.push(`gsap.set("#camw",{clipPath:"circle(1500px at ${FX}px ${FY}px)",transformOrigin:"${FX}px ${FY}px",filter:"blur(0px) brightness(1)"});gsap.set("#cam",{clipPath:"inset(0px 0px 0px 0px)"});gsap.set("#ring",{scale:.6,opacity:0});gsap.set("#bg",{opacity:0});`);
  INIT.push('gsap.set("#flash",{opacity:0});');

  const audio = [`<audio id="voz" src="assets/voz.wav" data-start="0" data-duration="${D}" data-track-index="5" data-volume="1"></audio>`];
  SOM.finalizar().forEach(([f, t, v], i) => audio.push(`<audio id="x${i}" src="assets/sfx/${f}" data-start="${t.toFixed(3)}" data-track-index="${10 + i}" data-volume="${v}"></audio>`));

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=1080, height=1920"/>
<title>${esc(plano.titulo || "Vídeo")}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@600;800&display=swap"/>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<style>
@font-face { font-family:"Bebas"; src:url("assets/fontes/BebasNeue-Regular.ttf"); }
@font-face { font-family:"InterV"; src:url("assets/fontes/Inter.ttf"); font-weight:100 900; }
@font-face { font-family:"Serifa"; src:url("assets/fontes/InstrumentSerif-Italic.ttf"); }
body { margin:0; background:#000; }
#root { position:relative; width:100%; height:100%; overflow:hidden; background:#05070d; font-family:"Manrope","Segoe UI","Arial Black",sans-serif; color:#fff; }
#bg { position:absolute; inset:0; background:#05070d; }
#bg .grid { position:absolute; inset:0; background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px); background-size:60px 60px;
  -webkit-mask-image:radial-gradient(ellipse 80% 70% at 50% 40%,#000 30%,transparent 80%); }
.glow { position:absolute; width:900px; height:900px; border-radius:50%; filter:blur(110px); opacity:.45; }
#g1 { left:-320px; top:-240px; background:${COR}; } #g2 { right:-360px; bottom:-200px; background:${COR2}; }
#cam { position:absolute; inset:0; transform-origin:${FX}px ${FY}px; }
#camw { position:absolute; inset:0; }
#camw video { width:100%; height:100%; object-fit:cover; display:block; }
#ring { position:absolute; left:${BX - 162}px; top:${BY - 162}px; width:324px; height:324px; border-radius:50%; box-sizing:border-box;
  background:conic-gradient(${COR},${COR2},#ffffff,${COR}); -webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 9px),#000 calc(100% - 8px)); mask:radial-gradient(farthest-side,transparent calc(100% - 9px),#000 calc(100% - 8px)); filter:drop-shadow(0 0 18px ${COR}); }
.B { position:absolute; inset:0; }
.cx { position:absolute; left:70px; right:70px; top:${camera ? 200 : 260}px; bottom:${camera ? 640 : 560}px; display:flex; flex-direction:column; gap:34px; justify-content:center; }
.cx.centro { align-items:center; text-align:center; }
.hl { color:${DEST}; }
.n-num { font-family:"Bebas"; font-size:300px; line-height:.9; letter-spacing:4px; background:linear-gradient(180deg,#fff,${COR}); -webkit-background-clip:text; background-clip:text; color:transparent; filter:drop-shadow(0 0 40px ${COR}88); }
.n-num .hl { -webkit-text-fill-color:${DEST}; }
.n-tit { font-family:"Bebas"; font-size:96px; letter-spacing:4px; line-height:1; }
.n-txt { font-size:46px; font-weight:600; color:#cfd6e4; line-height:1.3; max-width:900px; }
.f-t { font-family:"Bebas"; font-size:138px; line-height:.98; letter-spacing:3px; }
.f-s { font-size:46px; font-weight:600; color:#cfd6e4; line-height:1.3; }
.l-tit { font-family:"Bebas"; font-size:104px; letter-spacing:4px; line-height:1; text-align:center; }
.l-box { display:flex; flex-direction:column; gap:22px; }
.l-it { display:flex; align-items:center; gap:24px; padding:24px 28px; border-radius:28px; background:rgba(12,16,28,.92); border:2px solid rgba(255,255,255,.14); font-size:48px; font-weight:800; line-height:1.15; }
.l-it b { flex:none; width:84px; height:84px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:${COR}; font-family:"Bebas"; font-weight:normal; font-size:60px; padding-top:6px; box-sizing:border-box; }
.cmp-w { display:flex; gap:22px; }
.cmp { flex:1; border-radius:30px; padding:28px; background:rgba(12,16,28,.92); border:3px solid; display:flex; flex-direction:column; gap:18px; }
.cmp.ruim { border-color:#EF4444; } .cmp.bom { border-color:#22C55E; box-shadow:0 0 50px rgba(34,197,94,.35); }
.cmp-t { font-family:"Bebas"; font-size:72px; letter-spacing:3px; line-height:1; }
.cmp-i { font-size:38px; font-weight:800; line-height:1.2; display:flex; gap:12px; }
.cmp.ruim .cmp-i b { color:#EF4444; } .cmp.bom .cmp-i b { color:#22C55E; }
.im { width:860px; max-height:760px; border-radius:36px; overflow:hidden; box-shadow:0 30px 80px rgba(0,0,0,.6); background:#111; }
.im img { width:100%; height:100%; object-fit:cover; display:block; }
#hook { position:absolute; left:0; right:0; top:150px; text-align:center; }
#hook.meio { top:640px; }
#hk1 { display:inline-block; font-family:"Bebas"; font-size:100px; letter-spacing:4px; background:rgba(5,7,13,.85); padding:8px 30px 0; border-radius:22px; }
#hk2 { display:inline-block; font-family:"Bebas"; font-size:128px; letter-spacing:3px; color:${TXT_GANCHO}; padding:10px 34px 0; border-radius:24px; background:${COR}; margin-top:8px; max-width:960px; }
#hk2 .hl { color:${TXT_GANCHO === "#ffffff" ? DEST : "#ffffff"}; }
.selo { position:absolute; left:50%; top:330px; transform:translateX(-50%); white-space:nowrap; font-family:"Bebas"; font-size:110px; letter-spacing:3px; padding:10px 34px 0; border-radius:24px; box-shadow:0 14px 50px rgba(0,0,0,.55); }
.selo.meio { top:760px; }
#cta1 { position:absolute; left:40px; right:40px; top:200px; text-align:center; font-family:"Bebas"; font-size:116px; letter-spacing:6px; line-height:1; }
#cword { position:absolute; left:0; right:0; top:340px; text-align:center; white-space:nowrap; }
#cword b { font-family:"Bebas"; font-weight:normal; font-size:280px; line-height:1; letter-spacing:8px; background:linear-gradient(180deg,#ffffff,${COR} 65%); -webkit-background-clip:text; background-clip:text; color:transparent; filter:drop-shadow(0 12px 0 rgba(0,0,0,.45)) drop-shadow(0 0 50px ${COR}99); }
#ctxt { position:absolute; left:80px; right:80px; top:640px; text-align:center; font-size:50px; font-weight:800; line-height:1.25; }
#gift { position:absolute; left:50%; top:820px; transform:translateX(-50%); white-space:nowrap; font-family:"Bebas"; font-size:84px; letter-spacing:3px; padding:12px 30px 0; border-radius:24px; background:#22C55E; color:#052e16; box-shadow:0 0 60px rgba(34,197,94,.6); }
#cbox { position:absolute; left:50px; right:50px; top:1060px; height:130px; border-radius:65px; background:#fff; display:flex; align-items:center; gap:22px; padding:0 22px; box-sizing:border-box; box-shadow:0 20px 60px rgba(0,0,0,.55); }
#cav { width:86px; height:86px; border-radius:50%; flex:none; background:linear-gradient(135deg,#F58529,#DD2A7B,#8134AF); }
#cin { position:relative; flex:1; font-size:46px; color:#111; height:60px; font-family:"Segoe UI",system-ui,sans-serif; }
#cph { position:absolute; left:0; top:0; color:#9ca3af; } #ctext { position:absolute; left:0; top:0; font-weight:700; }
#csend { font-family:"Segoe UI",system-ui,sans-serif; font-weight:700; font-size:44px; color:#0095F6; }
#arrow { position:absolute; left:500px; top:1200px; font-size:80px; color:${DEST}; }
#caps { position:absolute; left:0; right:0; top:${camera ? 1440 : 1430}px; height:170px; }
.cap { position:absolute; left:40px; right:40px; top:0; text-align:center; font-size:72px; font-weight:800; line-height:1.08; text-shadow:0 5px 18px rgba(0,0,0,.95),0 0 4px #000; }
.w { display:inline-block; margin:0 6px; }
.chip { padding:0 16px; border-radius:16px; text-shadow:none; background:${COR}; }
#bar { position:absolute; left:0; bottom:0; width:1080px; height:12px; transform-origin:left center; background:linear-gradient(90deg,${COR},${COR2}); }
#camd { position:absolute; inset:0; }
#shade { display:none; position:absolute; inset:0; pointer-events:none; }
#ov { position:absolute; inset:0; pointer-events:none; }
#flash { position:absolute; inset:0; background:#fff; pointer-events:none; }
/* cena cheia por cima da câmera */
.B.A { background:radial-gradient(circle at 88% 8%,${COR}44,transparent 42%),radial-gradient(ellipse 90% 40% at 50% 108%,${COR2}40,transparent 70%),#05060b; }
/* vidro: conteúdo num cartão de vidro sobre o rosto desfocado */
.B.V .cx { left:56px; right:56px; top:430px; bottom:auto; min-height:560px; padding:56px 46px; box-sizing:border-box; border-radius:44px;
  background:linear-gradient(165deg,rgba(40,48,72,.72),rgba(12,15,26,.86)); border:1.5px solid rgba(255,255,255,.14);
  box-shadow:inset 0 -40px 80px -40px ${COR}88,0 40px 100px rgba(0,0,0,.55); }
.B.V .l-it, .B.V .cmp { background:rgba(255,255,255,.05); border-color:rgba(255,255,255,.12); }
/* tela dividida: imagem real em cima dissolvendo no rosto */
.dv { position:absolute; left:0; top:0; width:1080px; height:960px; overflow:hidden; background:#000;
  -webkit-mask-image:linear-gradient(180deg,#000 0,#000 700px,rgba(0,0,0,.55) 840px,transparent 960px); mask-image:linear-gradient(180deg,#000 0,#000 700px,rgba(0,0,0,.55) 840px,transparent 960px); }
.kb { position:absolute; inset:0; transform-origin:50% 45%; }
.mv { width:100%; height:100%; object-fit:cover; display:block; }
.bx { position:absolute; box-sizing:border-box; border:1.5px solid rgba(125,249,255,.55); background:rgba(125,249,255,.06); }
.bx .c { position:absolute; width:26px; height:26px; border-color:#7DF9FF; border-style:solid; border-width:0; }
.bx .tl { left:-3px; top:-3px; border-left-width:5px; border-top-width:5px; } .bx .tr { right:-3px; top:-3px; border-right-width:5px; border-top-width:5px; }
.bx .bl { left:-3px; bottom:-3px; border-left-width:5px; border-bottom-width:5px; } .bx .br { right:-3px; bottom:-3px; border-right-width:5px; border-bottom-width:5px; }
.bx .lab { position:absolute; left:-3px; top:-52px; white-space:nowrap; font-family:"InterV"; font-weight:800; font-size:26px; letter-spacing:1px; color:#fff; background:rgba(8,12,24,.85); border:1.5px solid #7DF9FF; border-radius:10px; padding:6px 14px; }
/* título: cartão preto */
.tt { position:absolute; inset:0; background:#000; }
.tglow { position:absolute; left:140px; top:420px; width:800px; height:800px; border-radius:50%; background:radial-gradient(circle,${COR}5c,transparent 65%); }
.ticonw { position:absolute; left:340px; top:560px; width:400px; height:400px; border-radius:90px; overflow:hidden; background:#0b1428; display:flex; align-items:center; justify-content:center; box-shadow:0 0 120px ${COR}88,0 40px 80px rgba(0,0,0,.8); }
.ticonw img { width:100%; height:100%; object-fit:contain; } .ticonw img[src$=".svg"] { width:55%; height:55%; }
.tname { position:absolute; left:40px; right:40px; top:1040px; text-align:center; font-family:"InterV"; font-weight:800; font-size:110px; letter-spacing:-3px; line-height:1.05; }
.tsub { position:absolute; left:0; right:0; top:1190px; text-align:center; font-family:Consolas,"Courier New",monospace; font-size:34px; letter-spacing:10px; color:${clarear(COR, 0.35)}; }
.tt.semicone .tname { top:760px; } .tt.semicone .tsub { top:910px; } .tt.semicone .tglow { top:300px; }
/* dupla: frase pequena + palavra grande em serifa itálica */
.dp { position:absolute; left:0; right:0; text-align:center; }
.dp.peito { top:1380px; }
.dp.peito::before { content:""; position:absolute; left:-10%; right:-10%; top:-120px; height:520px; background:radial-gradient(ellipse 50% 50% at 50% 50%,rgba(0,0,0,.62),transparent 75%); z-index:-1; }
.dp.cima { top:190px; }
.dp-p { font-family:"InterV"; font-weight:600; font-size:48px; color:#fff; text-shadow:0 2px 0 #000,0 3px 18px rgba(0,0,0,.9); }
.dp-g { font-family:"Serifa"; line-height:1.02; color:#fff; white-space:nowrap; text-shadow:0 3px 0 rgba(0,0,0,.6),0 6px 40px rgba(0,0,0,.85); }
.dp.cima .dp-g { background:linear-gradient(90deg,#ffffff,${clarear(COR, 0.25)} 55%,${COR2}); -webkit-background-clip:text; background-clip:text; color:transparent; text-shadow:none; filter:drop-shadow(0 6px 24px rgba(0,0,0,.6)); }
/* logos das ferramentas citadas */
#icos { position:absolute; left:0; right:0; top:${CAIXA ? 640 : 560}px; display:flex; justify-content:center; gap:34px; }
.ico { width:130px; height:130px; border-radius:34px; background:#fff; display:flex; align-items:center; justify-content:center; overflow:hidden; box-shadow:0 12px 30px rgba(0,0,0,.25); }
.ico img { width:70%; height:70%; object-fit:contain; } .ico img[src$=".jpg"], .ico img[src$=".png"] { width:100%; height:100%; object-fit:cover; }
/* ===== estilo premium: cor de cinema, legenda no topo, serifa ===== */
.est-premium #camw video { filter:brightness(.84) contrast(1.1) saturate(.78); }
.est-premium #shade { display:block; background:linear-gradient(180deg,rgba(6,12,34,.62) 0,rgba(6,12,34,0) 30%),radial-gradient(ellipse 85% 75% at 50% 50%,transparent 55%,rgba(0,0,0,.55)); }
.est-premium #caps { top:250px; }
.est-premium.narr #caps { top:1430px; }
.est-premium .cap { font-family:"InterV"; font-weight:600; font-size:56px; letter-spacing:-.5px; text-shadow:0 3px 20px rgba(0,0,0,.95),0 0 4px #000; }
.est-premium .chip { background:none; padding:0 4px; font-family:"Serifa"; font-weight:normal; font-size:1.3em; color:${clarear(COR, 0.3)}; text-shadow:0 3px 20px rgba(0,0,0,.95); }
.est-premium #hk1 { font-family:"InterV"; font-weight:600; font-size:52px; letter-spacing:0; background:none; padding:0; text-shadow:0 3px 18px rgba(0,0,0,.9); }
.est-premium #hk2 { font-family:"Serifa"; font-size:150px; letter-spacing:0; line-height:1.05; padding:0 10px; background:linear-gradient(90deg,#fff,${clarear(COR, 0.25)} 55%,${COR2}); -webkit-background-clip:text; background-clip:text; color:transparent; filter:drop-shadow(0 6px 24px rgba(0,0,0,.6)); }
.est-premium #hk2 .hl { color:inherit; }
.est-premium .A .cx { top:420px; }
.est-premium .n-num { font-family:"InterV"; font-weight:200; font-size:260px; letter-spacing:-8px; }
.est-premium .n-tit, .est-premium .l-tit, .est-premium .f-t, .est-premium .cmp-t { font-family:"Serifa"; letter-spacing:0; }
.est-premium .l-it, .est-premium .cmp { font-family:"InterV"; font-weight:600; background:linear-gradient(165deg,rgba(40,48,72,.72),rgba(12,15,26,.86)); border:1.5px solid rgba(255,255,255,.14); border-radius:36px; }
.est-premium #cword b { font-family:"Serifa"; letter-spacing:0; }
/* ===== estilo real: legenda curta com tarja ===== */
.est-real .cap { font-family:"InterV"; font-weight:700; font-size:50px; letter-spacing:-.3px; text-shadow:0 2px 0 #000,0 0 12px rgba(0,0,0,.9); }
.est-real .cap .ln { display:inline-block; background:rgba(0,0,0,.55); padding:4px 18px 8px; border-radius:12px; }
.est-real .cap.seam { top:-458px; }
.est-real .chip { background:none; padding:0; color:#7DF9FF; }
.est-real #camw video { filter:brightness(.95) contrast(1.08) saturate(.9); }
/* ===== estilo caixinha: caixinha do Instagram + legenda limpa ===== */
.est-caixinha #caps { top:1330px; }
.est-caixinha .cap { font-family:"InterV"; font-weight:800; font-size:64px; letter-spacing:-.8px; text-shadow:0 3px 0 rgba(0,0,0,.85),0 0 18px rgba(0,0,0,.6),0 0 4px rgba(0,0,0,.9); }
.est-caixinha .chip { background:none; padding:0; }
#cxq { font-family:"InterV"; font-variation-settings:"opsz" 14; position:absolute; left:141px; top:239px; width:798px; border-radius:22px; background:#fff; overflow:hidden; }
#cxq .hd { height:109px; background:#22262A; display:flex; align-items:center; justify-content:center; padding:0 30px; }
#cxq .hd span { font-weight:600; font-size:32px; color:#fff; white-space:nowrap; }
#cxq .q { min-height:218px; box-sizing:border-box; display:flex; align-items:center; justify-content:center; padding:20px 44px; text-align:center; font-weight:500; font-size:41px; line-height:52px; color:#1c1c1c; }
</style>
</head>
<body>
<div id="root" class="est-${estilo}${camera ? "" : " narr"}" data-composition-id="main" data-start="0" data-width="1080" data-height="1920" data-duration="${D}">
  <div id="bg"><div class="glow" id="g1" data-layout-allow-overflow></div><div class="glow" id="g2" data-layout-allow-overflow></div><div class="grid"></div>
    ${html.filter((h) => h.startsWith('<div class="B"')).join("\n    ")}
  </div>
  ${camera ? `<div id="cam"><div id="camd"><div id="camw"><video id="main" src="assets/main.mp4" muted playsinline data-start="0" data-duration="${D}" data-track-index="0"></video></div></div></div>\n  <div id="shade"></div>\n  <div id="ring"></div>` : ""}
  <div id="ov">${ov.join("\n    ")}</div>
  ${logos.length ? `<div id="icos">${logos.join("")}</div>` : ""}
  ${html.filter((h) => !h.startsWith('<div class="B"')).join("\n  ")}
  <section id="layer-caps" class="clip" data-start="0" data-duration="${D}" data-track-index="4" style="position:absolute;inset:0;pointer-events:none"><div id="caps">${caps.join("")}</div></section>
  <div id="bar"></div>
  <div id="flash"></div>
  ${audio.join("\n  ")}
</div>
<script>
${INIT.join("\n")}
const tl = gsap.timeline({ paused: true });
const ft = (s, a, b, p) => tl.fromTo(s, a, Object.assign({ immediateRender: false }, b), p);
${js.join("\n")}
window.__timelines["main"] = tl;
</script>
</body>
</html>
`;
}

export async function montar(ref, { rascunho = false, entregar = true } = {}) {
  const dir = await acharProjeto(ref);
  const base = await lerJSON(path.join(dir, "base.json"));
  const palavras = (await lerJSON(path.join(dir, "palavras.json"), [])) || [];
  const plano = await lerJSON(path.join(dir, "edicao.json"), null);
  if (!plano) throw new Error(`Falta o plano da edição: ${path.join(dir, "edicao.json")}`);
  const erros = validarPlano(plano, base);
  if (erros.length) throw Object.assign(new Error(`O plano tem ${erros.length} problema(s):\n- ${erros.join("\n- ")}`), { erros });
  const marca = (await lerJSON(path.join(P.dados, "marca.json"), {})) || {};

  const hf = path.join(dir, "hf"), assets = path.join(hf, "assets");
  await fs.mkdir(path.join(assets, "sfx"), { recursive: true });
  await fs.mkdir(path.join(assets, "fontes"), { recursive: true });
  for (const f of await fs.readdir(path.join(AQUI, "sfx"))) await fs.copyFile(path.join(AQUI, "sfx", f), path.join(assets, "sfx", f));
  for (const f of await fs.readdir(path.join(AQUI, "fontes"))) if (/\.ttf$/i.test(f)) await fs.copyFile(path.join(AQUI, "fontes", f), path.join(assets, "fontes", f));
  // imagens, vídeos e logos que as cenas usam: tudo vai pra dentro de hf/assets
  const imagens = {};
  const levar = async (arq, nome) => {
    if (/^https?:/.test(arq)) return arq;
    const destino = `${nome}${path.extname(arq).toLowerCase()}`;
    await fs.copyFile(arq, path.join(assets, destino));
    return `assets/${destino}`;
  };
  const logo = async (rede) => { await fs.copyFile(path.join(AQUI, "logos", LOGOS[rede]), path.join(assets, LOGOS[rede])); return `assets/${LOGOS[rede]}`; };
  for (const [i, c] of (plano.cenas || []).entries()) {
    if ((c.modelo === "imagem" || c.tipo === "dividida" || c.tipo === "logo") && c.arquivo) imagens[i] = await levar(c.arquivo, `img${i}`);
    else if (c.tipo === "logo" && LOGOS[c.rede]) imagens[i] = await logo(c.rede);
    if (c.tipo === "titulo") {
      if (c.icone) imagens[`${i}_icone`] = await levar(c.icone, `icone${i}`);
      else if (LOGOS[c.rede]) imagens[`${i}_icone`] = await logo(c.rede);
    }
  }
  await fs.writeFile(path.join(hf, "index.html"), montarHtml(base, plano, palavras, marca, imagens), "utf8");
  if (!existsSync(path.join(hf, "hyperframes.json"))) {
    await gravarJSON(path.join(hf, "hyperframes.json"), { $schema: "https://hyperframes.heygen.com/schema/hyperframes.json", paths: { blocks: "compositions", components: "compositions/components", assets: "assets" }, media: { autoProxy: true } });
    await gravarJSON(path.join(hf, "meta.json"), { id: base.id, name: base.id, createdAt: new Date().toISOString() });
    await gravarJSON(path.join(hf, "package.json"), { name: "video", private: true, type: "module" });
  }

  // confere a composição antes de gastar tempo renderizando
  try { await rodar("npx", ["--yes", HYPERFRAMES, "check"], { cwd: hf, tempo: 10 * 60_000 }); }
  catch (e) {
    const achados = String(e.out || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => /^✗|^Fix:/.test(l)).slice(0, 12);
    throw new Error(`A conferência do HyperFrames achou problema na edição: ${achados.join(" | ") || e.message}. Ajuste o edicao.json e rode de novo.`);
  }

  const bruto = path.join(dir, "render.mp4");
  await rodar("npx", ["--yes", HYPERFRAMES, "render", "--quality", rascunho ? "draft" : "delivery", "--output", bruto], { cwd: hf, tempo: 90 * 60_000 });
  const final = path.join(dir, "final.mp4");
  // nivela em -14 LUFS e garante tamanho bom pra postar
  await ffmpeg(["-i", bruto, "-c:v", "libx264", "-crf", rascunho ? "28" : "21", "-preset", "medium", "-pix_fmt", "yuv420p", "-af", "loudnorm=I=-14:TP=-1.5:LRA=9", "-ar", "48000", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", final], { tempo: 60 * 60_000 });
  await fs.rm(bruto, { force: true }); // o render cru não serve mais: libera espaço
  const info = await sondar(final);
  const tam = (await fs.stat(final)).size;
  if (Math.abs(info.dur - base.dur) > 0.6) throw new Error(`O vídeo final ficou com ${info.dur.toFixed(1)} s, mas a edição tem ${base.dur} s. Algo deu errado no render.`);
  await folha(final, path.join(dir, "conferencia.jpg"), 8);

  // capa do Reels com a marca (se falhar, o vídeo sai mesmo assim com a capa automática do Instagram)
  let capa = null, avisoCapa = null;
  if (!rascunho && plano.capa !== false) {
    try { capa = await gerarCapa(dir, { video: final, plano, marca }); }
    catch (e) { avisoCapa = `Não deu pra fazer a capa: ${e.message}`; }
  }

  let item = null;
  if (entregar && !rascunho) {
    const id = novoId(plano.titulo || base.id);
    const destino = path.join(P.conteudo, id);
    await fs.mkdir(destino, { recursive: true });
    await fs.copyFile(final, path.join(destino, "video.mp4"));
    const story = plano.story === true; // Story: só Instagram, sem capa, some em 24 h
    if (capa && !story) await fs.copyFile(capa, path.join(destino, "capa.jpg"));
    await gravarJSON(path.join(destino, "item.json"), {
      titulo: plano.titulo || base.id,
      ...(story ? { story: true } : {}),
      legenda: plano.legenda || {},
      redes: story ? { instagram: true, tiktok: false } : plano.redes || { instagram: true, tiktok: true },
      automacao: plano.automacao || { ativa: false },
      primeiroComentario: plano.primeiroComentario || "",
      quando: plano.quando || null,
      origem: "claude",
    });
    item = id;
    await gravarJSON(path.join(dir, "entrega.json"), { item: id, em: new Date().toISOString() });
    if (plano.pauta) await new Pauta(P).ligar(String(plano.pauta), id).catch(() => {});
  }
  const avisoStory = plano.story === true && (info.dur > 60 || tam > 100 * 1048576) ? "Story aceita vídeo de até 60 segundos e 100 MB. Encurte a edição antes de agendar." : null;
  return { ok: true, projeto: dir, final, segundos: +info.dur.toFixed(2), mb: +(tam / 1048576).toFixed(1), conferencia: path.join(dir, "conferencia.jpg"), capa, ...(avisoCapa ? { avisoCapa } : {}), ...(avisoStory ? { avisoStory } : {}), item };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(AQUI, "montar.mjs")) {
  const a = process.argv.slice(2);
  if (!a[0]) { console.error("Uso: node ferramentas/video/montar.mjs <projeto> [--rascunho] [--sem-entregar]"); process.exit(1); }
  montar(a[0], { rascunho: a.includes("--rascunho"), entregar: !a.includes("--sem-entregar") })
    .then((r) => console.log(JSON.stringify(r, null, 2)))
    .catch((e) => { console.error(JSON.stringify({ ok: false, erro: e.message })); process.exit(1); });
}

export { montarHtml };

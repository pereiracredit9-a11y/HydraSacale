// Gera um carrossel do Instagram (PNG 1080x1350) a partir de um roteiro em JSON e já cria o post no estúdio.
// Com "formato": "story" gera Stories (PNG 1080x1920, um post por slide, só Instagram).
// Usa o Chrome ou o Edge que já estão no computador (sem instalar nada).
//
//   node ferramentas/carrossel.mjs roteiro.json
//
// Roteiro (o Claude escreve):
// {
//   "estilo": "tweet" | "escuro" | "urgente",
//   "titulo": "nome do post no estúdio",
//   "slides": [
//     { "tipo": "capa",  "titulo": "3 erros que *fazem o cliente sumir*", "subtitulo": "arrasta pro lado" },
//     { "tipo": "texto", "numero": "01", "titulo": "Demorar pra responder", "texto": "Quem pede orçamento fala com 3 empresas." },
//     { "tipo": "lista", "titulo": "O que fazer", "itens": ["Responder em 5 minutos", "Mandar o próximo passo"] },
//     { "tipo": "cta",   "titulo": "Comenta *QUERO*", "texto": "que eu te mando o modelo no direct" }
//   ],
//   "imagem": "caminho/ou/https://… (opcional, aparece no estilo urgente)",
//   "legenda": { "instagram": "…", "tiktok": "…" },
//   "redes": { "instagram": true, "tiktok": false },
//   "automacao": { "ativa": true, "palavra": "QUERO", "mensagem": "Oi! Aqui está…" },
//   "primeiroComentario": "",
//   "quando": null,
//   "pauta": "id da ideia da Pauta (opcional: a ideia vira 'Virou post' e fica ligada ao post)",
//   "formato": "carrossel" (padrão) | "story"
// }
// Story: cada slide vira um Story separado (1080x1920, com respiro em cima e embaixo pra interface do Instagram),
// título "<titulo> (1/N)", sem legenda, só Instagram. Se tiver "quando", cada Story sai 1 minuto depois do anterior.
// Texto entre *asteriscos* sai destacado.
import { promises as fs, existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFile } from "node:child_process";
import { pastas, novoId, lerJSON, gravarJSON } from "../lib/util.mjs";
import { quandoValido, somaMinutos } from "../public/js/agenda.mjs";
import { Pauta } from "../lib/pauta.mjs";

const P = pastas();
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const marcar = (t) => esc(t).replace(/\*([^*]+)\*/g, "<mark>$1</mark>").replace(/\n/g, "<br>");

export function acharNavegador() {
  if (process.env.NAVEGADOR && existsSync(process.env.NAVEGADOR)) return process.env.NAVEGADOR;
  const local = process.env.LOCALAPPDATA || "";
  const lista = process.platform === "win32" ? [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    path.join(local, "Google/Chrome/Application/chrome.exe"),
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  ] : process.platform === "darwin" ? [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
  ] : ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge", "/snap/bin/chromium"];
  return lista.find((c) => existsSync(c)) || null;
}

export function foto(navegador, html, saida, largura = 1080, altura = 1350) {
  return new Promise((resolve, reject) => {
    const perfil = path.join(os.tmpdir(), `estudio-chrome-${process.pid}`);
    execFile(navegador, [
      "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
      `--user-data-dir=${perfil}`, `--window-size=${largura},${altura}`, "--force-device-scale-factor=1",
      "--virtual-time-budget=6000", `--screenshot=${saida}`, `file:///${html.replace(/\\/g, "/")}`,
    ], { timeout: 60_000 }, (erro) => (erro && !existsSync(saida) ? reject(erro) : resolve()));
  });
}

function css(marca, estilo, story = false) {
  const altura = story ? 1920 : 1350;
  const cor = /^#[0-9a-f]{6}$/i.test(marca.cor || "") ? marca.cor : "#2952E3";
  const temas = {
    tweet: { fundo: "#FFFFFF", texto: "#0F1521", suave: "#5B6474", marca: cor, grifo: "#FFE14D", grifoTexto: "#0F1521" },
    escuro: { fundo: "#0E1424", texto: "#F2F5FA", suave: "#9AA6BC", marca: cor, grifo: cor, grifoTexto: "#FFFFFF" },
    urgente: { fundo: "#FFFFFF", texto: "#0F1521", suave: "#5B6474", marca: "#D92D20", grifo: "#FFE14D", grifoTexto: "#0F1521" },
  };
  const t = temas[estilo] || temas.tweet;
  return `
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Manrope:wght@500;600;700;800&display=swap');
:root{--avatar:${cor};--fundo:${t.fundo};--texto:${t.texto};--suave:${t.suave};--marca:${t.marca};--grifo:${t.grifo};--grifoTexto:${t.grifoTexto}}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:${altura}px;overflow:hidden;background:var(--fundo)}
body{font-family:Manrope,"Segoe UI","Helvetica Neue",Arial,sans-serif;color:var(--texto)}
.s{width:1080px;height:${altura}px;padding:${story ? "250px 92px 300px" : "96px 92px 0"};display:flex;flex-direction:column;position:relative}
.cab{display:flex;align-items:center;gap:22px;margin-bottom:56px}
.av{width:92px;height:92px;border-radius:50%;background:var(--avatar);color:#fff;display:grid;place-items:center;font:800 36px Manrope,sans-serif;overflow:hidden;flex:none}
.av img{width:100%;height:100%;object-fit:cover}
.nm{font:800 36px/1.1 Manrope,sans-serif;display:flex;align-items:center;gap:10px}
.nm svg{width:32px;height:32px}
.us{font:500 30px Manrope,sans-serif;color:var(--suave)}
.corpo{flex:1;display:flex;flex-direction:column;gap:34px;min-height:0;overflow:hidden}
.fit{overflow:hidden}
h1{font:800 104px/1.02 "Bricolage Grotesque","Segoe UI",sans-serif;letter-spacing:-.03em;margin:0}
h2{font:800 76px/1.06 "Bricolage Grotesque","Segoe UI",sans-serif;letter-spacing:-.025em;margin:0}
p{font:500 52px/1.38 Manrope,sans-serif;margin:0;color:var(--texto)}
.sub{font:600 38px/1.3 Manrope,sans-serif;color:var(--suave)}
mark{background:linear-gradient(transparent 12%,var(--grifo) 12%,var(--grifo) 92%,transparent 92%);color:var(--grifoTexto);padding:0 .12em;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.num{font:800 190px/0.9 "Bricolage Grotesque",sans-serif;color:var(--marca);opacity:.22;margin-bottom:-30px}
.escuro .num{opacity:.5}
ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:34px}
li{font:600 50px/1.28 Manrope,sans-serif;display:grid;grid-template-columns:56px 1fr;gap:18px;align-items:start}
li b{width:56px;height:56px;border-radius:14px;background:var(--marca);color:#fff;display:grid;place-items:center;font:800 30px Manrope,sans-serif;margin-top:2px}
.pe{height:120px;display:flex;align-items:center;justify-content:space-between;font:700 28px Manrope,sans-serif;color:var(--suave)}
.barra{position:absolute;left:0;right:0;bottom:0;height:16px;background:var(--marca)}
.urg{display:flex;align-items:center;gap:16px;color:#D92D20;font:800 46px "Bricolage Grotesque",sans-serif;letter-spacing:.02em}
.urg svg{width:52px;height:52px}
.img{border-radius:28px;overflow:hidden;background:#EEF1F5;flex:none;max-height:520px}
.img img{width:100%;height:100%;object-fit:cover;display:block}
.cta-box{border:4px solid var(--marca);border-radius:36px;padding:56px;display:flex;flex-direction:column;gap:26px}
.escuro .cta-box{background:rgba(255,255,255,.04)}
`;
}

const SELO = '<svg viewBox="0 0 24 24"><path fill="#1D9BF0" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34z"/><path fill="#fff" d="M10.6 16.2l-3.7-3.7 1.4-1.4 2.3 2.3 5.3-5.3 1.4 1.4z"/></svg>';
const SIRENE = '<svg viewBox="0 0 24 24" fill="#D92D20"><path d="M7 18v-6a5 5 0 0 1 10 0v6h1.5v2h-13v-2zm4-9.9V6h2v2.1A4 4 0 0 1 16 12h-2a2 2 0 0 0-2-2V8.1z"/><path d="M3.3 6.7l1.4-1.4 1.6 1.6-1.4 1.4zM17.7 6.9l1.6-1.6 1.4 1.4-1.6 1.6zM11 2h2v2.5h-2z"/></svg>';

function slideHtml(sl, i, total, roteiro, marca, imagemSrc) {
  const estilo = roteiro.estilo || "tweet";
  const story = roteiro.formato === "story";
  const nome = marca.nome || "Sua marca";
  const usuario = marca.usuario ? `@${String(marca.usuario).replace(/^@/, "")}` : "";
  const ini = nome.split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase();
  const avatar = marca.foto || marca.logo;
  const cab = `<div class="cab"><div class="av">${avatar ? `<img src="${esc(avatar)}">` : esc(ini)}</div><div><div class="nm">${esc(nome)}${estilo !== "escuro" && marca.verificado === true ? SELO : ""}</div><div class="us">${esc(usuario)}</div></div></div>`;
  let corpo = "";
  if (sl.tipo === "capa") {
    corpo = `${estilo === "urgente" ? `<div class="urg">${SIRENE}URGENTE:</div>` : ""}
      <div class="fit" style="flex:1;display:flex;flex-direction:column;justify-content:${estilo === "urgente" ? "flex-start" : "center"};gap:30px">
        <h1>${marcar(sl.titulo)}</h1>${sl.subtitulo ? `<div class="sub">${marcar(sl.subtitulo)}</div>` : ""}
      </div>
      ${estilo === "urgente" && imagemSrc ? `<div class="img"><img src="${esc(imagemSrc)}"></div>` : ""}`;
  } else if (sl.tipo === "lista") {
    corpo = `<div class="fit" style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:48px"><h2>${marcar(sl.titulo)}</h2><ul>${(sl.itens || []).map((t, k) => `<li><b>${k + 1}</b><span>${marcar(t)}</span></li>`).join("")}</ul></div>`;
  } else if (sl.tipo === "cta") {
    corpo = `<div class="fit" style="flex:1;display:flex;flex-direction:column;justify-content:center"><div class="cta-box"><h1>${marcar(sl.titulo)}</h1>${sl.texto ? `<p>${marcar(sl.texto)}</p>` : ""}</div></div>`;
  } else {
    corpo = `${sl.numero ? `<div class="num">${esc(sl.numero)}</div>` : ""}<h2>${marcar(sl.titulo || "")}</h2><div class="fit" style="flex:1"><p>${marcar(sl.texto || "")}</p></div>`;
  }
  // uma chamada por post: se o último slide pede comentário, o rodapé não pede "link na bio"
  const pedeComentario = (roteiro.slides || []).some((x) => x.tipo === "cta");
  const rodape = i === 0 && total > 1 ? "arrasta pro lado" : marca.linkBio && !pedeComentario ? "link na bio" : nome;
  // no Story o rodapé fica de fora: embaixo o Instagram põe "Enviar mensagem" (e não tem "arrasta" nem contador)
  const pe = story ? "" : `<div class="pe"><span>${esc(rodape)}</span><span>${total > 1 ? `${i + 1}/${total}` : ""}</span></div>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>${css(marca, estilo, story)}</style></head>
<body class="${estilo}"><div class="s">${cab}<div class="corpo">${corpo}</div>${pe}${estilo !== "escuro" ? '<div class="barra"></div>' : ""}</div>
<script>
// encolhe o texto até caber: nunca corta palavra pra fora do slide
document.fonts.ready.then(()=>{for(const el of document.querySelectorAll('.fit')){const alvos=el.querySelectorAll('h1,h2,p,li,.sub');let g=0;while(el.scrollHeight>el.clientHeight+2&&g<40){alvos.forEach(a=>{const f=parseFloat(getComputedStyle(a).fontSize);a.style.fontSize=(f*0.95)+'px'});g++}}document.body.dataset.pronto='1'});
</script></body></html>`;
}

async function avisoDaLinha(roteiro) {
  if (roteiro.formato !== "story") return null;
  const cfg = (await lerJSON(path.join(P.dados, "config.json"), {})) || {};
  return cfg.linha === "ghl" ? "Atenção: na linha GoHighLevel o estúdio não agenda Story. As imagens ficaram prontas em conteudo/ pra pessoa postar pelo celular (ou peça pra trocar pra linha Zernio)." : null;
}

export async function gerar(arquivoRoteiro) {
  const roteiro = JSON.parse(await fs.readFile(arquivoRoteiro, "utf8"));
  if (!Array.isArray(roteiro.slides) || !roteiro.slides.length) throw new Error("O roteiro precisa de pelo menos 1 slide.");
  const story = roteiro.formato === "story";
  if (roteiro.formato && !["story", "carrossel"].includes(roteiro.formato)) throw new Error('O "formato" do roteiro precisa ser "carrossel" ou "story".');
  if (roteiro.slides.length > 10) throw new Error(story ? "No máximo 10 Stories por roteiro." : "O Instagram aceita até 10 slides.");
  if (story && roteiro.quando && !quandoValido(roteiro.quando)) throw new Error('O "quando" precisa estar no formato AAAA-MM-DDTHH:mm.');
  const navegador = acharNavegador();
  if (!navegador) throw new Error("Não achei Chrome nem Edge no computador. Instale o Google Chrome ou passe o caminho em NAVEGADOR.");
  const marca = (await lerJSON(path.join(P.dados, "marca.json"), {})) || {};
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "carrossel-"));
  let imagemSrc = null;
  if (roteiro.imagem) imagemSrc = /^https?:/.test(roteiro.imagem) ? roteiro.imagem : `file:///${path.resolve(path.dirname(arquivoRoteiro), roteiro.imagem).replace(/\\/g, "/")}`;
  const total = roteiro.slides.length;
  const titulo = roteiro.titulo || roteiro.slides[0].titulo?.replace(/\*/g, "") || (story ? "Story" : "Carrossel");
  let pauta = null;
  const ligar = async (id) => {
    if (roteiro.pauta) pauta = await new Pauta(P).ligar(String(roteiro.pauta), id).then(() => "ligada").catch((e) => `não liguei a ideia: ${e.message}`);
  };

  // Story: um post por slide, em pé (1080x1920), só Instagram, sem legenda
  if (story) {
    const ids = [];
    for (let i = 0; i < total; i++) {
      const tit = total > 1 ? `${titulo} (${i + 1}/${total})` : titulo;
      const id = novoId(tit);
      const destino = path.join(P.conteudo, id);
      await fs.mkdir(destino, { recursive: true });
      const html = path.join(tmp, `${i + 1}.html`);
      await fs.writeFile(html, slideHtml(roteiro.slides[i], i, total, roteiro, marca, imagemSrc), "utf8");
      await foto(navegador, html, path.join(destino, "01.png"), 1080, 1920);
      await gravarJSON(path.join(destino, "item.json"), {
        titulo: tit.slice(0, 120), story: true, legenda: {}, redes: { instagram: true, tiktok: false },
        automacao: { ativa: false }, primeiroComentario: "",
        quando: roteiro.quando ? somaMinutos(roteiro.quando, i) : null, origem: "claude",
      });
      ids.push(id);
    }
    await fs.rm(tmp, { recursive: true, force: true });
    await ligar(ids[0]);
    const aviso = await avisoDaLinha(roteiro);
    return { ids, id: ids[0], formato: "story", stories: total, ...(pauta ? { pauta } : {}), ...(aviso ? { aviso } : {}) };
  }

  const id = novoId(roteiro.titulo || roteiro.slides[0].titulo || "carrossel");
  const destino = path.join(P.conteudo, id);
  await fs.mkdir(destino, { recursive: true });
  for (let i = 0; i < total; i++) {
    const html = path.join(tmp, `${i + 1}.html`);
    await fs.writeFile(html, slideHtml(roteiro.slides[i], i, total, roteiro, marca, imagemSrc), "utf8");
    await foto(navegador, html, path.join(destino, `${String(i + 1).padStart(2, "0")}.png`));
  }
  await fs.rm(tmp, { recursive: true, force: true });
  await gravarJSON(path.join(destino, "item.json"), {
    titulo,
    legenda: roteiro.legenda || {},
    redes: roteiro.redes || { instagram: true, tiktok: false },
    automacao: roteiro.automacao || { ativa: false },
    primeiroComentario: roteiro.primeiroComentario || "",
    quando: roteiro.quando || null,
    origem: "claude",
  });
  // veio de uma ideia da Pauta: marca a ideia como feita e liga ao post
  await ligar(id);
  return { id, pasta: destino, slides: total, ...(pauta ? { pauta } : {}) };
}

if (process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join("ferramentas", "carrossel.mjs"))) {
  const arq = process.argv[2];
  if (!arq) { console.error("Uso: node ferramentas/carrossel.mjs roteiro.json"); process.exit(1); }
  gerar(arq).then((r) => console.log(JSON.stringify({ ok: true, ...r }))).catch((e) => { console.error(JSON.stringify({ ok: false, erro: e.message })); process.exit(1); });
}

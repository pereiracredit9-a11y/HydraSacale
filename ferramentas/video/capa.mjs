// Capa do Reels com a marca: um quadro do próprio vídeo, escurecido embaixo, com o título nas cores da marca.
//
//   node ferramentas/video/capa.mjs <projeto> [--em 4.2]
//
// O montar.mjs chama sozinho no fim e entrega a capa.jpg junto do vídeo. O texto e o momento vêm do
// edicao.json: "capa": { "em": 4.2, "linha1": "SEU CLIENTE SOME?", "linha2": "FAZ ISSO HOJE", "imagem": "foto.jpg" }.
// Sem "capa", usa o gancho e um quadro da câmera LIMPA (sem legenda nem animação) logo depois dele.
// Vídeo narrado (sem câmera) e sem "imagem": fundo nas cores da marca.
// O texto fica no miolo da tela, porque o perfil do Instagram corta a capa em 3:4 (some o topo e o pé).
import path from "node:path";
import { promises as fs, existsSync } from "node:fs";
import { ffmpeg, sondar, acharProjeto, lerJSON, gravarJSON, P, AQUI } from "./comum.mjs";
import { acharNavegador, foto } from "../carrossel.mjs";

const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const marcar = (t) => esc(t).replace(/\*([^*]+)\*/g, '<span class="hl">$1</span>').replace(/\n/g, "<br/>");
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const luminancia = (hex) => { const [r, g, b] = rgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

export function capaHtml({ linha1, linha2, marca, comFundo = true }) {
  const COR = /^#[0-9a-f]{6}$/i.test(marca.cor || "") ? marca.cor : "#2952E3";
  const TXT = luminancia(COR) > 0.45 ? "#0b0620" : "#ffffff";
  const nome = marca.nome || "";
  const usuario = marca.usuario ? `@${String(marca.usuario).replace(/^@/, "")}` : "";
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: "Bebas"; src: url("BebasNeue-Regular.ttf"); }
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:1080px; height:1920px; overflow:hidden; background:#000; }
.fundo { position:absolute; inset:0; ${comFundo ? 'background:url("quadro.jpg") center/cover no-repeat;' : `background:radial-gradient(ellipse 80% 45% at 50% 30%, ${COR}88 0%, transparent 70%), radial-gradient(ellipse 70% 40% at 80% 95%, ${COR}55 0%, transparent 70%), #07070b;`} }
.sombra { position:absolute; inset:0; background:linear-gradient(180deg, rgba(0,0,0,0) 30%, rgba(0,0,0,.55) 55%, rgba(0,0,0,.88) 85%); }
.bloco { position:absolute; left:60px; right:60px; top:${comFundo ? 1130 : 900}px; text-align:center; }
.l1 { font-family:"Bebas"; font-size:150px; line-height:.95; letter-spacing:2px; color:#fff; text-shadow:0 6px 30px rgba(0,0,0,.6); }
.l1 .hl, .l2 .hl { color:${COR}; ${TXT === "#0b0620" ? "" : "filter:brightness(1.35);"} }
.l2 { display:inline-block; margin-top:22px; font-family:"Bebas"; font-size:110px; line-height:1; letter-spacing:2px; color:${TXT}; background:${COR}; padding:16px 36px 6px; border-radius:26px; max-width:960px; }
.l2 .hl { color:#fff; filter:none; }
.assina { position:absolute; left:0; right:0; top:${comFundo ? 1600 : 1560}px; text-align:center; font-family:Arial, sans-serif; font-weight:700; font-size:34px; color:rgba(255,255,255,.92); letter-spacing:.5px; }
.assina b { display:inline-block; width:14px; height:14px; border-radius:50%; background:${COR}; margin:0 14px 4px 0; vertical-align:middle; }
</style></head><body>
<div class="fundo"></div><div class="sombra"></div>
<div class="bloco">${linha1 ? `<div class="l1">${marcar(linha1)}</div>` : ""}${linha2 ? `<div class="l2">${marcar(linha2)}</div>` : ""}</div>
${nome || usuario ? `<div class="assina"><b></b>${esc(usuario || nome)}</div>` : ""}
<script>
// encolhe o título até caber no miolo (o perfil corta o pé da capa)
const b = document.querySelector(".bloco"); let t = 150, t2 = 110;
while (b.getBoundingClientRect().bottom > ${comFundo ? 1575 : 1530} && t > 70) { t -= 6; t2 = Math.max(60, t2 - 4); document.querySelector(".l1") && (document.querySelector(".l1").style.fontSize = t + "px"); document.querySelector(".l2") && (document.querySelector(".l2").style.fontSize = t2 + "px"); }
</script>
</body></html>`;
}

export async function gerarCapa(dir, { video, plano = {}, marca = {} } = {}) {
  const navegador = acharNavegador();
  if (!navegador) throw new Error("Não achei Chrome nem Edge no computador pra desenhar a capa.");
  video = video || path.join(dir, "final.mp4");
  const info = await sondar(video);
  const c = plano.capa || {};
  const g = plano.gancho || {};
  // caixinha sem gancho: a pergunta do seguidor é o melhor texto de capa
  const linha1 = c.linha1 ?? g.linha1 ?? (g.linha2 ? "" : plano.caixinha?.pergunta || plano.titulo || "");
  const linha2 = c.linha2 ?? g.linha2 ?? "";
  let em = Number(c.em ?? (Number(g.ate ?? 3.5) + 0.6));
  if (!isFinite(em) || em < 0) em = 1;
  em = Math.min(em, Math.max(0, info.dur - 0.2));
  const pasta = path.join(dir, "capa");
  await fs.mkdir(pasta, { recursive: true });
  const quadro = path.join(pasta, "quadro.jpg");
  await fs.rm(quadro, { force: true });
  const limpo = path.join(dir, "hf", "assets", "main.mp4"); // câmera já cortada e enquadrada, sem nada por cima
  let comFundo = true;
  if (c.imagem) await ffmpeg(["-i", c.imagem, "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920", "-frames:v", "1", "-q:v", "2", quadro]);
  else if (existsSync(limpo)) await ffmpeg(["-ss", String(em), "-i", limpo, "-frames:v", "1", "-q:v", "2", quadro]);
  else comFundo = false;
  await fs.copyFile(path.join(AQUI, "fontes", "BebasNeue-Regular.ttf"), path.join(pasta, "BebasNeue-Regular.ttf"));
  const html = path.join(pasta, "capa.html");
  await fs.writeFile(html, capaHtml({ linha1, linha2, marca, comFundo }), "utf8");
  const png = path.join(pasta, "capa.png");
  await fs.rm(png, { force: true });
  await foto(navegador, html, png, 1080, 1920);
  const saida = path.join(dir, "capa.jpg");
  await ffmpeg(["-i", png, "-q:v", "3", saida]);
  return saida;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(AQUI, "capa.mjs")) {
  const a = process.argv.slice(2);
  if (!a[0]) { console.error("Uso: node ferramentas/video/capa.mjs <projeto> [--em 4.2]"); process.exit(1); }
  (async () => {
    const dir = await acharProjeto(a[0]);
    const plano = (await lerJSON(path.join(dir, "edicao.json"), {})) || {};
    const i = a.indexOf("--em");
    if (i > -1) {
      const em = Number(String(a[i + 1]).replace(",", "."));
      if (!Number.isFinite(em) || em < 0) throw new Error("Use --em com o segundo do vídeo, por exemplo --em 6.5");
      plano.capa = { ...(plano.capa || {}), em };
      await gravarJSON(path.join(dir, "edicao.json"), plano); // montar de novo mantém a capa escolhida
    }
    const marca = (await lerJSON(path.join(P.dados, "marca.json"), {})) || {};
    const capa = await gerarCapa(dir, { plano, marca });
    // já existe post deste vídeo? troca a capa nele
    const entrega = await lerJSON(path.join(dir, "entrega.json"), null);
    let post = null, aviso = null;
    if (entrega?.item) {
      const pasta = path.join(P.conteudo, entrega.item);
      const itemJson = await lerJSON(path.join(pasta, "item.json"), null);
      if (itemJson) {
        await fs.copyFile(capa, path.join(pasta, "capa.jpg"));
        itemJson.capa = "capa.jpg"; itemJson.capaUrl = null; // sobe de novo no próximo envio
        await gravarJSON(path.join(pasta, "item.json"), itemJson);
        post = entrega.item;
        if (itemJson.zernio?.postId && ["agendado", "parcial", "erro"].includes(itemJson.status)) aviso = `O post já está agendado. Pra capa nova chegar no Instagram, reenvie: node ferramentas/estudio.mjs agendar ${entrega.item} ${itemJson.quando}`;
      }
    }
    return { ok: true, capa, post, ...(aviso ? { aviso } : {}) };
  })().then((r) => console.log(JSON.stringify(r))).catch((e) => { console.error(JSON.stringify({ ok: false, erro: e.message })); process.exit(1); });
}

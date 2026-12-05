// HTML da página pública /r/. O painel usa esta mesma função na prévia ao vivo, para as duas não divergirem.
import {NOMES,IDIOMAS,TEXTOS,FIXOS,textosDe,aguardeTexto} from "./redir-idiomas.mjs?v=2";
import {corValida} from "./redir-regras.mjs?v=1";
export const VERSAO_SCRIPT=3;
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const ESTILO=`*{box-sizing:border-box;margin:0;padding:0}[hidden]{display:none!important}
html{background:#07050b;-webkit-text-size-adjust:100%}
body{min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:20px 16px calc(20px + env(safe-area-inset-bottom));color:#fff;font:16px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;text-align:center;overflow-x:hidden}
.fundo,.brilho{position:fixed;inset:0;overflow:hidden;pointer-events:none}
.fundo video,.fundo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scale(1.18);filter:blur(8px) brightness(.5) saturate(1.15)}
.fundo.ofuscado video,.fundo.ofuscado img{filter:blur(22px) brightness(.48) saturate(1.3);transform:scale(1.3)}
.brilho{background:radial-gradient(75% 48% at 8% -4%,color-mix(in srgb,var(--cor) 55%,transparent),transparent 68%),radial-gradient(70% 45% at 104% 104%,color-mix(in srgb,var(--cor) 45%,#5b21b6 40%),transparent 70%),linear-gradient(180deg,#07050b22,#07050baa)}
.brilho:after{content:"";position:absolute;left:50%;top:28%;width:420px;height:420px;margin:-210px;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--cor) 34%,transparent),transparent 65%);animation:pulsar 4.5s ease-in-out infinite}
main{position:relative;width:100%;max-width:390px;display:flex;flex-direction:column;align-items:center;gap:13px;padding:20px 22px 22px;border-radius:32px;background:linear-gradient(180deg,#ffffff17,#ffffff08);border:1px solid #ffffff24;box-shadow:0 30px 80px #000a,inset 0 1px 0 #ffffff1f;backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);animation:subir .6s cubic-bezier(.2,.8,.2,1) both}
.idiomas{display:flex;gap:2px;align-self:flex-end;margin:-8px -10px -8px 0}
.idiomas button{display:grid;place-items:center;width:32px;height:30px;border:0;border-radius:8px;background:transparent;cursor:pointer;opacity:.4;transition:opacity .2s,background .2s}
.idiomas button[aria-pressed=true]{opacity:1;background:#ffffff1a}.idiomas svg{width:18px;height:12px;border-radius:2px}
.avatar{position:relative;width:132px;height:132px;flex:none;display:grid;place-items:center}
.aro{position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,var(--cor),#ffb86b,#a855f7,var(--cor));box-shadow:0 0 44px color-mix(in srgb,var(--cor) 55%,transparent);animation:girar 7s linear infinite}
.foto{position:relative;width:122px;height:122px;border-radius:50%;object-fit:cover;border:4px solid #0b0810;background:#1b1426;display:grid;place-items:center;font-size:48px;font-weight:800}
.selo18{position:absolute;right:-4px;bottom:2px;min-width:44px;height:44px;display:grid;place-items:center;border-radius:50%;background:linear-gradient(145deg,#ff4d4d,#c4004f);border:3px solid #0b0810;font-size:14px;font-weight:900;letter-spacing:-.02em;box-shadow:0 6px 18px #0008}
h1{font-size:28px;line-height:1.12;font-weight:850;letter-spacing:-.025em;overflow-wrap:anywhere;text-wrap:balance;text-shadow:0 2px 18px #0009}
.quem{margin-top:4px;font-size:14px;font-weight:600;color:#ffffffa8;overflow-wrap:anywhere}
.frase{font-size:15px;color:#ffffffd1;overflow-wrap:anywhere;text-wrap:balance}
.verif{position:relative;width:128px;height:128px;flex:none;margin-top:4px}
.verif svg{position:absolute;inset:0;width:100%;height:100%}
.anel{transform:rotate(-90deg);filter:drop-shadow(0 0 8px color-mix(in srgb,var(--cor) 70%,transparent))}
.anel circle{fill:none;stroke-width:6;stroke:#ffffff1c}
.anel .andar{stroke:var(--cor);stroke-linecap:round;stroke-dasharray:289;stroke-dashoffset:289;animation:andar linear forwards;transition:stroke .3s}
.gira{animation:girar 1.1s linear infinite}.gira circle{fill:none;stroke:#ffffff80;stroke-width:1.6;stroke-linecap:round;stroke-dasharray:30 240}
.verif b{position:absolute;inset:0;display:grid;place-items:center;font-size:56px;font-weight:850;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
.check{opacity:0;transform:scale(.6);transition:opacity .25s,transform .45s cubic-bezier(.2,1.6,.4,1)}
.check path{fill:none;stroke:#34f5a4;stroke-width:8;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:70;stroke-dashoffset:70;transition:stroke-dashoffset .5s .12s ease-out}
main[data-estado=ok] .check{opacity:1;transform:none}main[data-estado=ok] .check path{stroke-dashoffset:0}
main[data-estado=ok] .verif b,main[data-estado=ok] .gira,main[data-estado=ok] .ponto{display:none}
main[data-estado=ok] .anel .andar{stroke:#34f5a4;stroke-dashoffset:0;animation:none}
.status{display:flex;align-items:center;justify-content:center;gap:9px;font-size:18px;font-weight:750}
.ponto{width:9px;height:9px;border-radius:50%;background:var(--cor);animation:piscar 1s ease-in-out infinite}
main[data-estado=ok] .status{color:#5dffb8}main[data-estado=ok] .texto{visibility:hidden}
.texto{font-size:13.5px;color:#ffffffa3;max-width:30ch;overflow-wrap:anywhere}
.manual{width:100%;min-height:54px;display:grid;place-items:center;padding:14px 16px;border-radius:17px;background:linear-gradient(120deg,var(--cor),color-mix(in srgb,var(--cor) 55%,#7c3aed));color:#fff;font-weight:800;font-size:15px;text-decoration:none;text-shadow:0 1px 6px #0007;box-shadow:0 14px 34px color-mix(in srgb,var(--cor) 40%,transparent);overflow-wrap:anywhere}
.manual:active{transform:scale(.98)}a:focus-visible,button:focus-visible{outline:3px solid #fff;outline-offset:3px}
.selo{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#ffffff73}
noscript p{font-size:13px;color:#ffffffa8}
@keyframes andar{to{stroke-dashoffset:0}}@keyframes girar{to{rotate:360deg}}
@keyframes subir{from{opacity:0;translate:0 18px}}@keyframes pulsar{50%{opacity:.55;scale:1.12}}@keyframes piscar{50%{opacity:.25}}
@media (max-height:740px){body{padding-top:12px;padding-bottom:12px}main{gap:9px;padding-top:16px;padding-bottom:16px}.avatar{width:100px;height:100px}.foto{width:92px;height:92px;font-size:34px}.selo18{min-width:36px;height:36px;font-size:12px}.verif{width:100px;height:100px}.verif b{font-size:42px}h1{font-size:23px}}
@media (prefers-reduced-motion:reduce){.aro,.gira,.brilho:after,main,.ponto{animation:none!important}.check,.check path{transition:none}.fundo video{display:none}}`;

export const documento=(titulo,corpo,{script="",cor="",lang="pt-BR",fundo=""}={})=>`<!doctype html><html lang="${lang}" style="--cor:${corValida(cor)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#07050b"><title>${esc(titulo)}</title><style>${ESTILO}</style></head><body>${fundo}<div class="brilho" aria-hidden="true"></div>${corpo}${script}</body></html>`;

// Bandeiras desenhadas: o emoji de bandeira não aparece no Windows.
const estrelas=Array.from({length:12},(_,i)=>`<circle cx="${(12+5*Math.sin(i*Math.PI/6)).toFixed(1)}" cy="${(8-5*Math.cos(i*Math.PI/6)).toFixed(1)}" r=".85" fill="#fc0"/>`).join("");
const BANDEIRAS={
  en:'<path fill="#fff" d="M0 0h24v16H0z"/><path stroke="#b22234" stroke-width="2.3" d="M0 1.2h24M0 5.7h24M0 10.3h24M0 14.8h24"/><path fill="#3c3b6e" d="M0 0h11v8H0z"/><path stroke="#fff" stroke-width="1" stroke-linecap="round" stroke-dasharray="0 3" d="M1.5 1.8h9M3 4h7M1.5 6.2h9"/>',
  es:'<path fill="#039" d="M0 0h24v16H0z"/>'+estrelas,
  pt:'<path fill="#009b3a" d="M0 0h24v16H0z"/><path fill="#fedf00" d="m12 2 10 6-10 6L2 8z"/><circle cx="12" cy="8" r="3.4" fill="#002776"/>',
};

// previa: {idioma, estado:"ok"|"verificando", videoSrc}. Na prévia não há script nem navegação.
export function renderRedirect({nome,usuario,avatar,link},{previa}={}){
  const titulo=link.titulo||nome||"Hydra",foto=link.foto||avatar,seg=link.espera||5,textos=textosDe(link.textos);
  const idioma=previa&&IDIOMAS.includes(previa.idioma)?previa.idioma:"pt",ok=previa?.estado==="ok",t=textos[idioma]||TEXTOS.pt;
  const arroba=link.arroba!==false&&usuario?"@"+String(usuario).replace(/^@/,""):"";
  const quem=[nome&&nome!==titulo?nome:"",arroba].filter(Boolean).join(" · ");
  const videoSrc=previa?previa.videoSrc:link.video,poster=link.poster?` poster="${esc(link.poster)}"`:"";
  const midia=videoSrc?`<video muted autoplay loop playsinline preload="auto" disableremoteplayback aria-hidden="true"${poster} src="${esc(videoSrc)}"></video>`:link.poster?`<img src="${esc(link.poster)}" alt="">`:"";
  // Com movimento reduzido o vídeo some e fica a capa.
  const capa=videoSrc&&link.poster?`<img src="${esc(link.poster)}" alt="" style="z-index:-1">`:"";
  const fundo=midia?`<div class="fundo${link.ofuscar!==false?" ofuscado":""}">${capa}${midia}</div>`:"";
  const imagem=foto?`<img class="foto" src="${esc(foto)}" alt="" width="122" height="122">`:`<span class="foto" aria-hidden="true">${esc([...String(nome||titulo)][0]?.toUpperCase()||"H")}</span>`;
  const corpo=`<main id="redir" data-espera="${seg}" data-textos="${esc(JSON.stringify(textos))}" data-estado="${ok?"ok":"verificando"}">
<nav class="idiomas" aria-label="Language">${IDIOMAS.map(i=>`<button type="button" id="redirIdioma-${i}" aria-label="${NOMES[i]}" title="${NOMES[i]}" aria-pressed="${i===idioma}"><svg viewBox="0 0 24 16" aria-hidden="true">${BANDEIRAS[i]}</svg></button>`).join("")}</nav>
<div class="avatar"><span class="aro" aria-hidden="true"></span>${imagem}${link.maior18!==false?'<span class="selo18" title="18+">18+</span>':""}</div>
<div><h1>${esc(titulo)}</h1>${quem?`<p class="quem">${esc(quem)}</p>`:""}</div>${link.frase?`<p class="frase">${esc(link.frase)}</p>`:""}
<div class="verif" aria-hidden="true"><svg class="anel" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle class="andar" cx="50" cy="50" r="46" style="animation-duration:${seg}s"/></svg><svg class="gira" viewBox="0 0 100 100"><circle cx="50" cy="50" r="38"/></svg><svg class="check" viewBox="0 0 100 100"><path d="m29 52 14 14 29-31"/></svg><b id="redirNumero">${seg}</b></div>
<p class="status"><i class="ponto" aria-hidden="true"></i><span id="redirStatus" role="status">${esc(ok?t.verificado:t.verificando)}</span></p>
<p class="texto" id="redirTexto">${esc(aguardeTexto(t.aguarde,seg))}</p>
<a class="manual" id="redirManual" href="${previa?"#":esc(link.destino)}" rel="noopener noreferrer nofollow">${esc(t.botao)}</a>
<span class="selo" id="redirSelo">${FIXOS[idioma].selo}</span>
${previa?"":"<noscript><p>JavaScript off: use o botão / use the button.</p></noscript>"}</main>`;
  return documento(titulo,corpo,{cor:link.cor,fundo,lang:idioma==="pt"?"pt-BR":idioma,script:previa?"":`<script type="module" src="/js/redir-public.mjs?v=${VERSAO_SCRIPT}"></script>`});
}
export const renderIndisponivel=()=>documento("Link indisponível",`<main><h1>Este link não está disponível</h1><p class="frase">Ele pode ter sido desligado ou o endereço está incompleto. Confira com quem enviou.</p><p class="texto" lang="en">This link is not available.</p><p class="texto" lang="es">Este enlace no está disponible.</p></main>`,{cor:"#7464ec"});

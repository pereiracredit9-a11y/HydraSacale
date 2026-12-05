// Redirecionador da Hydra Priv: página pública /r/<página>/<link>, contagem de cliques e dados do painel.
// O destino sai sempre do que o dono salvou; nada vindo do endereço (?url= etc.) é lido.
import path from "node:path";
import {BioPriv} from "./bio-priv.mjs";
import {extrairImagens} from "./bio-publico-cache.mjs";
import {lerJSON,gravarJSON} from "./util.mjs";
export {destinoRedirect,normalizarLinks} from "./bio-redirect-links.mjs";

const VERSAO_SCRIPT=1;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const ESTILO=`*{box-sizing:border-box;margin:0}[hidden]{display:none!important}
body{min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px 18px;background-color:#07060d;background-image:radial-gradient(70% 45% at 15% 0,#7464ec4d,transparent 70%),radial-gradient(60% 40% at 100% 100%,#2dd4bf26,transparent 70%);color:#f5f5f7;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center}
main{width:100%;max-width:380px;display:flex;flex-direction:column;align-items:center;gap:16px;padding:30px 22px;border:1px solid #ffffff1f;border-radius:24px;background:#ffffff0d;backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
.foto{width:88px;height:88px;border-radius:50%;object-fit:cover;border:2px solid #7464ec;display:grid;place-items:center;font-size:34px;font-weight:700;background:#1b1830}
h1{font-size:20px;overflow-wrap:anywhere}.sub{color:#b9b6c9;font-size:14px;overflow-wrap:anywhere}
.anel{position:relative;width:112px;height:112px;margin:auto}.anel svg{width:100%;height:100%;transform:rotate(-90deg)}
.anel circle{fill:none;stroke-width:7;stroke:#ffffff1a}.anel .andar{stroke:#8f81ff;stroke-linecap:round;stroke-dasharray:289;stroke-dashoffset:289;animation:andar linear forwards}
.anel b{position:absolute;inset:0;display:grid;place-items:center;font-size:36px;font-variant-numeric:tabular-nums}
@keyframes andar{to{stroke-dashoffset:0}}
section{width:100%;display:flex;flex-direction:column;gap:12px}
.caixa{display:flex;align-items:center;gap:14px;width:100%;min-height:68px;padding:16px;border-radius:16px;border:1px solid #ffffff2e;background:#12101f;color:inherit;font:600 16px system-ui,sans-serif;cursor:pointer;text-align:left;-webkit-tap-highlight-color:transparent}
.caixa:focus-visible,a:focus-visible{outline:3px solid #8f81ff;outline-offset:3px}
.marca{flex:none;width:32px;height:32px;border-radius:9px;border:2px solid #8a869e;display:grid;place-items:center;transition:background .25s,border-color .25s}
.marca svg{width:22px;height:22px;fill:none;stroke:#04140d;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:30;stroke-dashoffset:30;transition:stroke-dashoffset .5s .2s}
.caixa[aria-checked=true] .marca{background:#34d399;border-color:#34d399}.caixa[aria-checked=true] .marca svg{stroke-dashoffset:0}
.selo{color:#8f8ba3;font-size:12px;letter-spacing:.04em}a{color:#b6adff;padding:10px;display:inline-block}
@media (prefers-reduced-motion:reduce){.marca,.marca svg{transition:none}}`;

const documento=(titulo,corpo,script="")=>`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#07060d"><title>${esc(titulo)}</title><style>${ESTILO}</style></head><body>${corpo}${script}</body></html>`;

export function renderRedirect({nome,avatar,link}){
  const titulo=link.titulo||nome||"Seu acesso",foto=link.foto||avatar,seg=link.espera;
  const imagem=foto?`<img class="foto" src="${esc(foto)}" alt="" width="88" height="88">`:`<span class="foto" aria-hidden="true">${esc([...String(nome||titulo)][0]?.toUpperCase()||"H")}</span>`;
  return documento(titulo,`<main id="redir" data-espera="${seg}">${imagem}<div><h1>${esc(titulo)}</h1>${nome&&nome!==titulo?`<p class="sub">${esc(nome)}</p>`:""}</div>
<section id="redirEspera"><div class="anel"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle class="andar" cx="50" cy="50" r="46" style="animation-duration:${seg}s"/></svg><b id="redirNumero" role="timer">${seg}</b></div><p class="sub">Carregando, aguarde um instante…</p></section>
<section id="redirCartao" hidden><h2 class="sub">Confirme que você é humano</h2><button type="button" class="caixa" id="redirCaixa" role="checkbox" aria-checked="false"><span class="marca" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span><span>Sou humano</span></button><p class="sub" id="redirStatus" role="status">Toque na caixa para continuar.</p><span class="selo">Verificação Hydra</span></section>
<a id="redirManual" href="${esc(link.destino)}" rel="noopener noreferrer nofollow" hidden>Se não abrir, toque aqui</a>
<noscript><p class="sub">Ative o JavaScript ou <a href="${esc(link.destino)}" rel="noopener noreferrer nofollow">abra o link por aqui</a>.</p></noscript></main>`,`<script type="module" src="/js/redir-public.mjs?v=${VERSAO_SCRIPT}"></script>`);
}
export const renderIndisponivel=()=>documento("Link indisponível",`<main><span class="foto" aria-hidden="true">H</span><h1>Este link não está disponível</h1><p class="sub">Ele pode ter sido desligado ou o endereço está incompleto. Confira com quem enviou.</p></main>`);

const filas=new Map();
function emFila(chave,fn){
  const run=(filas.get(chave)||Promise.resolve()).catch(()=>{}).then(fn);filas.set(chave,run);
  return run.finally(()=>{if(filas.get(chave)===run)filas.delete(chave);});
}
// Contador sem tabela nova: uma linha pequena por link em estudio_plataforma_config (migração 020).
// O update só vale se o valor ainda for o lido, para duas instâncias não apagarem o clique uma da outra.
export function contadorCliques(manager){
  const arquivo=path.join(manager.base.dados,"bio-redirect-cliques.json"),chave=(p,l)=>"bio-redir:"+p+":"+l;
  const tabela=()=>manager.db.from("estudio_plataforma_config");
  async function somarNuvem(k){
    for(let tentativa=0;tentativa<5;tentativa++){
      const {data,error}=await tabela().select("valor").eq("chave",k).maybeSingle();if(error)return false;
      const agora=new Date().toISOString();
      if(!data){const r=await tabela().insert({chave:k,valor:{n:1},atualizado_em:agora});if(!r.error)return true;if(r.error.code!=="23505")return false;continue;}
      const n=Number(data.valor?.n)||0,r=await tabela().update({valor:{n:n+1},atualizado_em:agora}).eq("chave",k).eq("valor->>n",String(n)).select("chave");
      if(r.error)return false;if(r.data?.length)return true;
    }
    return false;
  }
  return{
    async somar(pagina,link){
      const k=chave(pagina,link);
      try{
        if(manager.cloud)return await emFila(k,()=>somarNuvem(k));
        await emFila(arquivo,async()=>{const d=await lerJSON(arquivo,{});d[k]=(d[k]||0)+1;await gravarJSON(arquivo,d);});return true;
      }catch{return false;}
    },
    // null = contagem indisponível (diferente de zero cliques).
    async ler(pagina,links){
      if(!links.length)return {};
      try{
        let valor;
        if(manager.cloud){const {data,error}=await tabela().select("chave,valor").in("chave",links.map(l=>chave(pagina,l)));if(error)return null;const m=new Map((data||[]).map(r=>[r.chave,Number(r.valor?.n)||0]));valor=k=>m.get(k)||0;}
        else{const d=await lerJSON(arquivo,{});valor=k=>d[k]||0;}
        return Object.fromEntries(links.map(l=>[l,valor(chave(pagina,l))]));
      }catch{return null;}
    },
  };
}

const CABECALHOS={"Content-Type":"text/html; charset=utf-8","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
const resposta=(status,corpo="",cache="no-store")=>({status,cabecalhos:{...CABECALHOS,"Cache-Control":cache},corpo});

export function criarRedirecionador(manager,{agora=()=>Date.now(),ttl=30000}={}){
  const paginas=new Map(),fotos=new Map(),recentes=new Map(),porIp=new Map(),contador=contadorCliques(manager);
  const aparar=(m,n)=>{if(m.size>n)m.delete(m.keys().next().value);};
  async function pagina(slug){
    const hit=paginas.get(slug);if(hit&&agora()-hit.t<ttl)return hit.v;
    const v=await BioPriv.redirecionadoresPublicos(manager,slug);paginas.set(slug,{t:agora(),v});aparar(paginas,500);return v;
  }
  // A foto da página pode pesar centenas de KB: só é relida quando a página é publicada de novo.
  async function avatar(p,slug){
    const k=p.id+"|"+p.em+"|"+slug;if(fotos.has(k))return fotos.get(k);
    const src=extrairImagens({avatar:await BioPriv.avatarPublico(manager,p.id)},slug).config.avatar||"";
    fotos.set(k,src);aparar(fotos,300);return src;
  }
  // No máximo um clique por aparelho e link a cada minuto, e 30 por minuto por aparelho.
  function liberado(ip,link){
    const t=agora(),k=ip+"|"+link;if(t-(recentes.get(k)??-Infinity)<60000)return false;
    const minuto=Math.floor(t/60000),l=porIp.get(ip)||{minuto,n:0};if(l.minuto!==minuto){l.minuto=minuto;l.n=0;}
    porIp.set(ip,l);aparar(porIp,5000);if(++l.n>30)return false;
    recentes.set(k,t);aparar(recentes,5000);return true;
  }
  return{
    limpar(){paginas.clear();},
    async atender({metodo,caminho,cabecalhos={},ip="?"}){
      if(!["GET","HEAD","POST"].includes(metodo))return resposta(405);
      if(metodo==="POST"&&cabecalhos["x-estudio"]!=="1")return resposta(403);
      const m=/^\/r\/([a-z0-9-]{3,60})\/([a-z0-9-]{2,40})\/?$/.exec(String(caminho).split("?")[0]);
      try{
        const p=m&&await pagina(m[1]),link=p&&p.links.find(l=>l.slug===m[2]&&l.ativo);
        if(!link)return resposta(404,renderIndisponivel());
        if(metodo==="POST"){if(liberado(ip,p.id+"|"+link.id))await contador.somar(p.id,link.id);return resposta(204);}
        return resposta(200,renderRedirect({nome:p.nome,avatar:link.foto?"":await avatar(p,m[1]),link}),"public, max-age=0, s-maxage=30, stale-while-revalidate=30");
      }catch{return resposta(503,renderIndisponivel());}
    },
    async painel(bio){
      const cfg=await bio.config(),links=cfg.redirecionadores||[],cliques=await contador.ler(cfg.rascunho.id,links.map(l=>l.id));
      return {atual:cfg.rascunho.id,paginas:await bio.lista(),publicada:cfg.publicada,nome:cfg.rascunho.nome,links:links.map(l=>({...l,cliques:cliques?cliques[l.id]:null}))};
    },
  };
}

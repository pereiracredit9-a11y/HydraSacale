// Redirecionador da Hydra Priv: página pública /r/<página>/<link>, mídia de fundo, contagem de cliques e dados do painel.
// O destino sai sempre do que o dono salvou; nada vindo do endereço (?url= etc.) é lido.
import path from "node:path";
import {BioPriv,codigoRedir} from "./bio-priv.mjs";
import {extrairImagens} from "./bio-publico-cache.mjs";
import {lerJSON,gravarJSON} from "./util.mjs";
import {destinoRedirect} from "./bio-redirect-links.mjs";
import {lerMidia} from "./bio-redirect-midia.mjs";
import {renderRedirect,renderIndisponivel} from "../public/js/redir-pagina.mjs";
export {destinoRedirect,normalizarLinks} from "./bio-redirect-links.mjs";
export {salvarMidia} from "./bio-redirect-midia.mjs";
export {renderRedirect,renderIndisponivel};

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

const CABECALHOS={"Content-Type":"text/html; charset=utf-8","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' https: data:; media-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
const resposta=(status,corpo="",cache="no-store")=>({status,cabecalhos:{...CABECALHOS,"Cache-Control":cache},corpo});

export function criarRedirecionador(manager,{agora=()=>Date.now(),ttl=30000}={}){
  const comCodigo=new Set(),paginas=new Map(),fotos=new Map(),recentes=new Map(),porIp=new Map(),contador=contadorCliques(manager),midia=lerMidia(manager);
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
      if(metodo!=="POST"&&String(caminho).startsWith("/r/_m/"))try{return await midia(String(caminho),cabecalhos.range)||resposta(404);}catch{return resposta(503);}
      const m=/^\/r\/([a-z0-9-]{3,60})\/([a-z0-9-]{2,40})\/?$/.exec(String(caminho).split("?")[0]);
      try{
        const p=m&&await pagina(m[1]),link=p&&p.links.find(l=>l.slug===m[2]&&l.ativo);
        if(!link)return resposta(404,renderIndisponivel());
        if(metodo==="POST"){if(liberado(ip,p.id+"|"+link.id))await contador.somar(p.id,link.id);return resposta(204);}
        // Links salvos antes da conversão do Telegram Web continuam abrindo no aplicativo.
        let destino=link.destino;try{destino=destinoRedirect(destino);}catch{}
        return resposta(200,renderRedirect({nome:p.nome,usuario:p.usuario,avatar:link.foto?"":await avatar(p,m[1]),link:{...link,destino}}),"public, max-age=0, s-maxage=30, stale-while-revalidate=30");
      }catch{return resposta(503,renderIndisponivel());}
    },
    async painel(bio){
      const cfg=await bio.config(),links=cfg.redirecionadores||[],cliques=await contador.ler(cfg.rascunho.id,links.map(l=>l.id));
      // Páginas publicadas antes do código neutro: grava o código uma vez, para o link novo já abrir.
      if(cfg.publicada&&links.length&&!comCodigo.has(cfg.rascunho.id)){try{await bio.espelharRedirecionadores(cfg.rascunho.id,links);comCodigo.add(cfg.rascunho.id);}catch{}}
      return {codigo:codigoRedir(cfg.rascunho.id),atual:cfg.rascunho.id,paginas:await bio.lista(),publicada:cfg.publicada,nome:cfg.rascunho.nome,usuario:cfg.rascunho.usuario,avatar:cfg.rascunho.avatar,links:links.map(l=>({...l,cliques:cliques?cliques[l.id]:null}))};
    },
  };
}

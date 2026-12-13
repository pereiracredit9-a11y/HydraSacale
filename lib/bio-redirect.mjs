// Redirecionador da Hydra Priv: página pública /r/<página>/<link>, mídia de fundo, contagem de cliques e dados do painel.
// O destino sai sempre do que o dono salvou; nada vindo do endereço (?url= etc.) é lido.
import path from "node:path";
import {BioPriv,codigoRedir} from "./bio-priv.mjs";
import {extrairImagens} from "./bio-publico-cache.mjs";
import {lerJSON,gravarJSON} from "./util.mjs";
import {destinoRedirect} from "./bio-redirect-links.mjs";
import {lerMidia} from "./bio-redirect-midia.mjs";
import {renderRedirect,renderIndisponivel} from "../public/js/redir-pagina.mjs";
import {classificar,sinaisDeEntrada,criarToken,tokenValido,lerCookies,cookieToken,paginaSegura,paginaVerificacao,CSP_VERIFICACAO,COOKIE,TTL_MS,redeDoIp,UA_ROBO,protecaoAtiva,estaSuspeito} from "./cloaker.mjs";
export {destinoRedirect,normalizarLinks} from "./bio-redirect-links.mjs";
export {salvarMidia} from "./bio-redirect-midia.mjs";
export {renderRedirect,renderIndisponivel};

const filas=new Map();
function emFila(chave,fn){
  const run=(filas.get(chave)||Promise.resolve()).catch(()=>{}).then(fn);filas.set(chave,run);
  return run.finally(()=>{if(filas.get(chave)===run)filas.delete(chave);});
}
// Janela de 24 horas em faixas horárias. O painel mostra cliques, pessoas e robôs por hora.
export const JANELA_HORAS=24;
const HORA_MS=3600e3;
const chaveHora=ms=>new Date(ms).toISOString().slice(0,13);
export const baseJanela=agora=>Math.floor(agora/HORA_MS)*HORA_MS-(JANELA_HORAS-1)*HORA_MS;
export function serieHoras(mapa,agora){
  const base=baseJanela(agora),out=[];
  for(let i=0;i<JANELA_HORAS;i++)out.push(Math.max(0,Number(mapa?.[chaveHora(base+i*HORA_MS)])||0));
  return out;
}
const somaSerie=a=>a.reduce((x,y)=>x+y,0);
function podarHoras(mapa,agora){
  const limite=chaveHora(baseJanela(agora));
  for(const k of Object.keys(mapa||{}))if(k<limite)delete mapa[k];
  return mapa||{};
}
function contarHoras(mapa,agora){
  const k=chaveHora(agora);mapa[k]=(Number(mapa[k])||0)+1;return podarHoras(mapa,agora);
}
// Contador sem tabela nova: uma linha pequena por link em estudio_plataforma_config (migração 020).
// O update só vale se o valor ainda for o lido, para duas instâncias não apagarem o clique uma da outra.
export function contadorCliques(manager){
  const arquivo=path.join(manager.base.dados,"bio-redirect-cliques.json"),chave=(p,l)=>"bio-redir:"+p+":"+l;
  const tabela=()=>manager.db.from("estudio_plataforma_config");
  const valorDe=(atual,agora)=>({n:Math.max(0,Number(atual?.n)||0)+1,h:contarHoras({...(atual?.h||{})},agora)});
  async function somarNuvem(k){
    for(let tentativa=0;tentativa<5;tentativa++){
      const {data,error}=await tabela().select("valor").eq("chave",k).maybeSingle();if(error)return false;
      const agora=Date.now(),valor=valorDe(data?.valor,agora),iso=new Date(agora).toISOString();
      if(!data){const r=await tabela().insert({chave:k,valor,atualizado_em:iso});if(!r.error)return true;if(r.error.code!=="23505")return false;continue;}
      const n=Number(data.valor?.n)||0,r=await tabela().update({valor,atualizado_em:iso}).eq("chave",k).eq("valor->>n",String(n)).select("chave");
      if(r.error)return false;if(r.data?.length)return true;
    }
    return false;
  }
  const totalDe=v=>Math.max(0,Number(typeof v==="number"?v:v?.n)||0);
  const horasDe=v=>v&&typeof v==="object"?v.h:undefined;
  return{
    async somar(pagina,link){
      const k=chave(pagina,link);
      try{
        if(manager.cloud)return await emFila(k,()=>somarNuvem(k));
        await emFila(arquivo,async()=>{const d=await lerJSON(arquivo,{});d[k]=valorDe(typeof d[k]==="number"?{n:d[k]}:d[k],Date.now());await gravarJSON(arquivo,d);});return true;
      }catch{return false;}
    },
    // null = contagem indisponível (diferente de zero cliques).
    async ler(pagina,links){
      if(!links.length)return {};
      try{
        let valor;
        if(manager.cloud){const {data,error}=await tabela().select("chave,valor").in("chave",links.map(l=>chave(pagina,l)));if(error)return null;const m=new Map((data||[]).map(r=>[r.chave,r.valor]));valor=k=>totalDe(m.get(k));}
        else{const d=await lerJSON(arquivo,{});valor=k=>totalDe(d[k]);}
        return Object.fromEntries(links.map(l=>[l,valor(chave(pagina,l))]));
      }catch{return null;}
    },
    // Total e a série das últimas 24 horas, por link.
    async detalhe(pagina,links){
      if(!links.length)return {};
      try{
        let valores;
        if(manager.cloud){
          const {data,error}=await tabela().select("chave,valor").in("chave",links.map(l=>chave(pagina,l)));
          if(error)return null;
          valores=new Map((data||[]).map(r=>[r.chave,r.valor]));
        }else{const d=await lerJSON(arquivo,{});valores=new Map(links.map(l=>[chave(pagina,l),d[chave(pagina,l)]]));}
        const agora=Date.now();
        return Object.fromEntries(links.map(l=>{
          const v=valores.get(chave(pagina,l)),serie=serieHoras(horasDe(v),agora);
          return [l,{total:totalDe(v),serie,soma24:somaSerie(serie)}];
        }));
      }catch{return null;}
    },
  };
}

const CABECALHOS={"Content-Type":"text/html; charset=utf-8","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow, noarchive","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' https: data:; media-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
const resposta=(status,corpo="",cache="no-store",extras={})=>({status,cabecalhos:{...CABECALHOS,"Cache-Control":cache,...extras},corpo});
const semCorpo=(status,cache="no-store",extras={})=>resposta(status,"",cache,extras);

// Contagem do cloaker: quantos navegadores e quantos robôs passaram por cada link, por hora.
// Na nuvem fica em estudio_plataforma_config; localmente no arquivo da Hydra Priv.
export function contadorCloaker(manager){
  const arquivo=path.join(manager.base.dados,"bio-cloaker.json"),chave=(p,l)=>"bio-cloak:"+p+":"+l;
  const tabela=()=>manager.db.from("estudio_plataforma_config");
  const carregar=async()=>{try{return await lerJSON(arquivo,{});}catch{return {};}};
  const gravar=d=>gravarJSON(arquivo,d).catch(()=>{});
  function aplicar(v,tipo,ua,motivo,agora=Date.now()){
    const x={...v};
    if(tipo==="bot"){x.b=Math.max(0,Number(x.b)||0)+1;x.hb=contarHoras({...(x.hb||{})},agora);if(ua){x.u=String(ua).slice(0,160);x.m=String(motivo||"").slice(0,80);}}
    else{x.h=Math.max(0,Number(x.h)||0)+1;x.hh=contarHoras({...(x.hh||{})},agora);}
    x.e=agora;return x;
  }
  async function somarNuvem(k,tipo,ua,motivo){
    for(let tentativa=0;tentativa<4;tentativa++){
      const {data,error}=await tabela().select("valor").eq("chave",k).maybeSingle();if(error)return false;
      const agora=Date.now(),valor=aplicar({...(data?.valor||{})},tipo,ua,motivo,agora),iso=new Date(agora).toISOString();
      if(!data){const r=await tabela().insert({chave:k,valor,atualizado_em:iso});if(!r.error)return true;if(r.error.code!=="23505")return false;continue;}
      const r=await tabela().update({valor,atualizado_em:iso}).eq("chave",k);if(!r.error)return true;
    }
    return false;
  }
  const vazio=links=>Object.fromEntries(links.map(l=>[l,{humanos:0,robos:0,humanos24:0,robos24:0,serieHumanos:Array(JANELA_HORAS).fill(0),serieRobos:Array(JANELA_HORAS).fill(0),ultimoRobo:null}]));
  return{
    async somar(pagina,link,tipo,ua="",motivo=""){
      const k=chave(pagina,link);
      try{
        if(manager.cloud)return await emFila(k,()=>somarNuvem(k,tipo,ua,motivo));
        await emFila(arquivo,async()=>{const d=await carregar();d[k]=aplicar(d[k]||{},tipo,ua,motivo);await gravar(d);});
        return true;
      }catch{return false;}
    },
    async ler(pagina,links){
      if(!links.length)return {};
      let valores;
      try{
        if(manager.cloud){const {data,error}=await tabela().select("chave,valor").in("chave",links.map(l=>chave(pagina,l)));if(error)return vazio(links);valores=new Map((data||[]).map(r=>[r.chave,r.valor]));}
        else{const d=await carregar();valores=new Map(links.map(l=>[chave(pagina,l),d[chave(pagina,l)]]));}
      }catch{valores=new Map();}
      const agora=Date.now();
      return Object.fromEntries(links.map(l=>{
        const x=valores.get(chave(pagina,l))||{},sh=serieHoras(x.hh,agora),sb=serieHoras(x.hb,agora);
        return [l,{humanos:Math.max(0,Number(x.h)||0),robos:Math.max(0,Number(x.b)||0),humanos24:somaSerie(sh),robos24:somaSerie(sb),serieHumanos:sh,serieRobos:sb,ultimoRobo:x.u?{ua:x.u,motivo:x.m||"",em:Number(x.e)||0}:null}];
      }));
    },
  };
}

export function criarRedirecionador(manager,{agora=()=>Date.now(),ttl=30000}={}){
  const comCodigo=new Set(),paginas=new Map(),fotos=new Map(),recentes=new Map(),porIp=new Map(),contador=contadorCliques(manager),midia=lerMidia(manager),cloaker=contadorCloaker(manager);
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
      const consulta=String(caminho).split("?")[1]||"",limpo=String(caminho).split("?")[0];
      // Verificação do cloaker: assina o cookie do navegador. Robô não executa JS e não chega aqui.
      // O cookie sai preso ao que o JS mediu (idiomas, plugins, núcleos, webdriver, tempo)
      // e à entrada (família do navegador + rede /24). Copiar o cookie não serve.
      const verificacao=/^\/r\/_c\/([a-z0-9-]{3,60})\/([a-z0-9-]{2,40})\/?$/.exec(limpo);
      const m=/^\/r\/([a-z0-9-]{3,60})\/([a-z0-9-]{2,40})\/?$/.exec(limpo);
      try{
        if(verificacao){
          const pv=await pagina(verificacao[1]),lv=pv&&pv.links.find(l=>l.slug===verificacao[2]&&l.ativo);
          if(!lv||!protecaoAtiva(lv))return resposta(404);
          const agenteV=String(cabecalhos["user-agent"]||"");
          // Esta chamada é um fetch() da própria página de verificação, então os
          // cabeçalhos Sec-Fetch dela são de subrecurso (mode same-origin, dest empty).
          // Aqui vale só o que não depende disso: UA de robô, faixa de IP e os sinais.
          if(estaSuspeito(ip))return resposta(204);
          if(UA_ROBO.test(agenteV))return resposta(204);
          if(redeDoIp(ip))return resposta(204);
          const medido=sinaisDeEntrada(new URLSearchParams(consulta).get("s")||"",{ua:agenteV});
          if(!medido.valido)return resposta(204);
          const seguro=/https/i.test(String(cabecalhos["x-forwarded-proto"]||""))||process.env.ESTUDIO_FORCAR_SECURE==="1";
          return semCorpo(204,"no-store",{"Set-Cookie":cookieToken(verificacao[1],verificacao[2],{token:criarToken(verificacao[1],verificacao[2],{ua:agenteV,ip,sinais:medido.texto}),seguro,ttlMs:TTL_MS})});
        }
        const p=m&&await pagina(m[1]),link=p&&p.links.find(l=>l.slug===m[2]&&l.ativo);
        if(!link)return resposta(404,renderIndisponivel());
        if(metodo==="POST"){if(!estaSuspeito(ip)&&liberado(ip,p.id+"|"+link.id))await contador.somar(p.id,link.id);return resposta(204);}
        // Com cloaker: robô vê página neutra; navegador só vê o destino com o cookie assinado.
        if(protecaoAtiva(link)){
          const agente=cabecalhos["user-agent"]||"",cls=classificar({ua:agente,cabecalhos,ip,metodo});
          await cloaker.somar(p.id,link.id,cls.bot?"bot":"humano",agente,cls.motivo).catch(()=>{});
          const privado="private, no-store",extras={Vary:"Cookie, User-Agent"};
          if(cls.bot)return resposta(200,paginaSegura(link.cloaker||{}),privado,extras);
          if(!tokenValido(m[1],m[2],lerCookies(cabecalhos)[COOKIE],{ua:agente,ip}))return resposta(200,paginaVerificacao({pagina:m[1],link:m[2]}),privado,{...extras,"Content-Security-Policy":CSP_VERIFICACAO});
          let destinoC=link.destino;try{destinoC=destinoRedirect(destinoC);}catch{}
          // Link apontando para ele mesmo (cloaker em cima do próprio redirecionador):
          // não redireciona em loop — o visitante ficaria preso em "Verificando o acesso…".
          try{if(new URL(destinoC).pathname.replace(/\/+$/,"")===limpo.replace(/\/+$/,""))return resposta(404,renderIndisponivel());}catch{}
          return resposta(200,renderRedirect({nome:p.nome,usuario:p.usuario,avatar:link.foto?"":await avatar(p,m[1]),link:{...link,destino:destinoC}}),privado,extras);
        }
        // Links salvos antes da conversão do Telegram Web continuam abrindo no aplicativo.
        let destino=link.destino;try{destino=destinoRedirect(destino);}catch{}
        return resposta(200,renderRedirect({nome:p.nome,usuario:p.usuario,avatar:link.foto?"":await avatar(p,m[1]),link:{...link,destino}}),"public, max-age=0, s-maxage=30, stale-while-revalidate=30");
      }catch{return resposta(503,renderIndisponivel());}
    },
    async painel(bio){
      const cfg=await bio.config(),links=cfg.redirecionadores||[],ids=links.map(l=>l.id);
      const detalhe=await contador.detalhe(cfg.rascunho.id,ids),cloakerStats=await cloaker.ler(cfg.rascunho.id,ids);
      // Páginas publicadas antes do código neutro: grava o código uma vez, para o link novo já abrir.
      if(cfg.publicada&&links.length&&!comCodigo.has(cfg.rascunho.id)){try{await bio.espelharRedirecionadores(cfg.rascunho.id,links);comCodigo.add(cfg.rascunho.id);}catch{}}
      const agoraMs=agora();
      return {codigo:codigoRedir(cfg.rascunho.id),atual:cfg.rascunho.id,paginas:await bio.lista(),publicada:cfg.publicada,nome:cfg.rascunho.nome,usuario:cfg.rascunho.usuario,avatar:cfg.rascunho.avatar,janela:{base:baseJanela(agoraMs),horas:JANELA_HORAS,em:agoraMs},
        links:links.map(l=>{const c=detalhe?.[l.id]||null;return {...l,cliques:c?c.total:null,cliques24:c?c.soma24:null,serieCliques:c?c.serie:null,cloakerStats:cloakerStats[l.id]||null};})};
    },
  };
}

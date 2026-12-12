import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {fonte,paginaIsolada} from './navegador.mjs';
import {perfilDaConta,proxyDaConta} from './cloaker.mjs';
import {chaveDaConta,renomearCookies} from './cofre-cookies.mjs';
const clone=x=>x===undefined?undefined:structuredClone(x);
// Serialize only creation of the CDP target and Companion startup. Once started,
// each account continues independently; mailbox requests keep their own lock.
const inicializacoes=new WeakMap();
async function reservarInicio(browser){const anterior=inicializacoes.get(browser)||Promise.resolve();let liberar;const atual=new Promise(r=>liberar=r);inicializacoes.set(browser,atual);await anterior.catch(()=>{});let solto=false;return ()=>{if(solto)return;solto=true;liberar();if(inicializacoes.get(browser)===atual)inicializacoes.delete(browser);};}

export async function executarWorker({browser,item,fila,entrada,mailbox,signal,aoCriar,criarPagina=paginaIsolada,temporizar=setTimeout,reterSessoes=false}){
  if(signal.aborted){item.status='cancelado';return;}
  item.envioIniciado=false;
  const chaveCookies=chaveDaConta(item.email||item.id,item.username||'');
  const liberarInicio=await reservarInicio(browser);if(signal.aborted){liberarInicio();item.status='cancelado';return;}item.nota='Preparando o navegador desta conta…';let context;try{
    // Cloaker e proxy resolvidos aqui, no auxiliar: cada conta abre com a impressão
    // digital do aparelho escolhido e sai pelo proxy reservado no plano. A chave do
    // perfil é a conta (e-mail ou número), não o id do trabalho: retomar a sessão
    // amanhã devolve exatamente o mesmo aparelho, tela, placa e fuso.
    const perfil=perfilDaConta(item.email||item.id,{dispositivo:item.dispositivo||entrada.config?.dispositivo||'auto',fuso:item.fuso||''});
    const proxy=proxyDaConta(item.proxy);
    item.cloaker={aparelho:perfil.chave,fuso:perfil.fuso,proxy:!!proxy};
    // O pote de cookies é por conta e fica em disco: fechar o auxiliar (ou o
    // computador) não desloga mais a conta já criada.
    context=await browser.newContext({locale:'pt-BR',fingerprint:perfil,proxy,cookiesKey:chaveCookies});
  }catch(e){liberarInicio();throw e;}const listeners=[],timers=new Set();let pagina,fechado=false;
  let fechamento=null;
  const fecharContexto=()=>{item.sessaoMantida=false;return fechamento||(fechamento=context.close());};
  const local={},session={},sender={url:'https://hydrascale.vercel.app/painel',tab:{id:100}},owner='local/'+item.id;
  const evento=()=>({addListener(){}}),call=(m,s=sender)=>new Promise(resolve=>{let async=false;for(const f of listeners)if(f(m,s,resolve)===true)async=true;if(!async)resolve({ok:false});});
  const area=data=>({get:async k=>k===null?clone(data):{[k]:clone(data[k])},set:async v=>Object.assign(data,clone(v)),remove:async k=>{for(const key of Array.isArray(k)?k:[k])delete data[key];},setAccessLevel:async()=>{}});
  const tab=()=>({id:1,url:pagina.page.url(),status:pagina.page.isClosed()?'unloaded':pagina.page.isLoading?.()?'loading':'complete',autoDiscardable:false});
  const chrome={runtime:{id:'hydra-local',onMessage:{addListener:f=>listeners.push(f)},onStartup:evento(),getURL:()=>''},storage:{local:area(local),session:area(session)},
    permissions:{contains:async()=>true},alarms:{create(){},onAlarm:evento()},declarativeNetRequest:{updateSessionRules:async()=>{}},
    cookies:{get:async({url,name})=>(await context.cookies(url)).find(c=>c.name===name),getAll:async()=>await context.cookies(),getAllCookieStores:async()=>[{id:'0',tabIds:[1]}],remove:async({name})=>{await context.clearCookies({name});}},
    tabs:{onUpdated:evento(),onRemoved:evento(),query:async q=>pagina&&(!q?.url||q.url.some(p=>new RegExp('^'+p.split('*').map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*')+'$').test(tab().url)))?[tab()]:[],get:async()=>tab(),create:async({url})=>{await pagina.page.goto(url,{waitUntil:'domcontentloaded'});return tab();},update:async(_id,o)=>{if(o.url&&o.url!==pagina.page.url())await pagina.page.goto(o.url,{waitUntil:'domcontentloaded'});if(o.active)await pagina.page.bringToFront();return tab();},reload:async id=>{if(id===1)return pagina.page.reload({waitUntil:'domcontentloaded'});},sendMessage:enviarPagina},scripting:{executeScript:o=>pagina.script(o)}};
  async function enviarPagina(_id,m){
    if(m.tipo!=='ESTUDIO_MAT_STEP'||m.etapa!=='cadastro')return pagina.dispatch(m);
    if(!item.envioIniciado&&!m.cadastroEnviado&&!m.codigo){
      const job=Object.values(local).find(j=>j?.id===m.jobId),revisao=job?.revisao||0;
      const aindaAtivo=()=>{const atual=Object.values(local).find(j=>j?.id===m.jobId);return !signal.aborted&&atual?.status==='ativo'&&(atual.revisao||0)===revisao;};
      const prep=await pagina.dispatch({...m,prepararCadastro:true});
      if(!prep?.cadastroPreparado)return prep;
      item.cadastroPreparado=true;item.esperandoCaixa=true;
      while(aindaAtivo()&&(fila.pausada||!fila.adquirir(item)))await new Promise(r=>setTimeout(r,100));
      if(!aindaAtivo())return {andamento:true,nota:'Preparação interrompida antes de enviar o cadastro.'};
      item.esperandoCaixa=false;
      item.inicioConfirmacao=item.inicioConfirmacao||Date.now();
      const caixa=await mailbox(item,{buscar:false,jobId:m.jobId,email:item.email,inicio:item.inicioConfirmacao,ciclo:item.cicloSirius||0});
      if(!aindaAtivo())return {andamento:true,nota:'Preparação interrompida antes de enviar o cadastro.'};
      if(!caixa?.pronto)return caixa?.bloqueado?caixa:{tentarNovamente:true,nota:caixa?.nota||'Conferindo a caixa conectada antes de solicitar o código.'};
      item.envioIniciado=true;
    }
    const enviado=entrada.config.sirius?{...m,config:{...m.config,sirius:true}}:m;
    let r=await pagina.dispatch(enviado);
    if(r?.prepararNovoCodigo&&entrada.config.sirius){
      item.cicloSirius=(item.cicloSirius||0)+1;
      const preparo=await mailbox(item,{buscar:false,jobId:m.jobId,email:item.email,inicio:item.inicioConfirmacao,ciclo:item.cicloSirius});
      if(!preparo?.pronto)return preparo?.bloqueado?preparo:{tentarNovamente:true,nota:'Aguardando a preparação Sirius para reenviar.'};
      if(signal.aborted||fila.pausada)return {andamento:true,nota:'Reenvio pausado antes de solicitar o código.'};
      r=await pagina.dispatch({...enviado,siriusReenvioPronto:true});
    }
    return r;
  }
  // All worker storage is in memory. HTTP uses this context's own cookie jar.
  const fetchSessao=async(url,o={})=>{
    if(String(url).startsWith('data:'))return fetch(url,o);
    const u=new URL(url);if(u.protocol!=='https:'||!/(^|\.)instagram\.com$/.test(u.hostname))throw Error('Destino não permitido no auxiliar.');
    let data=o.body;if(data instanceof URLSearchParams)data=data.toString();if(data instanceof Blob)data=Buffer.from(await data.arrayBuffer());
    const r=await context.request.fetch(url,{method:o.method||'GET',headers:o.headers,data,failOnStatusCode:false,maxRedirects:0,timeout:30000});
    return {ok:r.ok(),status:r.status(),json:()=>r.json(),text:()=>r.text(),blob:async()=>new Blob([await r.body()])};
  };
  const sandbox={chrome,crypto:webcrypto,URL,URLSearchParams,Map,Set,Date,Promise,Error,Number,Math,AbortSignal,Blob,TextEncoder,Uint8Array,structuredClone,btoa,atob,fetch:fetchSessao,
    setTimeout(fn,ms){if(fechado)return 0;const t=temporizar(()=>{timers.delete(t);fn();},ms);timers.add(t);return t;},clearTimeout:t=>{clearTimeout(t);timers.delete(t);}};
  const vmContext=vm.createContext(sandbox);
  try{for(const f of ['maturador-core.js','maturador-outlook.js','maturador-email-usage.js','maturador-cadastro.js','instagram-session.js','story-transport.js','accountcenter-background.js','maturador-background.js'])vm.runInContext(await fonte(f),vmContext,{filename:f});}catch(e){liberarInicio();await fecharContexto().catch(()=>{});throw e;}
  const cadastro=sandbox.EstudioCadastro;
  cadastro.permitido=async()=>true;
  cadastro.passo=async(j,_cred,buscar)=>{
    j.gmail=j.gmail||{};
    // Readiness must not block parallel filling, and is not a code request.
    if(!buscar)return {pronto:true,nota:'Preparando os dados desta conta em sua sessão isolada.'};
    if(!item.envioIniciado||!item.inicioConfirmacao)throw Error('O cadastro ainda não solicitou um código. Confira a guia antes de continuar.');
    const r=await mailbox(item,{buscar:true,jobId:j.id,email:item.email,inicio:item.inicioConfirmacao,ciclo:item.cicloSirius||0});
    if(r?.reenvio&&entrada.config.sirius){item.cicloSirius=r.ciclo;const current=Object.entries(local).find(([,v])=>v?.id===j.id);if(current&&current[1].status==='ativo'){const [key,fresh]=current;fresh.siriusReenvioPronto=true;fresh.siriusForcarReenvio=true;delete fresh.emailPendente;await chrome.storage.local.set({[key]:fresh});}return {pronto:true,nota:r.nota};}return r;
  };
  let last;
  try{
    pagina=await criarPagina(context,call);aoCriar?.({item,pagina,call,owner,fecharContexto,async retomar(){if(pagina.page.isClosed())throw Error('Esta sessão foi fechada. Revise a lista para abrir outro cadastro.');fechado=false;const r=await call({tipo:'ESTUDIO_MAT_RETRY_PENDING',ownerKey:owner,senha:entrada.senha});if(!r.ok)throw Error(r.nota||'Não foi possível retomar esta conta.');if(r.job)fila.atualizar(item,r.job);return r;}});
    if(signal.aborted)throw Error('Cancelado.');
    const started=await call({...entrada,tipo:'ESTUDIO_MAT_START',ownerKey:owner,config:{...entrada.config,sirius:false,indiceFoto:(Number(entrada.config?.indiceFoto)||0)+item.indice,modo:'nova',conectarZernio:false},contas:[{email:item.email,username:item.username,pulaLogin:true}]});
    if(!started.ok)throw Error(started.nota||'Não foi possível iniciar a sessão.');
    if(started.job)fila.atualizar(item,started.job);liberarInicio();
    while(!signal.aborted){
      const r=await call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:owner});last=r.job;
      if(last){fila.atualizar(item,last);if(['concluido','concluido-com-erros','cancelado'].includes(last.status))break;}
      await new Promise(resolve=>{const t=setTimeout(resolve,500);signal.addEventListener('abort',()=>{clearTimeout(t);resolve();},{once:true,signal:AbortSignal.timeout(600)});});
    }
    if(signal.aborted){item.status='cancelado';item.nota='Cancelado por você.';}
  }finally{liberarInicio();fechado=true;for(const t of timers)clearTimeout(t);timers.clear();if(!reterSessoes||signal.aborted)await fecharContexto();else item.sessaoMantida=true;if(!item.sessaoMantida){const final=chaveDaConta(item.email||item.id,last?.username||item.username||'');if(final!==chaveCookies)await renomearCookies(chaveCookies,final).catch(()=>{});}for(const k of Object.keys(session))delete session[k];}
  return last;
}

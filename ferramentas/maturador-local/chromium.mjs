import {spawn} from 'node:child_process';
import {mkdtemp,readFile,access,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {EventEmitter} from 'node:events';
import {scriptCloaker} from './cloaker.mjs';
import {apagarCookies,gravarCookies,lerCookies} from './cofre-cookies.mjs';
const pausa=ms=>new Promise(r=>setTimeout(r,ms));
export function cookiesDaSessao(cookies,url){const u=new URL(url);return cookies.filter(c=>{const d=c.domain.replace(/^\./,'');return (u.hostname===d||(c.domain.startsWith('.')&&u.hostname.endsWith('.'+d)))&&(!c.secure||u.protocol==='https:')&&(!c.expires||c.expires<0||c.expires>Date.now()/1000)&&(u.pathname===c.path||u.pathname.startsWith((c.path||'/').replace(/\/$/,'')+'/'));}).map(c=>c.name+'='+c.value).join('; ');}
export async function pedirNaSessao(ctx,url,o={},fetcher=fetch){const headers=new Headers(o.headers||{}),cookie=cookiesDaSessao(await ctx.cookies(),url);headers.delete('cookie');if(cookie)headers.set('cookie',cookie);const r=await fetcher(url,{method:o.method,headers,body:o.data,redirect:'error',signal:AbortSignal.timeout(o.timeout||30000)});return {ok:()=>r.ok,status:()=>r.status,json:()=>r.json(),text:()=>r.text(),body:async()=>Buffer.from(await r.arrayBuffer())};}
// A impressão digital do perfil é aplicada em cada guia antes da primeira navegação:
// user-agent, idioma, fuso, tela e o script que corrige o que o site enxerga.
async function aplicarImpressao(cdp, perfil) {
  if (!perfil) return;
  const tela = perfil.tela || {};
  await cdp.send('Emulation.setUserAgentOverride', {
    userAgent: perfil.userAgent,
    acceptLanguage: perfil.acceptLanguage || (perfil.idiomas || ['pt-BR']).join(','),
    platform: perfil.plataforma,
    ...(perfil.uaMetadata ? { userAgentMetadata: perfil.uaMetadata } : {}),
  });
  if (perfil.fuso) await cdp.send('Emulation.setTimezoneOverride', { timezoneId: perfil.fuso }).catch(() => {});
  if (perfil.idioma) await cdp.send('Emulation.setLocaleOverride', { locale: perfil.idioma }).catch(() => {});
  if (tela.largura && tela.altura) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: tela.largura,
      height: tela.altura,
      deviceScaleFactor: tela.dpr || 1,
      mobile: tela.movel === true,
      screenWidth: tela.largura,
      screenHeight: tela.altura,
      ...(tela.movel === true ? {} : { dontSetVisibleSize: true }),
    }).catch(() => {});
    if (tela.movel === true) await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: tela.toque || 5 }).catch(() => {});
  }
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: scriptCloaker(perfil) });
}

// Proxy com senha responde 407; o Chrome não aceita credenciais no endereço do
// --proxy-server, então a guia responde o desafio com o que veio do pool.
async function autenticarProxy(cdp, proxy) {
  if (!proxy?.username) return;
  await cdp.send('Fetch.enable', { handleAuthRequests: true, patterns: [{ urlPattern: '*' }] });
  cdp.on('Fetch.requestPaused', ({ requestId }) => { cdp.send('Fetch.continueRequest', { requestId }).catch(() => {}); });
  cdp.on('Fetch.authRequired', ({ requestId }) => {
    cdp.send('Fetch.continueWithAuth', { requestId, authChallengeResponse: { response: 'ProvideCredentials', username: proxy.username, password: proxy.password || '' } }).catch(() => {});
  });
}

// Native CDP; no browser download, no extra npm dependency and no modification of
// the user's existing Chrome profiles. Every account receives a BrowserContext.
export async function abrirChromium({executablePath,headless=false,trace=()=>{}}={}){
  if(typeof WebSocket!=='function')throw Error('O auxiliar precisa do Node.js 22 ou mais recente.');
  if(!executablePath){for(const p of [process.env.PROGRAMFILES,process.env['PROGRAMFILES(X86)'],process.env.LOCALAPPDATA].filter(Boolean)){const f=path.join(p,'Google','Chrome','Application','chrome.exe');try{await access(f);executablePath=f;break;}catch{}}}
  if(!executablePath)throw Error('Google Chrome não encontrado. Instale o Chrome neste computador.');
  const dir=await mkdtemp(path.join(tmpdir(),'hydra-maturador-'));
  const child=spawn(executablePath,[`--user-data-dir=${dir}`,'--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--no-first-run','--no-default-browser-check',
    // WebRTC: nenhum pacote UDP sai fora do proxy. Sem isso o STUN anuncia o IP
    // real do computador mesmo com toda a impressão digital trocada na página.
    '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
    ...(headless?['--headless=new','--no-sandbox','--disable-gpu','--disable-software-rasterizer','--in-process-gpu']:[]),'about:blank'],{windowsHide:true,stdio:'ignore'});
  let erro;child.on('error',e=>erro=e);let socket;
  const cleanup=async()=>{child.kill();await pausa(500);const resolved=path.resolve(dir),base=path.resolve(tmpdir());if(path.dirname(resolved)===base&&path.basename(resolved).startsWith('hydra-maturador-'))await rm(resolved,{recursive:true,force:true,maxRetries:4,retryDelay:300}).catch(()=>{});};
  try{
    let lines;for(let i=0;i<100;i++){if(erro)throw erro;if(child.exitCode!==null)throw Error('O Chrome encerrou antes de abrir o auxiliar.');try{lines=(await readFile(path.join(dir,'DevToolsActivePort'),'utf8')).trim().split('\n');break;}catch{await pausa(100);}}
    if(!lines)throw Error('O Chrome não abriu a conexão local em 10 segundos.');
    socket=new WebSocket('ws://127.0.0.1:'+lines[0].trim()+lines[1].trim());
    await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',()=>reject(Error('Falha ao conectar o Chrome local.')),{once:true});});
    let next=0;const calls=new Map(),events=new EventEmitter();
    socket.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=calls.get(m.id);if(!p)return;calls.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}else events.emit((m.sessionId||'')+':'+m.method,m.params);});
    socket.addEventListener('close',()=>{for(const p of calls.values()){clearTimeout(p.timer);p.reject(Error('Chrome fechado.'));}calls.clear();});
    const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{trace(method);const id=++next,timer=setTimeout(()=>{calls.delete(id);reject(Error('O navegador não respondeu em 45 segundos.'));},45000);calls.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));});
    const contexts=new Set(),chaves=new Map();
    // Pote de cookies em disco por conta: sobrevive ao fechamento do Chrome do
    // auxiliar e ao reinício do computador. A sessão do Instagram é cookie; o que
    // sai daqui volta para o próximo contexto da mesma conta.
    const salvarContexto=async id=>{const chave=chaves.get(id);if(!chave)return 0;try{const {cookies}=await send('Storage.getCookies',{browserContextId:id});return await gravarCookies(chave,cookies);}catch{return 0;}};
    const salvarTudo=async()=>{let total=0;for(const id of [...chaves.keys()])total+=await salvarContexto(id);return total;};
    // Grava também durante a rotina: se a janela for fechada à força, a sessão já
    // está no disco. unref para o processo poder encerrar sozinho.
    const vigia=setInterval(()=>{salvarTudo().catch(()=>{});},15000);vigia.unref?.();
    return {async newContext(opcoes={}){
      const proxy=opcoes.proxy||null,perfil=opcoes.fingerprint||null;
      // O proxy entra no próprio perfil do Chrome: todas as guias desta conta saem
      // pelo mesmo endereço, inclusive pedidos de subrecurso e o WebSocket do site.
      const {browserContextId}=await send('Target.createBrowserContext',{disposeOnDetach:true,...(proxy?.server?{proxyServer:proxy.server,proxyBypassList:'<-loopback>'}:{})});contexts.add(browserContextId);
      const chaveCookies=opcoes.cookiesKey?String(opcoes.cookiesKey):'';
      if(chaveCookies){
        chaves.set(browserContextId,chaveCookies);
        for(const c of await lerCookies(chaveCookies)){try{await send('Storage.setCookies',{browserContextId,cookies:[c]});}catch{/* cookie que o Chrome recusa não derruba a sessão inteira */}}
      }
      let ultimoSalvo=0;
      const salvarCookies=async({forcar=false}={})=>{if(!chaveCookies)return 0;const agora=Date.now();if(!forcar&&agora-ultimoSalvo<800)return 0;ultimoSalvo=agora;return salvarContexto(browserContextId);};
      const sessions=new Map();
      const ctx={async newPage(){
        const {targetId}=await send('Target.createTarget',{url:'about:blank',browserContextId});const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
        let url='about:blank',closed=false,loading=false,mainFrame=targetId;const cdp={send:(m,p)=>send(m,p,sessionId),on:(name,fn)=>events.on(sessionId+':'+name,fn)};
        cdp.on('Page.frameNavigated',({frame})=>{if(!frame.parentId){url=frame.url;mainFrame=frame.id;loading=true;}});
        cdp.on('Page.frameStartedLoading',({frameId})=>{if(frameId===mainFrame)loading=true;});
        cdp.on('Page.frameStoppedLoading',({frameId})=>{if(frameId===mainFrame)loading=false;});
        cdp.on('Page.domContentEventFired',()=>{loading=false;});
        events.on(':Target.detachedFromTarget',e=>{if(e.sessionId===sessionId)closed=true;});
        const page={url:()=>url,isClosed:()=>closed,isLoading:()=>loading,async goto(target){
          loading=true;
          const result=await cdp.send('Page.navigate',{url:target});if(result.errorText)throw Error('Não foi possível abrir a página.');url=target;
          for(let n=0;n<200;n++){try{const tree=await cdp.send('Page.getFrameTree');if(result.loaderId&&tree.frameTree.frame.loaderId!==result.loaderId){await pausa(100);continue;}const state=await page.evaluate('document.readyState');if(state==='interactive'||state==='complete'){loading=false;break;}}catch{}await pausa(100);}
          salvarCookies().catch(()=>{});
        },reload:async()=>{loading=true;await cdp.send('Page.reload');},bringToFront:()=>cdp.send('Page.bringToFront'),async evaluate(expression){const r=await cdp.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error('A página não concluiu a operação.');return r.result.value;}};
        sessions.set(page,cdp);await cdp.send('Page.enable');await cdp.send('Runtime.enable');await autenticarProxy(cdp,proxy);await aplicarImpressao(cdp,perfil);return page;
      },newCDPSession:async page=>sessions.get(page),async cookies(url){const {cookies}=await send('Storage.getCookies',{browserContextId});return url?cookies.filter(c=>new URL(url).hostname.endsWith(c.domain.replace(/^\./,''))):cookies;},salvarCookies,async clearCookies({name}={}){if(!name){await send('Storage.clearCookies',{browserContextId});if(chaveCookies)await apagarCookies(chaveCookies);}else{const cookies=await ctx.cookies();await send('Storage.clearCookies',{browserContextId});await send('Storage.setCookies',{browserContextId,cookies:cookies.filter(c=>c.name!==name)});await salvarCookies({forcar:true});}},request:{async fetch(url,o){return pedirNaSessao(ctx,url,o);}},async close(){await salvarCookies({forcar:true}).catch(()=>{});if(contexts.delete(browserContextId)){chaves.delete(browserContextId);await send('Target.disposeBrowserContext',{browserContextId});for(const cdp of sessions.values())void cdp;sessions.clear();}}};
      return ctx;
    },async close(){clearInterval(vigia);await salvarTudo().catch(()=>{});try{await Promise.race([send('Browser.close'),pausa(1500)]);}catch{}socket.close();for(const p of calls.values()){clearTimeout(p.timer);p.reject(Error('Chrome fechado.'));}calls.clear();await cleanup();}};
  }catch(e){socket?.close();await cleanup();throw e;}
}

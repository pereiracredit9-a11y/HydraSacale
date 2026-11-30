import {readFile} from 'node:fs/promises';
const raiz=new URL('../../extensao-story/',import.meta.url);
const scripts=['instagram-identity.js','story-draft.js','content-instagram.js','mono-desenho.js','mono-progresso.js','companion-dock.js','maturador-content.js'];
export const fonte=nome=>readFile(new URL(nome,raiz),'utf8');

// A CDP isolated world keeps the extension bridge and confirmation codes out of
// the website's JavaScript world. No extension is installed in the child profile.
export async function paginaIsolada(context,receber){
  const page=await context.newPage(),cdp=await context.newCDPSession(page);
  const world='hydra-companion-local';let atual,principal;
  const quadros=await cdp.send('Page.getFrameTree');principal=quadros.frameTree.frame.id;
  cdp.on('Page.frameNavigated',({frame})=>{if(!frame.parentId){principal=frame.id;atual=null;}});
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');
  await cdp.send('Runtime.addBinding',{name:'__hydraNative',executionContextName:world});
  const bootstrap=`(()=>{if(!['https://www.instagram.com','https://accountscenter.instagram.com'].includes(location.origin))return;
    const listeners=[],pendentes=new Map();let n=0;
    globalThis.chrome={runtime:{id:'hydra-local',getURL:()=>'',onMessage:{addListener:f=>listeners.push(f)},sendMessage:m=>new Promise(resolve=>{const id=++n;pendentes.set(id,resolve);__hydraNative(JSON.stringify({id,m}));})}};
    globalThis.__hydraResolve=(id,r)=>{pendentes.get(id)?.(r);pendentes.delete(id);};
    globalThis.__hydraDispatch=m=>new Promise(resolve=>{let recebido=false;for(const f of listeners){if(f(m,{id:'hydra-local'},resolve)===true)recebido=true;}if(!recebido)resolve(null);});
  })();`;
  const conteudo=bootstrap+'\n'+(await Promise.all(scripts.map(fonte))).join('\n');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument',{source:conteudo,worldName:world});
  cdp.on('Runtime.executionContextCreated',({context:c})=>{if(c.name===world&&c.auxData?.isDefault===false&&c.auxData.frameId===principal)atual=c.id;});
  cdp.on('Runtime.executionContextsCleared',()=>{atual=null;});
  cdp.on('Runtime.executionContextDestroyed',({executionContextId})=>{if(executionContextId===atual)atual=null;});
  cdp.on('Runtime.bindingCalled',async e=>{
    if(e.name!=='__hydraNative'||e.executionContextId!==atual)return;
    let d;try{d=JSON.parse(e.payload);const r=await receber(d.m,{url:page.url(),tab:{id:1}});await cdp.send('Runtime.evaluate',{contextId:e.executionContextId,expression:`__hydraResolve(${JSON.stringify(d.id)},${JSON.stringify(r??{ok:false})})`});}catch{/* Navigating pages invalidate pending response contexts. */}
  });
  async function avaliar(expression){
    if(!atual){const tree=await cdp.send('Page.getFrameTree');principal=tree.frameTree.frame.id;const r=await cdp.send('Page.createIsolatedWorld',{frameId:principal,worldName:world});atual=r.executionContextId;}
    const r=await cdp.send('Runtime.evaluate',{expression,contextId:atual,awaitPromise:true,returnByValue:true});
    if(r.exceptionDetails)throw Error('A página não concluiu a operação do Companion.');return r.result.value;
  }
  return {page,avaliar,dispatch:m=>avaliar(`__hydraDispatch(${JSON.stringify(m)})`),async script(o){
    if(o.files)return [];const expression=`(${o.func.toString()})(...${JSON.stringify(o.args||[])})`;
    return [{result:o.world==='MAIN'?await page.evaluate(expression):await avaliar(expression)}];
  },close:()=>context.close()};
}

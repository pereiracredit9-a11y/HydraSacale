import http from 'node:http';
import {randomBytes,timingSafeEqual,randomInt} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {FilaLocal} from './fila.mjs';
import {executarWorker} from './worker.mjs';
import {abrirChromium} from './chromium.mjs';
import {validarLote,canonicoEmail} from '../../public/js/maturador-lote.mjs';
export const VERSAO_AUXILIAR='4.196.0';
// Protocolo da ponte (extensão ↔ auxiliar). Só muda quando o formato do /iniciar
// muda; a extensão compara este número, não a versão do pacote.
export const PONTE_AUXILIAR='1.1.5';
const iguais=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export function criarAuxiliar({abrirBrowser,codigo=String(randomInt(10000000,100000000)),agora=Date.now,rodar=executarWorker}={}){
  let token='',origin='',pareado=false,tentativas=0,fila=null,entrada=null,browser=null,heartbeat=0,owner='',abort=new AbortController();
  const pedidos=new Map(),respostas=new Map(),handles=new Map();
  const mailbox=(item,dados)=>new Promise((resolve,reject)=>{
    if(abort.signal.aborted)return reject(Error('Cancelado.'));
    const id=randomBytes(16).toString('hex');
    const t=setTimeout(()=>{pedidos.delete(id);respostas.delete(id);resolve({bloqueado:true,nota:'O painel principal não respondeu. Confira a extensão e continue.'});},30000);
    pedidos.set(id,{id,itemId:item.id,...dados});respostas.set(id,r=>{clearTimeout(t);resolve(r);});
  });
  const responder=(res,status,d)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify({versao:VERSAO_AUXILIAR,ponte:PONTE_AUXILIAR,...d}));};
  async function ler(req){let size=0,s='';for await(const c of req){size+=c.length;if(size>25*1024*1024)throw Error('Solicitação muito grande.');s+=c;}return s?JSON.parse(s):{};}
  const server=http.createServer(async(req,res)=>{
    const origem=req.headers.origin||'';
    // No web-origin CORS, no LAN binding, no DNS rebinding, no unauthenticated commands.
    if(!/^127\.0\.0\.1(?::\d+)?$/.test(req.headers.host||'')||!/^chrome-extension:\/\/[a-p]{32}$/.test(origem)){responder(res,403,{erro:'Origem não autorizada.'});return;}
    res.setHeader('Access-Control-Allow-Origin',origem);res.setHeader('Vary','Origin');
    if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');res.setHeader('Access-Control-Allow-Methods','POST');responder(res,204,{});return;}
    if(req.method!=='POST'){responder(res,405,{erro:'Use a extensão.'});return;}
    try{
      const d=await ler(req);
      if(req.url==='/parear'){
        if(pareado||++tentativas>5||!iguais(d.codigo,codigo)){responder(res,403,{erro:'Código inválido ou já utilizado. Reinicie o auxiliar para parear novamente.'});return;}
        token=randomBytes(32).toString('hex');origin=origem;pareado=true;responder(res,200,{ok:true,token});return;
      }
      if(origem!==origin||!token||!iguais(req.headers.authorization,'Bearer '+token)){responder(res,401,{erro:'Pareie o auxiliar novamente.'});return;}
      if(typeof d.ownerKey!=='string'||!d.ownerKey||d.ownerKey.length>240)throw Error('Contexto do painel inválido.');
      if(req.url==='/ponte'){responder(res,200,{ok:true});return;}
      if(req.url!=='/iniciar'&&owner&&d.ownerKey!==owner){responder(res,403,{erro:'Esta fila pertence a outro contexto do painel.'});return;}
      heartbeat=agora();
      if(req.url==='/iniciar'){
        if(fila&&!['concluido','concluido-com-erros','cancelado'].includes(fila.resumo().status))throw Error('Conclua ou cancele a fila atual.');
        const erros=validarLote(d.contas,{senhaPadrao:d.senha});if(erros.length)throw Error(erros[0]);
        if(d.confirmarLista!==true||d.config?.modo!=='nova'||d.contas.some(c=>!c.pulaLogin||c.tempTf||c.hydra&&!d.config.sirius)||d.config.sirius&&d.contas.some(c=>!c.hydra||!/@gmail\.com$/.test(c.email)))throw Error('Use Gmail/Outlook próprios já conectados e confirme a lista.');
        if(!Number.isInteger(d.limite)||d.limite<1||d.limite>50)throw Error('Escolha de 1 a 50 sessões.');
        browser=browser||await abrirBrowser();abort=new AbortController();owner=d.ownerKey;entrada={config:d.config,senha:d.senha,confirmarLista:true};
        await Promise.allSettled([...handles.values()].map(h=>h.fecharContexto?.()));handles.clear();pedidos.clear();respostas.clear();
        fila=new FilaLocal({limite:d.limite,contas:d.contas,agora,executar:(item,f)=>rodar({browser,item,fila:f,entrada,mailbox,signal:abort.signal,reterSessoes:true,aoCriar:h=>handles.set(item.id,h)})});
        fila.bombear();responder(res,200,{ok:true,fila:fila.resumo()});return;
      }
      if(req.url==='/estado'){
        for(const h of handles.values()){if(h.retomado){const st=await h.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:h.owner});if(st.job)fila.atualizar(h.item,st.job);}}
        for(const r of d.respostas||[]){const fn=respostas.get(r.id);if(fn){respostas.delete(r.id);pedidos.delete(r.id);fn(r.resultado);}}
        responder(res,200,{ok:true,fila:fila?.resumo()||null,pedidos:[...pedidos.values()]});return;
      }
      if(req.url==='/controle'){
        if(!fila||d.filaId!==fila.id)throw Error('Fila inválida.');
        if(d.acao==='retomar-pendentes'){
          fila.pausada=false;let retomadas=0;for(const item of fila.itens){if(item.job?.etapas?.some(e=>e.id==='cadastro'&&e.status==='concluido'))continue;
            const h=handles.get(item.id);if(!h)continue;fila.caixasBloqueadas.delete(canonicoEmail(item.email));const r=await h.retomar();h.retomado=true;if(!r.criada)retomadas++;
          }fila.bombear();responder(res,200,{ok:true,fila:fila.resumo(),retomadas});return;
        }
        if(d.acao==='cancelar'){fila.cancelar();abort.abort();for(const resolver of respostas.values())resolver({bloqueado:true,nota:'Cancelado.'});respostas.clear();pedidos.clear();await Promise.allSettled([...handles.values()].map(h=>h.fecharContexto?.()));}
        else if(d.acao==='fechar-sessoes'){await Promise.allSettled([...handles.values()].filter(h=>['concluido','concluido-com-erros','cancelado'].includes(h.item.status)).map(h=>h.fecharContexto?.()));}
        else if(['pausar','continuar'].includes(d.acao)){
          fila.pausada=d.acao==='pausar';
          for(const [id,h]of handles){const item=fila.itens.find(x=>x.id===id);if(!item?.job||['concluido','concluido-com-erros','cancelado'].includes(item.status))continue;await h.call({tipo:d.acao==='pausar'?'ESTUDIO_MAT_PAUSE':'ESTUDIO_MAT_RESUME',ownerKey:h.owner,jobId:item.job.id});}
          fila.bombear();
        }else throw Error('Controle inválido.');
        responder(res,200,{ok:true,fila:fila.resumo()});return;
      }
      responder(res,404,{erro:'Rota inválida.'});
    }catch(e){responder(res,400,{erro:String(e.message||'Falha no auxiliar.').slice(0,240)});}
  });
  const watchdog=setInterval(()=>{if(fila&&!['concluido','concluido-com-erros','cancelado'].includes(fila.resumo().status)&&!fila.encerrada&&!fila.pausada&&agora()-heartbeat>120000){fila.pausada=true;for(const h of handles.values())h.call({tipo:'ESTUDIO_MAT_PAUSE',motivo:'conexao-ausente',ownerKey:h.owner,jobId:fila.itens.find(i=>i.id===h.item.id)?.job?.id}).catch(()=>{});}},5000);watchdog.unref();
  return {server,codigo,async close(){clearInterval(watchdog);fila?.cancelar();abort.abort();for(const resolver of respostas.values())resolver({bloqueado:true,nota:'Auxiliar encerrado.'});respostas.clear();await Promise.allSettled([...handles.values()].map(h=>h.fecharContexto?.()));await browser?.close();await new Promise(r=>server.close(r));}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const app=criarAuxiliar({abrirBrowser:()=>abrirChromium()});
  app.server.on('error',()=>{console.error('Não foi possível abrir a porta local 4777. Verifique se o auxiliar já está aberto.');process.exitCode=1;});
  app.server.listen(4777,'127.0.0.1',()=>console.log('Hydra Scale · Auxiliar local\nCódigo de conexão: '+app.codigo+'\nNo Maturador, escolha as sessões simultâneas e conecte este auxiliar. Mantenha esta janela aberta.'));
  for(const s of ['SIGINT','SIGTERM'])process.once(s,()=>app.close());
}

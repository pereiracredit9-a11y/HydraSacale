import test from 'node:test';
import assert from 'node:assert/strict';
import {FilaLocal} from '../ferramentas/maturador-local/fila.mjs';
import {criarAuxiliar} from '../ferramentas/maturador-local/servidor.mjs';
import {executarWorker} from '../ferramentas/maturador-local/worker.mjs';
import {vSessoesLocais,vProgressoLocal,jobDaFila} from '../public/js/maturador-local.mjs';
const pausa=ms=>new Promise(r=>setTimeout(r,ms));
const contas=Array.from({length:5},(_,i)=>({email:'ana@gmail.com',username:'ana'+i,pulaLogin:true}));
const terminal=f=>['concluido','concluido-com-erros','cancelado'].includes(f.resumo().status);
async function concluir(f){for(let n=0;n<240&&!terminal(f);n++)await pausa(25);assert.ok(terminal(f),JSON.stringify(f.resumo()));}

test('cinco sessões, uma confirmação por caixa, libera próxima enquanto rotina continua',async()=>{
  let ativos=0,pico=0,confirmacoes=0,picoConfirmacoes=0;const ordem=[];
  const f=new FilaLocal({intervaloConfirmacoesMs:0,limite:5,contas,executar:async(item,f)=>{
    ativos++;pico=Math.max(pico,ativos);
    while(!f.adquirir(item))await pausa(2);
    confirmacoes++;picoConfirmacoes=Math.max(picoConfirmacoes,confirmacoes);ordem.push(item.indice);
    await pausa(5);confirmacoes--;f.atualizar(item,{status:'ativo',nota:'Foto e bio',etapas:[{id:'cadastro',status:'concluido'}]});
    await pausa(25);item.status='concluido';ativos--;
  }});f.bombear();await concluir(f);
  assert.equal(pico,5);assert.equal(picoConfirmacoes,1);assert.deepEqual(ordem,[0,1,2,3,4]);assert.equal(f.caixas.size,0);
});
test('falha com código pendente bloqueia a caixa, outras caixas continuam',async()=>{
  const f=new FilaLocal({intervaloConfirmacoesMs:0,limite:1,contas:[contas[0],contas[1],{email:'bia@outlook.com',username:'bia'}],executar:async(item,f)=>{
    f.adquirir(item);if(item.indice===0){f.atualizar(item,{status:'concluido-com-erros',nota:'Código recusado',confirmacaoEmail:{estado:'erro'},etapas:[]});return;}
    item.status='concluido';
  }});f.bombear();await concluir(f);
  assert.equal(f.itens[1].status,'concluido-com-erros');assert.match(f.itens[1].nota,/conferência/);assert.equal(f.itens[2].status,'concluido');assert.equal(f.resumo().status,'concluido-com-erros');
});
test('pausa não inicia novos itens, cancelamento termina pendentes',async()=>{
  let liberar;const espera=new Promise(r=>liberar=r);const f=new FilaLocal({intervaloConfirmacoesMs:0,limite:1,contas,executar:()=>espera});f.bombear();f.pausada=true;liberar();await pausa(5);assert.equal(f.itens[1].status,'pendente');f.cancelar();assert.equal(f.itens[1].status,'cancelado');
});

test('próxima solicitação respeita três segundos após a confirmação anterior',()=>{
  let agora=1000;const f=new FilaLocal({limite:2,contas:contas.slice(0,2),executar:async()=>{},agora:()=>agora});
  const [a,b]=f.itens;a.status='ativo';b.status='ativo';assert.equal(f.adquirir(a),true);
  f.atualizar(a,{status:'ativo',etapas:[{id:'cadastro',status:'concluido'}]});
  assert.equal(f.adquirir(b),false);agora+=2999;assert.equal(f.adquirir(b),false);agora++;assert.equal(f.adquirir(b),true);
});

test('quatro motores preenchem juntos e só solicitam/recebem códigos na sua vez',async()=>{
  const preparados=new Set(),envios=[],codigos=[],navegacoes=[];let falhas=0,solicitando=0,pico=0;
  const entrada={config:{modo:'nova',nome:'Ana',bio:'Oi',profissional:false,navegar:false},senha:'test-password',confirmarLista:true};
  const f=new FilaLocal({intervaloConfirmacoesMs:0,limite:4,contas:contas.slice(0,4),executar:async(item,fila)=>{
    let auth=false,url='about:blank';const ctx={cookies:async()=>auth?[{name:'sessionid',value:'x',domain:'.instagram.com',path:'/'},{name:'ds_user_id',value:'123',domain:'.instagram.com',path:'/'}]:[],clearCookies:async()=>{auth=false;},close:async()=>{},request:{fetch:async()=>({ok:()=>true,status:()=>200,json:async()=>({user:{username:item.username,pk:123},status:'ok'})})}};
    const criarPagina=async()=>({page:{url:()=>url,isClosed:()=>false,goto:async u=>{url=u;navegacoes.push([item.indice,u]);},reload:async()=>{falhas++;},bringToFront:async()=>{},reload:async()=>{recargasInstagram++;}},script:async()=>[],dispatch:async m=>{
      if(m.tipo==='ESTUDIO_MAT_PING')return {ok:true,versao:'4.149.0'};
      if(m.tipo!=='ESTUDIO_MAT_STEP'||m.etapa!=='cadastro')return {concluido:true};
      if(m.prepararCadastro){preparados.add(item.indice);return {cadastroPreparado:true};}
      assert.equal(preparados.size,4,'todos os formulários preparados antes do primeiro envio');
      if(!envios.includes(item.indice)){envios.push(item.indice);solicitando++;pico=Math.max(pico,solicitando);return {andamento:true,cadastroEnviado:true};}
      if(!m.codigo)return {codigoEmail:true};
      assert.equal(m.codigo,String(100001+item.indice));codigos.push(item.indice);solicitando--;auth=true;return {concluido:true};
    }});
    return executarWorker({browser:{newContext:async()=>ctx},item,fila,entrada,criarPagina,temporizar:fn=>setTimeout(fn,3),signal:new AbortController().signal,mailbox:async(_item,p)=>{
      if(!p.buscar){for(let n=0;n<100&&preparados.size<4;n++)await pausa(5);return {pronto:true};}
      assert.equal(envios.at(-1),item.indice);return {codigo:String(100001+item.indice)};
    }});
  }});f.bombear();await concluir(f);
  assert.equal(f.resumo().status,'concluido',JSON.stringify(f.resumo()));assert.deepEqual(envios,[0,1,2,3]);assert.deepEqual(codigos,[0,1,2,3]);assert.equal(pico,1);assert.equal(falhas,0);
  assert.equal(navegacoes.filter(([,u])=>u.endsWith('/emailsignup/')).length,4,'uma abertura de cadastro por conta');
});
test('API exige extensão, código de pareamento de uso único, token e contexto; status não vaza senha',async()=>{
  const app=criarAuxiliar({codigo:'12345678',abrirBrowser:async()=>({close:async()=>{}}),rodar:async({item})=>{item.status='concluido';}});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port,origin='chrome-extension://'+'a'.repeat(32);
  const post=(path,body={},token='',o=origin)=>fetch(base+path,{method:'POST',headers:{Origin:o,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  try{
    assert.equal((await post('/parear',{codigo:'12345678'},'','https://evil.example')).status,403);
    assert.equal((await post('/parear',{codigo:'00000000'})).status,403);
    const pair=await(await post('/parear',{codigo:'12345678'})).json();assert.match(pair.token,/^[a-f0-9]{64}$/);
    assert.equal((await post('/parear',{codigo:'12345678'})).status,403);
    assert.equal((await post('/estado',{ownerKey:'u'})).status,401);
    const start=await(await post('/iniciar',{ownerKey:'u',limite:5,contas,senha:'only-memory-secret',confirmarLista:true,config:{modo:'nova'}},pair.token)).json();assert.equal(start.ok,true);
    await pausa(10);const status=await(await post('/estado',{ownerKey:'u'},pair.token)).json();assert.equal(status.fila.itens.length,5);assert.ok(!JSON.stringify(status).includes('only-memory-secret'));
    assert.equal((await post('/estado',{ownerKey:'outro'},pair.token)).status,403);
  }finally{await app.close();}
});
test('motor real do Companion funciona no adaptador local sem tocar rede nem caixa real',async()=>{
  let auth=false,codigoRecebido='',closed=false,recargasInstagram=0,consultasCodigo=0;
  const context={cookies:async()=>auth?[{name:'sessionid',value:'session-test',domain:'.instagram.com',path:'/'},{name:'ds_user_id',value:'123',domain:'.instagram.com',path:'/'}]:[],clearCookies:async()=>{auth=false;},close:async()=>{closed=true;},request:{fetch:async()=>({ok:()=>true,status:()=>200,json:async()=>({user:{username:'ana0',pk:123},status:'ok'})})}};
  let url='about:blank';const criarPagina=async()=>({page:{url:()=>url,isClosed:()=>false,goto:async u=>{url=u;},reload:async()=>{recargasInstagram++;},bringToFront:async()=>{}},script:async()=>[],dispatch:async m=>{
    if(m.tipo==='ESTUDIO_MAT_PING')return {ok:true,versao:'4.149.0'};
    if(m.tipo==='ESTUDIO_MAT_STEP'&&m.etapa==='cadastro'){if(m.prepararCadastro)return {cadastroPreparado:true};if(!m.codigo)return {codigoEmail:true,cadastroEnviado:true};codigoRecebido=m.codigo;auth=true;return {concluido:true};}
    return {concluido:true};
  }});
  const f=new FilaLocal({intervaloConfirmacoesMs:0,limite:1,contas:[contas[0]],executar:(item,fila)=>executarWorker({browser:{newContext:async()=>context},item,fila,entrada:{config:{modo:'nova',nome:'Ana',bio:'Oi',profissional:false,navegar:false},senha:'test-password',confirmarLista:true},mailbox:async(_item,p)=>p.buscar?(++consultasCodigo<=7?{semMensagem:true,nota:'Esperando o email.'}:{codigo:'654321'}):{pronto:true},signal:new AbortController().signal,criarPagina,temporizar:fn=>setTimeout(fn,3)})});
  f.bombear();await concluir(f);assert.equal(f.itens[0].status,'concluido');assert.equal(codigoRecebido,'654321');assert.equal(consultasCodigo,8);assert.equal(recargasInstagram,0,'atualizar a caixa remota não pode recarregar o Instagram');assert.equal(closed,true);assert.ok(!JSON.stringify(f.resumo()).includes('test-password'));assert.ok(!JSON.stringify(f.resumo()).includes('654321'));
});
test('interface distingue quantidade de sessões, expõe controles e escapa conteúdo',()=>{
  const esc=s=>String(s).replaceAll('<','&lt;');const settings=vSessoesLocais({config:{simultaneas:5}},esc);assert.match(settings,/value="5" selected/);assert.match(settings,/uma conta confirma o código por vez/);
  const f={id:'x',status:'ativo',limite:5,itens:[{indice:0,email:'ana@gmail.com',username:'<script>',status:'ativo',nota:'Esperando',job:{etapas:[]}}]};assert.ok(!vProgressoLocal(f,esc).includes('<script>'));assert.match(vProgressoLocal(f,esc),/Pausar todas/);assert.equal(jobDaFila(f).lote.total,1);
});

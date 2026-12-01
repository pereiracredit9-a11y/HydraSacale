import test from 'node:test';
import assert from 'node:assert/strict';
import {FilaLocal} from '../ferramentas/maturador-local/fila.mjs';
import {executarWorker} from '../ferramentas/maturador-local/worker.mjs';
import {responderSiriusLocal} from '../public/js/maturador-sirius-local.mjs';
const pausa=ms=>new Promise(r=>setTimeout(r,ms));
test('Sirius: próxima conta confirma enquanto anterior segue logada na maturação',async()=>{
 const dados=new Map(),storage={getItem:k=>dados.get(k)||null,setItem:(k,v)=>dados.set(k,v)},eventos=[],states=[];
 let liberarBio;const bio=new Promise(r=>liberarBio=r),email='sirius@gmail.com';
 const pedido={id:'sirius-'+ 'a'.repeat(64),provedor:'sirius',email,status:'waiting',codigo:'',codigos:[],lockedCodes:0,precoExtraCentavos:5};let pendente='',cobrancas=0;
 const preparacoes=new Map(),api=async(path,o)=>{
  if(path==='hydrasms/pedidos')return {pedidos:[structuredClone(pedido)]};
  if(path.startsWith('hydrasms/email/pedido/'))return structuredClone(pedido);
  if(path.endsWith('/next-code')){const chave=o.corpo.chave;if(!preparacoes.has(chave)){preparacoes.set(chave,{pronto:true,anteriores:pedido.codigos.map(c=>c.codigo),precoExtraCentavos:5});eventos.push('sirius:'+preparacoes.size);}return {...structuredClone(pedido),preparacao:preparacoes.get(chave)};}
  if(path.endsWith('/liberar')){assert.equal(o.corpo.centavos,5);cobrancas++;pedido.codigo=pendente;pedido.codigos.push({codigo:pendente});pedido.lockedCodes=0;return structuredClone(pedido);}
  throw Error(path);
 };
 const contas=[0,1].map(i=>({email,username:'sirius'+i,pulaLogin:true,hydra:true}));
 const fila=new FilaLocal({limite:2,contas,intervaloConfirmacoesMs:0,executar:async(item,f)=>{
  const state={auth:false,closed:false,url:'about:blank'};states[item.indice]=state;const uid=String(item.indice+10);
  const ctx={cookies:async()=>state.auth?[{name:'sessionid',value:'session-'+uid,domain:'.instagram.com',path:'/'},{name:'ds_user_id',value:uid,domain:'.instagram.com',path:'/'}]:[],clearCookies:async()=>{state.auth=false;},close:async()=>{state.closed=true;},request:{fetch:async()=>({ok:()=>true,status:()=>200,json:async()=>({status:'ok',user:{username:item.username,pk:uid}})})}};
  const criarPagina=async()=>({page:{url:()=>state.url,isClosed:()=>false,goto:async u=>state.url=u,bringToFront:async()=>{}},script:async()=>[],dispatch:async m=>{
   if(m.tipo==='ESTUDIO_MAT_PING')return {ok:true};
   if(m.tipo!=='ESTUDIO_MAT_STEP')return {ok:true};
   if(m.etapa==='cadastro'){
    if(m.prepararCadastro)return {cadastroPreparado:true};
    if(!m.codigo){assert.equal(preparacoes.size,item.indice+1,'Sirius antes do envio');eventos.push(item.indice+':solicitar');pendente=String(100001+item.indice);if(item.indice===0){pedido.codigo=pendente;pedido.codigos=[{codigo:pendente}];}else pedido.lockedCodes=1;pedido.status='received';return {codigoEmail:true,cadastroEnviado:true};}
    assert.equal(m.codigo,String(100001+item.indice));state.auth=true;eventos.push(item.indice+':confirmar');if(item.indice===1){assert.equal(states[0].auth,true);assert.equal(states[0].closed,false);liberarBio();}return {concluido:true};
   }
   assert.equal(state.auth,true);eventos.push(item.indice+':'+m.etapa);if(item.indice===0&&m.etapa==='bio')await bio;return {concluido:true};
  }});
  return executarWorker({browser:{newContext:async()=>ctx},item,fila:f,entrada:{config:{modo:'nova',sirius:true,nome:'Teste',bio:'Bio',profissional:false,navegar:false},senha:'senha-teste-local',confirmarLista:true},mailbox:async(it,p)=>responderSiriusLocal({...p,filaId:f.id,itemId:it.id},{api,storage}),signal:new AbortController().signal,criarPagina,temporizar:fn=>setTimeout(fn,3),reterSessoes:true});
 }});fila.bombear();
 for(let i=0;i<240&&!fila.itens.every(x=>x.status==='concluido');i++)await pausa(25);
 assert.ok(fila.itens.every(x=>x.status==='concluido'),JSON.stringify(fila.resumo()));assert.ok(eventos.indexOf('0:bio')<eventos.indexOf('1:confirmar'));assert.equal(cobrancas,1);assert.ok(states.every(s=>s.auth&&!s.closed));
});

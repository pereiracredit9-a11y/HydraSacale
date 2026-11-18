import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../extensao-story/telegram-direct-page.js',import.meta.url),'utf8');
function montar({protegido=false,ttl=false,semResposta=false,canSend=true,imagem=false,peerErrado=false}={}){
  const calls=[],origem={_:'channel',id:11,title:'Acervo autorizado',access_hash:'origem',pFlags:{noforwards:protegido}},destino={_:'chat',id:22,title:'Meu grupo',pFlags:{}};
  const file={_ :imagem?'photo':'document',id:'arquivo-original',access_hash:'referencia',file_reference:new Uint8Array([1]),mime_type:'video/mp4'};
  const media=imagem?{_:'messageMediaPhoto',photo:file}:{_:'messageMediaDocument',document:file,ttl_seconds:ttl?3:undefined};
  const msg={_:'message',id:1,peer_id:{_:'peerChannel',channel_id:peerErrado?99:11},media,message:'Legenda antiga',pFlags:{}};
  const m={apiManager:{getAccountNumber:async()=>1,invokeApi:async(method,d,opts)=>{
    calls.push({method,d,opts});
    if(method==='channels.getChannels')return{chats:[origem]};
    if(method==='channels.getMessages')return{messages:[msg]};
    if(method==='messages.search')return{count:1,messages:[msg]};
    if(method==='messages.sendMedia')return semResposta?{updates:[]}:{updates:[{_:'updateMessageID',random_id:d.random_id,id:90},{_:'updateNewMessage',message:{_:'message',id:90,peer_id:{_:'peerChat',chat_id:22},media,message:d.message,pFlags:{out:true}}}]};
    throw Error('Método inesperado '+method);
  }},appPeersManager:{},appMessagesManager:{canSendToPeer:async()=>canSend},apiUpdatesManager:{processUpdateMessage:async()=>{}}};
  const ctx=vm.createContext({URL,location:{pathname:'/k/',search:''},document:{querySelectorAll:()=>[]},rootScope:{myId:100,managers:m},apiManagerProxy:{mirrors:{peers:{'-11':origem,'-22':destino}}}});vm.runInContext(code,ctx);
  return{calls,ctx,msg,executar:(acao,d={})=>ctx.EstudioTelegramDireto.executar(acao,d)};
}
const plano={origem:'-11',destino:'-22',filtro:'video',mid:'1',legenda:'Minha legenda',randomId:'1234567'};
test('envia o vídeo como mensagem própria, com legenda, sem encaminhar ou baixar arquivos',async()=>{
  const h=montar();const r=await h.executar('enviar',plano);assert.equal(r.ok,true);assert.equal(r.id,90);
  const envio=h.calls.find(c=>c.method==='messages.sendMedia');assert.equal(envio.d.media._,'inputMediaDocument');assert.equal(envio.d.media.id.id,'arquivo-original');assert.equal(envio.d.message,'Minha legenda');assert.equal(envio.d.peer.chat_id,22);
  assert.equal(h.calls.filter(c=>c.method==='messages.sendMedia').length,1);assert.ok(h.calls.every(c=>!c.method.includes('forward')));assert.equal(envio.opts.rawError,true);assert.equal(envio.opts.noRetry,true);
});
test('sem legenda não reutiliza o texto original; imagem também é uma mídia nova',async()=>{
  const h=montar({imagem:true});const r=await h.executar('enviar',{...plano,filtro:'imagem',legenda:''});assert.equal(r.ok,true);
  const envio=h.calls.find(c=>c.method==='messages.sendMedia');assert.equal(envio.d.message,'');assert.equal(envio.d.media._,'inputMediaPhoto');
});
test('conteúdo protegido, temporário e mensagem de outra origem não são publicados',async()=>{
  for(const config of [{protegido:true},{ttl:true},{peerErrado:true},{canSend:false}]){
    const h=montar(config);const r=await h.executar('enviar',plano);assert.equal(r.ok,false);assert.ok(!h.calls.some(c=>c.method==='messages.sendMedia'));
  }
});
test('resposta sem confirmação não anuncia envio concluído',async()=>{
  const h=montar({semResposta:true});const r=await h.executar('enviar',plano);assert.equal(r.ok,false);assert.match(r.erro,/confirmado/);assert.equal(h.calls.filter(c=>c.method==='messages.sendMedia').length,1);
});
test('contagem e paginação usam o filtro correto sem abrir o grupo',async()=>{
  const h=montar();const r=await h.executar('pagina',{origem:'-11',filtro:'video',offset:0});assert.equal(r.ok,true);assert.equal(r.total,1);assert.equal(r.itens[0].id,'1');assert.equal(r.offset,1);
  assert.equal(h.calls.find(c=>c.method==='messages.search').d.filter._,'inputMessagesFilterVideo');
});
test('troca de conta impede publicação com contexto antigo',async()=>{
  const h=montar();const primeiro=await h.executar('conectar');h.ctx.rootScope.myId=200;
  const r=await h.executar('enviar',{...plano,contexto:primeiro.contexto});assert.equal(r.ok,false);assert.match(r.erro,/conta/);assert.equal(h.calls.length,0);
});

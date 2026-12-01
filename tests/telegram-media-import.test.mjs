import * as entregavel from '../public/js/telegram-entregavel.mjs';
import * as cobrancas from '../public/js/telegram-cobrancas-auto.mjs';
import * as preview from '../public/js/telegram-preview.mjs';
import * as ofertas from '../public/js/telegram-oferta-entrada.mjs';
import * as studio from '../public/js/telegram-studio.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {copiarMidiasFluxo} from '../public/js/telegram-media-import.mjs';
import {normalizarConfig} from '../lib/telegram-motor.mjs';
import {resolverMidiasBot} from '../lib/telegram-media.mjs';
import {TelegramBots} from '../lib/telegram-bots.mjs';
import {baixarPublico} from '../lib/baixar-publico.mjs';
import {Telegram} from '../lib/telegram-api.mjs';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const bots=[{id:A,username:'principal_bot',fluxoId:'fluxo',adminVinculado:true},{id:B,username:'segundo_bot',fluxoId:'fluxo',adminVinculado:true},{id:'outro',fluxoId:'outro-fluxo',adminVinculado:true}];
const no=(id,url='https://cdn.example/video.mp4')=>({id,tipo:'midia',texto:'Legenda',midia:{tipo:'video',url,fileId:'',nome:id+'.mp4'}});
const draft=(nos=[no('v1')])=>({nome:'Fluxo de teste',config:{versao:3,grafo:{inicio:'s',nos:[{id:'s',tipo:'inicio'},...nos],arestas:[{de:'s',para:nos[0].id,porta:''}]}}});
function transporte({falharUpload=false,falharSave=false,semId=false}={}){
  const calls=[],salvos=[];let puts=0;
  const api=async(url,o)=>{calls.push({url,...structuredClone(o)});if(o.metodo==='PUT'){puts++;if(falharSave&&puts===2)throw Error('Banco indisponível');const config=normalizarConfig(o.corpo.config);salvos.push(config);return{fluxo:{nome:o.corpo.nome,config}};}
    if(falharUpload&&o.corpo.url.includes('negado'))throw Error('O link respondeu com erro 403.');return semId?{}:{fileId:url.includes(A)?'FILE_A':'FILE_B'};};
  return{api,calls,salvos};
}
test('copia somente para bots do fluxo, deduplica a mesma URL e salva cada confirmação',async()=>{
  const d=draft([no('v1'),no('v2')]),t=transporte(),progress=[];
  const r=await copiarMidiasFluxo({fluxoId:'fluxo',rascunho:d,bots,api:t.api,onProgress:p=>progress.push(p)});
  assert.equal(r.concluidas,4);assert.equal(r.falhas.length,0);assert.equal(t.calls.filter(c=>c.metodo==='POST').length,2);assert.equal(t.salvos.length,5);
  assert.ok(!t.calls.some(c=>c.url.includes('/outro/')));assert.equal(t.calls[0].metodo,'PUT');
  const salvo=t.salvos.at(-1);for(const n of salvo.grafo.nos.filter(n=>n.tipo==='midia')){assert.equal(n.midia.fileIds[A],'FILE_A');assert.equal(n.midia.fileIds[B],'FILE_B');assert.equal(n.midia.url,'');assert.equal(n.midia.origem,'https://cdn.example/video.mp4');}
  assert.equal(progress.at(-1).status,'concluido');
  assert.equal(resolverMidiasBot(salvo,A).grafo.nos[1].midia.fileId,'FILE_A');assert.equal(resolverMidiasBot(salvo,B).grafo.nos[1].midia.fileId,'FILE_B');
  const c=resolverMidiasBot(salvo,'terceiro');assert.equal(c.grafo.nos[1].midia.fileId,'');assert.equal(c.grafo.nos[1].midia.url,'https://cdn.example/video.mp4');
});
test('falha de origem preserva o link e arquivos anteriores já estão salvos após recarregar',async()=>{
  const d=draft([no('ok'),no('erro','https://cdn.example/negado.mp4')]),t=transporte({falharUpload:true});
  const r=await copiarMidiasFluxo({fluxoId:'fluxo',rascunho:d,bots:[bots[0]],api:t.api});
  assert.equal(r.concluidas,1);assert.match(r.falhas[0].erro,/403/);assert.equal(r.status,'parcial');
  const salvo=t.salvos.at(-1);assert.equal(salvo.grafo.nos[1].midia.fileIds[A],'FILE_A');assert.equal(salvo.grafo.nos[2].midia.url,'https://cdn.example/negado.mp4');
});
test('se salvar falha após o upload, mantém o ID e a retomada não envia o arquivo de novo',async()=>{
  const d=draft(),t=transporte({falharSave:true});const r=await copiarMidiasFluxo({fluxoId:'fluxo',rascunho:d,bots:[bots[0]],api:t.api});
  assert.equal(r.salvamentoPendente,true);assert.equal(r.concluidas,0);assert.equal(d.config.grafo.nos[1].midia.fileIds[A],'FILE_A');
  const retry=transporte();await copiarMidiasFluxo({fluxoId:'fluxo',rascunho:d,bots:[bots[0]],api:retry.api});assert.equal(retry.calls.filter(c=>c.metodo==='POST').length,0);assert.equal(retry.salvos[0].grafo.nos[1].midia.fileIds[A],'FILE_A');
});
test('resposta sem fileId não vira mídia pronta nem apaga o link',async()=>{
  const d=draft(),t=transporte({semId:true});const r=await copiarMidiasFluxo({fluxoId:'fluxo',rascunho:d,bots:[bots[0]],api:t.api});
  assert.equal(r.concluidas,0);assert.equal(r.falhas.length,1);assert.equal(d.config.grafo.nos[1].midia.url,'https://cdn.example/video.mp4');
});
test('não usa outro bot como substituto e informa o vínculo administrativo ausente',async()=>{
  const t=transporte();await assert.rejects(copiarMidiasFluxo({fluxoId:'nao-vinculado',rascunho:draft(),bots,api:t.api}),/Vincule um bot/);
  await assert.rejects(copiarMidiasFluxo({fluxoId:'fluxo',rascunho:draft(),bots:[{...bots[0],adminVinculado:false}],api:t.api}),/admin CÓDIGO/);assert.equal(t.calls.length,0);
});
test('blocos sem link/arquivo são reportados como pendência, não como copiados',async()=>{
  const t=transporte(),r=await copiarMidiasFluxo({fluxoId:'fluxo',rascunho:draft([no('vazio','')]),bots:[bots[0]],api:t.api});
  assert.equal(r.semLink,1);assert.equal(r.concluidas,0);assert.equal(r.status,'parcial');
});
test('motor do serviço resolve o ID do próprio bot sem alterar a configuração armazenada',()=>{
  const svc=new TelegramBots({},null,{store:{}}),d=draft();d.config.grafo.nos[1].midia={tipo:'video',fileId:'FILE_A',fileIds:{[A]:'FILE_A',[B]:'FILE_B'},url:'',origem:'https://cdn.example/v.mp4'};
  assert.equal(svc.cfgDe({id:B,fluxo:d.config}).grafo.nos[1].midia.fileId,'FILE_B');assert.equal(d.config.grafo.nos[1].midia.fileId,'FILE_A');
});
test('download recusa páginas de login/JSON e preserva bytes de uma mídia pública',async()=>{
  const resolver=async()=>['93.184.216.34'];for(const tipo of ['text/html','application/json'])await assert.rejects(baixarPublico('https://cdn.example/v.mp4',{resolver,fetcher:async()=>new Response('login',{headers:{'content-type':tipo}})}),/não o arquivo/);
  const r=await baixarPublico('https://cdn.example/v.mp4',{resolver,fetcher:async()=>new Response(Uint8Array.of(1,2,3),{headers:{'content-type':'video/mp4'}})});assert.deepEqual([...r.bytes],[1,2,3]);assert.equal(r.mime,'video/mp4');
});
test('arquivo percorre download, upload multipart do bot e gravação no fluxo',async()=>{
  const chamadas=[],salvos=[];
  const cliente=new Telegram('TOKEN_FICTICIO',{fetcher:async(url,o)=>{chamadas.push(url.split('/').at(-1));assert.equal(o.body.get('chat_id'),'123');const f=o.body.get('video');assert.equal(f.name,'v1.mp4');assert.deepEqual([...new Uint8Array(await f.arrayBuffer())],[1,2,3]);return Response.json({ok:true,result:{message_id:9,video:{file_id:'VIDEO_REAL_TESTE'}}});}});
  const svc=new TelegramBots({},null,{store:{},baixar:async(url,op)=>{assert.equal(url,'https://cdn.example/video.mp4');assert.equal(op.tempoMs,20000);return{bytes:Buffer.from([1,2,3]),mime:'video/mp4'};}});
  svc.dono=async()=>({id:A,admin_chat_id:'123'});svc.api=async()=>cliente;
  const api=async(p,o)=>{if(o.metodo==='PUT'){salvos.push(normalizarConfig(o.corpo.config));return{};}return svc.copiarMidia('dono',A,o.corpo);};
  await copiarMidiasFluxo({fluxoId:'fluxo',rascunho:draft(),bots:[bots[0]],api});assert.deepEqual(chamadas,['sendVideo']);assert.equal(salvos.at(-1).grafo.nos[1].midia.fileIds[A],'VIDEO_REAL_TESTE');
});
test('editor mantém falhas visíveis e sucesso não exige um segundo clique em Salvar',async()=>{
  const raiz={innerHTML:'',dataset:{},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]},avisos=[];
  const d=draft(),t=transporte();
  const ctx=vm.createContext({...preview,...ofertas,...studio,...cobrancas,...entregavel,copiarMidiasFluxo,document:{getElementById:id=>id==='tgRaiz'?raiz:null},fixture:d,fixtureBots:[bots[0]],fixtureApi:t.api,fixtureAviso:(...a)=>avisos.push(a)});
  const source=(await readFile(new URL('../public/js/telegram.mjs',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');vm.runInContext(source,ctx);
  vm.runInContext("tg.fluxoId='fluxo';tg.tela='editor';tg.secao='midias';tg.rasc=fixture;tg.bots=fixtureBots;tg.fluxos=[{id:'fluxo',nome:fixture.nome,config:fixture.config,botIds:[fixtureBots[0].id]}];",ctx);
  await vm.runInContext('copiarMidias({},fixtureApi,fixtureAviso)',ctx);assert.match(raiz.innerHTML,/Mídias importadas e salvas/);assert.equal(vm.runInContext('tg.sujo',ctx),false);
  vm.runInContext("tg.bots=[];",ctx);await vm.runInContext('copiarMidias({},fixtureApi,fixtureAviso)',ctx);assert.match(raiz.innerHTML,/Vincule um bot a este fluxo/);assert.match(raiz.innerHTML,/Importação com pendências/);
});

test('editor completo preserva URLs na conversa do mockup e mostra o final de um caminho longo',async()=>{
 const raiz={innerHTML:'',dataset:{},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]},chat={innerHTML:'',scrollTop:0};
 const nos=[{id:'s',tipo:'inicio'},...Array.from({length:101},(_,i)=>i===0?{id:'n'+i,tipo:'midia',midia:{tipo:'video',url:'https://cdn.example/v.mp4'},texto:'Vídeo real'}:i===1?{id:'n'+i,tipo:'midia',midia:{tipo:'foto',origem:'https://cdn.example/f.jpg'},texto:'Foto real'}:i===2?{id:'n'+i,tipo:'pausa',segundos:400}:{id:'n'+i,tipo:'mensagem',texto:'Etapa '+i})],arestas=nos.slice(1).map((n,i)=>({de:nos[i].id,para:n.id,porta:''}));
 const config={versao:3,identidade:{nome:'Bot capturado',usuario:'capturado_bot',foto:'https://cdn.example/avatar.jpg'},grafo:{inicio:'s',nos,arestas}};
 const ctx=vm.createContext({...preview,...ofertas,...studio,...cobrancas,...entregavel,copiarMidiasFluxo,document:{getElementById:id=>id==='tgRaiz'?raiz:id==='tgChat'?chat:null},fixture:config});
 const source=(await readFile(new URL('../public/js/telegram.mjs',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');vm.runInContext(source,ctx);vm.runInContext("tg.fluxoId='fluxo';tg.tela='editor';tg.secao='visao';tg.rasc={nome:'Importado',config:fixture};tg.fluxos=[{id:'fluxo',nome:'Importado',config:fixture,botIds:[]}];desenhar({},()=>{},()=>{});",ctx);
 assert.match(raiz.innerHTML,/tg-device-bar/);assert.match(raiz.innerHTML,/Bot capturado/);assert.ok(chat.innerHTML.includes('src="https://cdn.example/v.mp4#t=0.1"'));assert.ok(chat.innerHTML.includes('src="https://cdn.example/f.jpg"'));assert.ok(chat.innerHTML.includes('6 min 40 s'));assert.ok(chat.innerHTML.includes('Etapa 100'));assert.ok(!chat.innerHTML.includes('tg-bmidia'));
});

test('aba Entregável edita destino e mostra usuário e site no mockup sem publicar',async()=>{const raiz={innerHTML:'',dataset:{},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]},chat={innerHTML:'',scrollTop:0};const config={versao:3,grafo:{inicio:'s',nos:[{id:'s',tipo:'inicio'}],arestas:[]}};const ctx=vm.createContext({...preview,...ofertas,...studio,...cobrancas,...entregavel,document:{getElementById:id=>id==='tgRaiz'?raiz:id==='tgChat'?chat:null},fixture:config});const source=(await readFile(new URL('../public/js/telegram.mjs',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');vm.runInContext(source,ctx);vm.runInContext("tg.fluxoId='f';tg.tela='editor';tg.secao='entregavel';tg.rasc={nome:'Teste',config:fixture};tg.fluxos=[{id:'f',nome:'Teste',config:fixture,botIds:[]}];desenhar({},()=>{},()=>{});",ctx);assert.match(raiz.innerHTML,/Entregável/);for(const [k,v]of [['modo','site'],['usuario','cliente01'],['site','https://meusite.example']]){ctx.evento={target:{dataset:{entregavel:k},value:v}};vm.runInContext('mudou(evento,{},()=>{},()=>{},true)',ctx);}assert.match(chat.innerHTML,/cliente01/);assert.match(chat.innerHTML,/meusite.example/);assert.equal(vm.runInContext('tg.sujo',ctx),true);assert.equal(vm.runInContext('tg.rasc.config.entregavel.modo',ctx),'site');});

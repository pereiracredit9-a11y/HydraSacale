import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const core=fs.readFileSync(new URL('../extensao-story/telegram-midias-core.js',import.meta.url),'utf8');
const engine='globalThis.EstudioLicenca={liberado:async()=>true};'+fs.readFileSync(new URL('../extensao-story/telegram-midias.js',import.meta.url),'utf8');
async function montar(raw,{linhas=[]}={}){
  let handler,appends=0;const campos=new Map(),writes=[],removed=[];
  const elem=()=>({style:{},hidden:false,disabled:false,value:'',checked:false,textContent:'',querySelectorAll:()=>[],getClientRects:()=>[]});
  const section=elem(),sh={innerHTML:'',getElementById:id=>{if(!campos.has(id))campos.set(id,elem());return campos.get(id);},querySelector:()=>section};
  const doc={getElementById:()=>null,createElement:()=>({...elem(),attachShadow:()=>sh}),documentElement:{append(){appends++;}},querySelectorAll:s=>s.includes('chatlist')?linhas:[],querySelector:()=>null,body:elem()};
  const ctx=vm.createContext({document:doc,location:{pathname:'/k/',search:''},sessionStorage:{getItem:()=> 'janela',setItem(){},removeItem(){}},crypto:{randomUUID:()=> 'id'},chrome:{runtime:{id:'ours',getURL:p=>'chrome-extension://ours/'+p,onMessage:{addListener:fn=>handler=fn}},storage:{local:{get:async()=>raw?{'estudio-telegram-midias-janela':raw}:{},set:async o=>writes.push(o),remove:async k=>removed.push(k)}}},setTimeout,clearTimeout,MouseEvent:class{},getComputedStyle:()=>({visibility:'visible'}),confirm:()=>false});
  vm.runInContext(core,ctx);vm.runInContext(engine,ctx);await new Promise(r=>setTimeout(r,0));
  const chamar=(acao,extra={},sender={id:'ours',url:'chrome-extension://ours/popup.html'})=>{let result;handler({tipo:'ESTUDIO_MIDIAS_ACAO',acao,...extra},sender,r=>result=r);return result;};
  return{ctx,chamar,appends:()=>appends,writes,removed};
}
test('motor não cria outra janela ou painel flutuante no Telegram',async()=>{const h=await montar();assert.equal(h.appends(),0);const r=h.chamar('estado');assert.equal(r.ok,true);assert.equal(r.estado.carregado,true);assert.equal(r.estado.stats.encontradas,0);});
test('somente páginas da própria extensão acessam o controle de mídias',async()=>{const h=await montar();assert.equal(h.chamar('estado',{}, {id:'other',url:'chrome-extension://other/popup.html'}).ok,false);assert.equal(h.chamar('estado',{}, {id:'ours',url:'https://seuestudio.vercel.app/'}).ok,false);});
test('RPC rejeita comando desconhecido e filtros inválidos',async()=>{const h=await montar();assert.equal(h.chamar('enviar-tudo').ok,false);assert.equal(h.chamar('opcoes',{filtro:'outro',quantidade:'2'}).ok,false);assert.equal(h.chamar('opcoes',{filtro:'video',quantidade:'1.5'}).ok,false);const r=h.chamar('estado');assert.equal(r.estado.filtro,'ambos');assert.equal(r.estado.quantidade,'');});
test('opções aceitam quantidade livre só em memória, sem publicar nem gravar seleção em disco',async()=>{const h=await montar();const r=h.chamar('opcoes',{filtro:'video',quantidade:'10000'});assert.equal(r.ok,true);assert.equal(r.estado.quantidade,'10000');await new Promise(r=>setTimeout(r,0));assert.equal(h.writes.length,0);assert.equal(r.estado.ativo,false);assert.equal(r.estado.lote,null);});
test('recarregar ignora o histórico antigo e limpa somente a chave legada desta transferência',async()=>{const raw={v:1,origem:{id:'-1',nome:'Origem antiga',contexto:'/k/'},destino:{id:'-2',nome:'Destino antigo',contexto:'/k/'},filtro:'video',quantidade:'10',itens:[{id:'1',tipo:'video'}],confirmados:[],lote:{ids:['1'],completo:true,fase:'conferir'}};const h=await montar(raw);const e=h.chamar('estado').estado;assert.equal(e.origem,null);assert.equal(e.destino,null);assert.equal(e.filtro,'ambos');assert.equal(e.quantidade,'');assert.equal(e.stats.encontradas,0);assert.equal(e.lote,null);assert.deepEqual(h.removed,['estudio-telegram-midias-janela']);});
test('identifica grupos carregados, deduplica e exclui conversas individuais',async()=>{
  const row=(id,nome)=>({dataset:{peerId:id},closest(){return this;},querySelector(){return{textContent:nome};}});
  const linhas=[row('-1','Acervo'),row('-1','Acervo'),row('-2','Destino'),row('123','Contato')];
  const h=await montar(null,{linhas});const r=h.chamar('estado');assert.equal(r.estado.grupos.length,2);assert.equal(r.estado.grupos[0].nome,'Acervo');
  h.ctx.location.search='?account=2';linhas.length=0;assert.equal(h.chamar('estado').estado.grupos.length,0);
});
test('origem e destino vazio podem ser escolhidos pela lista sem abrir conversa ou carregar mensagens',async()=>{
  let clicks=0;
  const row=(id,nome)=>({dataset:{peerId:id},closest(){return this;},querySelector(){return{textContent:nome};},click(){clicks++;}});
  const h=await montar(null,{linhas:[row('-1','Acervo'),row('-2','Grupo novo vazio')]});
  let r=h.chamar('grupo',{id:'-1',campo:'origem'});assert.equal(r.ok,true);assert.equal(r.estado.origem.id,'-1');
  await new Promise(r=>setTimeout(r,0));
  r=h.chamar('grupo',{id:'-2',campo:'destino'});assert.equal(r.ok,true);assert.equal(r.estado.destino.id,'-2');assert.equal(r.estado.destino.nome,'Grupo novo vazio');
  await new Promise(r=>setTimeout(r,0));
  assert.equal(clicks,0);assert.equal(h.chamar('estado').estado.erro,false);
});
test('seleção normal continua recusando usar a origem como destino',async()=>{
  const row={dataset:{peerId:'-1'},closest(){return this;},querySelector(){return{textContent:'Acervo'};}};
  const h=await montar(null,{linhas:[row]});h.chamar('grupo',{id:'-1',campo:'origem'});await new Promise(r=>setTimeout(r,0));h.chamar('grupo',{id:'-1',campo:'destino'});await new Promise(r=>setTimeout(r,0));
  const r=h.chamar('estado');assert.equal(r.estado.destino,null);assert.equal(r.estado.erro,true);assert.match(r.estado.texto,/grupos diferentes/);
});

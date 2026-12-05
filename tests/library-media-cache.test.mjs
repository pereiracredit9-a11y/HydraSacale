// Egress do Storage: cada mídia da coleção deve ser baixada no máximo 1 vez por campanha,
// com 14 contas x 54 posts, inclusive depois de recarregar a aba e tocar em Continuar.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {montarPlano,executarPlano} from '../public/js/profile-batch.mjs';
import {criarCacheMidias,CACHE_MIDIAS} from '../public/js/library-media-cache.mjs';

const CONTAS=14,POSTS=54,TAM=64;
const caminho=i=>'dono/col/m'+i+'.mp4';
const arquivo=(path,corpo=new Uint8Array(TAM))=>new File([corpo],path.split('/').pop(),{type:'video/mp4'});

// Cache Storage de mentira: sobrevive a "recarregar" porque o teste reaproveita o mesmo objeto.
function armazenamentoFalso({cota=Infinity}={}){
 const caixas=new Map();
 const url=k=>typeof k==='string'?new URL(k,'https://estudio.test').href:k.url;
 return {caixas,async open(nome){if(!caixas.has(nome))caixas.set(nome,new Map());const m=caixas.get(nome);return {
  async keys(){return [...m.keys()].map(u=>({url:u}));},
  async match(k){return m.get(url(k))?.clone();},
  async put(k,r){const b=await r.arrayBuffer();if(m.size>=cota)throw new DOMException('cheio','QuotaExceededError');m.set(url(k),new Response(b,{headers:r.headers}));},
  async delete(k){return m.delete(url(k));}};}};
}
const guardadas=a=>a.caixas.get(CACHE_MIDIAS)?.size||0;
function contador(){const n=new Map();return {n,baixar:async p=>{n.set(p,(n.get(p)||0)+1);return arquivo(p);},total:()=>[...n.values()].reduce((a,b)=>a+b,0),maximo:()=>Math.max(0,...n.values())};}
const cacheDe=(c,extra={})=>criarCacheMidias({baixar:c.baixar,montar:(p,b)=>arquivo(p,b),...extra});

// O navegador mede o vídeo num elemento <video> e envia com fetch/PUT.
function navegadorFalso(){
 globalThis.document={createElement:()=>{const el={removeAttribute(){},load(){},videoWidth:1080,videoHeight:1920,duration:5};Object.defineProperty(el,'src',{set(){queueMicrotask(()=>el.onloadedmetadata?.());}});return el;}};
 globalThis.fetch=async()=>new Response(new Uint8Array(TAM));
}
function montar(midias,{uploadDireto}){
 const contas=Array.from({length:CONTAS},(_,i)=>({integracao:'i',conta:'c'+i,usuario:'u'+i,rede:'instagram'}));
 const posts=Array.from({length:POSTS},(_,i)=>({id:'p'+i,tipo:'reel',legenda:'x',selecionado:true,midias:[caminho(i)]}));
 const plano=[];
 for(const c of contas)for(const x of montarPlano([{perfil:{usuario:'f'},posts,abrir:midias.abrir}],contas,{0:['i/'+c.conta]},{modo:'agendar',inicio:'2027-01-01T10:00',limpar:false})){x.config={uploadDireto,linha:'zernio'};plano.push(x);}
 midias.planejar(plano.map(x=>x.p.midias));
 return plano;
}
function apiFalsa({loteFalha=false}={}){return async(path,o)=>{
 if(path==='publicacao-upload-lote')return {slots:o.corpo.arquivos.map(()=>({uploadUrl:'u',publicUrl:'p'}))};
 if(path==='importacao-perfil/lote'){if(loteFalha)throw Error('falhou o bloco');return {resultados:o.corpo.posts.map(p=>({origemId:p.origemId,resultado:'enviado'}))};}
 if(path==='importacao-perfil/rascunho')return {id:'r',midias:0};
 if(path==='publicacao-upload')return {uploadUrl:'u',publicUrl:'p',provider:'zernio'};
 return {};};}
async function rodar(midias,plano,api){
 const encerrados=new Set();
 return executarPlano(plano,api,{paralelo:3,lote:4,midiasPorLote:8,andamento:e=>{if(e.resultado&&!encerrados.has(e.indice)){encerrados.add(e.indice);midias.concluir(plano[e.indice-1].p.midias);}}});
}

for(const [nome,uploadDireto,opcoes] of [['envio em lote',true,{}],['um post por vez',false,{}],['bloco do lote falhando',true,{loteFalha:true}]]){
 for(const disco of ['com Cache Storage','sem Cache Storage','com Cache Storage cheio']){
  test('14 contas x 54 posts, '+nome+', '+disco+': no máximo 1 download por mídia',async()=>{
   navegadorFalso();
   const c=contador(),armazenamento=disco==='sem Cache Storage'?null:armazenamentoFalso(disco.endsWith('cheio')?{cota:10}:{});
   // teto de memória apertado (5 mídias): quem está salvo no disco sai da memória; quem não está fica até o último uso
   const midias=cacheDe(c,{armazenamento,limiteMemoria:TAM*5});
   const plano=montar(midias,{uploadDireto});
   const r=await rodar(midias,plano,apiFalsa(opcoes));
   assert.equal(r.filter(t=>/programado/.test(t)).length,CONTAS*POSTS);
   assert.equal(c.maximo(),1);assert.equal(c.total(),POSTS);
   assert.equal(midias.retidas(),0,'depois do último uso nada fica na memória');
  });
 }
}

test('recarregar a aba e continuar não baixa de novo; concluir a campanha limpa o disco',async()=>{
 const c=contador(),armazenamento=armazenamentoFalso();
 const antes=cacheDe(c,{armazenamento});for(let i=0;i<30;i++)await antes.abrir(caminho(i));
 const depois=cacheDe(c,{armazenamento});
 for(let i=0;i<POSTS;i++){const f=await depois.abrir(caminho(i));assert.equal(f.size,TAM);assert.equal(f.name,'m'+i+'.mp4');}
 assert.equal(c.maximo(),1);assert.equal(c.total(),POSTS);assert.equal(guardadas(armazenamento),POSTS);
 await depois.limpar(Array.from({length:POSTS},(_,i)=>caminho(i)));
 assert.equal(guardadas(armazenamento),0);
});

test('limite em disco: descarta sobras de outra campanha e nunca as mídias da atual',async()=>{
 const c=contador(),armazenamento=armazenamentoFalso();let t=1000;
 const velha=cacheDe(c,{armazenamento,limiteDisco:TAM*3,agora:()=>t++});
 for(const p of ['d/velha/a.mp4','d/velha/b.mp4','d/velha/c.mp4'])await velha.abrir(p);
 const nova=cacheDe(c,{armazenamento,limiteDisco:TAM*3,limiteMemoria:0,agora:()=>t++});
 const atuais=[0,1,2,3,4].map(caminho);nova.planejar([atuais,atuais]);
 for(const p of atuais)await nova.abrir(p);
 for(const p of atuais)await nova.abrir(p);
 assert.equal(c.maximo(),1);assert.equal(guardadas(armazenamento),3);
});

test('cópia com mais de 7 dias é descartada e falha de download não fica presa',async()=>{
 const c=contador(),armazenamento=armazenamentoFalso();let t=0;
 await cacheDe(c,{armazenamento,agora:()=>t}).abrir(caminho(0));
 t=8*864e5;await cacheDe(c,{armazenamento,agora:()=>t}).abrir(caminho(0));
 assert.equal(c.total(),2);
 let vezes=0;const m=criarCacheMidias({armazenamento:null,baixar:async p=>{if(!vezes++)throw Error('queda');return arquivo(p);}});
 await assert.rejects(m.abrir('x.mp4'),/queda/);assert.equal((await m.abrir('x.mp4')).size,TAM);
});

test('painel real: Continuar agenda 14 x 54 baixando cada mídia 1 vez, também após recarregar, e limpa ao concluir',async()=>{
 const downloads=new Map(),armazenamento=armazenamentoFalso();
 const posts=Array.from({length:POSTS},(_,i)=>({id:'p'+i,tipo:'reel',legenda:'legenda '+i,midias:[{path:caminho(i),nome:'m'+i+'.mp4',tipo:'video/mp4',bytes:TAM}]}));
 const contas=Array.from({length:CONTAS},(_,i)=>({integracao:'i',conta:'c'+i,usuario:'u'+i,rede:'instagram',fuso:'America/Sao_Paulo'}));
 const destinos=contas.map(c=>c.integracao+'/'+c.conta);
 const campanha={id:'11111111-1111-4111-8111-111111111111',nome:'Teste',colecao:'col',status:'parcial',total:CONTAS*POSTS,destinos,feitos:[],inicios:{},preferencias:{},posts:posts.map(p=>({id:p.id,legenda:p.legenda})),
  rotina:{data:'2027-01-04',hora:'08:00',fim:'20:00',quantidade:12,intervalo:60,dias:[0,1,2,3,4,5,6]},plano:{duracao:0}};
 let enviados=0,quedaDepoisDe=Infinity,resultado=null;
 const api=async(path,o={})=>{
  if(path==='biblioteca')return {colecoes:[],campanhas:[campanha],padroes:{}};
  if(path==='clonador')return {contas};
  // "agora" sempre antes da agenda: o teste não depende do relógio
  if(path==='estado')return {agora:'2020-01-01T00:00:00',fuso:'America/Sao_Paulo',uploadDireto:false,linha:'zernio'};
  if(path==='biblioteca/colecoes/col')return {colecao:{id:'col',nome:'Col',posts:posts.map(p=>({...p,midias:p.midias.map(m=>({...m,url:'https://storage.test/'+m.path+'?token='+Math.random()}))}))}};
  if(path==='importacao-perfil/rascunho'){if(enviados>=quedaDepoisDe)throw Object.assign(Error('too many requests'),{status:429});return {id:'r',midias:0};}
  if(path==='publicacao-upload')return {uploadUrl:'https://envio.test/x',publicUrl:'https://envio.test/p',provider:'zernio'};
  if(/^itens\/.*agendar$/.test(path)){enviados++;return {};}
  if(path.endsWith('/resultado')){resultado=o.corpo;return {};}
  return {};
 };
 const antigos={document:globalThis.document,window:globalThis.window,fetch:globalThis.fetch,caches:globalThis.caches};
 // cada "aba" é uma instância nova do módulo: a memória zera, o Cache Storage fica
 async function aba(n){
  navegadorFalso();const video=globalThis.document.createElement,ouvintes={};
  globalThis.document={createElement:video,addEventListener:(t,f)=>{(ouvintes[t]||=[]).push(f);},getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[]};
  globalThis.window={addEventListener(){}};globalThis.caches=armazenamento;
  globalThis.fetch=async u=>{const s=String(u);if(s.startsWith('https://storage.test/')){const p=new URL(s).pathname.slice(1);downloads.set(p,(downloads.get(p)||0)+1);}return new Response(new Uint8Array(TAM));};
  const lib=await import('../public/js/library-studio.mjs?aba='+n);
  let pronta;const carregou=new Promise(r=>{pronta=r;});
  ouvintes.click=[]; // só o clique da Biblioteca: módulos importados junto também registram ouvintes
  lib.instalarBibliotecaConteudo(()=>({owner:'dono'+n}),api,()=>pronta());
  lib.vBibliotecaConteudo();await carregou;
  const botao={dataset:{lb:'continuar',id:campanha.id},closest:()=>botao};
  for(const clique of ouvintes.click)await clique({target:botao});
 }
 try{
  quedaDepoisDe=300;await aba(1);
  assert.ok(resultado.agendados>0&&resultado.agendados<CONTAS*POSTS,'a primeira aba para no meio');
  assert.ok(guardadas(armazenamento)>0,'campanha incompleta mantém as mídias no navegador');
  resultado=null;quedaDepoisDe=Infinity;await aba(2);
  assert.equal(resultado.agendados,CONTAS*POSTS);
  assert.equal(downloads.size,POSTS);assert.equal(Math.max(...downloads.values()),1);
  assert.equal(guardadas(armazenamento),0,'campanha concluída limpa o Cache Storage');
 }finally{Object.assign(globalThis,antigos);}
});

test('atualizar o service worker não apaga as mídias da campanha',async()=>{
 const sw=await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
 const ouvintes={},apagados=[];let espera;
 new Function('self','caches',sw)({addEventListener:(t,f)=>{ouvintes[t]=f;},clients:{claim:async()=>{}}},{keys:async()=>['estudio-shell-v1',CACHE_MIDIAS],delete:async k=>{apagados.push(k);}});
 ouvintes.activate({waitUntil:p=>{espera=p;}});await espera;
 assert.deepEqual(apagados,['estudio-shell-v1']);
});

// Story com link da Biblioteca: o mesmo Story em todas as contas, todo dia no horário padrão.
import test from 'node:test';
import assert from 'node:assert/strict';
import {criarCampanhaDiaria,proximoHorario,diaLocal,criarStoreDiario,processarDiario,confirmarEnvio,pausarDiaria,retomarDiaria,pararDiaria,TOLERANCIA} from '../public/js/story-diario.mjs';
import {carregarRascunhosStoryLink,vStoryDiario} from '../public/js/story-diario-view.mjs';

const H=3600e3,esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const utc=s=>Date.parse(s+'Z');
const contas=[{integracao:'i',conta:'a',usuario:'ana',fuso:'America/Sao_Paulo'},{integracao:'i',conta:'b',usuario:'bia',fuso:'Europe/Lisbon'}];
const rascunho={owner:'estudio-story-publication-state/u1/i/a',id:'r1',tipoMidia:'video',link:'https://exemplo.com/oferta'};
const armazem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};};
const nova=(agora,extra={})=>criarCampanhaDiaria({id:'c1',titulo:'Oferta',rascunho,contas,hora:'20:00',agora,...extra});

// Companion de mentira: só a conta "logada" aparece no diagnóstico, como no Chrome de verdade.
function companion({logadas=['ana','bia'],publicar,preparar}={}){
 const feitos=[];let atual='';
 const pedir=async(tipo,_r,corpo)=>{
  if(tipo==='ESTUDIO_STORY_DIAGNOSTICAR'){const u=corpo.expectedUsername;return logadas.includes(u)?{ok:true,selecionada:1,abas:[{id:1,username:u}]}:{ok:true,abas:[]};}
  if(tipo==='ESTUDIO_STORY_PREPARAR'){atual=corpo.expectedUsername;return preparar||{ok:true,draftId:'d-'+atual,tabId:1};}
  if(tipo==='ESTUDIO_STORY_PUBLICAR'){if(publicar)return publicar();feitos.push(atual);return {published:true};}
 };
 return {pedir,feitos,logadas};
}
const abrirMidia=async()=>({arquivo:{name:'v.mp4',type:'video/mp4',size:10},link:rascunho.link,textoBotao:'Ver',estilo:{},estiloMencao:{},mencao:''});
async function esvaziar(store,c,agora){for(let i=0;i<20;i++)if(!await processarDiario(store,{pedir:c.pedir,abrirMidia,agora}))return;throw Error('a fila não esvaziou');}
const montar=(agora,extra)=>{const store=criarStoreDiario(armazem(),'u1');store.salvar(nova(agora,extra));return store;};

test('horário padrão respeita o fuso de cada conta e o horário de verão',()=>{
 const c=nova(utc('2026-12-05T12:00:00'));
 assert.equal(c.contas[0].proximo,utc('2026-12-05T23:00:00')); // 20:00 em São Paulo
 assert.equal(c.contas[1].proximo,utc('2026-12-05T20:00:00')); // 20:00 em Lisboa
 assert.equal(proximoHorario('20:00','Europe/Lisbon',utc('2027-03-28T05:00:00')),utc('2027-03-28T19:00:00'));
 assert.equal(proximoHorario('20:00','America/Sao_Paulo',utc('2026-12-05T23:00:00')),utc('2026-12-06T23:00:00'));
 assert.equal(diaLocal(utc('2026-12-06T01:00:00'),'America/Sao_Paulo'),'2026-12-05');
});

test('campanha recusa link vazio, horário inválido e lista de contas vazia',()=>{
 assert.throws(()=>nova(0,{rascunho:{...rascunho,link:''}}),/link/i);
 assert.throws(()=>nova(0,{hora:'25:00'}),/horário/i);
 assert.throws(()=>nova(0,{contas:[]}),/conta/i);
});

test('3 dias: exatamente 1 envio por conta por dia, no horário certo de cada fuso',async()=>{
 const inicio=utc('2026-12-05T12:00:00'),store=montar(inicio),c=companion(),envios=[];
 for(let agora=inicio;agora<inicio+72*H;agora+=H/4){
  const antes=c.feitos.length;await esvaziar(store,c,agora);
  for(const u of c.feitos.slice(antes))envios.push(u+' '+new Date(agora).toISOString().slice(0,16));
 }
 assert.deepEqual(envios,['bia 2026-12-05T20:00','ana 2026-12-05T23:00','bia 2026-12-06T20:00','ana 2026-12-06T23:00','bia 2026-12-07T20:00','ana 2026-12-07T23:00']);
 const h=store.listar()[0].historico;assert.equal(h.length,6);assert.ok(h.every(x=>x.estado==='feito'));
});

test('conta que não está logada espera; entrando na tolerância sai uma vez; depois disso o dia é pulado',async()=>{
 const inicio=utc('2026-12-05T12:00:00'),store=montar(inicio,{contas:[contas[0]]}),c=companion({logadas:[]}),hora=utc('2026-12-05T23:00:00');
 await esvaziar(store,c,hora);
 assert.equal(store.listar()[0].contas[0].envio.estado,'sem-conta');
 c.logadas.push('ana');await esvaziar(store,c,hora+H);assert.deepEqual(c.feitos,['ana']);
 c.logadas.length=0;await esvaziar(store,c,hora+24*H);await esvaziar(store,c,hora+24*H+TOLERANCIA+60e3);
 const x=store.listar()[0];assert.equal(x.historico[0].estado,'perdido');assert.equal(x.contas[0].proximo,hora+48*H);assert.equal(c.feitos.length,1);
});

test('pausar não envia; retomar não recupera dias perdidos nem repete o de hoje; parar encerra',async()=>{
 const inicio=utc('2026-12-05T12:00:00'),store=montar(inicio,{contas:[contas[0]]}),c=companion(),hora=utc('2026-12-05T23:00:00');
 store.alterar('c1',pausarDiaria);await esvaziar(store,c,hora);assert.equal(c.feitos.length,0);
 store.alterar('c1',x=>retomarDiaria(x,hora+50*H));
 assert.equal(store.listar()[0].contas[0].proximo,utc('2026-12-08T23:00:00'));
 await esvaziar(store,c,utc('2026-12-08T23:00:00'));assert.equal(c.feitos.length,1);
 store.alterar('c1',pausarDiaria);store.alterar('c1',x=>retomarDiaria(x,utc('2026-12-08T22:00:00')));
 assert.equal(store.listar()[0].contas[0].proximo,utc('2026-12-09T23:00:00'));
 store.alterar('c1',pararDiaria);await esvaziar(store,c,utc('2026-12-09T23:00:00'));
 assert.equal(c.feitos.length,1);store.alterar('c1',x=>retomarDiaria(x,0));assert.equal(store.listar()[0].status,'parada');
});

test('pausar durante o preparo impede a publicação',async()=>{
 const store=montar(utc('2026-12-05T12:00:00'),{contas:[contas[0]]}),c=companion();
 const pedir=async(...a)=>{if(a[0]==='ESTUDIO_STORY_PREPARAR')store.alterar('c1',pausarDiaria);return c.pedir(...a);};
 await processarDiario(store,{pedir,abrirMidia,agora:utc('2026-12-05T23:00:00')});
 assert.equal(c.feitos.length,0);assert.equal(store.listar()[0].historico.length,0);
});

test('envio sem confirmação ou interrompido por recarregar não é repetido no mesmo dia',async()=>{
 const hora=utc('2026-12-05T23:00:00'),store=montar(utc('2026-12-05T12:00:00'),{contas:[contas[0]]});
 await esvaziar(store,companion({publicar:()=>{throw Error('sem resposta');}}),hora);
 assert.equal(store.listar()[0].historico[0].estado,'incerto');
 const outro=montar(utc('2026-12-05T12:00:00'),{contas:[contas[0]]}),c=companion();
 outro.alterar('c1',x=>{x.contas[0].envio={dia:'2026-12-05',estado:'procurando',publicando:true};});
 await esvaziar(outro,c,hora+60e3);
 assert.equal(c.feitos.length,0);assert.equal(outro.listar()[0].historico[0].estado,'incerto');
});

test('quando o Instagram pede conferência, a fila segura até a pessoa confirmar',async()=>{
 const hora=utc('2026-12-05T23:00:00'),store=montar(utc('2026-12-05T12:00:00')),c=companion({preparar:{ok:true,draftId:'d',tabId:1,ajustesManuais:true}});
 await esvaziar(store,c,hora);assert.equal(c.feitos.length,0);
 const presas=store.listar()[0].contas.filter(x=>x.envio?.estado==='conferir');assert.equal(presas.length,1);
 await confirmarEnvio(store,'c1',presas[0].id,{pedir:c.pedir,agora:hora});assert.equal(c.feitos.length,1);
});

test('rascunho com vídeo e link aparece na Biblioteca como Story com link, de qualquer conta',async()=>{
 const pedidos=[];
 const repo={listar:async owner=>{pedidos.push(owner);return owner.endsWith('/i/b')?[{id:'r1',titulo:'Oferta <b>',link:'https://exemplo.com/x',tipoMidia:'video',atualizadoEm:1}]:owner.endsWith('/i/a')?[{id:'r2',titulo:'Sem link ainda',link:'',tipoMidia:'image',atualizadoEm:2}]:[];}};
 const lista=await carregarRascunhosStoryLink({login:'u1',contas,repo});
 assert.ok(pedidos.includes('estudio-story-publication-state/u1/i/b'));
 assert.deepEqual(lista.map(r=>r.id),['r2','r1']);assert.equal(lista[1].owner,'estudio-story-publication-state/u1/i/b');
 const html=vStoryDiario({rascunhos:lista,campanhas:[nova(utc('2026-12-05T12:00:00'))],contas,ui:{aberto:lista[1].owner+'|r1',contas:new Set(),hora:'20:00'}},esc);
 assert.match(html,/Story com link/);assert.match(html,/Oferta &#60;b&#62;/);assert.match(html,/type="time"[^>]*value="20:00"/);
 assert.match(html,/Próximo envio/);assert.match(html,/Companion/);assert.match(html,/Pausar/);assert.match(html,/Parar/);assert.match(html,/Complete o link/);
});

test('a Biblioteca desenha a seção Story com link',async()=>{
 const antigos={document:globalThis.document,window:globalThis.window};
 globalThis.document={addEventListener(){},getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[]};globalThis.window={addEventListener(){}};
 try{
  const lib=await import('../public/js/library-studio.mjs?diario=1');let pronta;const carregou=new Promise(r=>{pronta=r;});
  lib.instalarBibliotecaConteudo(()=>({owner:'u9'}),async p=>p==='biblioteca'?{colecoes:[],campanhas:[]}:{contas:[]},()=>pronta());
  lib.vBibliotecaConteudo();await carregou;
  assert.match(lib.vBibliotecaConteudo(),/data-sd-secao/);
 }finally{Object.assign(globalThis,antigos);}
});

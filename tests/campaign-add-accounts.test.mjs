import test from 'node:test';
import assert from 'node:assert/strict';
import {ContentLibrary} from '../lib/content-library.mjs';
import {planoAdicionarContas,contasLivres} from '../public/js/campaign-add-accounts.mjs';

const rotina={data:'2026-12-01',hora:'08:00',fim:'20:00',quantidade:12,intervalo:60,dias:[0,1,2,3,4,5,6]};
const posts=[0,1,2].map(n=>({id:'p'+n,legenda:'',formato:'post',midias:['m'+n+'.jpg']}));

function biblioteca(campanha){
 const dados=new Map([['biblioteca-campanhas',[structuredClone(campanha)]]]);
 const w={ler:async(nome,_owner,padrao)=>structuredClone(dados.get(nome)??padrao),salvar:async(nome,_owner,v)=>{dados.set(nome,structuredClone(v));}};
 return {lib:new ContentLibrary(w,null),dados};
}
const rodando=()=>({id:'camp',nome:'SAMUCA',colecao:'col',status:'agendada',rodada:1,posts:posts.map(p=>({id:p.id})),rotina,destinos:['i/a','i/b'],
 agenda:{'i/a':['2026-12-01T08:00','2026-12-01T09:00','2026-12-01T10:00'],'i/b':['2026-12-01T08:00','2026-12-01T09:00','2026-12-01T10:00']},
 total:6,agendados:6,feitos:['i/a|p0'],preferencias:{'i/a':{formatos:['post']}}});

test('plano: contas novas recebem todo o conteúdo a partir do próximo horário, sem mexer nas atuais',()=>{
 const agora=new Date(2026,11,1,15,30);
 const r=planoAdicionarContas({posts,rotina,plano:{deslocamento:0},destinos:['i/a','i/b'],novos:['i/c','i/d'],agenda:rodando().agenda,agora});
 assert.deepEqual([...r.keys()],['i/c','i/d']);
 for(const k of ['i/c','i/d']){
  const l=r.get(k);assert.equal(l.length,3);assert.deepEqual(l.map(p=>p.id.split('-')[0]).sort(),['p0','p1','p2']);
  assert.ok(l.every(p=>p.quando>'2026-12-01T15:30'),'tudo no futuro: '+l.map(p=>p.quando));
 }
 assert.equal(r.get('i/c')[0].quando,'2026-12-01T16:00');
});

test('plano: recusa conta que já está na campanha e aceita lista vazia',()=>{
 assert.throws(()=>planoAdicionarContas({posts,rotina,plano:{},destinos:['i/a'],novos:['i/a']}),/já faz parte/);
 assert.equal(planoAdicionarContas({posts,rotina,plano:{},destinos:['i/a'],novos:[]}).size,0);
});

test('contas livres: só as conectadas que ainda não estão na campanha',()=>{
 const chave=c=>c.integracao+'/'+c.conta;
 assert.deepEqual(contasLivres([{integracao:'i',conta:'a'},{integracao:'i',conta:'c'}],['i/a','i/b'],chave).map(chave),['i/c']);
});

test('servidor: junta as contas novas, soma o total e mantém agenda, progresso e preferências das atuais',async()=>{
 const {lib}=biblioteca(rodando());
 const agenda={'i/c':['2026-12-01T16:00','2026-12-01T17:00','2026-12-01T18:00'],'i/d':['2026-12-01T16:00','lixo']};
 const {campanha:c}=await lib.adicionarContas('alice','camp',{destinos:['i/c','i/d'],agenda,preferencias:{'i/c':{formatos:['reel']}}});
 assert.deepEqual(c.destinos,['i/a','i/b','i/c','i/d']);
 assert.deepEqual(c.agenda['i/a'],rodando().agenda['i/a']);assert.deepEqual(c.agenda['i/d'],['2026-12-01T16:00']);
 assert.equal(c.total,6+4);assert.equal(c.status,'agendando');assert.deepEqual(c.feitos,['i/a|p0']);
 assert.deepEqual(c.preferencias['i/a'],{formatos:['post']});assert.deepEqual(c.preferencias['i/c'].formatos,['reel']);
 assert.deepEqual(c.adicoes.map(x=>[x.destinos,x.publicacoes]),[[['i/c','i/d'],4]]);
 // depois de agendar nas novas, o resultado conta as antigas + as novas e a campanha volta a "agendada"
 const fim=await lib.resultado('alice','camp',{agendados:10,resultados:[]});assert.equal(fim.campanha.status,'agendada');
});

test('servidor: recusa campanha parada, conta repetida, lista inválida e agenda vazia',async()=>{
 const {lib}=biblioteca({...rodando(),status:'parada'});
 await assert.rejects(lib.adicionarContas('alice','camp',{destinos:['i/c'],agenda:{'i/c':['2026-12-01T16:00']}}),/em andamento/);
 const {lib:l2}=biblioteca(rodando());
 await assert.rejects(l2.adicionarContas('alice','camp',{destinos:['i/a'],agenda:{'i/a':['2026-12-01T16:00']}}),/já faz parte/);
 await assert.rejects(l2.adicionarContas('alice','camp',{destinos:['i/c','i/c'],agenda:{'i/c':['2026-12-01T16:00']}}),/Escolha as contas/);
 await assert.rejects(l2.adicionarContas('alice','camp',{destinos:['../x'],agenda:{}}),/Escolha as contas/);
 await assert.rejects(l2.adicionarContas('alice','camp',{destinos:['i/c'],agenda:{'i/c':['lixo']}}),/Não há publicações/);
 await assert.rejects(l2.adicionarContas('alice','outra',{destinos:['i/c'],agenda:{'i/c':['2026-12-01T16:00']}}),/não encontrada/);
});

test('servidor: lembra quem está sendo adicionado até o resultado e limita a 100 contas',async()=>{
 const {lib}=biblioteca({...rodando(),status:'parcial',agendados:5});
 const {campanha:c}=await lib.adicionarContas('alice','camp',{destinos:['i/c'],agenda:{'i/c':['2026-12-01T16:00']}});
 assert.deepEqual(c.adicionando,['i/c']);assert.equal(c.agendadosAntes,5);
 // envio interrompido: "Continuar" continua aceitando a campanha e mantém a agenda completa
 const cont=await lib.continuar('alice','camp',{agenda:{...c.agenda,'i/c':['2026-12-02T08:00']}});
 assert.deepEqual(cont.campanha.agenda['i/a'],rodando().agenda['i/a']);assert.deepEqual(cont.campanha.agenda['i/c'],['2026-12-02T08:00']);
 const fim=(await lib.resultado('alice','camp',{agendados:6,resultados:[]})).campanha;
 assert.equal(fim.status,'parcial');assert.equal(fim.adicionando,undefined);assert.equal(fim.agendadosAntes,undefined);
 const muitas=Array.from({length:49},(_,n)=>'i/n'+n);const {lib:l3}=biblioteca({...rodando(),destinos:[...rodando().destinos,...Array.from({length:60},(_,n)=>'i/x'+n)]});
 await assert.rejects(l3.adicionarContas('alice','camp',{destinos:muitas,agenda:Object.fromEntries(muitas.map(k=>[k,['2026-12-01T16:00']]))}),/até 100 contas/);
});

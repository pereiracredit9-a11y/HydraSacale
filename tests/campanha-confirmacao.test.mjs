// SAMUCA: envio preso não pode segurar a fila; "pode ter chegado" é conferido antes de reenviar;
// "postado" só com publicação real no horário; remover uma conta da campanha.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,connection,postBody} from './helpers/instagram-provider-fixture.mjs';
import {rodadaAtual,postadasReais} from '../public/js/dashboard.mjs';
import {removerContaCampanha,textoRemoverConta} from '../public/js/campaign-control.mjs';
import {ContentLibrary} from '../lib/content-library.mjs';

const agendado={...postBody(connection.instagram_user_id),publishNow:false,scheduledFor:'2020-01-01T10:00:00',timezone:'America/Sao_Paulo'};
const quantos=(f,fim)=>f.requests.filter(r=>r.url.pathname.endsWith(fim)&&r.method==='POST').length;
const preso=async(f,extra)=>{const st=await f.adapter.state();st.posts['ig-preso']={_id:'ig-preso',key:'preso',body:agendado,createdAt:'2020-01-01T00:00:00Z',containerId:'container-velho',phase:'sending',status:'publishing',lockUntil:0,...extra};await f.adapter.save(st);};

test('um envio preso em confirmação não segura os posts seguintes da conta',async t=>{
 const f=await fixture(t);await preso(f,{sendingAt:Date.now()});
 const {post}=await f.adapter.criarPost(agendado,'novo');
 await f.adapter.processarPendentes();await f.adapter.processarPendentes();
 assert.equal((await f.adapter.state()).posts[post._id].status,'published');
});
const falhou={status:'failed',error:'O Instagram não respondeu.',sendingAt:Date.parse('2020-01-01T13:00:00Z')};
const responder=(status,midias=[])=>({respond:(u,init)=>u.searchParams.get('fields')==='status_code,status'?{status_code:status}:u.pathname.endsWith('/media')&&init.method!=='POST'?{data:midias}:undefined});
const forcar=f=>f.adapter.atualizarPost('ig-preso',{...agendado,publishNow:true});

test('pode ter chegado: contêiner já publicado vira postado sem novo envio',async t=>{
 const f=await fixture(t,responder('PUBLISHED'));await preso(f,falhou);
 assert.equal((await forcar(f)).post.status,'published');assert.equal(quantos(f,'/media_publish'),0);
});
test('pode ter chegado: perfil já mostra a mesma legenda naquele horário, não reenvia',async t=>{
 const f=await fixture(t,responder('FINISHED',[{id:'m9',caption:agendado.content,media_type:'VIDEO',timestamp:'2020-01-01T13:00:30Z'}]));await preso(f,falhou);
 assert.equal((await forcar(f)).post.status,'published');assert.equal(quantos(f,'/media_publish'),0);
});
test('pode ter chegado e não chegou: reenvia o mesmo contêiner, uma vez, sem criar outro',async t=>{
 const f=await fixture(t,responder('FINISHED'));await preso(f,falhou);
 assert.equal((await forcar(f)).post.status,'published');assert.equal(quantos(f,'/media_publish'),1);assert.equal(quantos(f,'/media'),0);
 assert.equal(f.requests.find(r=>r.url.pathname.endsWith('/media_publish')).body.creation_id,'container-velho');
});
test('envio de menos de 5 min ou sem conferência possível continua bloqueado',async t=>{
 const f=await fixture(t,responder('FINISHED'));await preso(f,{...falhou,sendingAt:Date.now()});
 await assert.rejects(forcar(f),/pode ter chegado/);assert.equal(quantos(f,'/media_publish'),0);
 const g=await fixture(t,{respond:u=>u.searchParams.get('fields')==='status_code,status'?new Response('{"error":{"message":"x"}}',{status:500}):undefined});await preso(g,falhou);
 await assert.rejects(forcar(g),/pode ter chegado/);assert.equal(quantos(g,'/media_publish'),0);
});

const leitura=(...p)=>({integracao:'i',conta:'ptz',posts:p.map(([h,formato])=>({publicadoEm:'2026-12-05T'+h+':00-03:00',formato:formato||'reel'}))});
const camp={criadoEm:'2026-12-05T09:30:00-03:00',agenda:{'i/ptz':['10','11','12','13','14','15'].map(h=>'2026-12-05T'+h+':00:00-03:00')}};
const agora=new Date('2026-12-05T15:20:00-03:00');
test('caso real @…ptz: duas publicações antes do horário e um Story não cobrem os horários sem post',()=>{
 const d=leitura(['09:32'],['09:32'],['10:00'],['11:00'],['12:01'],['13:00'],['14:30','story']);
 const l=rodadaAtual(camp,agora,[d]).linhas[0];
 assert.equal(l.situacao,'atrasado');assert.deepEqual(l.semPost.map(h=>h.slice(11,13)),['15']); // só o horário mais recente avisa
 assert.equal(postadasReais(camp.agenda['i/ptz'],d,agora,Date.parse(camp.criadoEm)),6); // 4 horários + 2 saídas antes do 1º horário guardado
});
test('com o último horário ainda no prazo, a conta aparece postando (horário antigo não avisa mais)',()=>{
 const l=rodadaAtual(camp,new Date('2026-12-05T15:05:00-03:00'),[leitura(['10:00'],['11:00'],['12:00'],['14:00'])]).linhas[0];
 assert.equal(l.situacao,'postando');assert.deepEqual(l.semPost,[]);
});

const biblioteca=lista=>{const dados={'biblioteca-campanhas':lista};return {lib:new ContentLibrary({ler:async(n,o,p)=>structuredClone(dados[n]??p),salvar:async(n,o,v)=>{dados[n]=v;}}),dados};};
const ID='11111111-1111-4111-8111-111111111111',DONO='22222222-2222-4222-8222-222222222222';
test('remover conta da campanha: sai da contagem (2 para 1) e a outra fica intacta',async()=>{
 const {lib}=biblioteca([{id:ID,nome:'SAMUCA',status:'agendada',destinos:['i/a','i/pvf'],agenda:{'i/a':['x','y'],'i/pvf':['x','y']},total:4,agendados:4}]);
 const {campanha:c}=await lib.removerConta(DONO,ID,{destino:'i/pvf'});
 assert.deepEqual(c.destinos,['i/a']);assert.deepEqual(Object.keys(c.agenda),['i/a']);assert.deepEqual([c.total,c.agendados],[2,2]);
 await assert.rejects(lib.removerConta(DONO,ID,{destino:'i/a'}),/última conta/);
});
test('o painel cancela os agendamentos só dessa conta antes de tirá-la; se sobrar pendência, não tira',async()=>{
 const chamadas=[],c={id:ID,nome:'SAMUCA',destinos:['i/a','i/pvf']};
 const api=async(rota,o)=>{chamadas.push([rota,o.cabecalhos?.['x-estudio-conta']]);return rota.includes('cancelar-fonte')?{cancelados:3,publicados:1,erros:[],pendentes:0}:{campanha:{}};};
 assert.equal((await removerContaCampanha(c,'i/pvf',api)).cancelados,3);
 assert.deepEqual(chamadas,[['importacao-perfil/cancelar-fonte','pvf'],['biblioteca/campanhas/'+ID+'/remover-conta',undefined]]);
 const vistas=[];await assert.rejects(removerContaCampanha(c,'i/pvf',async r=>{vistas.push(r);return {cancelados:0,erros:[{erro:'Conta atualizada em outra janela.'}],pendentes:0};}),/não foi removida/);
 assert.equal(vistas.length,1);
 assert.equal(textoRemoverConta('pvf','SAMUCA'),'Remover @pvf da campanha SAMUCA? Os próximos horários dessa conta são cancelados; o que já foi postado fica.');
});
test('falha antes do envio pode ser cancelada (não volta sozinha depois de remover a conta)',async t=>{
 const f=await fixture(t);await preso(f,{status:'failed',phase:'creating',containerId:undefined});
 await f.adapter.apagarPost('ig-preso');assert.equal((await f.adapter.state()).posts['ig-preso'].status,'cancelled');
});

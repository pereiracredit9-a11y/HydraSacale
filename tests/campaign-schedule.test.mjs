import test from 'node:test';
import assert from 'node:assert/strict';
import {reagendarProximos} from '../lib/campaign-schedule.mjs';
import {ContentLibrary} from '../lib/content-library.mjs';

const NOW=Date.parse('2026-12-03T23:30:00Z'),DEST='i/ana';
function fixture(){
 const c={id:'camp',nome:'Carol Conteúdo',status:'agendada',rodada:1,destinos:[DEST],rotina:{intervalo:60},agenda:{[DEST]:['2026-12-04T08:00','2026-12-04T09:00','2026-12-04T10:00']}};
 const itens=new Map(c.agenda[DEST].map((quando,n)=>['p'+n,{id:'p'+n,quando,status:'agendado',zernio:{postId:'post-'+n},importacao:{fonte:'campanha_camp'}}]));
 const calls=[],estudio={config:async()=>({fuso:'America/Sao_Paulo'}),itens:{listar:async()=>structuredClone([...itens.values()]),ler:async id=>structuredClone(itens.get(id)),salvar:async item=>itens.set(item.id,structuredClone(item))},agendar:async(id,op)=>{assert.equal(op.somenteAtualizar,true);assert.equal(op.agora,false);calls.push([id,op.quando,itens.get(id).zernio.postId]);itens.get(id).quando=op.quando;}};
 return {c,itens,estudio,calls,body:{de:'2026-12-04T08:00',alvo:'2026-12-04T11:30'},options:{agora:()=>NOW}};
}
test('muda o próximo horário e desloca os demais, mantendo intervalo e IDs do provedor',async()=>{
 const f=fixture(),r=await reagendarProximos(f.estudio,f.c,DEST,f.body,f.options);
 assert.equal(r.pendentes,0);assert.deepEqual(f.calls.map(x=>x[1]),['2026-12-04T11:30','2026-12-04T12:30','2026-12-04T13:30']);
 assert.deepEqual(f.calls.map(x=>x[2]),['post-0','post-1','post-2']);assert.deepEqual(f.c.agenda[DEST],f.calls.map(x=>x[1]));
});
test('lotes e falha do provedor retomam sem duplicar o deslocamento',async()=>{
 const f=fixture(),real=f.estudio.agendar;let falhou=false;
 f.estudio.agendar=async(id,op)=>{if(id==='p1'&&!falhou){falhou=true;throw Error('Falha temporária');}return real(id,op);};
 const primeiro=await reagendarProximos(f.estudio,f.c,DEST,f.body,f.options);assert.match(primeiro.erro,/temporária/);assert.equal(primeiro.pendentes,2);
 f.estudio.agendar=real;assert.equal((await reagendarProximos(f.estudio,f.c,DEST,f.body,{...f.options,maxItens:1})).pendentes,1);
 assert.equal((await reagendarProximos(f.estudio,f.c,DEST,f.body,f.options)).pendentes,0);assert.deepEqual(f.calls.map(x=>x[1]),['2026-12-04T11:30','2026-12-04T12:30','2026-12-04T13:30']);
});
test('não muda posts publicados nem outra fonte e rejeita horário desatualizado',async()=>{
 const f=fixture();f.itens.set('fora',{id:'fora',quando:'2026-12-04T08:00',status:'agendado',zernio:{postId:'fora'},importacao:{fonte:'outra'}});f.itens.set('feito',{id:'feito',quando:'2026-12-03T10:00',status:'publicado',zernio:{postId:'feito'},importacao:{fonte:'campanha_camp'}});
 await assert.rejects(reagendarProximos(f.estudio,f.c,DEST,{...f.body,de:'2026-12-04T09:00'},f.options),/mudou/);
 await reagendarProximos(f.estudio,f.c,DEST,f.body,f.options);assert.equal(f.itens.get('fora').quando,'2026-12-04T08:00');assert.equal(f.itens.get('feito').quando,'2026-12-03T10:00');
});
test('biblioteca salva o nome e registra o plano por conta antes de alterar o provedor',async()=>{
 const f=fixture(),dados=new Map([['alice',[f.c]]]),w={ler:async(_k,owner,defaultValue)=>structuredClone(dados.get(owner)||defaultValue),salvar:async(_k,owner,value)=>dados.set(owner,structuredClone(value))},lib=new ContentLibrary(w,null);
 await assert.rejects(lib.renomearCampanha('bob','camp',{nome:'Nova'}),/não encontrada/);
 assert.equal((await lib.renomearCampanha('alice','camp',{nome:'Novo nome'})).campanha.nome,'Novo nome');
 const nowLocal=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(Date.now()+2*86400000)).replace(' ','T');
 const c=dados.get('alice')[0];c.agenda[DEST]=[nowLocal];const segundo=new Date(Date.parse(nowLocal+':00Z')+30*60000).toISOString().slice(0,16);c.destinos.push('i/bia');c.agenda['i/bia']=[segundo];dados.set('alice',[c]);
 const alvo=new Date(Date.parse(nowLocal+':00Z')+3600000).toISOString().slice(0,16),r=await lib.iniciarReagendamento('alice','camp',{de:nowLocal,alvo});
 assert.equal(r.plano[0].alvo,alvo);assert.equal(r.plano[1].alvo,new Date(Date.parse(segundo+':00Z')+3600000).toISOString().slice(0,16));assert.equal(dados.get('alice')[0].reagendamentoGeral.estado,'ajustando');
 // Nada foi movido ainda: trocar o horário do ajuste pendente é permitido e o plano é recalculado.
 const alvo2=new Date(Date.parse(nowLocal+':00Z')+2*3600000).toISOString().slice(0,16),r2=await lib.iniciarReagendamento('alice','camp',{de:nowLocal,alvo:alvo2});
 assert.equal(r2.campanha.reagendamentoGeral.alvo,alvo2);assert.equal(r2.plano[0].alvo,alvo2);
 await assert.rejects(lib.iniciarReagendamento('alice','camp',{de:nowLocal,alvo:'2026-01-01T08:00'}),/6 minutos/);
 assert.equal((await lib.iniciarReagendamento('alice','camp',{de:nowLocal,alvo})).plano[0].alvo,alvo);
 await assert.rejects(lib.reagendar('alice','camp',{destino:'i/terceira'},async()=>{}),/parte da campanha|Inicie o ajuste/);
 const operar=async(c,destino,plano,salvar)=>{assert.equal(plano.alvo,r.plano.find(p=>p.destino===destino).alvo);c.reagendamentos={...c.reagendamentos,[destino]:{estado:'concluido'}};await salvar();return {pendentes:0};};
 await lib.reagendar('alice','camp',{destino:DEST},operar);assert.equal(dados.get('alice')[0].reagendamentoGeral.estado,'ajustando');
 // Com uma conta já ajustada, outro horário é recusado até terminar.
 await assert.rejects(lib.iniciarReagendamento('alice','camp',{de:nowLocal,alvo:alvo2}),/andamento/);
 await lib.reagendar('alice','camp',{destino:'i/bia'},operar);assert.equal(dados.get('alice')[0].reagendamentoGeral.estado,'concluido');
});

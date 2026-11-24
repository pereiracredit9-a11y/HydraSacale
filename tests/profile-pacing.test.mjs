import test from 'node:test';
import assert from 'node:assert/strict';
import {montarPlano,ajustarHorarioConta,executarPlano,vLotePerfil} from '../public/js/profile-batch.mjs';
import {instantaneo,chaveItem} from '../public/js/clone-job.mjs';
const contas=['a','b'].map(conta=>({conta,integracao:'i',usuario:conta,rede:'instagram'}));
const dados=n=>({perfil:{usuario:'origem'},posts:Array.from({length:n},(_,i)=>({id:String(i),tipo:'post',selecionado:true,legenda:'Post '+i,midias:[]}))});

test('19 posts: somente o primeiro imediato, os outros espaçados em 4 horas por conta',async()=>{
  const d=dados(19),plano=montarPlano([d],contas,{0:['i/a']},{modo:'agora'}),envios=[];
  for(const x of plano){x.config={agora:'2026-11-19T10:00',fuso:'America/Sao_Paulo'};ajustarHorarioConta(x);}
  assert.equal(plano.filter(x=>x.agora).length,1);
  assert.equal(plano[1].quando,'2026-11-19T14:00');
  assert.equal(plano[18].quando,'2026-11-22T10:00');
  await executarPlano(plano,async(rota,o)=>{if(rota.endsWith('/agendar'))envios.push(o.corpo);return {id:o?.corpo?.origemId};});
  assert.equal(envios.length,19);assert.equal(envios.filter(x=>x.agora).length,1);
  assert.equal(envios[18].quando,'2026-11-22T10:00');
});

test('agendamento cruza meia-noite e múltiplas origens compartilham a fila do destino',()=>{
  const d=dados(2),outro=dados(1);outro.perfil.usuario='outra';
  const p=montarPlano([d,outro],contas,{0:['i/a','i/b'],1:['i/a']},{modo:'agendar',inicio:'2026-11-19T23:00',intervalo:120});
  assert.deepEqual(p.filter(x=>x.conta.conta==='a').map(x=>x.quando),['2026-11-19T23:00','2026-11-20T01:00','2026-11-20T03:00']);
  assert.equal(p.find(x=>x.conta.conta==='b').quando,'2026-11-19T23:00');
  for(const intervalo of [0,-1,NaN,Infinity,43201])assert.throws(()=>montarPlano([d],contas,{0:['i/a']},{modo:'agora',intervalo}),/intervalo/);
  for(const intervalo of [1,5,59,43200])assert.doesNotThrow(()=>montarPlano([d],contas,{0:['i/a']},{modo:'agora',intervalo}));
});

test('horários guardados não se transformam em publicação imediata ao retomar',()=>{
  const d=dados(2),p=montarPlano([d],contas,{0:['i/a']},{modo:'agora',intervalo:120});
  p[1].config={agora:'2026-11-19T23:00'};ajustarHorarioConta(p[1]);
  const j=instantaneo({arquivos:[{}],perfis:[d],lote:{modo:'agora',intervalo:120},plano:p});
  const salvo=j.programacao[chaveItem(p[1])];assert.deepEqual(salvo,{agora:false,quando:'2026-11-20T01:00'});
  Object.assign(p[1],salvo,{horarioSalvo:true,config:{agora:'2026-11-21T10:00'}});ajustarHorarioConta(p[1]);
  assert.equal(p[1].quando,'2026-11-20T01:00');
});

test('recusa de spam interrompe os posts seguintes sem repetição automática',async()=>{
  const p=montarPlano([dados(3)],contas,{0:['i/a']},{modo:'agora'}),rascunhos=[],eventos=[];
  p.forEach(x=>x.config={});
  await executarPlano(p,async(rota,o)=>{
    if(rota==='importacao-perfil/rascunho'){rascunhos.push(o.corpo.origemId);return {id:'x'};}
    if(rota.endsWith('/agendar'))throw Object.assign(Error('feedback_required'),{status:400});
    return {};
  },{andamento:e=>eventos.push(e)});
  assert.deepEqual(rascunhos,['0']);assert.match(eventos.at(-1).etapa,/interrompida/);
});

test('ritmo e explicação do primeiro post estão visíveis antes de iniciar',()=>{
  const html=vLotePerfil({dados:dados(19),lote:{contas,mapa:{},modo:'agora',intervalo:240}});
  assert.match(html,/data-perfil-lote="intervalo"/);assert.match(html,/value="240" checked/);
  assert.match(html,/primeiro post sai agora/);assert.match(html,/demais entram na agenda/);
});

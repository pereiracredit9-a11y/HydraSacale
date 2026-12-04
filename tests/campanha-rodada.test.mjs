// Último horário da campanha: o painel mostra, conta a conta, se o post já apareceu no Instagram,
// se ainda está sendo postado (até 30 min) ou se atrasou.
import test from 'node:test';
import assert from 'node:assert/strict';
import {rodadaAtual,PRAZO_POSTANDO} from '../public/js/dashboard.mjs';

const agenda=(n,hora)=>Object.fromEntries(Array.from({length:n},(_,i)=>['int/c'+i,[hora,'2026-12-05T08:00']]));
const leitura=(i,postou)=>({integracao:'int',conta:'c'+i,usuario:'conta'+i,posts:postou?[{publicadoEm:'2026-12-04T19:01:00'}]:[]});
const camp={criadoEm:'2026-12-04T10:00:00',agenda:agenda(10,'2026-12-04T19:00')};

test('19:04: 5 contas já aparecem no Instagram e as outras 5 ainda estão sendo postadas',()=>{
  const dados=Array.from({length:10},(_,i)=>leitura(i,i<5));
  const r=rodadaAtual(camp,new Date('2026-12-04T19:04:00'),dados);
  assert.deepEqual([r.total,r.postado,r.postando,r.atrasado,r.conferindo],[10,5,5,0,0]);
  assert.equal(r.ultimo,'2026-12-04T19:00');
});
test('passado o prazo, quem não apareceu vira atrasado; conta sem leitura fica conferindo',()=>{
  const dados=Array.from({length:9},(_,i)=>leitura(i,i<7));        // conta 9 ainda sem leitura
  const r=rodadaAtual(camp,new Date(Date.parse('2026-12-04T19:00:00')+(PRAZO_POSTANDO+5)*60000),dados);
  assert.deepEqual([r.postado,r.postando,r.atrasado,r.conferindo],[7,0,2,1]);
  assert.equal(r.linhas.find(l=>l.key==='int/c8').situacao,'atrasado');
});
test('antes do primeiro horário não há rodada',()=>{
  assert.equal(rodadaAtual(camp,new Date('2026-12-04T18:00:00'),[]).total,0);
});

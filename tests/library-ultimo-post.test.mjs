// Rotina com "último post do dia": o último horário é sempre o escolhido, e "começar no próximo horário" usa a grade de hoje.
import test from 'node:test';
import assert from 'node:assert/strict';
import {horariosRotina,postsPorDia,rotinaPadrao} from '../public/js/library-model.mjs';
import {ritmo} from '../public/js/library-plans.mjs';

const base={...rotinaPadrao(),intervalo:60,fuso:'America/Sao_Paulo',dias:[0,1,2,3,4,5,6]};
test('padrão novo: 5 publicações por dia, 08:00 até 20:00 a cada 3 h', () => {
  const r=rotinaPadrao();
  assert.equal(postsPorDia(r),5);
  assert.deepEqual(horariosRotina(5,{...r,data:'2026-12-05',proximo:false,fuso:'America/Sao_Paulo'}).map(x=>x.slice(11)),['08:00','11:00','14:00','17:00','20:00']);
});
test('08:00 até 20:00 a cada 1 h: 13 posts, o último às 20:00', () => {
  const t=horariosRotina(13,{...base,data:'2026-12-05',proximo:false});
  assert.equal(t[0].slice(11),'08:00');assert.equal(t.at(-1).slice(11),'20:00');assert.equal(postsPorDia(base),13);
});
test('às 19:20, começar no próximo horário cai às 20:00 de hoje (não amanhã 08:00)', () => {
  const t=horariosRotina(3,{...base,proximo:true},new Date('2026-12-04T22:20:00Z'));   // 19:20 em São Paulo
  assert.deepEqual(t.map(x=>x.slice(5)),['12-04T20:00','12-05T08:00','12-05T09:00']);
});
test('último às 21:00 com intervalo de 2 h: 08, 10, …, 20 e 21:00', () => {
  const r={...base,fim:'21:00',intervalo:120,data:'2026-12-05',proximo:false};
  const t=horariosRotina(postsPorDia(r),r).map(x=>x.slice(11));
  assert.deepEqual(t,['08:00','10:00','12:00','14:00','16:00','18:00','20:00','21:00']);
  assert.equal(ritmo(r,120).quantidade,8);
});
test('campanha antiga (sem último fixo) continua igual', () => {
  const r={data:'2026-12-05',proximo:false,hora:'08:00',fim:'20:00',quantidade:12,intervalo:60,dias:[0,1,2,3,4,5,6]};
  assert.equal(horariosRotina(12,r).at(-1).slice(11),'19:00');
});

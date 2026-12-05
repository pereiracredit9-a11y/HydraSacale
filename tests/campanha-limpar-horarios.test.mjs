import test from 'node:test';
import assert from 'node:assert/strict';
import {resumoContaCampanha} from '../public/js/dashboard-selos.mjs';
import {dispensarAtraso,atrasosDispensados} from '../public/js/campaign-late.mjs';

const agora=Date.parse('2026-12-05T17:30:00Z');
const base={key:'ig/a',usuario:'a',horasPassadas:9,passadas:[],reais:6,postadas:6,erro:false};

test('limpar todos os horários sem post deixa a conta limpa, sem mudar a contagem', () => {
  const s=resumoContaCampanha(base,{situacao:'atrasado',semPost:[],limpos:3},agora);
  assert.equal(s.estado,'ok');
  assert.equal(s.texto,'✓ Limpo');
  assert.equal(base.reais,6);
});

test('horário novo sem post continua avisando depois de limpar os antigos', () => {
  const s=resumoContaCampanha(base,{situacao:'atrasado',semPost:['2026-12-05T17:00'],limpos:3},agora);
  assert.equal(s.estado,'atraso');
  assert.equal(s.texto,'1 horário sem post');
});

test('os horários limpos ficam guardados por login e campanha', () => {
  const mem=new Map(),st={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
  dispensarAtraso(st,'dono','camp1',['ig/a@2026-12-05T14:00']);
  assert.ok(atrasosDispensados(st,'dono','camp1').has('ig/a@2026-12-05T14:00'));
  assert.equal(atrasosDispensados(st,'dono','camp2').size,0);
  assert.equal(atrasosDispensados(st,'outro','camp1').size,0);
});

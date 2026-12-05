import test from 'node:test';
import assert from 'node:assert/strict';
import {resumoContaCampanha} from '../public/js/dashboard-selos.mjs';
import {dispensarAtraso,atrasosDispensados} from '../public/js/campaign-late.mjs';

const agora=Date.parse('2026-12-05T17:30:00Z');
const base={key:'ig/a',usuario:'a',horasPassadas:9,passadas:[],reais:6,postadas:6,erro:false};

test('limpar todos os horários sem post deixa a conta limpa, sem mudar a contagem', () => {
  const s=resumoContaCampanha(base,{situacao:'atrasado',semPost:[],limpos:3},agora);
  assert.equal(s.estado,'ok');
  assert.equal(s.texto,'✓ Em dia');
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

test('cartão: limpo vira "Em dia" sem botões; conta removida sai do detalhe', async () => {
  const {vContaCampanha}=await import('../public/js/dashboard.mjs');
  const l={key:'ig/a',usuario:'a',horasPassadas:9,passadas:[],reais:6,postadas:6,total:84,erro:false,proximo:''};
  const r={situacao:'atrasado',semPost:['2026-12-05T14:00','2026-12-05T15:00']};
  const antes=vContaCampanha({id:'k'},l,r,new Date(agora),true);
  assert.match(antes,/data-dash-limpar-horas/);assert.match(antes,/aria-label="Forçar só esta conta"/);
  const depois=vContaCampanha({id:'k'},l,r,new Date(agora),true,new Set(['ig/a@2026-12-05T14:00','ig/a@2026-12-05T15:00']));
  assert.match(depois,/>✓ Em dia</);assert.doesNotMatch(depois,/Limpo|data-dash-limpar-horas|data-dash-forcar-conta|dash-camp-hora/);
  assert.match(depois,/data-dash-remover=/);
});

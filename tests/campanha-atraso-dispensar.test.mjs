// Dispensar o aviso "N atrasadas" do cartão da campanha: some, e só volta com atraso novo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {rodadaAtual,vRodada,idsAtrasados} from '../public/js/dashboard.mjs';
import {avisoDeAtrasoVisivel,dispensarAtraso} from '../public/js/campaign-late.mjs';

const guarda=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};};
const camp={id:'samuca',criadoEm:'2026-12-04T10:00:00',agenda:{'int/a':['2026-12-04T12:00','2026-12-04T14:00'],'int/b':['2026-12-04T12:00','2026-12-04T14:00']}};
const leitura=(c,...horas)=>({integracao:'int',conta:c,usuario:c,posts:horas.map(h=>({publicadoEm:'2026-12-04T'+h+':00'}))});
const rodada=(agora,dados,c=camp)=>rodadaAtual(c,new Date('2026-12-04T'+agora+':00'),dados);
const tela=(r,s,dono='u1')=>vRodada(r,'samuca',dono,s);

test('dispensar oculta o aviso sem mudar a contagem',()=>{
 const s=guarda(),r=rodada('12:30',[leitura('a'),leitura('b','12:01')]);
 assert.match(tela(r,s),/1 atrasada · confira em Posts/);assert.match(tela(r,s),/data-dash-dispensar="samuca"/);
 dispensarAtraso(s,'u1','samuca',idsAtrasados(r));
 assert.doesNotMatch(tela(r,s),/atrasada|data-dash-dispensar/);assert.match(tela(r,s),/1 de 2 contas postadas/);assert.equal(r.atrasado,1);
 assert.match(tela(r,s,'outro-login'),/1 atrasada/);
});
test('o mesmo atraso continua oculto, mesmo depois de o horário seguinte sair certo',()=>{
 const s=guarda();dispensarAtraso(s,'u1','samuca',idsAtrasados(rodada('12:30',[leitura('a'),leitura('b','12:01')])));
 const depois=rodada('14:30',[leitura('a','14:01'),leitura('b','12:01','14:01')]);
 assert.equal(depois.atrasado,1);assert.deepEqual(idsAtrasados(depois),['int/a@2026-12-04T12:00']);
 assert.doesNotMatch(tela(depois,s),/atrasada/);
});
test('atraso novo reaparece com a contagem real',()=>{
 const s=guarda();dispensarAtraso(s,'u1','samuca',idsAtrasados(rodada('12:30',[leitura('a'),leitura('b','12:01')])));
 assert.match(tela(rodada('14:30',[leitura('a','14:01'),leitura('b','12:01')]),s),/2 atrasadas/);
});
test('parte do atraso resolvida não faz o aviso voltar; dispensas se acumulam',()=>{
 const s=guarda();dispensarAtraso(s,'u1','samuca',['x','y']);
 assert.equal(avisoDeAtrasoVisivel(s,'u1','samuca',['y']),false);
 dispensarAtraso(s,'u1','samuca',['z']);assert.equal(avisoDeAtrasoVisivel(s,'u1','samuca',['x','z']),false);
 assert.equal(avisoDeAtrasoVisivel(s,'u1','outra',['x']),true);
});
test('campanha sem atraso não mostra aviso nem botão; armazenamento quebrado não esconde nada',()=>{
 assert.doesNotMatch(tela(rodada('12:30',[leitura('a','12:01'),leitura('b','12:01')]),guarda()),/atrasada|data-dash-dispensar/);
 assert.equal(avisoDeAtrasoVisivel(guarda(),'u1','samuca',[]),false);
 const ruim={getItem(){throw Error('bloqueado');},setItem(){throw Error('cheio');}};
 assert.doesNotThrow(()=>dispensarAtraso(ruim,'u1','samuca',['x']));assert.equal(avisoDeAtrasoVisivel(ruim,'u1','samuca',['x']),true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {diasCalendario,hojeBrasilia,vPeriodoPriv,proximaSelecao,valorPeriodo} from '../public/js/bio-period-picker.mjs';
import {esferaPonto,projetarGlobo} from '../public/js/bio-globe.mjs';
test('calendário mantém dias consecutivos em ano bissexto e na virada do ano',()=>{
 for(const [ano,mes] of [[2024,1],[2026,11]]){const dias=diasCalendario(ano,mes);assert.equal(dias.length,42);assert.equal(new Date(dias[0].iso+'T12:00:00Z').getUTCDay(),0);for(let i=1;i<dias.length;i++)assert.equal(Date.parse(dias[i].iso)-Date.parse(dias[i-1].iso),86400000);}
 assert.ok(diasCalendario(2024,1).some(d=>d.iso==='2024-02-29'));assert.ok(!diasCalendario(2026,1).some(d=>d.iso==='2026-02-29'));
 assert.equal(hojeBrasilia(Date.parse('2026-11-27T02:30:00Z')),'2026-11-26');
});
test('data aplicada volta no seletor e o calendário pertence ao tema do painel',()=>{
 const html=vPeriodoPriv('2026-11-26');assert.match(html,/26 nov 2026/);assert.match(html,/popover/);assert.doesNotMatch(html,/type="date"/);
 assert.match(vPeriodoPriv(7),/aria-pressed="true">7 dias/);
});
test('rotação preserva a esfera e permite que regiões apareçam e desapareçam no hemisfério correto',()=>{
 const p=esferaPonto(-47,-24);for(const a of [0,.5,Math.PI,2*Math.PI]){const v=projetarGlobo(p,a);assert.ok(Math.abs(v.reduce((s,n)=>s+n*n,0)-1)<1e-12);}
 const frente=projetarGlobo(esferaPonto(0,0),0,0),verso=projetarGlobo(esferaPonto(0,0),Math.PI,0);assert.ok(frente[2]>.99);assert.ok(verso[2]<-.99);
});
test('primeiro toque marca o início, o segundo fecha o período e o terceiro recomeça',()=>{
 const a=proximaSelecao({inicio:'2026-11-27',fim:null,aguardando:false},'2026-11-06');
 assert.deepEqual(a,{inicio:'2026-11-06',fim:null,aguardando:true});
 const b=proximaSelecao(a,'2026-11-20');assert.deepEqual(b,{inicio:'2026-11-06',fim:'2026-11-20',aguardando:false});
 assert.deepEqual(proximaSelecao(b,'2026-11-10'),{inicio:'2026-11-10',fim:null,aguardando:true});
 assert.deepEqual(proximaSelecao(a,'2026-11-02'),{inicio:'2026-11-02',fim:'2026-11-06',aguardando:false});
 assert.deepEqual(proximaSelecao(a,'2026-11-06'),{inicio:'2026-11-06',fim:null,aguardando:false});
 assert.deepEqual(proximaSelecao(a,'2024-01-01'),{inicio:'2024-01-01',fim:null,aguardando:true});
});
test('valor do período vai e volta entre o seletor e o botão',()=>{
 assert.equal(valorPeriodo({inicio:'2026-11-06',fim:'2026-11-20'}),'2026-11-06..2026-11-20');
 assert.equal(valorPeriodo({inicio:'2026-11-06',fim:null}),'2026-11-06');
 const html=vPeriodoPriv('2026-11-06..2026-11-20');assert.match(html,/06 nov – 20 nov 2026/);assert.match(html,/pv-data-botao sel/);
 assert.match(vPeriodoPriv('2025-12-30..2026-01-02'),/30 dez 2025 – 02 jan 2026/);
});

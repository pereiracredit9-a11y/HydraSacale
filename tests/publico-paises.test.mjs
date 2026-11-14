import test from 'node:test';
import assert from 'node:assert/strict';
import {publico} from '../lib/resultados.mjs';
test('público mantém todos os países retornados e usa a base do próprio agrupamento',()=>{const p=publico({age:[{dimension:'25-34',value:1000}],country:[{dimension:'US',value:10},{dimension:'BR',value:60},{dimension:'PT',value:30}]});assert.deepEqual(p.paises.map(x=>[x.codigo,x.pct]),[['BR',60],['PT',30],['US',10]]);assert.equal(p.paises[1].rotulo,'Portugal');assert.equal(p.paisesBase,100);});
test('países funcionam quando idade e gênero não estão disponíveis, sem inventar o restante',()=>{const p=publico({country:[{dimension:'BR',value:96},{dimension:'PT',value:2},{dimension:'US',value:1}]});assert.equal(p.paises.length,3);assert.equal(p.paisesBase,99);assert.equal(p.paises.some(x=>x.codigo==='OUTROS'),false);assert.deepEqual(publico({age:[{dimension:'25-34',value:10}]}).paises,[]);assert.equal(publico({country:[{dimension:'BR',value:Infinity}]}),null);});

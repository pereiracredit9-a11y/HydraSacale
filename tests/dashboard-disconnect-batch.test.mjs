import test from 'node:test';
import assert from 'node:assert/strict';
import {contasComSuspensao,desconectarContasEmLote} from '../public/js/dashboard.mjs';

const contas=[{integracao:'a',conta:'1',usuario:'suspeita'},{integracao:'a',conta:'2',usuario:'normal'},{integracao:'b',conta:'1',usuario:'suspensa'},{integracao:'a',conta:'3',usuario:'pendente'}];
test('lote inclui os dois selos de suspensão e preserva contas saudáveis e ainda não consultadas',()=>{
  const dados=[{...contas[0],erro:'Leitura indisponível'},{...contas[1],erro:null},{...contas[2],erro:'Account suspended'},{integracao:'x',conta:'1',erro:'Suspensa'}];
  assert.deepEqual(contasComSuspensao([...contas,contas[0]],dados),[contas[0],contas[2]]);
});
test('desconexão mantém integração de cada conta, continua após falha e relata resultado parcial',async()=>{
  const chamadas=[];
  const r=await desconectarContasEmLote([contas[0],contas[2]],async(route,op)=>{chamadas.push({route,...op});if(op.corpo.id==='a')throw Error('Falha temporária');});
  assert.deepEqual(chamadas.map(x=>x.corpo),[{id:'a',conta:'1'},{id:'b',conta:'1'}]);
  assert.ok(chamadas.every(x=>x.metodo==='DELETE'&&x.route==='integracoes/conta'));
  assert.deepEqual(r.removidas,[contas[2]]);
  assert.equal(r.falhas[0].conta,contas[0]);
});
test('lote para se o usuário trocar de workspace durante a operação',async()=>{
  let ativo=true,chamadas=0;
  await desconectarContasEmLote(contas,async()=>{chamadas++;ativo=false;},()=>ativo);
  assert.equal(chamadas,1);
});

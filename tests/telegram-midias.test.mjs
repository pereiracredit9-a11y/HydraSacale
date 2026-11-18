import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../extensao-story/telegram-midias-core.js',import.meta.url),'utf8'),ctx);
const C=ctx.EstudioTelegramMidias;
const json=(x)=>JSON.parse(JSON.stringify(x));
function estado(n=10){const s=C.fresh();s.origem=C.peer({id:'-1',nome:'Origem',contexto:'/k/'});s.destino=C.peer({id:'-2',nome:'Destino',contexto:'/k/'});C.merge(s,Array.from({length:n},(_,i)=>({id:String(i+1),tipo:i%2?'video':'imagem'})));return s;}

test('sem teto total: carrega 12001 mídias, filtra por tipo e aplica a quantidade escolhida',()=>{
  const s=estado(12001);assert.equal(C.stats(s).encontradas,12001);
  s.filtro='imagem';assert.equal(C.eligible(s).length,6001);
  s.quantidade='3200';assert.equal(C.eligible(s).length,3200);
  s.filtro='video';assert.equal(C.eligible(s).length,3200);
  s.quantidade='';assert.equal(C.eligible(s).length,6000);
  s.filtro='ambos';assert.equal(C.eligible(s).length,12001);
  assert.equal(C.next(s).length,80);
});
test('recusa quantidades fracionadas ou inválidas; pedido maior usa as mídias encontradas',()=>{
  const s=estado();for(const q of ['0','-2','1.5','abc']){s.quantidade=q;assert.throws(()=>C.next(s),/quantidade/);}
  s.quantidade='500';assert.equal(C.eligible(s).length,10);
});
test('deduplica IDs, preserva ID grande e descarta URL, legenda e campos estranhos',()=>{
  const s=estado(2);C.merge(s,[{id:'1',tipo:'imagem',url:'https://privado',senha:'segredo'},{id:'9007199254740993',tipo:'video',texto:'privado'}]);
  assert.equal(s.itens.length,3);assert.equal(C.eligible(s).at(-1).id,'9007199254740993');
  assert.doesNotMatch(JSON.stringify(s),/segredo|privado|https/);
});
test('exige a mesma origem e contexto, e grupos diferentes para o destino',()=>{
  const s=estado();assert.throws(()=>C.assertOrigin(s,{id:'-3',nome:'Outro',contexto:'/k/'}),/origem/);
  assert.throws(()=>C.assertOrigin(s,{id:'-1',nome:'Origem',contexto:'/k/?account=2'}),/conta/);
  s.destino=s.origem;assert.throws(()=>C.next(s),/grupos diferentes/);
  assert.throws(()=>C.peer({id:'123',nome:'Pessoa'}),/grupo/);
});
test('checkpoint anterior à seleção impede repetição e lote incompleto não vira recebido',()=>{
  const s=estado();C.stage(s,['1','2']);assert.equal(s.lote.fase,'preparando');assert.equal(s.lote.completo,false);
  assert.throws(()=>C.next(s),/lote anterior/);assert.throws(()=>C.resolve(s,true),/incompleta/);
  assert.equal(s.confirmados.length,0);C.resolve(s,false);assert.equal(C.next(s)[0].id,'1');
});
test('restauração nunca retoma envio: lote pendente volta para conferência',()=>{
  const s=estado();C.stage(s,['1','2']);s.lote.completo=true;s.lote.selecionadas=2;s.lote.fase='selecionado';
  const r=C.restore(json(s));assert.equal(r.lote.fase,'conferir');assert.equal(r.lote.completo,true);
  assert.throws(()=>C.next(r),/anterior/);C.resolve(r,true);assert.deepEqual(json(C.next(r).map(i=>i.id)),['3','4','5','6','7','8','9','10']);
});
test('confirmação manual avança só o lote e não repete IDs ao continuar o histórico',()=>{
  const s=estado(160);s.quantidade='120';C.stage(s,C.next(s).map(i=>i.id));s.lote.completo=true;C.resolve(s,true);
  assert.equal(C.stats(s).confirmadas,80);assert.equal(C.stats(s).pendentes,40);assert.equal(C.next(s).length,40);
  C.merge(s,[{id:'1',tipo:'imagem'},{id:'161',tipo:'imagem'}]);assert.equal(C.next(s).length,40);
  C.stage(s,C.next(s).map(i=>i.id));s.lote.completo=true;C.resolve(s,true);assert.equal(C.next(s).length,0);
});
test('recusa IDs fora do plano e estado restaurado não armazena campos privados',()=>{
  const s=estado();s.quantidade='2';assert.throws(()=>C.stage(s,['5']),/divergente/);
  const r=C.restore({...json(s),token:'secreto'});assert.equal(r.token,undefined);assert.equal(r.origem.nome,'Origem');
});

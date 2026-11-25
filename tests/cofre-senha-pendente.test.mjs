import test from 'node:test';
import assert from 'node:assert/strict';

// Cofre real (cifragem ECDH + AES-GCM do Node) com um localStorage simulado.
const mem=new Map();
globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
const {adicionarAoCofre}=await import('../public/js/cofre.mjs');

async function novoCofre(uid){
  const par=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveKey']);
  const pub=await crypto.subtle.exportKey('jwk',par.publicKey);
  localStorage.setItem('estudio-cofre-v1:'+uid,JSON.stringify({v:1,iter:1,salt:'',pub,priv:{iv:'',ct:''},entries:[],falhas:0,ate:0}));
}
const entradas=uid=>JSON.parse(localStorage.getItem('estudio-cofre-v1:'+uid)).entries;

test('conta guardada só com @ e e-mail fica marcada como senha pendente',async()=>{
  await novoCofre('u1');
  assert.equal(await adicionarAoCofre('u1',[{id:'ig:ana',dados:{usuario:'ana',email:'ana@outlook.com',senha:'',rede:'Instagram'}}]),true);
  const e=entradas('u1');assert.equal(e.length,1);assert.equal(e[0].id,'ig:ana');assert.equal(e[0].sp,true);
});

test('a senha que chega depois completa a entrada pendente (sem duplicar)',async()=>{
  await novoCofre('u2');
  await adicionarAoCofre('u2',[{id:'ig:ana',dados:{usuario:'ana',email:'a@outlook.com',senha:''}}]);
  const antes=entradas('u2')[0].ct;
  await adicionarAoCofre('u2',[{id:'ig:ana',dados:{usuario:'ana',email:'a@outlook.com',senha:'segredo123'}}]);
  const e=entradas('u2');assert.equal(e.length,1);assert.equal(e[0].sp,undefined);assert.notEqual(e[0].ct,antes);
});

test('entrada que já tem senha nunca é sobrescrita por um envio repetido',async()=>{
  await novoCofre('u3');
  await adicionarAoCofre('u3',[{id:'ig:ana',dados:{usuario:'ana',senha:'primeira'}}]);
  const ct=entradas('u3')[0].ct;
  await adicionarAoCofre('u3',[{id:'ig:ana',dados:{usuario:'ana',senha:'outra'}}]);
  await adicionarAoCofre('u3',[{id:'ig:ana',dados:{usuario:'ana',senha:''}}]);
  const e=entradas('u3');assert.equal(e.length,1);assert.equal(e[0].ct,ct);
});

test('sem cofre criado, não guarda e avisa (false)',async()=>{
  assert.equal(await adicionarAoCofre('nao-existe',[{id:'ig:x',dados:{usuario:'x',senha:'s'}}]),false);
});

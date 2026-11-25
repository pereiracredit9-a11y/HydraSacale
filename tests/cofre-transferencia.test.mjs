import test from 'node:test';
import assert from 'node:assert/strict';

// Dois Cofres reais (ECDH + AES-GCM do Node) com localStorage simulado.
const mem=new Map();
globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
const {chavePublicaDoCofre,gerarEnvio,receberEnvio,adicionarAoCofre,atualizarNoCofre,textoExportacao,lerContasDeTexto}=await import('../public/js/cofre.mjs');
const CURVA={name:'ECDH',namedCurve:'P-256'};
const ub=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const chaves={};

async function novoCofre(uid){
  const par=await crypto.subtle.generateKey(CURVA,true,['deriveKey']);
  chaves[uid]=par.privateKey;
  const pub=await crypto.subtle.exportKey('jwk',par.publicKey);
  localStorage.setItem('estudio-cofre-v1:'+uid,JSON.stringify({v:1,iter:1,salt:'',pub,priv:{iv:'',ct:''},entries:[],falhas:0,ate:0}));
}
const entradas=uid=>JSON.parse(localStorage.getItem('estudio-cofre-v1:'+uid)).entries;
async function abrir(uid,e){ // o que o Cofre faz ao destrancar: usa a chave privada do dono
  const ep=await crypto.subtle.importKey('jwk',e.ep,CURVA,false,[]);
  const k=await crypto.subtle.deriveKey({name:'ECDH',public:ep},chaves[uid],{name:'AES-GCM',length:256},false,['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:ub(e.iv)},k,ub(e.ct))));
}
const itens=[
  {id:'ig:ana',usuario:'ana',email:'ana@outlook.com',senha:'senha-da-ana',rede:'Instagram'},
  {id:'ig:bia',usuario:'bia',email:'bia@outlook.com',senha:'',rede:'Instagram'},
];

test('a chave pública do Cofre tem formato próprio e não revela a chave privada',async()=>{
  await novoCofre('boris');
  const k=await chavePublicaDoCofre('boris');
  assert.match(k,/^COFRE-CHAVE:[A-Za-z0-9+/=]+$/);
  assert.ok(!atob(k.replace('COFRE-CHAVE:','')).includes('"d"'));
  assert.equal(await chavePublicaDoCofre('nao-existe'),'');
});

test('o código gerado para o Boris só abre no Cofre do Boris e traz as contas certas',async()=>{
  await novoCofre('dono');await novoCofre('boris');
  const codigo=await gerarEnvio(await chavePublicaDoCofre('boris'),itens);
  assert.match(codigo,/^COFRE-ENVIO:/);
  assert.ok(!codigo.includes('senha-da-ana')&&!atob(codigo.replace('COFRE-ENVIO:','')).includes('senha-da-ana'),'a senha não pode aparecer no código');
  const r=await receberEnvio('boris',codigo);
  assert.deepEqual({recebidas:r.recebidas,novas:r.novas,completadas:r.completadas},{recebidas:2,novas:2,completadas:0});
  const ana=await abrir('boris',entradas('boris').find(e=>e.id==='ig:ana'));
  assert.equal(ana.usuario,'ana');assert.equal(ana.senha,'senha-da-ana');assert.equal(ana.email,'ana@outlook.com');
  assert.equal(entradas('boris').find(e=>e.id==='ig:bia').sp,true);
});

test('o código do Boris é recusado em qualquer outro Cofre (inclusive o do dono)',async()=>{
  await novoCofre('dono');await novoCofre('boris');
  const codigo=await gerarEnvio(await chavePublicaDoCofre('boris'),itens);
  await assert.rejects(receberEnvio('dono',codigo),/outro Cofre/);
  assert.equal(entradas('dono').length,0);
});

test('receber duas vezes não duplica, e a senha que chega depois completa a conta pendente',async()=>{
  await novoCofre('dono');await novoCofre('boris');
  const chave=await chavePublicaDoCofre('boris');
  await receberEnvio('boris',await gerarEnvio(chave,itens));
  const dup=await receberEnvio('boris',await gerarEnvio(chave,itens));
  assert.equal(dup.novas,0);assert.equal(entradas('boris').length,2);
  const comSenha=await receberEnvio('boris',await gerarEnvio(chave,[{id:'ig:bia',usuario:'bia',email:'bia@outlook.com',senha:'nova-senha-da-bia'}]));
  assert.equal(comSenha.completadas,1);
  const bia=await abrir('boris',entradas('boris').find(e=>e.id==='ig:bia'));
  assert.equal(bia.senha,'nova-senha-da-bia');assert.equal(entradas('boris').find(e=>e.id==='ig:bia').sp,undefined);
});

test('chave ou código inválidos e Cofre inexistente dão mensagens claras',async()=>{
  await novoCofre('boris');
  await assert.rejects(gerarEnvio('texto qualquer',itens),/Chave do Cofre inválida/);
  await assert.rejects(gerarEnvio(await chavePublicaDoCofre('boris'),[]),/1 a 500/);
  await assert.rejects(receberEnvio('boris','COFRE-ENVIO:@@@'),/Código inválido/);
  await assert.rejects(receberEnvio('boris','lixo'),/Código inválido/);
  await assert.rejects(receberEnvio('ninguem','COFRE-ENVIO:e30='),/Crie o PIN/);
});

test('contas guardadas só com @ e e-mail também são enviadas como pendentes',async()=>{
  await novoCofre('dono');await novoCofre('boris');
  await adicionarAoCofre('dono',[{id:'ig:x',dados:{usuario:'x',email:'x@outlook.com',senha:''}}]);
  assert.equal(entradas('dono')[0].sp,true);
});

test('lápis: editar completa a senha pendente, troca @ e e-mail e não duplica',async()=>{
  await novoCofre('dono');
  await adicionarAoCofre('dono',[{id:'ig:jason',dados:{usuario:'jason',email:'j@outlook.com',senha:'',rede:'Instagram',status:'Criada · senha pendente'}}]);
  assert.equal(entradas('dono')[0].sp,true);
  const antes=entradas('dono')[0].ct;
  assert.equal(await atualizarNoCofre('dono','ig:jason',{usuario:'jason2',email:'novo@outlook.com',senha:'senha-completa',rede:'Instagram',status:'Criada'}),true);
  const e=entradas('dono');assert.equal(e.length,1);assert.equal(e[0].id,'ig:jason');assert.equal(e[0].sp,undefined);assert.notEqual(e[0].ct,antes);
  const dados=await abrir('dono',e[0]);
  assert.deepEqual({u:dados.usuario,e:dados.email,s:dados.senha,st:dados.status},{u:'jason2',e:'novo@outlook.com',s:'senha-completa',st:'Criada'});
});

test('lápis: limpar a senha volta a marcar como pendente; conta inexistente e Cofre inexistente são recusados',async()=>{
  await novoCofre('dono');
  await adicionarAoCofre('dono',[{id:'ig:x',dados:{usuario:'x',email:'',senha:'abc'}}]);
  await atualizarNoCofre('dono','ig:x',{usuario:'x',email:'',senha:''});
  assert.equal(entradas('dono')[0].sp,true);
  assert.equal(await atualizarNoCofre('dono','ig:nao-existe',{usuario:'y',senha:'z'}),false);
  assert.equal(await atualizarNoCofre('ninguem','ig:x',{usuario:'x',senha:'z'}),false);
});

const contasEx=[
  {id:'ig:ana',usuario:'ana.lima',email:'ana@outlook.com',senha:'S3nh@|forte;1'},
  {id:'ig:bia',usuario:'bia_01',email:'bia@gmail.com',senha:'outra senha com espaço'},
  {id:'ig:cris',usuario:'cris',email:'',senha:''},
];
test('exportar e importar de volta devolve exatamente as mesmas contas (usuário, e-mail e senha)',()=>{
  const lidas=lerContasDeTexto(textoExportacao(contasEx));
  assert.deepEqual(lidas.map(c=>[c.usuario,c.email,c.senha]),contasEx.map(c=>[c.usuario,c.email,c.senha]));
});

test('importa uma conta por linha (| ; tab), com quebra de linha do Windows, e ignora lixo',()=>{
  const txt=['Minhas contas','@ana | ana@outlook.com | 123456','bia;bia@gmail.com;abc|def','cris\tcris@outlook.com\tz9','linha qualquer sem formato','!!! | x@y.com | senha'].join('\r\n');
  const r=lerContasDeTexto(txt);
  assert.deepEqual(r.map(c=>c.usuario),['ana','bia','cris']);
  assert.equal(r[1].senha,'abc|def');assert.equal(r[2].email,'cris@outlook.com');
});

test('mesmo @ repetido no arquivo fica com a última linha; senha vazia é aceita; texto vazio não gera contas',()=>{
  const r=lerContasDeTexto('Usuário: @ana\nSenha: velha\nE-mail: a@o.com\n\nUsuário: @ana\nSenha: nova\nE-mail: a@o.com\n\nUsuário: @sem\nE-mail: s@o.com');
  assert.equal(r.length,2);assert.equal(r[0].senha,'nova');assert.equal(r[1].senha,'');
  assert.deepEqual(lerContasDeTexto(''),[]);assert.deepEqual(lerContasDeTexto(null),[]);
});

test('importar o .txt de um Cofre em outro Cofre real: chegam todas, sem duplicar na segunda vez',async()=>{
  await novoCofre('origem');await novoCofre('destino');
  const contas=lerContasDeTexto(textoExportacao(contasEx));
  const itensImp=contas.map(c=>({id:'ig:'+c.usuario,dados:{usuario:c.usuario,email:c.email,senha:c.senha,rede:'Instagram',status:c.senha?'Importada':'Importada · senha pendente'}}));
  assert.equal(await adicionarAoCofre('destino',itensImp),true);
  assert.equal(entradas('destino').length,3);
  const ana=await abrir('destino',entradas('destino').find(e=>e.id==='ig:ana.lima'));
  assert.deepEqual({u:ana.usuario,e:ana.email,s:ana.senha},{u:'ana.lima',e:'ana@outlook.com',s:'S3nh@|forte;1'});
  assert.equal(entradas('destino').find(e=>e.id==='ig:cris').sp,true);
  await adicionarAoCofre('destino',itensImp);assert.equal(entradas('destino').length,3);
});

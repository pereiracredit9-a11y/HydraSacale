// Lote Sirius: 1 Gmail rende 5 contas; compra o próximo sozinho dentro da autorização; pausa sem comprar quando falta estoque/saldo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {planoGmails,decisaoGmail,guardaLote,contasDoPlano,quantidadeSirius,limiteContas,versaoAtende,textoAutorizacao,totalPlano} from '../public/js/sirius-lote.mjs';
import {comprarEmailDaVez} from '../public/js/maturador-hydra.mjs';

const memoria=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
const reais=c=>'R$ '+(c/100).toFixed(2).replace('.',',');
// Roda o lote inteiro pela regra de decisão: conta quantas compras e em que ordem.
function simular(n,{salvos=[],max,centavos=150}={}){
  const plano=planoGmails(n,salvos),contas=contasDoPlano(plano,Array.from({length:n},(_,i)=>({email:'comprar-'+(i+1)+'@mail.com'})));
  const usoAntes=Object.fromEntries(plano.aproveitar.map(x=>[x.email,x.criadas]));let compradas=0;const eventos=[];
  for(let i=0;i<contas.length;i++){
    if(!/^comprar-/.test(contas[i].email)){eventos.push('salvo');continue;}
    const d=decisaoGmail(contas,i,{autorizacao:{max:max??plano.comprar,centavos},compradas,usoAntes});
    if(d.acao==='pausar'){eventos.push('pausa');break;}
    if(d.acao==='comprar'){compradas++;contas[i]={email:'g'+compradas+'@gmail.com',hydra:true};eventos.push('compra');}
    else{contas[i]={email:d.email,hydra:true};eventos.push('reusa');}
  }
  return {plano,compradas,eventos,contas};
}

test('10 contas = 2 Gmails, comprados um depois do outro (5 contas cada)',()=>{
  const r=simular(10);
  assert.equal(r.plano.comprar,2);assert.equal(r.compradas,2);
  assert.deepEqual(r.eventos,['compra','reusa','reusa','reusa','reusa','compra','reusa','reusa','reusa','reusa']);
  assert.equal(r.contas.filter(c=>c.email==='g1@gmail.com').length,5);assert.equal(r.contas.filter(c=>c.email==='g2@gmail.com').length,5);
});
test('12 contas = 3 Gmails',()=>{
  const r=simular(12);assert.equal(r.plano.comprar,3);assert.equal(r.compradas,3);assert.equal(r.contas.filter(c=>c.email==='g3@gmail.com').length,2);
});
test('Gmail salvo com usos sobrando entra primeiro e desconta da compra',()=>{
  const salvos=[{email:'velho@gmail.com',expirado:false,uso:{restantes:3}},{email:'vencido@gmail.com',expirado:true,uso:{restantes:5}}];
  const r=simular(10,{salvos});
  assert.deepEqual(r.plano.aproveitar,[{email:'velho@gmail.com',usar:3,criadas:2}]);assert.equal(r.plano.comprar,2); // 7 restantes → 2 Gmails
  assert.deepEqual(r.eventos.slice(0,4),['salvo','salvo','salvo','compra']);
  assert.equal(r.contas.filter(c=>c.email==='velho@gmail.com').length,3);
  // 5 restantes num salvo cobrem 5 contas: nenhuma compra
  assert.equal(planoGmails(5,[{email:'a@gmail.com',uso:{restantes:5}}]).comprar,0);
});
test('teto respeitado: com autorização de 1 Gmail, a 6ª conta pausa sem comprar',()=>{
  const r=simular(10,{max:1});
  assert.equal(r.compradas,1);assert.deepEqual(r.eventos,['compra','reusa','reusa','reusa','reusa','pausa']);
});
test('sem autorização não compra',()=>{
  assert.equal(decisaoGmail([{email:'comprar-1@mail.com'}],0,{}).acao,'pausar');
});
test('prévia e botão: N Gmails × preço = total',()=>{
  const p=planoGmails(12,[]);assert.equal(totalPlano(p,150),450);
  assert.equal(textoAutorizacao(p,150,reais),'Autorizar e iniciar: comprar até 3 Gmails, total R$ 4,50');
  assert.match(textoAutorizacao(planoGmails(5,[{email:'a@gmail.com',uso:{restantes:5}}]),150,reais),/nenhuma compra/);
});
test('limite: 20 até a extensão nova; acima só com a versão mínima',()=>{
  assert.equal(limiteContas('4.9.0'),20);assert.equal(quantidadeSirius(50,20),20);assert.equal(quantidadeSirius(12,50),12);
  assert.equal(versaoAtende('4.10.0','4.9.1'),true);assert.equal(versaoAtende('4.9.0','4.9.1'),false);assert.equal(versaoAtende('4.9.0',''),false);
});
test('guarda do lote: autorização, compras e uso anterior por id do lote',()=>{
  const s=memoria(),g=guardaLote(s,'job1');g.autorizar({max:2,centavos:150},[{email:'A@gmail.com',criadas:2}]);g.comprou(0);g.comprou(0);g.comprou(5);
  assert.deepEqual(g.autorizacao(),{max:2,centavos:150});assert.equal(g.compradas(),2);assert.deepEqual(g.usoAntes(),{'a@gmail.com':2});
  assert.equal(guardaLote(s,'job2').autorizacao(),null);
});

// comprarEmailDaVez de verdade (API simulada)
const job=(indice,contas,status='aguardando')=>({id:'J1',status,sirius:true,precisaEmail:{indice},lote:{indice,contas}});
test('falha de estoque pausa o lote e nada é comprado',async()=>{
  const s=memoria();guardaLote(s,'J1').autorizar({max:2,centavos:150});s.setItem('hydrasms-dominio-J1','sirius-gmail');
  let pausou=0,enviado=null;
  const api=async(rota)=>{if(rota==='sirius-mail/comprar')throw Error('Servidor 1 sem disponibilidade na consulta da API Sirius.');return {pedidos:[]};};
  const msg=await comprarEmailDaVez({job:job(0,[{email:'comprar-1@mail.com'}]),api,enviar:async(i,e)=>{enviado=e;},pausar:async()=>{pausou++;},storage:s,dominio:'sirius-gmail',centavos:150});
  assert.equal(pausou,1);assert.equal(enviado,null);assert.match(msg,/pausado, nada foi comprado/);assert.equal(guardaLote(s,'J1').compradas(),0);
});
test('preço mudou: pausa sem comprar',async()=>{
  const s=memoria();guardaLote(s,'J1').autorizar({max:2,centavos:150});s.setItem('hydrasms-dominio-J1','sirius-gmail');let pausou=0;
  const api=async(rota)=>{if(rota==='sirius-mail/comprar')throw Error('O preço do servidor mudou. Atualize e confirme o novo valor antes de comprar.');return {pedidos:[]};};
  await comprarEmailDaVez({job:job(0,[{email:'comprar-1@mail.com'}]),api,enviar:async()=>{},pausar:async()=>{pausou++;},storage:s,dominio:'sirius-gmail'});
  assert.equal(pausou,1);
});
test('compra usa o preço autorizado e conta no teto; teto cheio pausa antes de chamar a API',async()=>{
  const s=memoria();guardaLote(s,'J1').autorizar({max:1,centavos:150});s.setItem('hydrasms-dominio-J1','sirius-gmail');
  const chamadas=[];const api=async(rota,op)=>{chamadas.push([rota,op?.corpo]);if(rota==='sirius-mail/comprar')return {email:'novo@gmail.com'};return {pedidos:[]};};
  let enviado;await comprarEmailDaVez({job:job(0,[{email:'comprar-1@mail.com'}]),api,enviar:async(i,e)=>{enviado=e;},storage:s,dominio:'sirius-gmail',centavos:999});
  assert.equal(enviado,'novo@gmail.com');assert.equal(chamadas.find(c=>c[0]==='sirius-mail/comprar')[1].centavos,150);assert.equal(guardaLote(s,'J1').compradas(),1);
  // 6ª conta: o Gmail já fez 5; teto de 1 → pausa sem chamar a compra
  const contas=[...Array(5)].map(()=>({email:'novo@gmail.com',hydra:true})).concat([{email:'comprar-6@mail.com'}]);let pausou=0;chamadas.length=0;
  const msg=await comprarEmailDaVez({job:job(5,contas),api,enviar:async()=>{},pausar:async()=>{pausou++;},storage:s,dominio:'sirius-gmail'});
  assert.equal(pausou,1);assert.match(msg,/limite autorizado de 1/);assert.equal(chamadas.length,0);
});
test('parar o lote cancela as compras futuras (lote cancelado não compra)',async()=>{
  const s=memoria();guardaLote(s,'J1').autorizar({max:5,centavos:150});let chamou=0;
  const r=await comprarEmailDaVez({job:job(0,[{email:'comprar-1@mail.com'}],'cancelado'),api:async()=>{chamou++;return {};},enviar:async()=>{},storage:s,dominio:'sirius-gmail'});
  assert.equal(r,null);assert.equal(chamou,0);
});

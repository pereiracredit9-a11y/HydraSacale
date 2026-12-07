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
test('falha de estoque não pausa o lote, nada é comprado e tenta de novo depois',async()=>{
  const s=memoria();guardaLote(s,'J1').autorizar({max:2,centavos:150});s.setItem('hydrasms-dominio-J1','sirius-gmail');
  let pausou=0,enviado=null;
  const api=async(rota)=>{if(rota==='sirius-mail/comprar')throw Error('Servidor 1 sem disponibilidade na consulta da API Sirius.');return {pedidos:[]};};
  const msg=await comprarEmailDaVez({job:job(0,[{email:'comprar-1@mail.com'}]),api,enviar:async(i,e)=>{enviado=e;},pausar:async()=>{pausou++;},storage:s,dominio:'sirius-gmail',centavos:150});
  assert.equal(pausou,0);assert.equal(enviado,null);assert.match(msg,/^Não consegui comprar o Gmail agora.*tenta de novo sozinho/);assert.equal(guardaLote(s,'J1').compradas(),0);
});
test('preço mudou: não compra e não pausa (tenta de novo com o preço novo)',async()=>{
  const s=memoria();guardaLote(s,'J1').autorizar({max:2,centavos:150});s.setItem('hydrasms-dominio-J1','sirius-gmail');let pausou=0;
  const api=async(rota)=>{if(rota==='sirius-mail/comprar')throw Error('O preço do servidor mudou. Atualize e confirme o novo valor antes de comprar.');return {pedidos:[]};};
  const msg=await comprarEmailDaVez({job:job(0,[{email:'comprar-1@mail.com'}]),api,enviar:async()=>{},pausar:async()=>{pausou++;},storage:s,dominio:'sirius-gmail'});
  assert.equal(pausou,0);assert.match(msg,/^Não consegui comprar o Gmail agora/);
});
test('compra usa o preço autorizado e conta no teto; teto cheio pausa antes de chamar a API',async()=>{
  const s=memoria();guardaLote(s,'J1').autorizar({max:1,centavos:150});s.setItem('hydrasms-dominio-J1','sirius-gmail');
  const chamadas=[];const api=async(rota,op)=>{chamadas.push([rota,op?.corpo]);if(rota==='sirius-mail/comprar')return {email:'novo@gmail.com'};return {pedidos:[]};};
  let enviado;await comprarEmailDaVez({job:job(0,[{email:'comprar-1@mail.com'}]),api,enviar:async(i,e)=>{enviado=e;},storage:s,dominio:'sirius-gmail',centavos:999});
  assert.equal(enviado,'novo@gmail.com');assert.equal(chamadas.find(c=>c[0]==='sirius-mail/comprar')[1].centavos,150);assert.equal(guardaLote(s,'J1').compradas(),1);
  // 6ª conta: o Gmail já fez 5; teto de 1 → pausa sem chamar a compra
  const contas=[...Array(5)].map(()=>({email:'novo@gmail.com',hydra:true})).concat([{email:'comprar-6@mail.com'}]);let pausou=0;chamadas.length=0;
  const msg=await comprarEmailDaVez({job:job(5,contas),api,enviar:async()=>{},pausar:async()=>{pausou++;},storage:s,dominio:'sirius-gmail'});
  assert.equal(pausou,1);assert.match(msg,/limite autorizado de 1/);assert.equal(chamadas.filter(c=>c[0]==='sirius-mail/comprar').length,0,'só consulta pedidos; não compra');
});
test('parar o lote cancela as compras futuras (lote cancelado não compra)',async()=>{
  const s=memoria();guardaLote(s,'J1').autorizar({max:5,centavos:150});let chamou=0;
  const r=await comprarEmailDaVez({job:job(0,[{email:'comprar-1@mail.com'}],'cancelado'),api:async()=>{chamou++;return {};},enviar:async()=>{},storage:s,dominio:'sirius-gmail'});
  assert.equal(r,null);assert.equal(chamou,0);
});

// Lote inteiro pelo caminho real (comprarEmailDaVez), conta por conta: compras de Gmail e códigos pedidos pela API.
async function rodarLote(n){
  const s=memoria(),plano=planoGmails(n,[]);guardaLote(s,'L').autorizar({max:plano.comprar,centavos:150});s.setItem('hydrasms-dominio-L','sirius-gmail');
  const contas=Array.from({length:n},(_,i)=>({email:'comprar-'+(i+1)+'@mail.com'})),pedidos=[];let compras=0;const nextCode=[];
  const api=async(rota,op)=>{
    if(rota==='sirius-mail/comprar'){compras++;const p={id:'sirius-'+compras,email:'g'+compras+'@gmail.com',provedor:'sirius',criadoEm:String(compras)};pedidos.push(p);return {email:p.email};}
    if(rota==='hydrasms/pedidos')return {pedidos};
    const m=/^sirius-mail\/pedidos\/(.+)\/next-code$/.exec(rota);if(m){const p=pedidos.find(x=>x.id==='sirius-'+m[1]);nextCode.push([p.email,op.corpo.chave]);return {id:p.id,email:p.email,preparacao:{pronto:true}};}
    throw Error('rota inesperada '+rota);
  };
  for(let i=0;i<n;i++){
    const job={id:'L',status:'aguardando',sirius:true,precisaEmail:{indice:i},lote:{indice:i,contas}};
    await comprarEmailDaVez({job,api,storage:s,dominio:'sirius-gmail',enviar:async(k,email)=>{contas[k]={email,hydra:true};},pausar:async()=>assert.fail('não deveria pausar')});
  }
  return {plano,compras,nextCode,contas};
}
for(const [n,gmails] of [[10,2],[15,3],[20,4],[25,5]])test(n+' contas Sirius = '+gmails+' Gmails comprados um a um; código novo pela API em cada conta',async()=>{
  const r=await rodarLote(n);
  assert.equal(r.plano.comprar,gmails);assert.equal(r.compras,gmails);
  for(let g=1;g<=gmails;g++)assert.equal(r.contas.filter(c=>c.email==='g'+g+'@gmail.com').length,5,'Gmail '+g+' faz 5 contas');
  // a 1ª conta de cada Gmail recebe o código da compra; as outras 4 pedem o próximo código pela API, cada uma com sua chave
  assert.equal(r.nextCode.length,n-gmails);assert.equal(new Set(r.nextCode.map(x=>x[1])).size,n-gmails);
  assert.equal(r.contas.every(c=>/^g\d+@gmail\.com$/.test(c.email)),true);
});

test('chips de quantidade: 5/10/15/20/25; 30/40/50 só com a extensão nova',async()=>{
  const {opcoesContas}=await import('../public/js/sirius-lote.mjs');
  assert.deepEqual(opcoesContas(20),[5,10,15,20,25]);assert.deepEqual(opcoesContas(50),[5,10,15,20,25,30,40,50]);
});
test('chips aparecem para qualquer e-mail, com o total antes de iniciar',async()=>{
  const {vQuantidadeContas,planoContasTela}=await import('../public/js/maturador-sirius-emails.mjs');const esc=String;
  const base={pedidosSirius:[],usosEmail:{},financeiro:{precoCadastro:50,precoCadastroGmail:120,sirius:{permitido:true,configurado:true,servidores:[{servidor:1,disponivel:true,precoCadastroGmail:150}]}}};
  const mail={...base,config:{quantas:10,dominioCompra:'mail.com'}};
  assert.match(vQuantidadeContas(mail,esc),/data-n="15"/);assert.match(vQuantidadeContas(mail,esc),/10 e-mails, 1 por conta × R\$ 0,50 = <b>R\$ 5,00/);
  assert.equal(planoContasTela(mail).botao,'Autorizar e iniciar: comprar até 10 e-mails, total R$ 5,00');
  assert.match(vQuantidadeContas({...base,config:{quantas:5,dominioCompra:'gmail-hydra'}},esc),/data-mat-auto="quantas-rapida"/);
  assert.match(vQuantidadeContas({...base,config:{quantas:5,dominioCompra:'temp.tf'}},esc),/grátis/);
  const sirius={...base,config:{quantas:20,dominioCompra:'sirius-gmail',servidorSirius:1}};
  assert.equal(planoContasTela(sirius).botao,'Autorizar e iniciar: comprar até 4 Gmails, total R$ 6,00');
  assert.match(vQuantidadeContas(sirius,esc),/data-n="25"[^>]*disabled/); // 25 > 20 até a extensão nova
  assert.doesNotMatch(vQuantidadeContas(sirius,esc),/data-n="30"/);
});

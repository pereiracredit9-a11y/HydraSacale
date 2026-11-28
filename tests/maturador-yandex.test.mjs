import test from 'node:test';
import assert from 'node:assert/strict';
import {vEscolhaEmail,adicionarContaHydra,emailHydra,comprarEmailAgora,comprarEmailDaVez,entregarCodigoHydra} from '../public/js/maturador-hydra.mjs';
import {provedorEmail,validarLote} from '../public/js/maturador-lote.mjs';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};

test('Yandex mostra selo Recomendado e é reconhecido como e-mail de API sem senha',()=>{
  const html=vEscolhaEmail({dominioCompra:'yandex.com'},{precoCadastro:50});
  assert.match(html,/value="yandex.com" checked/);assert.match(html,/<b>yandex.com<\/b><em class="mat-email-recomendado">Recomendado<\/em>/);
  const c={modo:'nova',contas:[]};adicionarContaHydra(c,'teste@yandex.com','teste1');
  assert.equal(emailHydra(c.contas[0].email),true);assert.equal(provedorEmail(c.contas[0].email),'hydra');
  assert.deepEqual(validarLote(c.contas,{senhaPadrao:'teste-12345',senhas:[]}),[]);assert.equal(emailHydra('x@yandex.com.evil'),false);
});

test('compra manual e compra da vez enviam yandex.com explicitamente, e código vai só à conta atual',async()=>{
  const sent=[],api=async(r,o)=>{sent.push(o.corpo);return {email:'teste@yandex.com',status:'waiting'};};
  await comprarEmailAgora({api,dominio:'yandex.com',storage:storage()});
  const job={id:'j',status:'aguardando',precisaEmail:{indice:0}};let entregue='';
  await comprarEmailDaVez({job,api,dominio:'yandex.com',storage:storage(),enviar:async(_,email)=>entregue=email});
  assert.deepEqual(sent.map(p=>p.domain),['yandex.com','yandex.com']);assert.equal(entregue,'teste@yandex.com');
  const codigos=[],pedidos=[{id:'outro',email:'outra@yandex.com',codigo:'999999',status:'received'},{id:'atual',email:'teste@yandex.com',codigo:'123456',status:'received'}];
  await entregarCodigoHydra({job:{codigoHydra:true,status:'aguardando',lote:{indice:0,contas:[{email:'teste@yandex.com'}]}},api:async r=>r==='hydrasms/pedidos'?{pedidos}:pedidos[1],enviados:new Set(),enviar:async c=>codigos.push(c)});
  assert.deepEqual(codigos,['123456']);
});

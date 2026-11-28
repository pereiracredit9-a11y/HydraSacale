import test from 'node:test';
import assert from 'node:assert/strict';
import {vEscolhaEmail,adicionarContaHydra,emailHydra,comprarEmailAgora,comprarEmailDaVez,entregarCodigoHydra} from '../public/js/maturador-hydra.mjs';
import {provedorEmail,validarLote} from '../public/js/maturador-lote.mjs';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};

test('iCloud pode ser selecionado e Yandex continua recomendado',()=>{
  const html=vEscolhaEmail({dominioCompra:'icloud.com'},{precoCadastro:50});
  assert.match(html,/value="icloud.com" checked/);assert.match(html,/<b>iCloud<\/b>/);assert.match(html,/<b>yandex.com<\/b><em class="mat-email-recomendado">Recomendado<\/em>/);
  const c={modo:'nova',contas:[]};adicionarContaHydra(c,'teste@icloud.com','teste1');
  assert.equal(emailHydra(c.contas[0].email),true);assert.equal(provedorEmail(c.contas[0].email),'hydra');
  assert.deepEqual(validarLote(c.contas,{senhaPadrao:'teste-12345',senhas:[]}),[]);assert.equal(emailHydra('x@icloud.com.evil'),false);
});

test('compra manual e compra da vez enviam icloud.com explicitamente, e código vai só à conta atual',async()=>{
  const sent=[],api=async(r,o)=>{sent.push(o.corpo);return {email:'teste@icloud.com',status:'waiting'};};
  await comprarEmailAgora({api,dominio:'icloud.com',storage:storage()});
  const job={id:'j',status:'aguardando',precisaEmail:{indice:0}};let entregue='';
  await comprarEmailDaVez({job,api,dominio:'icloud.com',storage:storage(),enviar:async(_,email)=>entregue=email});
  assert.deepEqual(sent.map(p=>p.domain),['icloud.com','icloud.com']);assert.equal(entregue,'teste@icloud.com');
  const codigos=[],pedidos=[{id:'outro',email:'outra@icloud.com',codigo:'999999',status:'received'},{id:'atual',email:'teste@icloud.com',codigo:'123456',status:'received'}];
  await entregarCodigoHydra({job:{codigoHydra:true,status:'aguardando',lote:{indice:0,contas:[{email:'teste@icloud.com'}]}},api:async r=>r==='hydrasms/pedidos'?{pedidos}:pedidos[1],enviados:new Set(),enviar:async c=>codigos.push(c)});
  assert.deepEqual(codigos,['123456']);
});

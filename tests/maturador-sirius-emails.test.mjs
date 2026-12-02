import test from 'node:test';import assert from 'node:assert/strict';
import {emailsSiriusSalvos,vEmailsSirius,sincronizarContasSirius} from '../public/js/maturador-sirius-emails.mjs';
const esc=s=>String(s).replaceAll('<','&lt;').replaceAll('"','&quot;'),id='sirius-'+ 'a'.repeat(64);
const p=(o={})=>({id,email:'conta@gmail.com',status:'received',codigo:'123456',expiraEm:'2099-12-01T00:00:00Z',uso:{criadas:2,contas:[{username:'um'},{username:'dois'}]},...o});
test('exibe cadastros criados, vagas, contas e código retido; códigos recebidos não aumentam contador',()=>{
 const html=vEmailsSirius({pedidosSirius:[p({lockedCodes:1,precoExtraCentavos:5,codigos:[{codigo:'123456'},{codigo:'654321'}]})]},esc);assert.match(html,/2\/5 contas criadas · 3 uso/);assert.match(html,/@um/);assert.match(html,/retido como extra pago/);assert.match(html,/Verificar código/);assert.match(html,/0,05/);
});
test('e-mail expirado conserva vagas mas não permite usar nem pedir código',()=>{
 const item=p({expiraEm:'2020-01-01T00:00:00Z'}),[linha]=emailsSiriusSalvos([item]);assert.equal(linha.uso.restantes,3);assert.equal(linha.expirado,true);
 const html=vEmailsSirius({pedidosSirius:[item]},esc);assert.match(html,/sirius-email-usar[^>]*disabled/);assert.match(html,/sirius-email-codigo[^>]*disabled/);assert.match(html,/Recebimento encerrado/);
});
test('cinco contas impedem novo cadastro, mas código de conta existente continua disponível',()=>{
 const html=vEmailsSirius({pedidosSirius:[p({uso:{criadas:5,contas:[]}})]},esc);assert.match(html,/5\/5 contas criadas · 0 uso/);assert.match(html,/sirius-email-usar[^>]*disabled/);assert.doesNotMatch(html,/sirius-email-codigo[^>]*disabled/);
});
test('registros confirmados são enviados uma vez e separados por contexto; sem pedido não inventa conta',async()=>{
 const calls=[],s=new Set(),opts={api:async(path,o)=>{calls.push([path,o]);return {email:'conta@gmail.com',uso:{criadas:1}};},pedidos:[p()],contas:[{email:'conta@gmail.com',username:'ana',registro:'job1'},{email:'outro@gmail.com',username:'bia',registro:'job2'}],sincronizados:s,contexto:'owner'};
 await sincronizarContasSirius(opts);await sincronizarContasSirius(opts);assert.equal(calls.length,1);assert.equal(calls[0][1].corpo.username,'ana');assert.ok(calls[0][0].endsWith('/uso'));
});
test('HTML não executa nomes informados e histórico local não duplica o total remoto',()=>{
 const html=vEmailsSirius({pedidosSirius:[p({uso:{criadas:1,contas:[{username:'<img>'}]}})],usosEmail:{'gmail:conta':{contas:[{username:'<img>'}]}}},esc);assert.ok(!html.includes('<img>'));assert.match(html,/1\/5 contas criadas/);
});

test('exclusão está disponível para Gmail expirado e para Gmail com cinco contas',()=>{
 for(const item of [p({expirado:true}),p({uso:{criadas:5,contas:[]}})]){
  const html=vEmailsSirius({pedidosSirius:[item]},esc);
  assert.match(html,/data-mat-auto="sirius-email-excluir"/);
  assert.match(html,/Excluir e-mail/);assert.doesNotMatch(html,/sirius-email-excluir[^>]*disabled/);
 }
});
import {apiComSirius} from '../public/js/sirius-mail.mjs';
test('excluir invalida a lista unificada em cache para o e-mail não reaparecer',async()=>{
 let pedidos=[p()],leituras=0;
 const api=apiComSirius(async(path,o)=>{
  if(path==='hydrasms/pedidos')return {pedidos:[]};
  if(o?.metodo==='DELETE'){pedidos=[];return {ok:true,ids:[id]};}
  if(path==='sirius-mail/pedidos'){leituras++;return {pedidos};}
 });
 assert.equal((await api('hydrasms/pedidos')).pedidos.length,1);
 await api('sirius-mail/pedidos/'+id.slice(7),{metodo:'DELETE'});
 assert.equal((await api('hydrasms/pedidos')).pedidos.length,0);assert.equal(leituras,2);
});

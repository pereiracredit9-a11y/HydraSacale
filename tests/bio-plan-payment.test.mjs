import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {escolherPagamentoPlano,pagamentoDoPlano,paginaDaCobranca,temGateway} from '../public/js/bio-plan-payment.mjs';
import {validarBio,validarPublicacaoBio} from '../lib/bio-priv.mjs';
import {GatewayPayments} from '../lib/savagepay-payments.mjs';
import {renderBio} from '../public/js/bio-template.mjs';
import {vOfertasBio} from '../public/js/bio-offers-view.mjs';

const config=()=>({slug:'planos-independentes',nome:'Planos',pagamento:{provedor:'nxgate',gateway:'nxgate',ambiente:'producao'},pix:{chave:'52998224725',nome:'Maria Silva',cidade:'Sao Paulo'},botoes:[{id:'mensal',titulo:'Mensal',tipo:'pix',centavos:100,ativo:true},{id:'anual',titulo:'Anual',tipo:'pix',centavos:1000,ativo:true},{id:'manual',titulo:'Manual',tipo:'pix',centavos:500,ativo:true}],saida:{ativa:false},upsell:{ativa:true,botaoId:'anual',desconto:10}});
test('escolher gateway modifica só o plano; links e Pix estático também são independentes',()=>{
 const c=config(),pagina=structuredClone(c.pagamento),primeiro=structuredClone(c.botoes[0]);
 assert.equal(escolherPagamentoPlano(c,1,'savagepay:producao'),true);
 assert.deepEqual(c.pagamento,pagina);assert.deepEqual(c.botoes[0],primeiro);
 assert.equal(pagamentoDoPlano(c,c.botoes[1]).gateway,'savagepay');assert.equal(pagamentoDoPlano(c,c.botoes[0]).gateway,'nxgate');
 escolherPagamentoPlano(c,2,'estatico');assert.equal(pagamentoDoPlano(c,c.botoes[2]).provedor,'estatico');assert.equal(c.botoes[1].pagamento.gateway,'savagepay');
 escolherPagamentoPlano(c,1,'link');assert.equal(c.botoes[1].tipo,'link');assert.deepEqual(c.botoes[0],primeiro);
 assert.equal(escolherPagamentoPlano(c,1,'gateway-inventado'),false);
});
test('salvar e publicar preservam a escolha, e páginas antigas continuam herdando o padrão',()=>{
 const c=config();escolherPagamentoPlano(c,1,'savagepay:producao');escolherPagamentoPlano(c,2,'estatico');
 const salvo=validarBio(c);validarPublicacaoBio(salvo);
 assert.equal(salvo.botoes[0].pagamento,undefined);assert.equal(pagamentoDoPlano(salvo,salvo.botoes[0]).gateway,'nxgate');
 assert.equal(salvo.botoes[1].pagamento.gateway,'savagepay');assert.equal(salvo.botoes[2].pagamento.provedor,'estatico');
 const html=renderBio(salvo),dados=JSON.parse(html.match(/<script id="bioDados" type="application\/json">(.*?)<\/script>/s)[1]);
 assert.equal(dados.botoes[0].pagamento.gateway,'nxgate');assert.equal(dados.botoes[1].pagamento.gateway,'savagepay');assert.equal(dados.botoes[2].pagamento.provedor,'estatico');
 assert.match(html,/id="bioCliente"/);
});
test('página estática pode ter um plano automático e valida a chave só para os planos estáticos',()=>{
 const c=config();c.pagamento={provedor:'estatico'};escolherPagamentoPlano(c,0,'nxgate:sandbox');escolherPagamentoPlano(c,1,'savagepay:producao');
 assert.equal(temGateway(c),true);assert.equal(temGateway(c,'savagepay'),true);
 const s=validarBio(c);validarPublicacaoBio(s);delete s.pix.chave;assert.throws(()=>validarPublicacaoBio(s));
 s.botoes[2].ativo=false;assert.doesNotThrow(()=>validarPublicacaoBio(s));
});
test('editor marca a opção de cada cartão sem usar a opção do outro plano',()=>{
 const c=config();escolherPagamentoPlano(c,1,'savagepay:producao');
 const html=vOfertasBio(c,s=>String(s),[{provedor:'nxgate',ambiente:'producao',ativa:true},{provedor:'savagepay',ambiente:'producao',ativa:true}]);
 assert.match(html,/name="pay-0" value="nxgate:producao" data-bio-pay="0" checked/);
 assert.match(html,/name="pay-1" value="savagepay:producao" data-bio-pay="1" checked/);
 assert.doesNotMatch(html,/Todas as ofertas com Pix usam o mesmo recebedor/);
});
test('cobrança usa o gateway do plano publicado, ignora escolha do comprador e mantém os demais planos',async t=>{
 const pasta=await mkdtemp(path.join(os.tmpdir(),'bio-plan-payment-'));t.after(()=>rm(pasta,{recursive:true,force:true}));
 const chamadas=[],p=new GatewayPayments({cloud:false,base:{dados:pasta},segredo:async()=>'segredo-ficticio-para-os-testes-de-planos'},{
  makeClient:(chave,ambiente)=>({criar:async b=>{chamadas.push({gateway:'nxgate',chave,ambiente});return{idTransaction:'nx-'+b.pedido,paymentCode:'000201fixture'};}}),
  makeSavage:(pk,sk)=>({criar:async b=>{chamadas.push({gateway:'savagepay',pk,sk});return{id:'sv-'+b.idem,pixCode:'000201fixture'};}})
 });
 await p.salvar('dono',{ambiente:'sandbox',chave:'nxg_test_fixture_plano_123456789'},'https://hydra.example');
 await p.salvarSavage('dono',{chave:'pk_fixture_plano_123456',segredo:'sk_fixture_plano_123456789'},'https://hydra.example');
 const c=config();escolherPagamentoPlano(c,0,'nxgate:sandbox');escolherPagamentoPlano(c,1,'savagepay:producao');escolherPagamentoPlano(c,2,'estatico');
 const page={id:randomUUID(),usuario_id:'dono',config:c,slug:c.slug},antes=JSON.stringify(page);
 const corpo=plano=>({plano,requestId:randomUUID(),visitante:randomUUID(),cliente:{nome:'Maria Silva',email:'teste@example.com',telefone:'11999999999',cpf:'52998224725'},gateway:'nxgate',ambiente:'producao'});
 for(const plano of ['mensal','anual']){const b=corpo(plano);await p.criarNaPagina(paginaDaCobranca(page,b),b,'https://hydra.example');}
 assert.deepEqual(chamadas.map(c=>c.gateway),['nxgate','savagepay']);assert.equal(chamadas[0].ambiente,'sandbox');assert.equal(JSON.stringify(page),antes);
 const b=corpo('manual');await assert.rejects(p.criarNaPagina(paginaDaCobranca(page,b),b,'https://hydra.example'),{status:409});assert.equal(chamadas.length,2);
 const oferta=paginaDaCobranca(page,{oferta:'upsell'});assert.equal(oferta.config.pagamento.gateway,'savagepay');assert.equal(JSON.stringify(page),antes);
});

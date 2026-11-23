import test from 'node:test';
import assert from 'node:assert/strict';
import {modeloBioPriv} from '../public/js/bio-model.mjs';
import {prepararModelo,gerarCodigoModelo,lerCodigoModelo,aplicarModelo} from '../public/js/bio-model-share.mjs';
import {validarBio,validarPublicacaoBio} from '../lib/bio-priv.mjs';
import {renderBio} from '../public/js/bio-template.mjs';

test('modelo incluído tem três planos, popup de 50% no mensal e valida com pagamentos próprios',()=>{
 const base=modeloBioPriv({nome:'Meu perfil',slug:'meu-perfil'});
 assert.equal(base.botoes.length,5);assert.equal(base.botoes.filter(b=>b.grupo==="extra").length,2);assert.equal(base.saida.ativa,true);assert.equal(base.saida.desconto,50);assert.equal(base.saida.botaoId,base.botoes[0].id);assert.equal(base.transicao.segundos,5);
 const c=validarBio({...base,pix:{chave:'123e4567-e89b-12d3-a456-426614174000',nome:'Meu Recebedor',cidade:'Sao Paulo'},botoes:base.botoes.map((b,i)=>({...b,url:`https://checkout.example/plano-${i}`}))});
 assert.equal(validarPublicacaoBio(c),c);const html=renderBio(c,{preview:true});assert.match(html,/id="bioOferta"/);assert.match(html,/id="bioTransicao"/);assert.match(html,/50%/);
 assert.throws(()=>validarPublicacaoBio(validarBio(base)),/chave Pix/);
});
test('código portátil preserva textos Unicode, planos, ordem e recuperação',()=>{
 const c=modeloBioPriv();c.destaqueTexto='Olá! Um espaço só nosso 🦊';c.saida.botaoId=c.botoes[2].id;c.saida.desconto=35;
 const m=lerCodigoModelo(gerarCodigoModelo(c,'Meu modelo · Exclusivo 🦊'));
 assert.equal(m.nome,'Meu modelo · Exclusivo 🦊');assert.equal(m.pagina.destaqueTexto,c.destaqueTexto);assert.equal(m.pagina.saida.botaoIndice,2);assert.equal(m.pagina.saida.desconto,35);assert.deepEqual(m.pagina.botoes.map(b=>b.centavos),[1990,4990,8990,3990,9990]);
});
test('exportação exclui identificadores, Pix, checkout, tokens, contatos e mídias',()=>{
 const c={...modeloBioPriv(),id:'dono-id',slug:'perfil-privado',nome:'Pessoa Proprietaria',usuario:'usuario_secreto',avatar:'https://example.com/minha-foto',capa:'https://example.com/capa',token:'token-secreto',pix:{chave:'pix-secreto'},previas:[{url:'https://example.com/midia-privada'}],brinde:{link:'https://example.com/contato-privado'}};
 c.botoes[0].url='https://checkout.example/token-secreto';
 const m=lerCodigoModelo(gerarCodigoModelo(c,'Modelo compartilhável')),json=JSON.stringify(m);
 for(const value of ['dono-id','perfil-privado','Pessoa Proprietaria','usuario_secreto','minha-foto','token-secreto','pix-secreto','midia-privada','contato-privado'])assert.equal(json.includes(value),false,value);
 assert.equal(Object.hasOwn(m.pagina,'pix'),false);assert.equal(Object.hasOwn(m.pagina.botoes[0],'url'),false);
});
test('importação mantém identidade e Pix da conta e exige novos links de checkout',()=>{
 const base={id:'conta-atual',slug:'endereco-atual',nome:'Pessoa atual',avatar:'https://example.com/eu',pix:{chave:'minha-chave'},botoes:[{id:'antigo',url:'https://antigo.example'}]};
 const before=structuredClone(base),m=prepararModelo(modeloBioPriv(),'Modelo novo'),c=aplicarModelo(base,m);
 assert.equal(c.id,base.id);assert.equal(c.slug,base.slug);assert.equal(c.nome,base.nome);assert.equal(c.avatar,base.avatar);assert.deepEqual(c.pix,base.pix);assert.ok(c.botoes.every(b=>b.url===''));assert.equal(c.saida.botaoId,c.botoes[0].id);assert.deepEqual(base,before);
});
test('códigos incompletos, corrompidos ou grandes são recusados sem aplicação',()=>{
 const code=gerarCodigoModelo(modeloBioPriv());
 for(const s of ['',code.slice(0,-1),code.replace('BIOPRIV1','BIOPRIV99'),code+'x','x'.repeat(24001)])assert.throws(()=>lerCodigoModelo(s));
 assert.throws(()=>prepararModelo({...modeloBioPriv(),botoes:[]}));
 assert.throws(()=>prepararModelo({...modeloBioPriv(),botoes:[{titulo:'Sem preço',centavos:0,ativo:true}]}),/preço/);
 assert.throws(()=>prepararModelo({...modeloBioPriv(),botoes:[{centavos:100,ativo:false}]}),/ativo/);
});
test('campos extras de um modelo não alcançam a configuração aplicada',()=>{
 const m=prepararModelo(modeloBioPriv());m.pagina.pix={chave:'outra-chave'};m.pagina.id='outra-conta';m.pagina.botoes[0].url='javascript:alert(1)';m.pagina.transicao.destino='https://escondido.example';
 const applied=aplicarModelo({id:'minha-conta',pix:{chave:'minha-chave'}},m);
 assert.equal(applied.id,'minha-conta');assert.equal(applied.pix.chave,'minha-chave');assert.equal(applied.botoes[0].url,'');assert.equal(applied.transicao.destino,undefined);
});

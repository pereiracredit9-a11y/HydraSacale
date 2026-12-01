import test from 'node:test';import assert from 'node:assert/strict';
import {ehMidiaPagamento,removerPagamentosCapturados} from '../public/js/telegram-pagamento-capturado.mjs';
import {converterCapturaFiel} from '../public/js/telegram-captura-fiel.mjs';
import {midiasDoFunil} from '../public/js/telegram-clonar.mjs';
import {converter} from '../public/js/telegram-importar.mjs';
import {normalizarConfig,normalizarFluxo} from '../lib/telegram-motor.mjs';
import {MotorGrafo} from '../lib/telegram-grafo.mjs';
const qr={id:'qr',tipo:'midia',texto:'Escaneie o QR Code para pagar',midia:{tipo:'foto',url:'https://cdn.example/terceiro.png',fileId:'QR_TERCEIRO',nome:'captura.png'}};
test('QR de pagamento não entra na captura fiel nem na lista de arquivos para copiar',()=>{
 const meta={modo:'fiel',passos:[{tipo:'mensagem',texto:'Bem-vindo'},{tipo:'mensagem',texto:qr.texto,tipoMidia:'foto',arquivos:['qr.png']},{tipo:'mensagem',texto:'Prévia',tipoMidia:'foto',arquivos:['previa.jpg']}]};
 const r=converterCapturaFiel(meta,{urls:new Map([['qr.png',qr.midia.url],['previa.jpg','https://cdn.example/previa.jpg']])});assert.ok(!JSON.stringify(r.config).includes('terceiro.png'));assert.ok(r.config.grafo.nos.some(n=>n.midia?.nome==='previa.jpg'));assert.match(r.avisos.join(' '),/QR Code/);assert.deepEqual(midiasDoFunil(meta).map(m=>m.arquivo),['previa.jpg']);
 const antigo=converter({itens:[{d:'in',texto:qr.texto,midia:'foto',arquivos:['qr.png']}]},{urls:new Map([['qr.png',qr.midia.url]])});assert.ok(!JSON.stringify(antigo.config).includes('terceiro.png'));
});
test('fluxo já importado perde QR e código Pix de terceiro, preservando caminhos e cobrança própria',()=>{
 const bruto={versao:3,grafo:{inicio:'s',nos:[{id:'s',tipo:'inicio'},qr,{id:'p',tipo:'pix',nome:'Plano',centavos:1990,dias:30}],arestas:[{de:'s',para:'qr',porta:''},{de:'qr',para:'p',porta:''}]}};
 const c=normalizarConfig(bruto);assert.ok(!c.grafo.nos.some(n=>n.id==='qr'));assert.deepEqual(c.grafo.arestas,[{de:'s',para:'p',porta:''}]);assert.equal(c.grafo.nos.find(n=>n.id==='p').centavos,1990);assert.ok(bruto.grafo.nos.includes(qr));assert.deepEqual(removerPagamentosCapturados(c),c);
});
test('motor não envia QR de pagamento mesmo ao receber grafo antigo compilado',async()=>{
 const imagens=[],textos=[];let cobrancas=0;const config={compilado:true,grafo:{inicio:'s',nos:[{id:'s',tipo:'inicio'},qr,{id:'p',tipo:'pix',nome:'Meu plano',centavos:1990,dias:30}],arestas:[{de:'s',para:'qr',porta:''},{de:'qr',para:'p',porta:''}]}};
 const motor=new MotorGrafo({bot:{fluxo:config},api:{enviarMidia:async(...a)=>imagens.push(a),enviarTexto:async(c,t)=>textos.push(t)},pix:{criar:async()=>{cobrancas++;return {pedidoId:'meu-pedido',codigo:'MEU_PIX_GATEWAY'};}}});await motor.iniciar({id:'l',chat_id:'chat',estado:{}});assert.equal(imagens.length,0);assert.equal(cobrancas,1);assert.ok(textos.some(t=>t.includes('MEU_PIX_GATEWAY')));
});
test('falha do gateway nunca usa imagem capturada como alternativa e QR sem pagamento é preservado',async()=>{
 assert.equal(ehMidiaPagamento({tipo:'midia',texto:'QR Code para conhecer o catálogo',midia:{tipo:'foto',nome:'catalogo.png'}}),false);assert.equal(ehMidiaPagamento({tipo:'midia',midia:{nome:'qr_pix.png'}}),true);
 const c=normalizarFluxo({versao:3,grafo:{inicio:'p',nos:[{id:'p',tipo:'pix',nome:'Plano',centavos:1990,dias:30}],arestas:[]}}),imagens=[];const m=new MotorGrafo({bot:{fluxo:c},api:{enviarTexto:async()=>{},enviarMidia:async(...a)=>imagens.push(a)},pix:{criar:async()=>{throw Error('Gateway indisponível');}}});await m.iniciar({id:'l',chat_id:'chat',estado:{}});assert.equal(imagens.length,0);
});

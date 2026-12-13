import test from 'node:test';
import assert from 'node:assert/strict';
import {vCheckoutInternacional,vSeletorCobrancaPlano,vChipModoCobranca,rotuloModoCobranca,modoCobrancaPlano} from '../public/js/bio-checkout-view.mjs';
import {vOfertasBio} from '../public/js/bio-offers-view.mjs';
import {iniciarCheckoutInternacional} from '../public/js/bio-checkout-public.mjs';
import {expiraEmPix,segundosAte,formatarContagem} from '../public/js/bio-pix-ui.mjs';
import {sessaoCheckout} from '../lib/bio-checkout.mjs';

// Configuração com os dois modos: Pix na tela e link de gateway internacional.
const pix={id:'pix1',ativo:true,tipo:'pix',titulo:'Acesso 30 dias',subtitulo:'Vídeos e grupo',centavos:1990,pagamento:{provedor:'nxgate',gateway:'nxgate',ambiente:'producao'}};
const gateway={id:'g1',ativo:true,tipo:'link',moeda:'USD',centavos:1990,titulo:'Plano internacional',subtitulo:'Acesso total',url:'https://buy.stripe.com/abc'};
const pagina=(botoes=[pix,gateway])=>({nome:'Ana',botoes,pagamento:{provedor:'nxgate',gateway:'nxgate',ambiente:'producao'}});

test('página pública traz os dois modos com os mesmos elementos de sempre',()=>{
 const html=vCheckoutInternacional(pagina());
 // Pix na tela
 for(const id of ['bioCheckoutPix','bioCheckoutPixQR','bioCheckoutPixCodigo','bioCheckoutPixCopiar','bioCheckoutPixCopiarRotulo','bioCheckoutPixVerificar','bioCheckoutPixTempo'])
  assert.match(html,new RegExp(`id="${id}"`),`faltou ${id}`);
 assert.match(html,/id="bioCheckoutPixStatus"[^>]*role="status"[^>]*aria-live="polite"/);
 assert.match(html,/Copiar código/);
 // Checkout do gateway
 for(const id of ['bioCheckoutGatewayBloco','bioCheckoutGatewayPlano','bioCheckoutGatewayValor','bioCheckoutGatewayDestino','bioCheckoutGatewayFallback','bioCheckoutGatewayLink','bioCheckoutGatewayCopiar'])
  assert.match(html,new RegExp(`id="${id}"`),`faltou ${id}`);
 assert.match(html,/Ir para o pagamento seguro|Continuar para pagamento/);
 assert.match(html,/bio-checkout-gateway/);
});

test('checkout público nunca pede dados de cartão e o servidor recusa o corpo',async()=>{
 const html=vCheckoutInternacional(pagina());
 assert.doesNotMatch(html,/autocomplete="cc-|name="card|name="cvv|type="tel"[^>]*cart/i);
 assert.match(html,/não pede dados de cartão/);
 const pagamentos={async criarNaPagina(){throw Error('não deveria criar cobrança');}};
 const pg={id:'p',usuario_id:'dono',config:{botoes:[pix],pagamento:{provedor:'nxgate',gateway:'nxgate',ambiente:'producao'}}};
 await assert.rejects(sessaoCheckout({pagina:pg,corpo:{plano:'pix1',card_number:'4111111111111111'},pagamentos,origem:'o'}),e=>e.status===400&&/cartão/.test(e.message));
 await assert.rejects(sessaoCheckout({pagina:pg,corpo:{plano:'pix1',pagador:{cartao:{cvv:'123'}}},pagamentos,origem:'o'}),e=>e.status===400);
});

test('editor: seletor "Como cobrar" grava pix/link no formato atual e mostra chip do modo',()=>{
 const s=vSeletorCobrancaPlano(pix,2);
 assert.match(s,/role="radiogroup"/);
 assert.match(s,/Como cobrar este plano/);
 assert.match(s,/Pix na tela \(QR \+ copiar\)/);
 assert.match(s,/Abrir checkout do gateway/);
 assert.match(s,/data-bio-pay="2"/);
 assert.match(s,/value="nxgate:producao" data-bio-pay="2" checked/);
 assert.doesNotMatch(s,/value="link"[^>]*checked/);

 const link=vSeletorCobrancaPlano(gateway,0);
 assert.match(link,/value="link" data-bio-pay="0" checked/);
 assert.match(link,/value="nxgate:producao"/);

 const estatico=vSeletorCobrancaPlano({tipo:'pix'},1);
 assert.match(estatico,/value="estatico" data-bio-pay="1" checked/);

 assert.equal(modoCobrancaPlano(pix),'pix');
 assert.equal(modoCobrancaPlano(gateway),'gateway');
 assert.equal(modoCobrancaPlano({tipo:'whatsapp'}),'');
 assert.equal(rotuloModoCobranca(pix),'Pix na tela · NxGate');
 assert.equal(rotuloModoCobranca(gateway),'Checkout do gateway · buy.stripe.com');
 assert.match(vChipModoCobranca(pix),/data-modo="pix"[^>]*>Pix na tela · NxGate</);
 assert.match(vChipModoCobranca(gateway),/data-modo="gateway"[^>]*>Checkout do gateway/);
 assert.equal(vChipModoCobranca({tipo:'whatsapp'}),'');
 assert.doesNotMatch(vChipModoCobranca({tipo:'link',url:'https://x.com/<script>'}),/<script>/);
});

function ambiente(botoes,dados={}){
 const els={},docOuvintes=[];
 const el=()=>({textContent:'',value:'',href:'',hidden:false,dataset:{},ouvintes:{},addEventListener(t,f){(this.ouvintes[t]??=[]).push(f);},querySelectorAll:()=>[],replaceChildren(){this.limpo=true;},focus(){this.focado=true;},select(){this.selecionado=true;}});
 for(const id of ['bioCheckoutValor','bioCheckoutMoeda','bioCheckoutPlano','bioCheckoutItemTitulo','bioCheckoutBeneficios','bioCheckoutPreco','bioCheckoutSubtotal','bioCheckoutTotal','bioCheckoutMobileTotal','bioCheckoutMobilePlano','bioCheckoutGateway','bioCheckoutContinuar','bioCheckoutAviso','bioCheckoutMetodo','bioCheckoutBandeiras','bioCheckoutInstrucao','bioCheckoutPix','bioCheckoutPixCodigo','bioCheckoutPixQR','bioCheckoutPixCopiar','bioCheckoutPixCopiarRotulo','bioCheckoutPixStatus','bioCheckoutPixTempo','bioCheckoutPixVerificar','bioCheckoutModo','bioCheckoutModoTexto','bioCheckoutGatewayBloco','bioCheckoutGatewayPlano','bioCheckoutGatewayValor','bioCheckoutGatewayDestino','bioCheckoutGatewayFallback','bioCheckoutGatewayFallbackTexto','bioCheckoutGatewayLink','bioCheckoutGatewayLinkCaixa','bioCheckoutGatewayCopiar'])els[id]=el();
 const dialog={open:false,ouvintes:{},addEventListener(t,f){(this.ouvintes[t]??=[]).push(f);},querySelectorAll:()=>[],showModal(){this.open=true;},close(){this.open=false;},setAttribute(k,v){this[k]=v;}};
 const doc={getElementById:id=>id==='bioCheckoutInternacional'?dialog:els[id],addEventListener:(t,f)=>{if(t==='click')docOuvintes.push(f);}};
 const navegou=[],pedidos=[],sessao=new Map();
 const win={crypto:{randomUUID:()=>'11111111-1111-4111-8111-111111111111'},sessionStorage:{getItem:k=>sessao.get(k),setItem:(k,v)=>sessao.set(k,v)}};
 iniciarCheckoutInternacional({slug:'teste',botoes,...dados},{doc,win,navegar:u=>navegou.push(u),agendar:()=>0,post:async(acao,body)=>{pedidos.push({acao,body});return dados.resposta||{metodo:'redirect',url:'https://buy.stripe.com/abc'};}});
 const clicar=(href,alvo,extra={})=>{
  let impedido=false;
  const e={defaultPrevented:false,button:0,preventDefault(){impedido=true;},stopImmediatePropagation(){},target:{closest:()=>({href,dataset:extra.pix?{bioPix:alvo}:{bioAlvo:alvo,...(extra.revolut?{bioCobranca:'revolut'}:{})}})},...extra};
  for(const f of docOuvintes)f(e);return impedido;
 };
 return{els,dialog,navegou,pedidos,clicar};
}

test('modo Pix mostra QR, código, status e "Já paguei" quando há verificação',async()=>{
 const a=ambiente([pix],{resposta:{metodo:'pix',codigo:'000201pix',pedido:'ped-1',acesso:'acesso-1',status:'waiting',centavos:1990}});
 assert.equal(a.clicar(undefined,'pix1',{pix:true}),true);
 assert.equal(a.dialog.open,true);
 assert.equal(a.els.bioCheckoutModoTexto.textContent,'Pix na tela · NxGate');
 assert.equal(a.els.bioCheckoutGatewayBloco.hidden,true);
 await a.els.bioCheckoutContinuar.ouvintes.click[0]({preventDefault(){}});
 assert.equal(a.els.bioCheckoutPix.hidden,false);
 assert.equal(a.els.bioCheckoutPixCodigo.value,'000201pix');
 assert.equal(a.els.bioCheckoutPixStatus.textContent,'Aguardando pagamento');
 assert.equal(a.els.bioCheckoutPixStatus.dataset.estado,'aguardando');
 assert.equal(a.els.bioCheckoutPixVerificar.hidden,false);
 assert.deepEqual(a.navegou,[]);
});

test('modo gateway resume o plano, explica o passo e mostra fallback de link inválido',async()=>{
 const bom=ambiente([gateway],{resposta:{metodo:'redirect',url:'https://buy.stripe.com/abc'}});
 bom.clicar('https://buy.stripe.com/abc','g1');
 assert.equal(bom.els.bioCheckoutModoTexto.textContent,'Checkout do gateway');
 assert.equal(bom.els.bioCheckoutGatewayBloco.hidden,false);
 assert.equal(bom.els.bioCheckoutGatewayPlano.textContent,'Plano internacional');
 assert.equal(bom.els.bioCheckoutGatewayDestino.textContent,'buy.stripe.com');
 assert.equal(bom.els.bioCheckoutGatewayFallback.hidden,true);
 assert.match(bom.els.bioCheckoutContinuar.textContent,/Ir para o pagamento seguro/);
 await bom.els.bioCheckoutContinuar.ouvintes.click[0]({preventDefault(){}});
 assert.deepEqual(bom.navegou,['https://buy.stripe.com/abc']);

 const ruim=ambiente([gateway],{resposta:{metodo:'redirect',url:'http://inseguro.exemplo.com/x'}});
 ruim.clicar('https://buy.stripe.com/abc','g1');
 await ruim.els.bioCheckoutContinuar.ouvintes.click[0]({preventDefault(){}});
 assert.deepEqual(ruim.navegou,[]);
 assert.equal(ruim.els.bioCheckoutGatewayFallback.hidden,false);
 assert.match(ruim.els.bioCheckoutGatewayFallbackTexto.textContent,/destino inválido|Nada foi cobrado/i);
 assert.equal(ruim.els.bioCheckoutGatewayLinkCaixa.hidden,true);
});

test('contagem do QR só existe quando o gateway informa a validade',()=>{
 const agora=1_700_000_000_000;
 assert.equal(expiraEmPix({},agora),0);
 assert.equal(expiraEmPix({codigo:'x'},agora),0);
 assert.equal(expiraEmPix({expiraEm:agora+90_000},agora),agora+90_000);
 assert.equal(expiraEmPix({expiraEm:'2026-12-12T12:00:00.000Z'},agora),Date.parse('2026-12-12T12:00:00.000Z'));
 assert.equal(expiraEmPix({expires_in:120},agora),agora+120_000);
 assert.equal(segundosAte(agora+90_000,agora),90);
 assert.equal(segundosAte(agora-1,agora),0);
 assert.equal(formatarContagem(605),'10:05');
 assert.equal(formatarContagem(-3),'00:00');
});

// Editor: o seletor de dois modos tem que estar no cartão do plano, com o chip do modo atual.
const escT = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

test('editor: o plano mostra o seletor de dois modos e o chip do modo no resumo', () => {
 const html = vOfertasBio({modelo:'hydra',botoes:[pix,gateway]}, escT, [{provedor:'nxgate',ambiente:'producao',nome:'Conta principal',ativa:true}]);
 assert.equal((html.match(/Como cobrar este plano/g) || []).length, 2, 'um seletor por plano');
 assert.match(html, /value="nxgate:producao" data-bio-pay="0" checked/, 'plano Pix abre com o Pix marcado');
 assert.match(html, /value="link" data-bio-pay="1" checked/, 'plano de checkout abre com o gateway marcado');
 assert.match(html, /data-bio-summary-title>Acesso 30 dias<\/b><span class="bio-oferta-modo" data-modo="pix"/);
 assert.match(html, /data-bio-summary-title>Plano internacional<\/b><span class="bio-oferta-modo" data-modo="gateway"/);
 assert.match(html, /Pix na tela · NxGate/);
 assert.match(html, /Checkout do gateway · buy\.stripe\.com/);
});

test('editor: sem gateway conectado o Pix marcado cai na chave do vendedor', () => {
 const html = vOfertasBio({modelo:'hydra',botoes:[{id:'p2',ativo:true,tipo:'pix',titulo:'Pix simples',centavos:1990}]}, escT, []);
 assert.match(html, /value="estatico" data-bio-pay="0" checked/);
});

test('pagina sem provedor escolhido usa a NxGate conectada da conta',async()=>{
 const simples={id:'p1',ativo:true,tipo:'pix',titulo:'Acesso',centavos:1990};
 const pg={id:'p',usuario_id:'dono',config:{botoes:[simples]}};
 let recebeu=null;
 const pagamentos={async nxgateDaConta(){return{id:'i1',ambiente:'producao'};},async criarNaPagina(page){recebeu=page;return{codigo:'000201pix',pedido:'ped-1',status:'waiting'};}};
 const r=await sessaoCheckout({pagina:pg,corpo:{plano:'p1'},pagamentos,origem:'https://x'});
 assert.equal(r.metodo,'pix');
 assert.equal(r.gateway,'nxgate');
 assert.equal(recebeu.config.pagamento.provedor,'nxgate');
});

test('escolha explicita de Pix estatico continua estatica mesmo com NxGate conectada',async()=>{
 const simples={id:'p1',ativo:true,tipo:'pix',titulo:'Acesso',centavos:1990,pagamento:{provedor:'estatico',ambiente:'producao'}};
 const pg={id:'p',usuario_id:'dono',config:{botoes:[simples]}};
 let usouConta=false;
 const pagamentos={async nxgateDaConta(){usouConta=true;return{id:'i1',ambiente:'producao'};},async criarNaPagina(){throw Error('nao deveria cobrar');}};
 const r=await sessaoCheckout({pagina:pg,corpo:{plano:'p1'},pagamentos,origem:'https://x'});
 assert.equal(r.metodo,'pix-estatico');
 assert.equal(usouConta,false);
});

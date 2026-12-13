const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
import {pagamentoDoPlano} from './bio-plan-payment.mjs';
export const moedasCheckout=['BRL','USD','EUR','GBP'];
export const moedaCheckout=v=>moedasCheckout.includes(v)?v:'BRL';
export const temaCheckout=v=>['padrao','privacy','x'].includes(v)?v:'padrao';
export function precoCheckout(centavos,moeda='BRL'){
 const codigo=moedaCheckout(moeda);
 return new Intl.NumberFormat(codigo==='BRL'?'pt-BR':codigo==='EUR'?'de-DE':'en-US',{style:'currency',currency:codigo}).format((Number(centavos)||0)/100);
}

// --- Modo de cobrança do plano (editor) ---
// Dois modos, um formato de dados só: tipo "pix" ou tipo "link".
export const modosCobranca=[
 {valor:'pix',titulo:'Pix na tela (QR + copiar)',descricao:'O QR Code e o código copia e cola aparecem na própria página.'},
 {valor:'link',titulo:'Abrir checkout do gateway',descricao:'O comprador sai para o link seguro do gateway e volta depois.'}
];
export function modoCobrancaPlano(plano){
 if(!plano)return '';
 if(plano.tipo==='pix')return 'pix';
 if(plano.tipo==='link')return 'gateway';
 return '';
}
function nomeGatewayPlano(plano,config){
 if(!plano)return '';
 if(plano.tipo==='pix'){
  const p=pagamentoDoPlano(config||{},plano);
  return 'Pix';
 }
 if(plano.cobranca==='revolut')return 'Revolut';
 try{const u=new URL(String(plano.url||''));return u.protocol==='https:'?u.hostname:'';}catch{return '';}
}
export function rotuloModoCobranca(plano,config){
 const modo=modoCobrancaPlano(plano);
 if(!modo)return 'Sem cobrança';
 const nome=nomeGatewayPlano(plano,config);
 return modo==='pix'?'Pix na tela':(nome&&/\./.test(nome)?'Checkout seguro · '+nome:'Checkout seguro');
}
// Chip do cartão do plano. Estilo embutido para não depender de CSS do editor.
// O config é a página: sem ele, um plano que herda o gateway apareceria como chave Pix.
export function vChipModoCobranca(plano,config){
 const modo=modoCobrancaPlano(plano);
 if(!modo)return '';
 const acento='var(--marca,#ffb877)';
 return `<span class="bio-oferta-modo" data-modo="${modo}" style="display:inline-flex;align-items:center;gap:5px;margin-left:6px;padding:2px 8px;border:1px solid color-mix(in srgb,${acento} 40%,transparent);border-radius:999px;background:color-mix(in srgb,${acento} 12%,transparent);color:${acento};font-size:9.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;vertical-align:middle">${esc(rotuloModoCobranca(plano,config))}</span>`;
}
const ICO_PIX='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 4.2 4.2L12 11.4 7.8 7.2zM12 12.6l4.2 4.2L12 21l-4.2-4.2zM3 12l4.2-4.2M21 12l-4.2 4.2"/></svg>';
const ICO_LINK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';
// "Como cobrar" do plano. Os valores continuam os que o editor já entende:
// "link" e o gateway:ambiente do Pix (ou "estatico" para a chave do vendedor).
export function vSeletorCobrancaPlano(plano,indice=0,{pix='nxgate:producao',config=null}={}){
 const b=plano||{},modo=modoCobrancaPlano(b),p=pagamentoDoPlano(config||{},b);
 const valorPix=b.tipo==='pix'?(p.provedor==='nxgate'?`${p.gateway}:${p.ambiente}`:'estatico'):(pix||'estatico');
 const op=(valor,titulo,descricao,ico,ativo)=>`<label class="bio-pay-op"><input type="radio" name="pay-${esc(indice)}" value="${esc(valor)}" data-bio-pay="${esc(indice)}" ${ativo?'checked':''}><span class="bio-pay-ico">${ico}</span><span class="bio-pay-txt"><b>${esc(titulo)}</b><small>${esc(descricao)}</small></span><i class="bio-pay-marca" aria-hidden="true"></i></label>`;
 return `<div class="bio-pay-grupo bio-cobranca-grupo" role="radiogroup" aria-label="Como cobrar este plano" data-bio-cobranca="${esc(indice)}">${op(valorPix,modosCobranca[0].titulo,modosCobranca[0].descricao,ICO_PIX,modo==='pix')}${op('link',modosCobranca[1].titulo,modosCobranca[1].descricao,ICO_LINK,modo==='gateway')}</div>`;
}

export function vCheckoutInternacional(c){
 const planos=(c.botoes||[]).filter(b=>b.ativo!==false&&(b.tipo==='link'&&moedaCheckout(b.moeda)!=='BRL'&&(b.url||b.cobranca==='revolut')||b.tipo==='pix'&&pagamentoDoPlano(c,b).provedor==='nxgate'));
 if(!planos.length)return '';
 const tema=temaCheckout(c.checkoutTema),nome=esc(c.nome||'Seu acesso'),foto=String(c.avatar||'');
 const avatar=/^(https:\/\/|\/bio-img\/|data:image\/(?:png|jpeg|webp);base64,)/.test(foto)?`<img src="${esc(foto)}" alt="">`:`<span>${esc((c.nome||'A').slice(0,1).toUpperCase())}</span>`;
 return `<dialog id="bioCheckoutInternacional" class="bio-checkout bio-checkout-tema-${tema}" aria-labelledby="bioCheckoutTitulo"><div class="bio-checkout-shell"><section class="bio-checkout-resumo"><div class="bio-checkout-resumo-inner"><header class="bio-checkout-cabecalho"><button type="button" class="bio-checkout-voltar" data-bio-checkout-fechar aria-label="Voltar">←</button><div class="bio-checkout-identidade">${avatar}<b>${nome}</b></div></header><div class="bio-checkout-valor"><span id="bioCheckoutTitulo">Assinar <span id="bioCheckoutPlano"></span></span><strong id="bioCheckoutValor"></strong><small id="bioCheckoutMoeda"></small></div><div class="bio-checkout-itens"><div class="bio-checkout-item"><div><b id="bioCheckoutItemTitulo"></b><p id="bioCheckoutBeneficios"></p></div><strong id="bioCheckoutPreco"></strong></div><div class="bio-checkout-subtotal"><span>Subtotal</span><b id="bioCheckoutSubtotal"></b></div><div class="bio-checkout-total"><span>Total devido hoje</span><b id="bioCheckoutTotal"></b></div></div></div></section><section class="bio-checkout-pagamento"><div class="bio-checkout-pagamento-inner"><button type="button" class="bio-checkout-close" data-bio-checkout-fechar aria-label="Fechar checkout">×</button><div class="bio-checkout-mobile-total"><span>Resumo do pedido</span><b id="bioCheckoutMobileTotal"></b><small id="bioCheckoutMobilePlano"></small></div><p id="bioCheckoutModo" class="bio-checkout-modo" data-modo="" hidden><span class="bio-checkout-modo-ponto" aria-hidden="true"></span><span id="bioCheckoutModoTexto"></span></p><div class="bio-checkout-expresso" aria-hidden="true"><span>Pagamento seguro</span><span class="bio-checkout-cadeado">●</span></div><div class="bio-checkout-separador"><span>OU</span></div><h2>Dados para pagamento</h2><div class="bio-checkout-dados"><span id="bioCheckoutInstrucao">Seu e-mail e os dados de pagamento serão solicitados pelo provedor seguro na próxima etapa.</span></div><p class="bio-checkout-privacidade"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg> <span>Esta página não pede dados de cartão. O número do cartão nunca passa por aqui.</span></p><p class="bio-checkout-bonus" role="note"><span class="bio-checkout-bonus-ico" aria-hidden="true">★</span><span>Ao pagar, você recebe <b>meu WhatsApp</b> como bônus para falar comigo direto.</span></p><h2>Forma de pagamento</h2><div class="bio-checkout-metodos" role="group" aria-label="Forma de pagamento"><div class="bio-checkout-metodo"><span class="bio-checkout-radio" aria-hidden="true"></span><span class="bio-checkout-cartao" aria-hidden="true">▰</span><span id="bioCheckoutMetodo">Cartão</span><span id="bioCheckoutBandeiras" class="bio-checkout-bandeiras" aria-hidden="true">VISA&nbsp; MC&nbsp; AMEX</span></div></div><div id="bioCheckoutPix" class="bio-checkout-pix" hidden aria-labelledby="bioCheckoutPixTitulo"><header class="bio-checkout-pix-topo"><span class="bio-checkout-rotulo">PIX NA TELA</span><h3 id="bioCheckoutPixTitulo">Pague com o QR Code</h3></header><div id="bioCheckoutPixQR" class="bio-checkout-pix-qr" role="img" aria-label="QR Code Pix deste plano"></div><p class="bio-checkout-pix-dica">Escaneie no aplicativo do seu banco ou copie o código abaixo.</p><label for="bioCheckoutPixCodigo">Pix copia e cola</label><div class="bio-checkout-pix-codigo"><input id="bioCheckoutPixCodigo" readonly spellcheck="false" autocomplete="off" aria-describedby="bioCheckoutPixStatus"><button type="button" id="bioCheckoutPixCopiar"><span id="bioCheckoutPixCopiarRotulo">Copiar código</span></button></div><p id="bioCheckoutPixStatus" class="bio-checkout-pix-status" role="status" aria-live="polite" data-estado="aguardando">Aguardando pagamento</p><p id="bioCheckoutPixTempo" class="bio-checkout-pix-tempo" role="timer" hidden></p><button type="button" id="bioCheckoutPixVerificar" class="bio-checkout-pix-verificar" hidden>Já paguei</button></div><div id="bioCheckoutGatewayBloco" class="bio-checkout-gateway" hidden aria-labelledby="bioCheckoutGatewayTitulo"><header class="bio-checkout-gateway-topo"><span class="bio-checkout-rotulo">CHECKOUT DO GATEWAY</span><h3 id="bioCheckoutGatewayTitulo">Pagamento no site seguro</h3></header><dl class="bio-checkout-gateway-resumo"><div><dt>Plano</dt><dd id="bioCheckoutGatewayPlano">—</dd></div><div><dt>Valor</dt><dd id="bioCheckoutGatewayValor">—</dd></div><div><dt>Destino</dt><dd id="bioCheckoutGatewayDestino">—</dd></div></dl><ol class="bio-checkout-gateway-passos"><li>Você sai desta página e abre o checkout oficial do gateway.</li><li>O pagamento é concluído lá, no ambiente do gateway.</li><li>A confirmação volta para cá quando o gateway avisa.</li></ol><div id="bioCheckoutGatewayFallback" class="bio-checkout-gateway-fallback" role="status" aria-live="polite" hidden><b>O link seguro não abriu.</b> <span id="bioCheckoutGatewayFallbackTexto">Use o endereço abaixo para concluir o pagamento.</span><div id="bioCheckoutGatewayLinkCaixa" class="bio-checkout-gateway-link" hidden><input id="bioCheckoutGatewayLink" readonly spellcheck="false" aria-label="Endereço do checkout seguro"><button type="button" id="bioCheckoutGatewayCopiar">Copiar link</button></div></div></div><div class="bio-checkout-selos" aria-label="Selos de segurança"><span class="bio-checkout-selo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>Compra protegida</span><span class="bio-checkout-selo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>Conexão segura</span><span class="bio-checkout-selo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M13 2L4 14h6l-1 8 9-12h-6z"/></svg>Pix na hora</span></div><a id="bioCheckoutContinuar" class="bio-checkout-continuar" href="#" rel="noopener noreferrer">Continuar para pagamento <span aria-hidden="true">→</span></a><p id="bioCheckoutAviso" class="bio-checkout-aviso" role="status"></p><footer class="bio-checkout-rodape">Checkout protegido · Hydra Scale</footer></div></section></div></dialog>`;
}

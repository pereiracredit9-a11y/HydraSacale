const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const moedasCheckout=['BRL','USD','EUR','GBP'];
export const moedaCheckout=v=>moedasCheckout.includes(v)?v:'BRL';
export const temaCheckout=v=>['padrao','privacy','x'].includes(v)?v:'padrao';
export function precoCheckout(centavos,moeda='BRL'){
 const codigo=moedaCheckout(moeda);
 return new Intl.NumberFormat(codigo==='BRL'?'pt-BR':codigo==='EUR'?'de-DE':'en-US',{style:'currency',currency:codigo}).format((Number(centavos)||0)/100);
}
export function vCheckoutInternacional(c){
 const planos=(c.botoes||[]).filter(b=>b.ativo!==false&&b.tipo==='link'&&moedaCheckout(b.moeda)!=='BRL'&&b.url);
 if(!planos.length)return '';
 const tema=temaCheckout(c.checkoutTema),nome=esc(c.nome||'Seu acesso'),foto=String(c.avatar||'');
 const avatar=/^(https:\/\/|\/bio-img\/|data:image\/(?:png|jpeg|webp);base64,)/.test(foto)?`<img src="${esc(foto)}" alt="">`:`<span>${esc((c.nome||'A').slice(0,1).toUpperCase())}</span>`;
 return `<dialog id="bioCheckoutInternacional" class="bio-checkout bio-checkout-tema-${tema}" aria-labelledby="bioCheckoutTitulo"><div class="bio-checkout-shell"><section class="bio-checkout-resumo"><button type="button" class="bio-checkout-voltar" data-bio-checkout-fechar aria-label="Voltar">←</button><div class="bio-checkout-identidade">${avatar}<div><small>CHECKOUT DE ${nome.toUpperCase()}</small><b>${nome}</b></div></div><div class="bio-checkout-valor"><span>Total do plano</span><strong id="bioCheckoutValor"></strong><small id="bioCheckoutMoeda"></small></div><div class="bio-checkout-item"><div class="bio-checkout-item-icone">✦</div><div><b id="bioCheckoutPlano"></b><p id="bioCheckoutBeneficios"></p></div><strong id="bioCheckoutPreco"></strong></div><div class="bio-checkout-total"><span>Total</span><b id="bioCheckoutTotal"></b></div></section><section class="bio-checkout-pagamento"><button type="button" class="bio-checkout-close" data-bio-checkout-fechar aria-label="Fechar checkout">×</button><div class="bio-checkout-mobile-total"><span>Resumo do pedido</span><b id="bioCheckoutMobileTotal"></b></div><div class="bio-checkout-secure"><span aria-hidden="true">♧</span> Checkout seguro</div><h2 id="bioCheckoutTitulo">Concluir seu acesso</h2><p class="bio-checkout-intro">Confira seu plano e continue para a página segura de pagamento.</p><div class="bio-checkout-destino"><span>Pagamento processado em</span><b id="bioCheckoutGateway"></b><small>Você informará os dados de pagamento diretamente no gateway.</small></div><a id="bioCheckoutContinuar" class="bio-checkout-continuar" href="#" rel="noopener noreferrer">Continuar para pagamento <span aria-hidden="true">→</span></a><p id="bioCheckoutAviso" class="bio-checkout-aviso" role="status"></p><div class="bio-checkout-rodape"><span>🔒 Conexão segura</span><span>Valor informado pelo vendedor; confirme no gateway antes de pagar.</span></div></section></div></dialog>`;
}

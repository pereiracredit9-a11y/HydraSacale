import test from 'node:test';
import assert from 'node:assert/strict';
import {moedaCheckout,temaCheckout,precoCheckout,vCheckoutInternacional} from '../public/js/bio-checkout-view.mjs';
import {iniciarCheckoutInternacional} from '../public/js/bio-checkout-public.mjs';
import {validarBio} from '../lib/bio-priv.mjs';
import {renderBio} from '../public/js/bio-template.mjs';

const plano=(extra={})=>({id:'p1',ativo:true,tipo:'link',moeda:'USD',centavos:1990,titulo:'Plano VIP',subtitulo:'Acesso total',url:'https://buy.stripe.com/abc',...extra});

test('tema e moeda desconhecidos caem no padrão', () => {
  assert.equal(temaCheckout('privacy'),'privacy');
  assert.equal(temaCheckout('x'),'x');
  assert.equal(temaCheckout('neon'),'padrao');
  assert.equal(temaCheckout(undefined),'padrao');
  assert.equal(moedaCheckout('EUR'),'EUR');
  assert.equal(moedaCheckout('JPY'),'BRL');
});

test('preço formatado por moeda', () => {
  assert.match(precoCheckout(1990,'USD'),/\$\s?19\.90/);
  assert.match(precoCheckout(1990,'GBP'),/£\s?19\.90/);
  assert.match(precoCheckout(1990,'EUR'),/19,90\s?€/);
  assert.match(precoCheckout(1990,'BRL'),/R\$\s?19,90/);
  assert.match(precoCheckout('lixo','USD'),/0\.00/);
});

test('sem plano em outra moeda não desenha o checkout', () => {
  assert.equal(vCheckoutInternacional({botoes:[]}),'');
  assert.equal(vCheckoutInternacional({botoes:[plano({moeda:'BRL'})]}),'');
  assert.equal(vCheckoutInternacional({botoes:[plano({url:''})]}),'');
  assert.equal(vCheckoutInternacional({botoes:[plano({ativo:false})]}),'');
  assert.equal(vCheckoutInternacional({botoes:[plano({tipo:'pix'})]}),'');
});

test('aplica o tema escolhido e escapa o nome', () => {
  const base={nome:'<img src=x onerror=alert(1)>',botoes:[plano()]};
  const priv=vCheckoutInternacional({...base,checkoutTema:'privacy'});
  assert.match(priv,/class="bio-checkout bio-checkout-tema-privacy"/);
  assert.match(vCheckoutInternacional({...base,checkoutTema:'x'}),/bio-checkout-tema-x"/);
  assert.match(vCheckoutInternacional({...base,checkoutTema:'qualquer'}),/bio-checkout-tema-padrao"/);
  assert.ok(!priv.includes('<img src=x'),'nome sem escape');
  assert.ok(!/<img[^>]*onerror/i.test(priv));
});

test('avatar só aceita https, /bio-img/ ou imagem embutida', () => {
  const com=a=>vCheckoutInternacional({nome:'Ana',avatar:a,botoes:[plano()]});
  assert.match(com('https://cdn.exemplo.com/a.png'),/<img src="https:\/\/cdn/);
  assert.match(com('/bio-img/a.png'),/<img src="\/bio-img\//);
  assert.ok(!com('javascript:alert(1)').includes('javascript:'));
  assert.match(com('http://inseguro/a.png'),/<span>A<\/span>/);
});

function ambiente(botoes,dados={}){
  const els={};const doc_ouvintes=[];
  const el=()=>({textContent:'',href:'',value:'',hidden:false,ouvintes:{},addEventListener(t,f){(this.ouvintes[t]??=[]).push(f);},querySelectorAll:()=>[],replaceChildren(){}});
  for(const id of ['bioCheckoutValor','bioCheckoutMoeda','bioCheckoutPlano','bioCheckoutItemTitulo','bioCheckoutBeneficios','bioCheckoutPreco','bioCheckoutSubtotal','bioCheckoutTotal','bioCheckoutMobileTotal','bioCheckoutMobilePlano','bioCheckoutGateway','bioCheckoutContinuar','bioCheckoutAviso','bioCheckoutMetodo','bioCheckoutBandeiras','bioCheckoutInstrucao','bioCheckoutPix','bioCheckoutPixCodigo','bioCheckoutPixQR','bioCheckoutPixCopiar'])els[id]=el();
  const dialog={open:false,ouvintes:{},addEventListener(t,f){(this.ouvintes[t]??=[]).push(f);},querySelectorAll:()=>[],showModal(){this.open=true;},close(){this.open=false;}};
  const doc={getElementById:id=>id==='bioCheckoutInternacional'?dialog:els[id],addEventListener:(t,f)=>{if(t==='click')doc_ouvintes.push(f)}};
  const navegou=[],pedidos=[],sessao=new Map();
  const win={crypto:{randomUUID:()=> '11111111-1111-4111-8111-111111111111'},sessionStorage:{getItem:k=>sessao.get(k),setItem:(k,v)=>sessao.set(k,v)}};
  iniciarCheckoutInternacional({slug:'teste',botoes,...dados},{doc,win,navegar:u=>navegou.push(u),agendar:()=>0,post:async(acao,body)=>{pedidos.push({acao,body});return dados.resposta||{metodo:'redirect',url:'https://buy.stripe.com/abc'};}});
  const clicar=(href,alvo='p1',extra={})=>{
    let impedido=false;
    const e={defaultPrevented:false,button:0,preventDefault(){impedido=true;},stopImmediatePropagation(){},target:{closest:()=>({href,dataset:extra.pix?{bioPix:alvo}:{bioAlvo:alvo,...(extra.revolut?{bioCobranca:'revolut'}:{})}})},...extra};
    for(const f of doc_ouvintes)f(e);return impedido;
  };
  return{els,dialog,navegou,pedidos,clicar};
}

test('clique em plano estrangeiro abre o resumo e solicita destino ao servidor antes de navegar', async() => {
  const a=ambiente([plano()]);
  assert.equal(a.clicar('https://buy.stripe.com/abc'),true);
  assert.equal(a.dialog.open,true);
  assert.match(a.els.bioCheckoutValor.textContent,/19\.90/);
  assert.equal(a.els.bioCheckoutPlano.textContent,'Plano VIP');
  assert.equal(a.els.bioCheckoutItemTitulo.textContent,'Plano VIP');
  assert.equal(a.els.bioCheckoutSubtotal.textContent,a.els.bioCheckoutTotal.textContent);
  assert.equal(a.els.bioCheckoutGateway.textContent,'buy.stripe.com');
  assert.equal(a.els.bioCheckoutContinuar.href,'https://buy.stripe.com/abc');
  assert.deepEqual(a.navegou,[]);
  let impedido=false;
  await a.els.bioCheckoutContinuar.ouvintes.click[0]({preventDefault(){impedido=true;}});
  assert.equal(impedido,true);
  assert.equal(a.pedidos[0].acao,'checkout');
  assert.equal(a.pedidos[0].body.plano,'p1');
  assert.deepEqual(a.navegou,['https://buy.stripe.com/abc']);
  assert.equal(a.dialog.open,false);
});

test('na prévia o pagamento não é aberto', async() => {
  const a=ambiente([plano()],{preview:true});
  a.clicar('https://buy.stripe.com/abc');
  assert.match(a.els.bioCheckoutAviso.textContent,/Prévia/);
  await a.els.bioCheckoutContinuar.ouvintes.click[0]({preventDefault(){}});
  assert.deepEqual(a.navegou,[]);
  assert.deepEqual(a.pedidos,[]);
});

test('Pix automático cria cobrança pela rota pública e mostra o código sem abrir outro checkout',async()=>{
 const a=ambiente([{...plano({tipo:'pix',moeda:'BRL',url:''}),pagamento:{provedor:'nxgate',gateway:'nxgate'}}],{resposta:{metodo:'pix',codigo:'000201pix',pedido:'ped',acesso:'acesso',status:'waiting',centavos:1990}});
 assert.equal(a.clicar(undefined,'p1',{pix:true}),true);
 assert.equal(a.els.bioCheckoutMetodo.textContent,'Pix');
 await a.els.bioCheckoutContinuar.ouvintes.click[0]({preventDefault(){}});
 assert.equal(a.pedidos[0].acao,'checkout');
 assert.equal(a.pedidos[0].body.plano,'p1');
 assert.equal(a.els.bioCheckoutPixCodigo.value,'000201pix');
 assert.equal(a.els.bioCheckoutPix.hidden,false);
 assert.deepEqual(a.navegou,[]);
});

test('Revolut internacional cria pedido pela API mesmo sem link fixo',async()=>{
 const a=ambiente([plano({url:'',cobranca:'revolut'})],{resposta:{metodo:'revolut',url:'https://checkout.revolut.com/pay/abc',pedido:'ped-revolut',acesso:'acesso',status:'waiting'}});
 assert.equal(a.clicar('https://hydrascale.com.br/bio/teste#assinar-p1','p1',{revolut:true}),true);
 assert.equal(a.els.bioCheckoutGateway.textContent,'Revolut');
 await a.els.bioCheckoutContinuar.ouvintes.click[0]({preventDefault(){}});
 assert.equal(a.pedidos[0].body.plano,'p1');
 assert.deepEqual(a.navegou,['https://checkout.revolut.com/pay/abc']);
});

test('não intercepta plano em reais, link http, credenciais na URL nem clique com modificador', () => {
  const a=ambiente([plano(),plano({id:'p2',moeda:'BRL'})]);
  assert.equal(a.clicar('https://pagar.exemplo.com/x','p2'),false);
  assert.equal(a.clicar('http://buy.stripe.com/abc'),false);
  assert.equal(a.clicar('https://user:senha@buy.stripe.com/abc'),false);
  assert.equal(a.clicar('https://buy.stripe.com/abc','p1',{ctrlKey:true}),false);
  assert.equal(a.clicar('https://buy.stripe.com/abc','inexistente'),false);
  assert.equal(a.dialog.open,false);
});

test('configuração salva moeda, tema e não anuncia cartão no HydraPriv',()=>{
 const c=validarBio({checkoutTema:'x',botoes:[plano(),{...plano({id:'pix'}),tipo:'pix',moeda:'EUR'}]});
 assert.equal(c.checkoutTema,'x');assert.equal(c.botoes[0].moeda,'USD');assert.equal(c.botoes[1].moeda,'BRL');
 const html=renderBio(c,{preview:true});assert.match(html,/bio-checkout-tema-x/);assert.doesNotMatch(html,/autocomplete="cc-number"/);
});

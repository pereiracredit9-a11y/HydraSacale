import {moedaCheckout,precoCheckout} from './bio-checkout-view.mjs';
import {pagamentoDoPlano} from './bio-plan-payment.mjs';
import {pedirCliente,colocarPixel} from './bio-cliente-public.mjs';

const segura=valor=>{try{const u=new URL(valor);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};

export function iniciarCheckoutInternacional(d,{doc=document,win=window,navegar=url=>win.location.assign(url),post=async(acao,body)=>{
 const r=await fetch('/api/bio-publica/'+encodeURIComponent(d.slug)+'/'+acao,{method:'POST',headers:{'Content-Type':'application/json','x-estudio':'1'},body:JSON.stringify(body)});
 const j=await r.json();if(!r.ok)throw Error(j.erro||'Não foi possível preparar o pagamento.');return j;
},pedirDados=pedirCliente,agendar=setTimeout,cancelar=clearTimeout}={}){
 const dialog=doc.getElementById('bioCheckoutInternacional');if(!dialog)return;
 const by=id=>doc.getElementById(id);
 let atual=null,seq=0,timer=null,ocupado=false;const pagos=new Set();
 const uuid=()=>win.crypto?.randomUUID?.()||globalThis.crypto?.randomUUID?.();
 const guardado=(chave)=>{try{return win.sessionStorage?.getItem(chave)||'';}catch{return '';}};
 const guardar=(chave,valor)=>{try{win.sessionStorage?.setItem(chave,valor);}catch{}};
 const remover=chave=>{try{win.sessionStorage?.removeItem(chave);}catch{}};
 const chavePendente='bio-revolut-pendente/'+d.slug;
 function parar(){seq++;if(timer)cancelar(timer);timer=null;ocupado=false;atual=null;}
 function fechar(){parar();if(dialog.open)dialog.close();}
 for(const b of dialog.querySelectorAll('[data-bio-checkout-fechar]'))b.addEventListener('click',fechar);
 dialog.addEventListener('click',e=>{if(e.target===dialog)fechar();});
 dialog.addEventListener('close',parar);
 const aviso=texto=>{by('bioCheckoutAviso').textContent=texto;};
 function pago(j){
  if(j.status!=='paid'||pagos.has(j.pedido))return;
  pagos.add(j.pedido);if(atual)atual.pago=true;aviso('Pagamento confirmado. Seu acesso está sendo liberado.');
  const Evento=win.CustomEvent||globalThis.CustomEvent;
  if(Evento&&doc.dispatchEvent)doc.dispatchEvent(new Evento('bio-pago',{detail:{pedido:j.pedido,acesso:j.acesso}}));
 }
 function retomarRevolut(){
  let pendente;try{pendente=JSON.parse(guardado(chavePendente));}catch{return;}
  if(!pendente?.pedido||!pendente?.acesso||Date.now()-pendente.em>24*60*60*1000){remover(chavePendente);return;}
  const inicio=Date.now();
  const consultar=async()=>{
   if(doc.hidden){agendar(consultar,5000);return;}
   try{
    const j=await post('pagamento-status',{pedido:pendente.pedido,acesso:pendente.acesso});
    if(j.status==='paid'){pago(j);remover(chavePendente);return;}
    if(j.status==='error'){remover(chavePendente);return;}
   }catch{/* A confirmação continua disponível ao voltar à página. */}
   if(Date.now()-inicio<15*60*1000)agendar(consultar,5000);
  };
  agendar(consultar,0);
 }
 function acompanhar(j,token){
  if(j.status==='paid'){pago(j);return;}
  if(!j.pedido||!j.acesso)return;
  const inicio=Date.now();
  const consultar=async()=>{
   if(token!==seq||!dialog.open)return;
   if(doc.hidden){timer=agendar(consultar,5000);return;}
   try{const proximo=await post('pagamento-status',{pedido:j.pedido,acesso:j.acesso});if(token!==seq)return;pago(proximo);if(proximo.status==='paid')return;}
   catch(e){if(token===seq)aviso(e.message+' O pedido não será duplicado.');}
   if(Date.now()-inicio<15*60*1000)timer=agendar(consultar,5000);
   else aviso('A confirmação ainda não chegou. Consulte o pedido antes de pagar novamente.');
  };
  timer=agendar(consultar,5000);
 }
 function mostrarPix(j,token){
  if(!j.codigo)throw Error('O gateway não devolveu o código Pix.');
  const caixa=by('bioCheckoutPix'),qr=by('bioCheckoutPixQR');caixa.hidden=false;by('bioCheckoutPixCodigo').value=j.codigo;qr.replaceChildren();
  try{if(globalThis.qrcode){const q=globalThis.qrcode(0,'M');q.addData(j.codigo);q.make();qr.innerHTML=q.createSvgTag({cellSize:4,margin:16,scalable:true});}}catch{}
  by('bioCheckoutContinuar').hidden=true;
  if(j.liveView)colocarPixel(dialog,j.liveView);
  aviso(j.status==='paid'?'Pagamento confirmado. Seu acesso está sendo liberado.':'Pix pronto. Confira o recebedor e o valor no seu banco. Aguardando confirmação…');
  acompanhar(j,token);
 }
 doc.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  const alvo=e.target.closest?.('[data-bio-alvo],[data-bio-pix]');if(!alvo)return;
  const id=alvo.dataset.bioPix||alvo.dataset.bioAlvo,plano=(d.botoes||[]).find(b=>b.id===id&&b.ativo!==false);if(!plano)return;
  const pix=plano.tipo==='pix'&&pagamentoDoPlano(d,plano).provedor==='nxgate';
  const revolut=plano.tipo==='link'&&alvo.dataset.bioCobranca==='revolut';
  const link=plano.tipo==='link'&&moedaCheckout(plano.moeda)!=='BRL'&&(revolut||segura(alvo.href));
  if(!pix&&!link)return;
  e.preventDefault();e.stopImmediatePropagation();parar();
  const extras=pix?(globalThis.__bioBumps||[]).map(id=>(d.bumps||[]).find(b=>b.id===id)).filter(Boolean):[];
  atual={id,pix,revolut,plano,extras,pago:false};const valor=precoCheckout(Number(plano.centavos)+extras.reduce((n,b)=>n+Number(b.centavos||0),0),plano.moeda);
  by('bioCheckoutValor').textContent=valor;by('bioCheckoutMoeda').textContent=plano.moeda;
  by('bioCheckoutPlano').textContent=plano.titulo;by('bioCheckoutItemTitulo').textContent=plano.titulo;by('bioCheckoutMobilePlano').textContent=plano.titulo;by('bioCheckoutBeneficios').textContent=[plano.subtitulo||'Acesso ao conteúdo do plano',...extras.map(b=>'+ '+b.titulo)].join(' · ');
  for(const campo of ['bioCheckoutPreco','bioCheckoutSubtotal','bioCheckoutTotal','bioCheckoutMobileTotal'])by(campo).textContent=valor;
  by('bioCheckoutGateway').textContent=pix?(pagamentoDoPlano(d,plano).gateway==='savagepay'?'SavagePay':'NxGate'):revolut?'Revolut':new URL(link).hostname;
  by('bioCheckoutMetodo').textContent=pix?'Pix':'Cartão ou métodos do provedor';
  by('bioCheckoutBandeiras').hidden=!!pix;
  by('bioCheckoutInstrucao').textContent=pix?'O Pix será gerado pela integração de pagamento configurada para este plano.':'Seu e-mail e os dados de pagamento serão solicitados pelo provedor seguro na próxima etapa.';
  by('bioCheckoutPix').hidden=true;by('bioCheckoutPixCodigo').value='';by('bioCheckoutPixQR').replaceChildren();
  by('bioCheckoutContinuar').hidden=false;by('bioCheckoutContinuar').textContent=pix?'Gerar Pix':'Continuar para pagamento →';
  by('bioCheckoutContinuar').href=revolut?'#':link||'#';
  aviso(d.preview||d.teste?'Prévia: o pagamento não será aberto.':'');
  if(!dialog.open)dialog.showModal();
 },true);
 by('bioCheckoutContinuar').addEventListener('click',async e=>{
  e.preventDefault();if(!atual||ocupado)return;
  if(d.preview||d.teste){aviso('Prévia: nenhuma cobrança foi criada.');return;}
  const token=seq,plano=atual.plano,pix=atual.pix;
  ocupado=true;aviso(pix?'Preparando seu Pix…':'Preparando a página segura de pagamento…');
  try{
   let cliente;
   if(pix&&pagamentoDoPlano(d,plano).gateway==='savagepay'){cliente=await pedirDados();if(!cliente){aviso('Informe os dados solicitados para gerar o Pix.');return;}}
   if(token!==seq)return;
   const bumps=pix?atual.extras.map(b=>b.id).sort():[];
   const chave='bio-checkout/'+d.slug+'/'+plano.id+(bumps.length?'+'+bumps.join(','):''),visita='bio-visita/'+d.slug;
   let requestId=guardado(chave),visitante=guardado(visita);
   if(!/^[0-9a-f-]{36}$/i.test(requestId)){requestId=uuid();if(requestId)guardar(chave,requestId);}
   if(!/^[0-9a-f-]{36}$/i.test(visitante)){visitante=uuid();if(visitante)guardar(visita,visitante);}
   if(!requestId||!visitante)throw Error('Atualize seu navegador para continuar o pagamento.');
   const j=await post('checkout',{plano:plano.id,requestId,visitante,...(bumps.length?{bumps}:{}),...(cliente?{cliente}:{})});
   if(token!==seq)return;
   if(j.metodo==='redirect'||j.metodo==='revolut'){
    const url=segura(j.url||j.checkoutUrl||j.checkout_url);
    if(!url)throw Error('O gateway devolveu um destino inválido.');
    if(j.metodo==='revolut'&&j.pedido&&j.acesso)guardar(chavePendente,JSON.stringify({pedido:j.pedido,acesso:j.acesso,em:Date.now()}));
    fechar();navegar(url);return;
   }
   if(j.metodo==='pix'){mostrarPix(j,token);return;}
   throw Error('Este plano não oferece cobrança automática. Escolha outro método de pagamento.');
  }catch(err){if(token===seq)aviso(err.message);}
  finally{if(token===seq)ocupado=false;}
 });
 by('bioCheckoutPixCopiar').addEventListener('click',async()=>{
  const campo=by('bioCheckoutPixCodigo');if(!campo.value)return;
  try{await win.navigator.clipboard.writeText(campo.value);aviso('Código Pix copiado. Cole no aplicativo do seu banco.');}
  catch{campo.focus();campo.select();aviso('Selecione e copie o código Pix.');}
 });
 retomarRevolut();
}

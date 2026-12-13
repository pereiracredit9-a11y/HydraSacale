import {moedaCheckout,precoCheckout} from './bio-checkout-view.mjs?v=3';
import {pagamentoDoPlano} from './bio-plan-payment.mjs';
import {pedirCliente,colocarPixel} from './bio-cliente-public.mjs';
import {desenharQrPix,expiraEmPix,formatarContagem,segundosAte,copiarTexto} from './bio-pix-ui.mjs';

const segura=valor=>{try{const u=new URL(valor);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};

export function iniciarCheckoutInternacional(d,{doc=document,win=window,navegar=url=>win.location.assign(url),post=async(acao,body)=>{
 const r=await fetch('/api/bio-publica/'+encodeURIComponent(d.slug)+'/'+acao,{method:'POST',headers:{'Content-Type':'application/json','x-estudio':'1'},body:JSON.stringify(body)});
 const j=await r.json();if(!r.ok)throw Error(j.erro||'Não foi possível preparar o pagamento.');return j;
},pedirDados=pedirCliente,agendar=setTimeout,cancelar=clearTimeout}={}){
 const dialog=doc.getElementById('bioCheckoutInternacional');if(!dialog)return;
 const by=id=>doc.getElementById(id);
 // Os painéis novos podem não existir numa página antiga: nunca quebrar por isso.
 const el=id=>by(id)||null;
 const texto=(id,t)=>{const n=el(id);if(n)n.textContent=t;};
 const exibir=(id,v)=>{const n=el(id);if(n)n.hidden=!v;};
 let atual=null,seq=0,timer=null,ocupado=false;const pagos=new Set();
 const uuid=()=>win.crypto?.randomUUID?.()||globalThis.crypto?.randomUUID?.();
 const guardado=(chave)=>{try{return win.sessionStorage?.getItem(chave)||'';}catch{return '';}};
 const guardar=(chave,valor)=>{try{win.sessionStorage?.setItem(chave,valor);}catch{}};
 const remover=chave=>{try{win.sessionStorage?.removeItem(chave);}catch{}};
 const chavePendente='bio-revolut-pendente/'+d.slug;
 // Contagem honesta: só aparece quando o gateway informa a validade do QR.
 let tempo=null,expiraPix=0;
 function pararTempo(){if(tempo!==null)cancelar(tempo);tempo=null;}
 function iniciarTempo(expira){
  pararTempo();expiraPix=Number(expira)||0;
  const alvo=el('bioCheckoutPixTempo');
  if(!expiraPix){if(alvo){alvo.textContent='';delete alvo.dataset.estado;}exibir('bioCheckoutPixTempo',false);return;}
  const atualizar=()=>{
   if(!dialog.open){pararTempo();return;}
   const s=segundosAte(expiraPix),n=el('bioCheckoutPixTempo');
   if(s>0){if(n){n.textContent='O QR expira em '+formatarContagem(s);n.dataset.estado='contando';}exibir('bioCheckoutPixTempo',true);tempo=agendar(atualizar,1000);}
   else{pararTempo();if(n){n.textContent='Este QR pode ter expirado. Se o banco recusar, gere um novo Pix.';n.dataset.estado='expirado';}exibir('bioCheckoutPixTempo',true);}
  };
  atualizar();
 }
 function parar(){seq++;pararTempo();if(timer)cancelar(timer);timer=null;ocupado=false;atual=null;}
 function fechar(){parar();if(dialog.open)dialog.close();}
 function marcarModo(modo,rotulo){
  if(dialog&&typeof dialog.setAttribute==='function')dialog.setAttribute('data-modo',modo||'');
  texto('bioCheckoutModoTexto',rotulo||'');
  const selo=el('bioCheckoutModo');if(selo){selo.dataset.modo=modo||'';selo.hidden=!rotulo;}
 }
 function amigavel(msg){const s=String(msg||'');if(/permiss|nxgate|savage|gateway|chave|credencia|integra[cç][aã]o|api/i.test(s))return 'O pagamento desta página está indisponível agora. Avise quem te enviou o link: nenhuma cobrança foi feita.';return s;}
function statusPix(estado,t){
  const n=el('bioCheckoutPixStatus');
  if(n){n.textContent=t;n.dataset.estado=estado;}
 }
 function fallbackGateway(motivo,url){
  exibir('bioCheckoutGatewayBloco',true);
  exibir('bioCheckoutGatewayFallback',true);
  texto('bioCheckoutGatewayFallbackTexto',motivo||'Use o endereço abaixo para concluir o pagamento.');
  const campo=el('bioCheckoutGatewayLink');
  if(campo)campo.value=url||'';
  exibir('bioCheckoutGatewayLinkCaixa',!!url);
 }
 for(const b of dialog.querySelectorAll('[data-bio-checkout-fechar]'))b.addEventListener('click',fechar);
 dialog.addEventListener('click',e=>{if(e.target===dialog)fechar();});
 dialog.addEventListener('close',parar);
 const aviso=texto=>{by('bioCheckoutAviso').textContent=texto;};
 function pago(j){
  if(j.status!=='paid'||pagos.has(j.pedido))return;
  pagos.add(j.pedido);if(atual)atual.pago=true;aviso('Pagamento confirmado. Seu acesso está sendo liberado.');
  if(atual?.pix||el('bioCheckoutPix')&&!el('bioCheckoutPix').hidden){
   statusPix('pago','Pagamento confirmado. Seu acesso está sendo liberado.');
   exibir('bioCheckoutPixVerificar',false);
   const n=el('bioCheckoutPixTempo');if(n){n.textContent='Pagamento confirmado.';n.dataset.estado='pago';}
   pararTempo();
  }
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
   catch(e){if(token===seq)aviso(amigavel(e.message)+' O pedido não será duplicado.');}
   if(Date.now()-inicio<15*60*1000)timer=agendar(consultar,5000);
   else aviso('A confirmação ainda não chegou. Consulte o pedido antes de pagar novamente.');
  };
  timer=agendar(consultar,5000);
 }
 function mostrarPix(j,token){
  if(!j.codigo)throw Error('O gateway não devolveu o código Pix.');
  const caixa=by('bioCheckoutPix'),qr=by('bioCheckoutPixQR');caixa.hidden=false;by('bioCheckoutPixCodigo').value=j.codigo;qr.replaceChildren();
  desenharQrPix(qr,j.codigo,{doc});
  if(atual){atual.pedido=j.pedido;atual.acesso=j.acesso;atual.pix=true;}
  marcarModo('pix','Pix na tela');
  exibir('bioCheckoutGatewayBloco',false);
  exibir('bioCheckoutPixVerificar',!!(j.pedido&&j.acesso));
  statusPix(j.status==='paid'?'pago':'aguardando',j.status==='paid'?'Pagamento confirmado. Seu acesso está sendo liberado.':'Aguardando pagamento');
  iniciarTempo(expiraEmPix(j));
  by('bioCheckoutContinuar').hidden=true;
  if(j.liveView)colocarPixel(dialog,j.liveView);
  aviso(j.status==='paid'?'Pagamento confirmado. Seu acesso está sendo liberado.':'Pix pronto. Confira o recebedor e o valor no seu banco. Aguardando confirmação…');
  acompanhar(j,token);
 }
 function mostrarGateway(modo,gateway,url){
  marcarModo('gateway','Checkout do gateway');
  exibir('bioCheckoutPix',false);
  pararTempo();
  exibir('bioCheckoutGatewayBloco',true);
  exibir('bioCheckoutGatewayFallback',false);
  exibir('bioCheckoutGatewayLinkCaixa',false);
  texto('bioCheckoutGatewayPlano',atual?.plano?.titulo||'—');
  texto('bioCheckoutGatewayValor',by('bioCheckoutValor')?.textContent||'—');
  texto('bioCheckoutGatewayDestino',gateway||'—');
  if(url){const campo=el('bioCheckoutGatewayLink');if(campo)campo.value=url;}
  by('bioCheckoutContinuar').textContent='Ir para o pagamento seguro →';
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
  const destino=pix?'Pix':revolut?'Revolut':new URL(link).hostname;
  const campoDestino=by('bioCheckoutGateway');if(campoDestino)campoDestino.textContent=destino;
  by('bioCheckoutMetodo').textContent=pix?'Pix':'Checkout do gateway';
  by('bioCheckoutBandeiras').hidden=true;
  by('bioCheckoutInstrucao').textContent=pix?'Nada para preencher: clique em Gerar Pix, pague no app do seu banco e o acesso é liberado na hora.':'Você vai para o ambiente seguro do gateway para concluir o pagamento.';
  by('bioCheckoutPix').hidden=true;by('bioCheckoutPixCodigo').value='';by('bioCheckoutPixQR').replaceChildren();
  exibir('bioCheckoutGatewayBloco',false);exibir('bioCheckoutGatewayFallback',false);
  statusPix('aguardando','Aguardando pagamento');exibir('bioCheckoutPixVerificar',false);exibir('bioCheckoutPixTempo',false);pararTempo();
  by('bioCheckoutContinuar').hidden=false;by('bioCheckoutContinuar').textContent=pix?'Gerar Pix':'Ir para o pagamento seguro →';
  by('bioCheckoutContinuar').href=revolut?'#':link||'#';
  if(pix)marcarModo('pix','Pix na tela');else mostrarGateway(revolut?'revolut':'link',destino,link);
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
    if(!url)throw Error('O gateway devolveu um destino inválido. Nada foi cobrado.');
    if(j.metodo==='revolut'&&j.pedido&&j.acesso)guardar(chavePendente,JSON.stringify({pedido:j.pedido,acesso:j.acesso,em:Date.now()}));
    let host='';try{host=new URL(url).hostname;}catch{}
    mostrarGateway(j.metodo,j.metodo==='revolut'?'Revolut':host,url);
    aviso('Você vai abrir o checkout seguro do gateway.');
    fechar();navegar(url);return;
   }
   if(j.metodo==='pix'){mostrarPix(j,token);return;}
   throw Error('Este plano não oferece cobrança automática. Escolha outro método de pagamento.');
  }catch(err){
   if(token===seq){
    aviso(amigavel(err.message));
    // Link recusado: o comprador continua com um caminho visível para pagar.
    if(atual&&!pix){marcarModo('gateway','Checkout do gateway');fallbackGateway(err.message,'');}
   }
  }
  finally{if(token===seq)ocupado=false;}
 });
 by('bioCheckoutPixCopiar').addEventListener('click',async()=>{
  const campo=by('bioCheckoutPixCodigo');if(!campo.value)return;
  const copiou=await copiarTexto(campo.value,{win});
  if(copiou){texto('bioCheckoutPixCopiarRotulo','Código copiado');aviso('Código Pix copiado. Cole no aplicativo do seu banco.');if(campo.select)campo.select();}
  else{if(campo.focus)campo.focus();if(campo.select)campo.select();aviso('Selecione e copie o código Pix.');}
 });
 const verificar=el('bioCheckoutPixVerificar');
 if(verificar&&verificar.addEventListener)verificar.addEventListener('click',async()=>{
  if(!atual||!atual.pedido||!atual.acesso||ocupado)return;
  ocupado=true;statusPix('consultando','Consultando o gateway…');
  try{
   const j=await post('pagamento-status',{pedido:atual.pedido,acesso:atual.acesso});
   if(j.status==='paid')pago(j);
   else statusPix('aguardando','Ainda aguardando. A confirmação pode levar alguns instantes.');
  }catch(e){statusPix('aguardando',e.message||'Não foi possível consultar agora.');}
  finally{ocupado=false;}
 });
 const copiarLink=el('bioCheckoutGatewayCopiar');
 if(copiarLink&&copiarLink.addEventListener)copiarLink.addEventListener('click',async()=>{
  const campo=el('bioCheckoutGatewayLink');if(!campo||!campo.value)return;
  const copiou=await copiarTexto(campo.value,{win});
  if(copiou)aviso('Link seguro copiado.');
  else{if(campo.focus)campo.focus();if(campo.select)campo.select();aviso('Selecione e copie o link seguro.');}
 });
 retomarRevolut();
}

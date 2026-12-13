import {vHub,registros,selecionada,compararPix} from './integrations-hub.mjs?v=3';
import {carregarOrion,instalarOrion} from './orion-view.mjs?v=2';
const owner=S=>S.loginUsuario?.id||'local';
const init=S=>S.pagamentos||(S.pagamentos={owner:owner(S),filtros:{ambiente:'producao',dias:1,status:'todos',busca:'',pagina:1},live:true,seq:0,provedor:null,conexao:null,aba:'config',categoria:'todas',pesquisa:''});
export async function carregarPagamentos(S,api,render){
 if(S.pagamentos&&S.pagamentos.owner!==owner(S))S.pagamentos=null;
 const p=init(S),seq=++p.seq,selection=p.conexao,provider=p.provedor;p.carregando=true;p.erro=null;
 try{
  const cfg=await api('pagamentos');
  if(S.pagamentos!==p||p.seq!==seq||p.owner!==owner(S))return;
  p.integracoes=cfg.integracoes;await carregarOrion(p,api,{dados:provider==='orion'&&p.aba==='painel'});
  if(selection&&provider!=='zernio'){
   const r=selecionada(p);
   if(r){const q=new URLSearchParams({...p.filtros,integracao:r.id,provedor:provider});
    const [painel,pedidos]=await Promise.all([api('pagamentos/entregas?'+q),['revolut','stripe'].includes(provider)?api('pagamentos/'+provider+'/pedidos?id='+encodeURIComponent(r.id)):Promise.resolve(null)]);
    if(S.pagamentos===p&&p.seq===seq){p.painel=painel;p.pedidos=pedidos?.pedidos||[];}
   }else{p.conexao=null;p.painel=null;p.pedidos=[];}
  }
 }catch(e){if(S.pagamentos===p&&p.seq===seq)p.erro=e.message;}
 finally{if(S.pagamentos===p&&p.seq===seq){p.carregando=false;if(S.aba==='integracoes')render();}}
}
export function vPainelPagamentos(S,esc){if(S.pagamentos&&S.pagamentos.owner!==owner(S))S.pagamentos=null;return vHub(S,init(S),esc)+'<div data-vendas-push-config></div>';}
export function instalarPainelPagamentos(S,api,render,aviso){
 const refresh=()=>carregarPagamentos(S,api,render),get=id=>document.getElementById(id);
 const escolher=(p,id)=>{p.seq++;p.conexao=id||null;const r=selecionada(p);if(r)p.filtros.ambiente=r.ambiente;p.filtros.pagina=1;p.filtros.busca='';p.painel=null;p.pedidos=[];p.checkoutRequest=null;};
 instalarOrion(S,{api,render,aviso,estado:()=>init(S)});
 document.addEventListener('input',e=>{
  // Comparador de taxas: atualiza sÃ³ o resultado, sem redesenhar a tela (o foco fica no campo).
  if(e.target.id==='hubTaxaValor'){const p=init(S);p.taxaValor=e.target.value.slice(0,14);const out=get('hubTaxaResultado');if(out)out.innerHTML=compararPix(p.taxaValor);return;}
  const form=e.target.closest('.pagamentos-form,.integracao-form');if(form)form.dataset.dirty='true';});
 document.addEventListener('change',e=>{if(e.target.id!=='pagConexao')return;const p=init(S);escolher(p,e.target.value);refresh();});
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-pag-action]');if(!b)return;const p=init(S),acao=b.dataset.pagAction;
  try{
   if(acao==='voltar'){p.seq++;p.carregando=false;p.provedor=null;p.conexao=null;p.erro=null;return render();}
   if(acao==='categoria'){p.categoria=b.dataset.categoria;return render();}
   if(acao==='buscar'){p.pesquisa=get('hubBusca').value.trim().slice(0,100);return render();}
   if(acao==='abrir'){p.provedor=b.dataset.provedor;p.aba=p.provedor==='orion'&&p.orion?.status?.conectada?'painel':'config';const rs=registros(S,p,p.provedor);escolher(p,b.dataset.id||rs.find(r=>r.ambiente==='producao')?.id||rs[0]?.id);render();return refresh();}
   if(acao==='aba'){p.aba=b.dataset.aba;render();return;}
   if(acao==='ambiente'){p.filtros.ambiente=b.dataset.ambiente;escolher(p,registros(S,p,p.provedor).find(r=>r.ambiente===p.filtros.ambiente)?.id);render();return refresh();}
   if(acao==='live'){p.live=!p.live;return render();}
   if(acao==='filter'){p.filtros={...p.filtros,dias:Number(get('pagPeriodo').value),status:get('pagStatus').value,busca:get('pagBusca').value,pagina:1};return refresh();}
   if(acao==='next'||acao==='prev'){p.filtros.pagina=Math.max(1,p.filtros.pagina+(acao==='next'?1:-1));return refresh();}
   if(acao==='refresh')return refresh();
   if(acao==='copy'){const field=get('pagWebhook');try{await navigator.clipboard.writeText(field.value);aviso('Endpoint copiado.');}catch{field.select();aviso('Selecione e copie o endpoint exibido.');}return;}
   if(acao==='copy-checkout'){const j=p.pedidos.find(j=>j.pedido===b.dataset.pedido);if(j?.checkoutUrl){await navigator.clipboard.writeText(j.checkoutUrl);aviso('Link de pagamento copiado.');}return;}
   b.disabled=true;const id=p.conexao,provider=p.provedor;
   if(acao==='save'){
    const key=get('pagChave'),pem=get('pagPrivateKey');const conexao=p.integracoes?.find(x=>x.id===p.conexao);if(provider==='nxgate'&&conexao?.chaveIlegivel&&!key.value.trim())throw Error('Cole a chave NxGate de novo para reconectar esta conexÃ£o.');const result=await api('pagamentos/'+provider,{metodo:'PUT',corpo:{ambiente:p.filtros.ambiente,nome:get('pagNome').value,chave:key.value,ativa:get('pagAtiva').checked,...(provider==='revolut'?{privateKey:pem.value,removerAssinatura:get('pagRemoverAssinatura').checked}:{}),...(provider==='savagepay'?{segredo:get('pagSegredo').value}:{}),...(provider==='stripe'?{segredoWebhook:get('pagSegredoWebhook').value}:{})}});
    key.value='';if(pem)pem.value='';const seg=get('pagSegredo');if(seg)seg.value='';const wh=get('pagSegredoWebhook');if(wh)wh.value='';if(S.pagamentos===p&&p.provedor===provider)p.conexao=result.integracao.id;aviso('ConexÃ£o salva. Credenciais protegidas no servidor.');
   }
   if(acao==='test'||acao==='webhook'){const r=await api('pagamentos/'+provider+'/'+(acao==='test'?'testar':'webhook'),{metodo:'POST',corpo:{id}});aviso(r.mensagem);}
   if(acao==='reconcile'){const r=await api('pagamentos/reconciliar',{metodo:'POST',corpo:{ambiente:p.filtros.ambiente,id}});aviso(`${r.consultadas} cobranÃ§a(s) consultada(s), ${r.confirmadas} confirmada(s), ${r.falhas} com falha.`);}
   if(acao==='checkout'){
    const value=get('pagValor').value.trim();if(!/^\d{1,6}([,.]\d{1,2})?$/.test(value))throw Error('Informe um valor como 19,90, sem separador de milhar.');
    const body={id,titulo:get('pagDescricao').value.trim()||'Pagamento',moeda:provider==='stripe'?'BRL':get('pagMoeda').value,centavos:Math.round(Number(value.replace(',','.'))*100),...(provider==='stripe'&&get('pagRetorno')?.value.trim()?{retorno:get('pagRetorno').value.trim()}:{})},fingerprint=JSON.stringify(body);
    const storage='estudio-checkout/'+p.owner+'/'+id;
    if(!p.checkoutRequest){try{const saved=JSON.parse(sessionStorage.getItem(storage));if(saved?.fingerprint===fingerprint&&/^[a-f0-9-]{36}$/i.test(saved.id))p.checkoutRequest=saved;}catch{}}
    if(!p.checkoutRequest||p.checkoutRequest.fingerprint!==fingerprint)p.checkoutRequest={fingerprint,id:crypto.randomUUID()};
    try{sessionStorage.setItem(storage,JSON.stringify(p.checkoutRequest));}catch{}
    const j=await api('pagamentos/'+(provider==='stripe'?'stripe':'revolut')+'/checkout',{metodo:'POST',corpo:{...body,requestId:p.checkoutRequest.id}});
    // Stripe: cada link vale para um pagamento; depois de confirmado o link, o prÃ³ximo clique cria outro. Em erro, o mesmo id Ã© reaproveitado (sem duplicar).
    if(provider==='stripe'&&j.checkoutUrl){p.checkoutRequest=null;try{sessionStorage.removeItem(storage);}catch{}}
    aviso(j.checkoutUrl?'Link criado. Copie ou abra o checkout na lista de cobranÃ§as.':provider==='stripe'?'Pedido reservado. Repita com os mesmos dados para recuperar o link.':'Pedido reservado. Confira no Merchant antes de criar outro.');
   }
   if(acao==='consultar'){await api('pagamentos/'+(provider==='stripe'?'stripe':'revolut')+'/consultar',{metodo:'POST',corpo:{id,pedido:b.dataset.pedido}});aviso(provider==='stripe'?'Status consultado no Stripe.':'Status consultado na Revolut.');}
   if(S.pagamentos===p&&p.owner===owner(S))await refresh();
  }catch(err){if(S.pagamentos===p)aviso(err.message,true);}finally{if(b.isConnected)b.disabled=false;}
 });
 document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;if(e.target.id==='pagBusca'||e.target.id==='hubBusca'){e.preventDefault();document.querySelector(`[data-pag-action=${e.target.id==='hubBusca'?'buscar':'filter'}]`)?.click();}});
 setInterval(()=>{if(S.aba!=='integracoes'||document.hidden)return;const p=init(S);if(!p.live||p.carregando||!p.conexao||p.provedor==='zernio'||p.aba==='config'||document.querySelector('.pagamentos-form[data-dirty]'))return;const active=document.activeElement;if(active?.matches('input,select,textarea')||document.querySelector('dialog[open]'))return;refresh();},15000);
}

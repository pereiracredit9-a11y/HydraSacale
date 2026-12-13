import {pagamentoDoPlano,temGateway} from './bio-plan-payment.mjs';
// Upsell (depois do pagamento confirmado) e downsell (quando a pessoa fecha o Pix sem pagar).
// O valor é calculado no servidor pela configuração publicada; aqui só abrimos o popup e mostramos o Pix.
import {gatewayPix,pedirCliente,colocarPixel} from './bio-cliente-public.mjs';
import {simularPedido,botaoAprovar} from './bio-teste-public.mjs';
const brl=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const PREFIXO={upsell:'bioUpsell',downsell:'bioDownsell'};
export function iniciarOfertasPos(d){
  if(!temGateway(d))return;
  const byId=id=>document.getElementById(id),tipos=['upsell','downsell'].filter(t=>d[t]?.ativa&&byId(PREFIXO[t])&&(d.botoes||[]).some(b=>b.id===d[t].botaoId&&pagamentoDoPlano(d,b).provedor==='nxgate'));
  if(!tipos.length)return;
  const base='/api/bio-publica/'+encodeURIComponent(d.slug)+'/';
  const visitante=()=>{try{let v=sessionStorage.getItem('bio-visita/'+d.slug);if(!v){v=crypto.randomUUID();sessionStorage.setItem('bio-visita/'+d.slug,v);}return v;}catch{return crypto.randomUUID();}};
  const jaMostrou=t=>{try{return sessionStorage.getItem('bio-oferta-pos/'+d.slug+'/'+t)==='1';}catch{return false;}};
  const marcar=t=>{try{sessionStorage.setItem('bio-oferta-pos/'+d.slug+'/'+t,'1');}catch{}};
  const post=async(acao,corpo)=>{const r=await fetch(base+acao,{method:'POST',headers:{'Content-Type':'application/json','x-estudio':'1'},body:JSON.stringify(corpo)}),j=await r.json();if(!r.ok)throw Error(j.erro||'Não foi possível gerar o Pix.');return j;};
  const timers=new Map();let pendente=false;
  function preco(t){const p=d.botoes.find(b=>b.id===d[t].botaoId),desc=Number(d[t].desconto)||0,v=Math.max(100,Math.round(p.centavos*(100-desc)/100));return{p,desc,v};}
  function abrir(t){
    if(d.preview||(!d.teste&&jaMostrou(t)))return;
    // A camada de conversão pode estar com a oferta de saída aberta: não empilha dois popups.
    if(document.querySelector?.("[data-bio-conv-dialog][open]"))return;
    const dlg=byId(PREFIXO[t]);if(!dlg||dlg.open)return;marcar(t);
    const {p,desc,v}=preco(t);byId(PREFIXO[t]+'Preco').textContent=desc>0?'De '+brl(p.centavos)+' por '+brl(v):brl(v);dlg.showModal();
  }
  function parar(t){const x=timers.get(t);if(x)clearTimeout(x);timers.delete(t);}
  for(const t of tipos){
    const pre=PREFIXO[t],dlg=byId(pre),status=byId(pre+'Status'),pag=byId(pre+'Pag');let ativo=null;
    dlg.addEventListener('close',()=>{parar(t);ativo=null;});
    byId(pre+'Gerar').addEventListener('click',async e=>{
      const btn=e.currentTarget;btn.disabled=true;status.textContent='Preparando seu Pix…';
      if(d.teste){const {p,v}=preco(t),j={...simularPedido(d,{plano:p.id}),centavos:v,titulo:p.titulo};byId(pre+'Codigo').value=j.codigo;try{const q=globalThis.qrcode(0,'M');q.addData(j.codigo);q.make();byId(pre+'QR').innerHTML=q.createSvgTag({cellSize:4,margin:16,scalable:true});}catch{}pag.hidden=false;btn.hidden=true;status.textContent='Pix de teste: nada é cobrado. Toque em Aprovar para simular o pagamento.';botaoAprovar(pag,()=>{status.textContent='Pagamento de teste aprovado!';document.dispatchEvent(new CustomEvent('bio-pago',{detail:{origem:'pos'}}));});return;}
      try{
        let cliente;if(gatewayPix(d,preco(t).p)){cliente=await pedirCliente();if(!cliente){btn.disabled=false;status.textContent='';return;}}
        const chave='bio-pedido/'+d.slug+'/'+t;let request;try{request=sessionStorage.getItem(chave);if(!request||!/^[0-9a-f-]{36}$/i.test(request)){request=crypto.randomUUID();sessionStorage.setItem(chave,request);}}catch{request=crypto.randomUUID();}
        const j=await post(t,{requestId:request,visitante:visitante(),...(cliente?{cliente}:{})});
        ativo=j;byId(pre+'Codigo').value=j.codigo||'';
        try{const q=globalThis.qrcode(0,'M');q.addData(j.codigo);q.make();byId(pre+'QR').innerHTML=q.createSvgTag({cellSize:4,margin:16,scalable:true});}catch{}
        if(j.liveView)colocarPixel(dlg,j.liveView);
        pag.hidden=false;btn.hidden=true;
        document.dispatchEvent(new CustomEvent('bio-pix-evento',{detail:{acao:'gerado',plano:preco(t).p.id,origem:'pos'}}));
        const inicio=Date.now();
        const checar=async()=>{
          if(!dlg.open||!ativo)return;
          try{const r=await post('pagamento-status',{pedido:j.pedido,acesso:j.acesso});
            if(r.status==='paid'){status.textContent='Pagamento confirmado! A entrega depende do criador.';document.dispatchEvent(new CustomEvent('bio-pago',{detail:{origem:'pos'}}));return;}
            status.textContent='Pix pronto. Confira o recebedor e o valor no seu banco. Aguardando confirmação…';}
          catch(err){status.textContent=err.message;}
          if(Date.now()-inicio<15*60*1000)timers.set(t,setTimeout(checar,5000));
        };
        status.textContent='Pix pronto. Aguardando confirmação…';timers.set(t,setTimeout(checar,5000));
      }catch(err){status.textContent=err.message;btn.disabled=false;}
    });
    byId(pre+'Copiar')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(byId(pre+'Codigo').value);status.textContent='Código copiado.';}catch{byId(pre+'Codigo').select();}});
  }
  // upsell: depois de um pagamento confirmado na página (a oferta extra não dispara outra oferta)
  if(tipos.includes('upsell'))document.addEventListener('bio-pago',e=>{pendente=false;if(e.detail?.origem==='pos'||e.detail?.oferta)return;setTimeout(()=>{const ob=byId('bioObrigado');if(ob){ob.addEventListener('close',()=>setTimeout(()=>abrir('upsell'),400),{once:true});if(!ob.open)setTimeout(()=>{if(!ob.open&&!jaMostrou('upsell'))abrir('upsell');},2500);}else abrir('upsell');},1800);});
  // downsell: Pix gerado e fechado sem pagar
  if(tipos.includes('downsell')){
    document.addEventListener('bio-pix-evento',e=>{if(e.detail?.acao==='gerado'&&e.detail?.origem!=='pos')pendente=true;});
    document.addEventListener('bio-pago',()=>{pendente=false;});
    byId('bioPixDialog')?.addEventListener('close',()=>{if(pendente)setTimeout(()=>abrir('downsell'),400);});
  }
}

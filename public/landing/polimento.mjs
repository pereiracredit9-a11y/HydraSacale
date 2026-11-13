const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const progress=document.createElement('div');
progress.className='studio-scroll-progress';progress.setAttribute('aria-hidden','true');document.body.append(progress);
let scheduled=false;
function updateProgress(){
  const total=document.documentElement.scrollHeight-innerHeight;
  progress.style.transform=`scaleX(${total>0?Math.min(1,Math.max(0,scrollY/total)):0})`;
  scheduled=false;
}
addEventListener('scroll',()=>{if(!scheduled){scheduled=true;requestAnimationFrame(updateProgress);}},{passive:true});
addEventListener('resize',updateProgress);updateProgress();

if(!reducedMotion.matches && 'IntersectionObserver' in window){
  const items=[...document.querySelectorAll('.studio-section-head > *, .principles article, .filter-grid article, .solution-card, .protection-heading > *, .protection-grid article, .renewal-layout > div:first-child > *, .renewal-timeline article, .telegram-feature-copy, .telegram-console, .studio-finale, .page-feature-grid article, .studio-related a')];
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){entry.target.dataset.reveal='visible';observer.unobserve(entry.target);}
  },{threshold:0.07,rootMargin:'0px 0px -25px 0px'});
  items.forEach((item,index)=>{item.dataset.reveal='pending';item.style.setProperty('--reveal-delay',(index%3)*65+'ms');observer.observe(item);});
  reducedMotion.addEventListener('change',event=>{if(event.matches){observer.disconnect();items.forEach(item=>item.dataset.reveal='visible');}});
}

const accordionAnimations=new WeakMap();
document.querySelectorAll('.faq-list details, .information-list details').forEach(details=>{
  const summary=details.querySelector('summary');
  let panel=details.querySelector(':scope > .details-content');
  if(!panel){panel=document.createElement('div');panel.className='details-content';for(const child of [...details.childNodes])if(child!==summary)panel.append(child);details.append(panel);}
  summary.addEventListener('click',event=>{
    if(reducedMotion.matches||typeof panel.animate!=='function')return;
    event.preventDefault();
    const opening=!details.open||details.dataset.accordionState==='closing';
    const current=details.open?panel.getBoundingClientRect().height:0;
    accordionAnimations.get(details)?.cancel();
    details.open=true;details.dataset.accordionState=opening?'opening':'closing';
    const animation=panel.animate([{height:current+'px',opacity:opening?0.3:1},{height:(opening?panel.scrollHeight:0)+'px',opacity:opening?1:0}],{duration:opening?320:240,easing:'cubic-bezier(.2,.7,.2,1)',fill:'both'});
    accordionAnimations.set(details,animation);
    animation.finished.then(()=>{
      if(accordionAnimations.get(details)!==animation)return;
      if(!opening)details.open=false;
      delete details.dataset.accordionState;animation.cancel();accordionAnimations.delete(details);
    }).catch(()=>{});
  });
});

const telegramStages={
  lead:{message:'Que bom ter você aqui. Seu contato entrou no fluxo e já pode conhecer os conteúdos e as opções de acesso.',action:'Ver planos e benefícios ↗',status:'Lead ativado no fluxo',metric:'01 / ENTRADA'},
  payment:{message:'Seu plano está escolhido. A cobrança é apresentada com valor e prazo para você concluir o pagamento.',action:'Continuar para pagamento ↗',status:'Aguardando confirmação',metric:'02 / COBRANÇA'},
  access:{message:'Pagamento confirmado no exemplo. O fluxo libera o acesso contratado e envia as orientações para entrar.',action:'Abrir meu acesso ↗',status:'Entrega autorizada',metric:'03 / ENTREGA'},
  renewal:{message:'Seu acesso está perto de vencer. Veja as condições de renovação e continue de onde parou.',action:'Consultar renovação ↗',status:'Lembrete de renovação',metric:'04 / RECORRÊNCIA'},
};
document.querySelectorAll('[data-telegram-demo]').forEach(demo=>{
  demo.querySelectorAll('[data-telegram-step]').forEach(button=>button.addEventListener('click',()=>{
    const stage=telegramStages[button.dataset.telegramStep];
    demo.querySelectorAll('[data-telegram-step]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    for(const [selector,value] of [['message',stage.message],['action',stage.action],['status',stage.status],['metric',stage.metric]])demo.querySelector('[data-telegram-'+selector+']').textContent=value;
    if(!reducedMotion.matches)demo.querySelector('.bot-bubble').animate([{opacity:.2,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:320,easing:'ease-out'});
  }));
});

document.querySelectorAll('[data-operation]').forEach(button=>button.addEventListener('click',()=>{
  const preview=document.querySelector('[data-operation-preview]');
  if(preview&&!reducedMotion.matches)preview.animate([{opacity:.5,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:350,easing:'ease-out'});
}));

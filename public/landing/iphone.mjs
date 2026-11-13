const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const finePointer=matchMedia('(hover: hover) and (pointer: fine)');
document.querySelectorAll('[data-iphone]').forEach(scene=>{
  const screen=scene.querySelector('[data-phone-screen]');
  const island=scene.querySelector('[data-phone-island]');
  const standby=scene.querySelector('.iphone-standby');
  const sheetHost=scene.querySelector('.device-screen');
  const themeTargets=screen.querySelectorAll('.operation-preview,.operation-poster,.profile-live-preview');
  function updateTheme(){sheetHost.classList.toggle('iphone-screen-white',[...themeTargets].some(el=>el.classList.contains('white-preview')));}
  updateTheme();
  const observer=new MutationObserver(updateTheme);themeTargets.forEach(target=>observer.observe(target,{attributes:true,attributeFilter:['class']}));
  let pointerFrame;
  scene.addEventListener('pointermove',event=>{
    if(!finePointer.matches||reduced.matches||event.pointerType==='touch')return;
    cancelAnimationFrame(pointerFrame);
    pointerFrame=requestAnimationFrame(()=>{
      const bounds=scene.getBoundingClientRect();
      scene.style.setProperty('--phone-rx',((.5-(event.clientY-bounds.top)/bounds.height)*5).toFixed(2)+'deg');
      scene.style.setProperty('--phone-ry',(((event.clientX-bounds.left)/bounds.width-.5)*7).toFixed(2)+'deg');
    });
  });
  scene.addEventListener('pointerleave',()=>{cancelAnimationFrame(pointerFrame);scene.style.setProperty('--phone-rx','0deg');scene.style.setProperty('--phone-ry','0deg');});
  island.addEventListener('click',()=>{island.setAttribute('aria-expanded',String(island.getAttribute('aria-expanded')!=='true'));});
  scene.querySelector('[data-phone-power]').addEventListener('click',()=>{standby.hidden=!standby.hidden;screen.inert=!standby.hidden;island.setAttribute('aria-expanded','false');if(!standby.hidden)standby.querySelector('button').focus({preventScroll:true});});
  scene.querySelector('[data-phone-wake]').addEventListener('click',()=>{standby.hidden=true;screen.inert=false;scene.querySelector('[data-phone-power]').focus({preventScroll:true});});
  scene.querySelector('[data-phone-home]').addEventListener('click',()=>{screen.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});island.setAttribute('aria-expanded','false');sheetHost.querySelector('.iphone-link-sheet')?.remove();});
  scene.addEventListener('keydown',event=>{if(event.key==='Escape'){island.setAttribute('aria-expanded','false');standby.hidden=true;screen.inert=false;sheetHost.querySelector('.iphone-link-sheet')?.remove();}});
  function showDestination(target){
    sheetHost.querySelector('.iphone-link-sheet')?.remove();
    const sheet=document.createElement('div');sheet.className='iphone-link-sheet';sheet.setAttribute('role','dialog');sheet.setAttribute('aria-label','Prévia de destino');
    const label=document.createElement('small');label.textContent='DEMONSTRAÇÃO INTERATIVA';
    const title=document.createElement('h3');title.textContent=target.textContent.replace(/[↗↖]/g,'').trim();
    const text=document.createElement('p');text.textContent='Este botão pode levar ao perfil, conteúdo ou oferta que você configurar na sua página.';
    const back=document.createElement('button');back.type='button';back.textContent='Voltar à prévia';back.addEventListener('click',()=>{sheet.remove();target.focus({preventScroll:true});});
    sheet.append(label,title,text,back);sheetHost.append(sheet);back.focus({preventScroll:true});
    if(!reduced.matches)sheet.animate([{opacity:0,transform:'translateY(45px)'},{opacity:1,transform:'translateY(0)'}],{duration:300,easing:'ease-out'});
  }
  screen.querySelectorAll('.bio-mini>span:not(.bio-demo-avatar),.profile-offers>span,.story-sticker').forEach(target=>{
    target.setAttribute('role','button');target.tabIndex=0;
    target.addEventListener('click',()=>showDestination(target));
    target.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();showDestination(target);}});
  });
  const telegram=screen.querySelector('[data-telegram-demo]');
  if(telegram){
    const form=document.createElement('form');form.className='iphone-chat-composer';
    const input=document.createElement('input');input.type='text';input.maxLength=180;input.placeholder='Experimente uma mensagem';input.setAttribute('aria-label','Mensagem na demonstração');
    const send=document.createElement('button');send.type='submit';send.textContent='↑';send.setAttribute('aria-label','Enviar mensagem na demonstração');form.append(input,send);
    telegram.querySelector('.telegram-demo-caption').before(form);
    form.addEventListener('submit',event=>{
      event.preventDefault();const text=input.value.trim();if(!text)return;
      const bubble=document.createElement('div');bubble.className='iphone-user-bubble';bubble.textContent=text;
      const conversation=telegram.querySelector('.telegram-conversation');conversation.querySelectorAll('.iphone-user-bubble').forEach(b=>b.remove());conversation.append(bubble);input.value='';
      if(!reduced.matches)bubble.animate([{opacity:0,transform:'translateY(15px)'},{opacity:1,transform:'translateY(0)'}],{duration:260,easing:'ease-out'});
      bubble.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'nearest'});
    });
  }
});

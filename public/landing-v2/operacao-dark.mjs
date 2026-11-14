const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const root=document.documentElement,theme=$('.od-theme'),menu=$('#od-menu'),toggle=$('.od-menu-toggle');
function updateTheme(){const dark=root.dataset.theme==='dark';theme.setAttribute('aria-pressed',String(dark));theme.setAttribute('aria-label',dark?'Ativar tema claro':'Ativar tema escuro');$('meta[name="theme-color"]').content=dark?'#090f1d':'#ffffff';}
updateTheme();theme.addEventListener('click',()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('seuestudio-landing-theme',root.dataset.theme);}catch{}updateTheme();});
function closeMenu(){menu.classList.remove('od-menu-open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Abrir menu');toggle.textContent='☰';}
toggle.addEventListener('click',()=>{const open=!menu.classList.contains('od-menu-open');menu.classList.toggle('od-menu-open',open);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');toggle.textContent=open?'×':'☰';});
menu.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});document.addEventListener('click',e=>{if(!e.target.closest('.od-nav'))closeMenu();});matchMedia('(min-width:851px)').addEventListener('change',closeMenu);
const motion=matchMedia('(prefers-reduced-motion:reduce)');
root.classList.add('od-js');
if(!motion.matches){
 const observer=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{if(isIntersecting){target.classList.remove('od-pending');target.classList.add('od-entered');observer.unobserve(target);}}),{threshold:.08});
 $$('[data-enter]').forEach((el,i)=>{if(el.getBoundingClientRect().top>innerHeight){el.classList.add('od-pending');el.style.setProperty('--delay',`${i%3*60}ms`);observer.observe(el);}});
}
const animated=$$('.od-shield-demo,.od-steps');
function scrollState(){const max=root.scrollHeight-innerHeight;root.style.setProperty('--scroll',max>0?String(scrollY/max):'0');animated.forEach(el=>{const r=el.getBoundingClientRect();el.classList.toggle('od-in-view',!motion.matches&&r.top<innerHeight&&r.bottom>0);});}
let pending=false;addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;scrollState();});}},{passive:true});addEventListener('resize',scrollState);scrollState();
const profile=$('.od-privacii-preview'),pause=$('.od-privacii-pause');
pause?.addEventListener('click',()=>{const paused=profile.classList.toggle('od-preview-paused');pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?'Retomar prévia':'Pausar prévia';});
const offer=$('.od-offer-preview');
$('.od-offer-preview-button')?.addEventListener('click',()=>{if(offer&&!offer.open)offer.showModal();});
$$('.od-offer-close,.od-offer-close-text').forEach(b=>b.addEventListener('click',()=>offer?.close()));

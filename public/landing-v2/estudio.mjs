// Interações da demonstração. Não usa contas e não publica conteúdo.
const $$=s=>[...document.querySelectorAll(s)],$=s=>document.querySelector(s);
const qtds=[6,12,18,24],redes=['Instagram','TikTok','YouTube'];let qtd=12,rede=0;
function quantidade(n){qtd=n;$$('[data-hero-count]').forEach(e=>e.textContent=n+' posts');$('#se-posts-range').value=n;$('#se-posts-value').value=n;$$('[data-plan-total]').forEach(e=>e.value=n);$$('[data-plan-day]').forEach((e,i)=>e.textContent=Math.floor(n/7)+(i<n%7?1:0));}
function escolherRede(i){rede=i;$$('[data-hero-network],[data-plan-network]').forEach(e=>e.textContent=redes[i]);$$('[data-planner-network]').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));}
$('[data-cycle-posts]')?.addEventListener('click',()=>quantidade(qtds[(qtds.indexOf(qtd)+1)%qtds.length]));
$('[data-cycle-network]')?.addEventListener('click',()=>escolherRede((rede+1)%3));
$('#se-posts-range')?.addEventListener('input',e=>quantidade(Number(e.target.value)));
$$('[data-planner-network]').forEach((b,i)=>b.addEventListener('click',()=>escolherRede(i)));
quantidade(12);escolherRede(0);
const menu=$('#se-mobile-menu'),toggle=$('.se-menu-toggle');
function fecharMenu(){menu.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Abrir menu');toggle.textContent='☰';}
toggle?.addEventListener('click',()=>{const aberto=menu.hidden;menu.hidden=!aberto;toggle.setAttribute('aria-expanded',String(aberto));toggle.setAttribute('aria-label',aberto?'Fechar menu':'Abrir menu');toggle.textContent=aberto?'×':'☰';});
menu?.addEventListener('click',e=>{if(e.target.closest('a'))fecharMenu();});
const triggers=$$('.nav__trigger');function fecharDropdowns(){triggers.forEach(b=>{b.setAttribute('aria-expanded','false');document.getElementById(b.getAttribute('aria-controls')).hidden=true;});}
triggers.forEach(b=>b.addEventListener('click',()=>{const aberto=b.getAttribute('aria-expanded')==='true';fecharDropdowns();b.setAttribute('aria-expanded',String(!aberto));document.getElementById(b.getAttribute('aria-controls')).hidden=aberto;}));
document.addEventListener('click',e=>{if(!e.target.closest('.nav')){fecharMenu();fecharDropdowns();}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){fecharMenu();fecharDropdowns();}});
matchMedia('(min-width:1024px)').addEventListener('change',fecharMenu);
const observer=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('se-visible');observer.unobserve(e.target);}}),{threshold:.12});
$$('[data-reveal]').forEach(e=>observer.observe(e));

const themeToggle=$('.se-theme-toggle');
function aplicarTema(tema){
  document.documentElement.dataset.theme=tema;
  const escuro=tema==='dark';
  themeToggle?.setAttribute('aria-pressed',String(escuro));
  themeToggle?.setAttribute('aria-label',escuro?'Ativar tema claro':'Ativar tema escuro');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',escuro?'#090f1d':'#f3f6ff');
}
aplicarTema(document.documentElement.dataset.theme||'light');
themeToggle?.addEventListener('click',()=>{
  const tema=document.documentElement.dataset.theme==='dark'?'light':'dark';
  aplicarTema(tema);try{localStorage.setItem('seuestudio-landing-theme',tema);}catch{}
});
const motion=matchMedia('(prefers-reduced-motion: reduce)');
if(!motion.matches){
  const reveal=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
    if(isIntersecting){target.classList.add('se-entered');reveal.unobserve(target);}
  }),{threshold:.08});
  $$('main h2,section h2,.pix .card,.se-use-case,.split__media,.se-performance,.se-planner,.se-accounts-visual,.se-muse-frame,.faq details').forEach((el,i)=>{
    if(el.getBoundingClientRect().top>innerHeight){el.classList.add('se-reveal-ready');el.style.setProperty('--se-stagger',`${i%3*70}ms`);reveal.observe(el);}
  });
  if(matchMedia('(hover:hover) and (pointer:fine)').matches){
    $$('.se-use-case').forEach(card=>{
      card.addEventListener('pointermove',e=>{const r=card.getBoundingClientRect();card.style.setProperty('--se-tilt-x',`${(0.5-(e.clientY-r.top)/r.height)*5}deg`);card.style.setProperty('--se-tilt-y',`${((e.clientX-r.left)/r.width-0.5)*5}deg`);});
      card.addEventListener('pointerleave',()=>{card.style.removeProperty('--se-tilt-x');card.style.removeProperty('--se-tilt-y');});
    });
  }
}
let scrollPending=false;
function atualizarScroll(){
  scrollPending=false;
  const range=document.documentElement.scrollHeight-innerHeight;
  document.documentElement.style.setProperty('--se-scroll',range>0?String(scrollY/range):'0');
  if(!motion.matches){
    const section=$('.pix'),shot=$('.hero__shot');
    if(section){const y=section.getBoundingClientRect().top;section.style.setProperty('--se-parallax',`${Math.max(-24,Math.min(24,(innerHeight/2-y)*.035))}px`);}
    if(shot)shot.style.setProperty('--se-shot-angle',`${Math.max(0,2-scrollY/200)}deg`);
    const muse=$('.se-muse-frame');
    if(muse){const y=muse.getBoundingClientRect().top;muse.style.setProperty('--se-art-parallax',`${Math.max(-12,Math.min(12,(innerHeight/2-y)*.02))}px`);}
  }
}
addEventListener('scroll',()=>{if(!scrollPending){scrollPending=true;requestAnimationFrame(atualizarScroll);}},{passive:true});
addEventListener('resize',atualizarScroll);atualizarScroll();

// A conversa é uma demonstração local; anima apenas quando está visível.
const chatStage=$('.se-ai-stage');
if(chatStage){
  chatStage.setAttribute('role','img');
  chatStage.setAttribute('aria-label','Demonstração animada: uma ideia se transforma em um roteiro de três conteúdos, acompanhada das ferramentas criativas.');
  const question=chatStage.querySelector('.se-chat-question');
  const answer=chatStage.querySelector('.se-chat-answer>p');
  const rows=[...chatStage.querySelectorAll('.se-chat-outline>span')];
  const typing=document.createElement('div');typing.className='se-chat-typing';typing.setAttribute('aria-hidden','true');typing.innerHTML='<i></i><i></i><i></i>';
  question.after(typing);
  const originalQuestion=question.innerText.replace(/\s+/g,' ').trim();
  const originalAnswer=answer.innerText.replace(/\s+/g,' ').trim();
  let inView=false,run=0;
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const alive=id=>id===run&&inView&&!document.hidden&&!motion.matches;
  async function type(el,text,id,speed){
    el.textContent='';
    for(const char of text){if(!alive(id))return false;el.textContent+=char;await pause(speed);}
    return alive(id);
  }
  async function animate(id){
    while(alive(id)){
      chatStage.dataset.chatPhase='question';rows.forEach(r=>r.classList.remove('se-chat-row-in'));
      answer.textContent='';
      if(!await type(question,originalQuestion,id,26))return;
      chatStage.dataset.chatPhase='typing';await pause(1100);if(!alive(id))return;
      chatStage.dataset.chatPhase='answer';
      if(!await type(answer,originalAnswer,id,20))return;
      for(const row of rows){if(!alive(id))return;row.classList.add('se-chat-row-in');await pause(420);}
      if(!alive(id))return;chatStage.dataset.chatPhase='done';await pause(6500);
      if(!alive(id))return;chatStage.dataset.chatPhase='reset';await pause(550);
    }
  }
  function syncChat(){
    const id=++run;
    if(inView&&!document.hidden&&!motion.matches){chatStage.classList.add('se-chat-animated');animate(id);}
    else {
      chatStage.classList.remove('se-chat-animated');delete chatStage.dataset.chatPhase;
      question.textContent=originalQuestion;answer.textContent=originalAnswer;rows.forEach(r=>r.classList.remove('se-chat-row-in'));
    }
  }
  function verificarChatVisivel(){
    const r=chatStage.getBoundingClientRect();
    const visible=r.top<innerHeight*.8&&r.bottom>innerHeight*.2;
    if(visible!==inView){inView=visible;syncChat();}
  }
  addEventListener('scroll',verificarChatVisivel,{passive:true});addEventListener('resize',verificarChatVisivel);verificarChatVisivel();
  document.addEventListener('visibilitychange',syncChat);motion.addEventListener('change',syncChat);
}

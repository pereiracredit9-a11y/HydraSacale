const operations = {
  white: { kicker:'CONTEÚDO QUE CONSTRÓI PRESENÇA', title:'Mais consistência. Mais espaço para crescer.', description:'Para criadores, marcas e equipes que querem tirar as ideias do papel, organizar publicações e acompanhar o que conecta com o público.', list:['Pauta, biblioteca e calendário na mesma rotina','Conteúdo preparado por conta e por rede','Conversas e resultados para orientar o próximo post'], heading:'Seu próximo conteúdo começa com uma ideia.', task:'Preparar a semana',taskDescription:'Pauta → biblioteca → publicação' },
  dark: { kicker:'SEU UNIVERSO, MAIS PERTO DO PÚBLICO', title:'Sua identidade. Sua operação no controle.', description:'Para quem cuida de perfis e ofertas exclusivas. Reúna sua Hydra Priv, os Stories com link e o acompanhamento de clientes em uma rotina com mais contexto.', list:['Páginas e ofertas com a identidade de cada perfil','Stories com chamada e destino personalizados','Visitas, contatos e cliques para acompanhar o interesse'], heading:'Seu perfil. Seu público. Seu próximo capítulo.', task:'Preparar minha página',taskDescription:'Perfil → ofertas → relacionamento' },
};
document.querySelectorAll('[data-operation]').forEach(button => button.addEventListener('click', () => {
  const mode = button.dataset.operation;
  const content = operations[mode];
  document.querySelectorAll('[data-operation]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  for (const [selector,key] of [['kicker','kicker'],['title','title'],['description','description']]) document.querySelector('[data-operation-'+selector+']').textContent=content[key];
  const list = document.querySelector('[data-operation-list]');
  list.replaceChildren(...content.list.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
  const link=document.querySelector('[data-operation-link]');
  link.href='/operacao-'+mode+'.html';link.firstChild.textContent='Conhecer a operação '+(mode==='white'?'White':'Dark')+' ';
  const preview=document.querySelector('[data-operation-preview]');
  preview.classList.toggle('white-preview',mode==='white');preview.classList.toggle('dark-preview',mode==='dark');
  document.querySelector('[data-preview-mode]').textContent=mode.toUpperCase();
  document.querySelector('[data-preview-heading]').textContent=content.heading;
  document.querySelector('[data-preview-task]').textContent=content.task;
  document.querySelector('[data-preview-task-description]').textContent=content.taskDescription;
}));

const story=document.querySelector('[data-story-demo]');
if(story){
  story.querySelector('[data-prepare-story]').addEventListener('click',()=>{
    const text=story.querySelector('[data-story-label]').value.trim()||'Conhecer meu perfil';
    const sticker=story.querySelector('[data-demo-sticker]');
    sticker.textContent='↗ '+text;sticker.classList.remove('sticker-applied');
    void sticker.offsetWidth;sticker.classList.add('sticker-applied');
    story.querySelector('[data-story-status]').textContent='Chamada aplicada. Sua prévia está pronta para revisar.';
  });
}

const wizard=document.querySelector('.profile-wizard');
if(wizard){
  const preview=document.querySelector('[data-profile-preview]');
  const status=wizard.querySelector('[data-profile-status]');
  let mode='white';
  function step(number){
    wizard.querySelectorAll('[data-wizard-panel]').forEach(p=>p.hidden=Number(p.dataset.wizardPanel)!==number);
    wizard.querySelectorAll('[data-wizard-step]').forEach(p=>{if(Number(p.dataset.wizardStep)===Math.min(number,3))p.setAttribute('aria-current','step');else p.removeAttribute('aria-current');});
  }
  wizard.querySelectorAll('[data-profile-mode]').forEach(button=>button.addEventListener('click',()=>{
    mode=button.dataset.profileMode;
    preview.classList.toggle('white-preview',mode==='white');preview.classList.toggle('dark-preview',mode==='dark');
    preview.querySelector('[data-profile-description]').textContent=mode==='white'?'Seu conteúdo. Sua identidade. Seu espaço.':'Seu universo exclusivo, mais perto do seu público.';
    status.textContent='1 de 3 cliques. Modelo '+(mode==='white'?'White':'Dark')+' escolhido.';
    step(2);
  }));
  wizard.querySelector('[data-profile-personalize]').addEventListener('click',()=>{
    const name=wizard.querySelector('[data-profile-name]').value.trim()||'Meu universo criativo';
    preview.querySelector('[data-profile-title]').textContent=name;
    preview.querySelector('[data-profile-avatar]').textContent=name[0].toUpperCase();
    preview.style.setProperty('--profile-color',wizard.querySelector('[data-profile-color]').value);
    status.textContent='2 de 3 cliques. Sua identidade aplicada.';step(3);
  });
  wizard.querySelector('[data-profile-clone]').addEventListener('click',()=>{
    preview.classList.add('profile-complete');
    preview.querySelector('[data-profile-caption]').textContent='Sua prévia personalizada · Modelo '+(mode==='white'?'White':'Dark');
    status.textContent='3 de 3 cliques. Prévia criada com suas escolhas.';step(4);
  });
  wizard.querySelector('[data-profile-reset]').addEventListener('click',()=>{
    preview.classList.remove('profile-complete');preview.classList.add('white-preview');preview.classList.remove('dark-preview');
    preview.style.removeProperty('--profile-color');
    preview.querySelector('[data-profile-title]').textContent='Meu universo criativo';
    preview.querySelector('[data-profile-avatar]').textContent='M';
    preview.querySelector('[data-profile-description]').textContent='Seu conteúdo. Sua identidade. Seu espaço.';
    preview.querySelector('[data-profile-caption]').textContent='Um modelo para você transformar.';
    status.textContent='Escolha um modelo para começar.';step(1);
  });
}

document.addEventListener('click',event=>{
  document.querySelectorAll('.solutions-nav[open]').forEach(detail=>{if(!detail.contains(event.target))detail.open=false;});
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape')document.querySelectorAll('.solutions-nav[open]').forEach(detail=>{detail.open=false;detail.querySelector('summary').focus();});
});

// Isolated UI: only receives the safe, tab-scoped routine summary from the worker.
(() => {
  const VERSION='4.142.0';
  if(globalThis.EstudioCompanionDock?.versao===VERSION)return;
  globalThis.EstudioCompanionDock?.destruir?.();
  let host,root,timer,closed=false,opened=false,busy=false,last=null,signature='',scene;
  const mono=globalThis.EstudioMonoProgresso,desenho=globalThis.EstudioMonoDesenho;
  const visibilidade=()=>root?.querySelector('.dock').classList.toggle('mp-suspenso',document.hidden);
  const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
  function montar(){
    if(host)return;
    host=make('div');host.id='hydra-companion-dock';
    host.style.cssText='position:fixed;right:12px;top:50%;transform:translateY(-50%);z-index:2147483647;pointer-events:none;max-width:calc(100vw - 24px)';
    root=host.attachShadow({mode:'open'});
    root.innerHTML=`<style>
      *{box-sizing:border-box}button{font:inherit;cursor:pointer}button:focus-visible{outline:2px solid #b2c9ff;outline-offset:4px}
      .dock{font:13px/1.5 system-ui,sans-serif;color:#edf3ff;display:flex;align-items:center;gap:10px;pointer-events:none}
      .rail{pointer-events:auto;position:relative;width:48px;height:112px;border:1px solid #6d8de955;border-radius:22px;background:linear-gradient(155deg,#233766,#101626 70%);color:#fff;box-shadow:0 8px 30px #0008;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px}
      .logo{font-size:22px;font-weight:850;color:#b4caff}.badge{font-size:10px;border-radius:12px;padding:2px 5px;background:#425ae8;color:white}.dots{color:#96a8cf;font-size:18px}
      .panel{pointer-events:auto;width:min(340px,calc(100vw - 86px));max-height:80vh;overflow:auto;border:1px solid #718ad744;border-radius:22px;background:linear-gradient(145deg,#1b2540,#0d1220 65%);padding:18px;box-shadow:0 16px 55px #0009}
      [hidden]{display:none!important}header{display:flex;align-items:center;justify-content:space-between;gap:12px}strong{font-size:14px}small{display:block;color:#95a8cd;font-size:10px;letter-spacing:1.4px;text-transform:uppercase}.close{border:0;background:#ffffff0d;border-radius:10px;color:#c3d0ec;width:30px;height:30px;font-size:20px}
      .note{font-size:12px;color:#bac9e5;overflow-wrap:anywhere;margin:14px 0}.track{height:4px;background:#ffffff10;border-radius:8px;overflow:hidden}.fill{height:100%;background:linear-gradient(90deg,#5b72fa,#75d7c7);transition:width .25s}
      ol{list-style:none;padding:0;margin:16px 0;display:grid;gap:8px}li{display:grid;grid-template-columns:24px 1fr;gap:9px;padding:9px;border-radius:12px;background:#ffffff04;color:#8fa2c4}li.active{background:#627eff1c;color:#e5edff}li.ok{color:#9be3c4}li.warn,li.error{color:#ffc49e}i{font:600 11px/22px system-ui;text-align:center;border:1px solid currentColor;border-radius:8px;height:24px}li span{font-size:12px}li p{font-size:11px;color:#a9b7d1;margin:3px 0 0;overflow-wrap:anywhere}.pause{border:1px solid #96aff34d;border-radius:12px;padding:9px 12px;background:#6b83f51a;color:#d7e2ff;width:100%}.hint{font-size:10px;color:#7f93b8;margin:10px 0 0}
      .panel{background:linear-gradient(145deg,#1c1b22,#0d0d12 65%);border-color:#ffffff25}.rail{background:linear-gradient(155deg,#282630,#111116 70%);border-color:#ffffff30}.badge{background:#585064}.panel li{grid-template-columns:30px 1fr}.panel li i{position:relative;border:0;width:30px;height:30px;display:grid;place-items:center}.panel li i .mp-mini{position:absolute;inset:0}.panel li i:has(.mp-mini){font-size:0}.panel li.active{background:#ffffff0b}.panel li.ok i::after,.panel li.error i::after{position:absolute;right:-4px;bottom:-2px;border-radius:50%;background:#15221b;color:#9be3c4;content:'✓';font:700 9px/14px system-ui;width:14px;height:14px}.panel li.error i::after{content:'!';background:#46261f;color:#ffc49e}.panel .logo{height:36px;width:36px}.logo .mb-bot{position:relative;display:block}.logo .mb-pulo,.logo .mb-balanco{position:relative;display:block;width:100%;height:100%}.logo .mb-balanco>:is(canvas,svg){position:absolute;inset:0;width:100%;height:100%}.panel[hidden] *{animation-play-state:paused!important}
      ${mono?.CSS_PROGRESSO||''}
      @media(prefers-reduced-motion:reduce){.fill{transition:none}}
    </style><div class="dock"><section class="panel" aria-label="Etapas da rotina" hidden><header><div><small>Companion · ao vivo</small><strong>Seu progresso</strong></div><button class="close" aria-label="Recolher etapas">×</button></header><p class="note" role="status" aria-live="polite"></p><div class="track"><div class="fill"></div></div><ol></ol><button class="pause" type="button">Pausar preparação</button><p class="hint">Resultados salvos automaticamente · Hydra Scale</p></section><button class="rail" type="button" aria-label="Ver etapas da rotina Hydra Scale" aria-expanded="false"><span class="logo">H</span><span class="badge">•••</span><span class="dots">⋮</span></button></div>`;
    root.querySelector('.rail').onclick=()=>abrir(!opened);
    root.querySelector('.rail').onpointerenter=()=>abrir(true);
    root.querySelector('.rail').onfocus=()=>abrir(true);
    root.querySelector('.close').onclick=()=>abrir(false);
    if(mono&&desenho){
      scene=mono.criarCenaProgresso(document,desenho.criarBot);
      root.querySelector('.note').before(scene);
      root.querySelector('.logo').replaceChildren(desenho.criarBot('macio','#e9e9ee',36,true));
    }
    root.addEventListener('keydown',e=>{if(e.key==='Escape'){abrir(false);root.querySelector('.rail').focus();abrir(false);}});
    root.querySelector('.pause').onclick=async()=>{
      if(!last?.id)return;
      const btn=root.querySelector('.pause');btn.disabled=true;
      try{await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_DOCK_PAUSE',jobId:last.id});await consultar();}catch{root.querySelector('.note').textContent='Recarregue a aba para reconectar o Companion.';}finally{btn.disabled=false;}
    };
    document.documentElement.append(host);
    document.addEventListener('visibilitychange',visibilidade);visibilidade();
  }
  function abrir(value){opened=value;root.querySelector('.panel').hidden=!value;root.querySelector('.rail').setAttribute('aria-expanded',String(value));if(value)consultar();}
  function mostrar(job){
    const next=JSON.stringify(job);if(next===signature)return;signature=next;
    montar();last=job;
    const steps=job?.etapas||[],finished=steps.filter(e=>['concluido','erro'].includes(e.status)).length;
    root.querySelector('.badge').textContent=steps.length?finished+'/'+steps.length:'•••';
    root.querySelector('.note').textContent=job?.nota||'Nenhuma preparação nesta aba. Inicie uma rotina no Maturador.';
    root.querySelector('.fill').style.width=(steps.length?finished/steps.length*100:0)+'%';
    root.querySelector('.pause').hidden=job?.status!=='ativo';
    const current=steps.find(e=>!['concluido','erro'].includes(e.status));
    if(scene)mono.atualizarCenaProgresso(scene,mono.visualProgresso(job));
    root.querySelector('ol').replaceChildren(...steps.map((e,index)=>{
      const li=make('li');li.className=e.status==='erro'?'error':e.aviso?'warn':e.status==='concluido'?'ok':e===current&&job.status==='ativo'?'active':'';
      const icon=make('i',e.status==='erro'||e.aviso?'!':e.status==='concluido'?'✓':String(index+1)),body=make('div'),title=make('span',e.nome);body.append(title);
      if(mono&&desenho){const spec=mono.PERSONAGENS_PROGRESSO[e.id]||mono.PERSONAGENS_PROGRESSO.cadastro,mini=make('span');mini.className='mp-mini';mini.dataset.estado=e===current&&mono.visualProgresso(job).estado==='ativo'?'ativo':e.status;mini.setAttribute('aria-hidden','true');mini.append(desenho.criarBot(spec[0],spec[1],28));icon.append(mini);}
      if(e.resultado)body.append(make('p',e.resultado));li.append(icon,body);return li;
    }));
  }
  async function consultar(){
    if(busy||closed)return;busy=true;
    try{const r=await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_DOCK_STATUS'});if(r?.ok)mostrar(r.job||null);else if(r?.licenca==='bloqueada')mostrar({status:'bloqueado',nota:r.nota,etapas:[]});}catch{}finally{busy=false;}
  }
  async function ciclo(){if(closed)return;if(!document.hidden)await consultar();if(!closed)timer=setTimeout(ciclo,last?.status==='ativo'?2500:15000);}
  globalThis.EstudioCompanionDock={versao:VERSION,atualizar:({nota,etapas=[],id,status='ativo',etapa,bloqueioInstagram})=>mostrar({id,nota,etapas,status,etapa,bloqueioInstagram}),destruir(){closed=true;clearTimeout(timer);document.removeEventListener('visibilitychange',visibilidade);host?.remove();}};
  ciclo();
})();

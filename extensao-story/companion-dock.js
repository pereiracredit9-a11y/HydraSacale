// Isolated UI: only receives the safe, tab-scoped routine summary from the worker.
(() => {
  const VERSION='1.1.7';
  if(globalThis.EstudioCompanionDock?.versao===VERSION)return;
  globalThis.EstudioCompanionDock?.destruir?.();
  let host,root,timer,closed=false,opened=false,busy=false,last=null,signature='',scene;
  const rows=new Map();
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
      .queue-status{font-size:11px;color:#a6a3b3;margin:12px 0}.queue-failures{font-size:10px;color:#d7af99;margin:8px 0;white-space:pre-line;overflow-wrap:anywhere}.email-code{margin:14px 0;padding:16px;border:1px solid #ffffff24;border-radius:16px;background:#ffffff05}.code-head{display:flex;gap:10px;align-items:center}.code-icon{width:35px;height:35px;border-radius:10px;display:grid;place-items:center;background:#ffffff0a;color:#dbcba9;font-size:21px}.code-title{display:block;font-size:14px;margin-top:3px}.code-email{color:#bfbacb;font-size:11px;margin:11px 0;overflow-wrap:anywhere}.code-digits{display:block;font:500 27px/1.4 ui-monospace,monospace;letter-spacing:7px;text-align:center;padding:12px 6px;border:1px solid #ffffff13;border-radius:10px;background:#09090d;color:#eee}.email-code[data-state="aguardando"] .code-digits{color:#817a8f;border-style:dashed}.code-detail{font-size:11px;color:#b0aabb;line-height:1.6;margin:10px 0 0}.email-code[data-state="recebido"],.email-code[data-state="enviando"],.email-code[data-state="confirmado"]{border-color:#b8d4bc55}.email-code[data-state="erro"]{border-color:#d7af9955}.panel .note{line-height:1.65}.panel li p[hidden]{display:none!important}
      .next{width:100%;margin:4px 0 8px;padding:10px;border:1px solid #9be3c488;border-radius:12px;background:#264536;color:#d9ffe9;font-weight:650}.next:disabled{opacity:.5}
      @media(prefers-reduced-motion:reduce){.fill{transition:none}}

      .dock{font-family:"Segoe UI",system-ui,sans-serif;gap:8px}
      .dock .panel{width:min(318px,calc(100vw - 76px));max-height:min(74vh,600px);padding:0 13px 13px;
        background:#0d0d14;border-color:#393745;border-radius:18px;scrollbar-width:thin;scrollbar-color:#484459 transparent;overscroll-behavior:contain}
      .panel header{position:sticky;top:0;z-index:4;background:linear-gradient(112deg,#231c34,#13131c);margin:0 -13px 11px;
        padding:12px 14px;border-bottom:1px solid #ffffff12}
      .panel header strong{font-size:15.5px;letter-spacing:-.4px}
      .panel small{font-size:8.5px;font-weight:650;color:#bca9f9;letter-spacing:1.1px}
      .panel header small:before{content:"";display:inline-block;width:6px;height:6px;background:#68e5bc;border-radius:50%;margin-right:7px;vertical-align:1px}
      .panel .close{border:1px solid #ffffff13;border-radius:50%;color:#eee}
      .panel .queue-status,.panel .code-email{font-size:11px;color:#b5b4ca;line-height:1.5;margin:9px 0}
      .panel .email-code{background:#16161f;border-radius:15px;padding:13px;margin:12px 0;border-color:#ffffff17}
      .panel .code-icon{background:#b198ff16;color:#c5b0ff}
      .panel .code-digits{background:#0d0d14;color:#e1d5ff;padding:9px 3px;font:600 clamp(14px,5vw,23px)/1.35 ui-monospace,monospace;letter-spacing:.18em}
      .panel .code-detail,.panel .note{color:#bcbcd0;font-size:12px;line-height:1.5}
      .panel .mp-cena{border:1px solid #ad94ff24;border-radius:13px;background:radial-gradient(circle at 16% 20%,#342453,transparent 45%),#171520;padding:8px;gap:8px}
      .panel .mp-palco{width:92px;height:74px}
      .panel .mp-ator{left:4px;top:8px;width:54px;height:54px}
      .panel .mp-sombra{left:6px;bottom:8px;width:54px;height:8px}
      .panel .mp-ferramenta{left:62px;top:24px;width:28px;height:30px}
      .panel .mp-sinal{left:42px;min-width:19px;height:19px;font-size:11px}
      .panel .mp-legenda{min-width:0}
      .panel .mp-legenda small{font-size:7.5px;letter-spacing:.1em}
      .panel .mp-legenda b{font-size:12px}
      .panel .mp-legenda>span{font-size:9.5px}
      .panel .track{height:5px;background:#ffffff0d}
      .panel .fill{background:linear-gradient(90deg,#a18af9,#78e4c6)}
      .panel ol{gap:3px;margin:10px 0}
      .panel li{padding:6px 8px;align-items:center;background:none;border:1px solid transparent;color:#b1afc5;font-size:11.5px}
      .panel li.active{background:#b39cff12;color:#e4dcff;border-color:#b39cff3b}
      .panel li.ok{color:#83ebc5}.panel li.error,.panel li.warn{color:#ffb499}
      .panel .next{background:#c5b3ff;border:none;color:#1b132d;padding:9px;font-size:12px}.panel .pause{background:#1a1923;color:#e4e0fa;border-color:#ffffff18;padding:8px;font-size:11.5px}
      .dock .rail{background:#14141e;border:1px solid #b6a5ff46;border-radius:16px;width:42px;height:98px;gap:7px}
      .rail .badge{background:#b6a5ff22;color:#deceff;font-weight:650;font-variant-numeric:tabular-nums}
      .dock button:hover:not(:disabled){filter:brightness(1.22);border-color:#cbbaff80}
      @media(prefers-reduced-motion:no-preference){
        .panel:not([hidden]){animation:hs-panel .2s ease-out}
        @keyframes hs-panel{from{opacity:.5;transform:translateX(6px)}}
        .dock button{transition:filter .15s,border-color .15s}
      }
      @media(max-width:390px){.dock .panel{padding-inline:11px}.panel header{margin-inline:-11px}.panel .mp-cena{flex-wrap:wrap}}
    </style><div class="dock"><section class="panel" aria-label="Etapas da rotina" hidden><header><div><small>Companion · ao vivo</small><strong>Seu progresso</strong></div><button class="close" aria-label="Recolher etapas">×</button></header><p class="note" role="status" aria-live="polite"></p><div class="track"><div class="fill"></div></div><ol></ol><button class="next" type="button">Próxima etapa</button><button class="pause" type="button">Pausar preparação</button><p class="hint">Resultados salvos automaticamente · Hydra Scale</p></section><button class="rail" type="button" aria-label="Ver etapas da rotina Hydra Scale" aria-expanded="false"><span class="logo">H</span><span class="badge">•••</span><span class="dots">⋮</span></button></div>`;
    root.querySelector('.rail').onclick=()=>abrir(!opened,true);
    root.querySelector('.close').onclick=()=>abrir(false,true);
    const emailCard=make('section');emailCard.className='email-code';emailCard.hidden=true;emailCard.setAttribute('aria-label','Confirmação por e-mail');
    emailCard.innerHTML='<div class="code-head"><span class="code-icon" aria-hidden="true">✉</span><div><small>Confirmação por e-mail</small><strong class="code-title"></strong></div></div><p class="code-email"></p><output class="code-digits" aria-label="Código de confirmação"></output><p class="code-detail" role="status" aria-live="polite"></p>';
    const queue=make('p');queue.className='queue-status';queue.hidden=true;
    const failures=make('p');failures.className='queue-failures';failures.hidden=true;
    root.querySelector('.note').before(queue,emailCard,failures);
    if(mono&&desenho){
      scene=mono.criarCenaProgresso(document,desenho.criarBot);
      root.querySelector('.note').before(scene);
      root.querySelector('.logo').replaceChildren(desenho.criarBot('macio','#e9e9ee',36,true));
    }
    root.addEventListener('keydown',e=>{if(e.key==='Escape'){abrir(false,true);root.querySelector('.rail').focus();}});
    root.querySelector('.pause').onclick=async()=>{
      if(!last?.id)return;
      const btn=root.querySelector('.pause');btn.disabled=true;
      try{await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_DOCK_PAUSE',jobId:last.id});await consultar();}catch{root.querySelector('.note').textContent='Recarregue a aba para reconectar o Companion.';}finally{btn.disabled=false;}
    };
    root.querySelector('.next').onclick=async()=>{
      const etapa=last?.etapas?.find(e=>!['concluido','erro'].includes(e.status));if(!last?.id||!etapa)return;
      const btn=root.querySelector('.next');btn.disabled=true;
      try{const r=await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_DOCK_NEXT',jobId:last.id,etapa:etapa.id,indice:last.lote?.indice??null});
        if(r?.ok)mostrar(r.job);else root.querySelector('.note').textContent=r?.nota||'Confira a etapa atual antes de avançar.';
      }catch{root.querySelector('.note').textContent='Não consegui avançar. Confira a conexão do Companion.';}finally{btn.disabled=false;}
    };
    const nextHint=make('p','Se o cadastro não estiver confirmado, esta conta será pulada.');nextHint.className='hint next-hint';root.querySelector('.next').after(nextHint);
    document.documentElement.append(host);
    document.addEventListener('visibilitychange',visibilidade);visibilidade();
  }
  function abrir(value,manual=false){opened=value;root.querySelector('.panel').hidden=!value;root.querySelector('.rail').setAttribute('aria-expanded',String(value));if(manual&&last?.id)chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_DOCK_VIEW',jobId:last.id,aberto:value}).catch(()=>{});if(value&&manual)consultar();}
  const texto=(el,value)=>{const s=String(value??'');if(el.textContent!==s)el.textContent=s;};
  function mostrarCodigo(job){
    const info=job?.confirmacaoEmail,card=root.querySelector('.email-code');card.hidden=!info;if(!info)return;
    const estado=info.estado,rotulos={aguardando:'Esperando o código',recebido:'Código recebido',enviando:'Código recebido',confirmado:'E-mail confirmado',erro:'Confirmação não concluída'};
    const notas={aguardando:'Acompanhando sua caixa de entrada. Assim que o código chegar, ele aparece aqui.',recebido:'Código encontrado. Preparando a confirmação no Instagram.',enviando:'Confirmando este código no Instagram. Aguarde o resultado.',confirmado:'O Instagram confirmou o cadastro com este e-mail.',erro:'Esta conta ficou com erro. Confira o resultado registrado na fila.'};
    card.dataset.state=estado;texto(card.querySelector('.code-title'),rotulos[estado]||'Confirmação do cadastro');texto(card.querySelector('.code-email'),info.email);
    texto(card.querySelector('.code-digits'),/^\d{6}$/.test(info.codigo||'')?info.codigo:estado==='aguardando'?'••••••':estado==='confirmado'?'✓':'—');
    const perfil=job?.lote&&job.username?'Conta '+(job.lote.indice+1)+'/'+job.lote.total+' · @'+job.username+'. ':'';
    texto(card.querySelector('.code-detail'),perfil+(notas[estado]||'Acompanhe o resultado desta conta.'));
  }
  function mostrar(job){
    const next=JSON.stringify(job);if(next===signature)return;signature=next;
    montar();const mudou=last?.id!==job?.id,scroll=root.querySelector('.panel').scrollTop;last=job;
    if(mudou)abrir(job?.dockAberto===true);
    const steps=job?.etapas||[],finished=steps.filter(e=>['concluido','erro'].includes(e.status)).length;
    root.querySelector('.badge').textContent=steps.length?finished+'/'+steps.length:'•••';
    root.querySelector('.note').textContent=job?.nota||'Nenhuma preparação nesta aba. Inicie uma rotina no Maturador.';
    root.querySelector('.fill').style.width=(steps.length?finished/steps.length*100:0)+'%';
    root.querySelector('.pause').hidden=job?.status!=='ativo';
    root.querySelector('.next').hidden=!['ativo','aguardando'].includes(job?.status)||!steps.some(e=>!['concluido','erro'].includes(e.status));
    root.querySelector('.next-hint').hidden=root.querySelector('.next').hidden||steps.find(e=>!['concluido','erro'].includes(e.status))?.id!=='cadastro';
    mostrarCodigo(job);
    const fila=job?.lote,queue=root.querySelector('.queue-status'),failures=root.querySelector('.queue-failures');queue.hidden=!fila;
    if(fila){const atual=fila.contas[fila.indice],emails=[...new Set(fila.contas.map(c=>c.email))],mesmas=fila.contas.filter(c=>c.email===atual?.email),pos=fila.contas.slice(0,fila.indice+1).filter(c=>c.email===atual?.email).length;texto(queue,'Conta '+(fila.indice+1)+'/'+fila.total+' · @'+(atual?.username||job.username)+' · E-mail '+(emails.indexOf(atual?.email)+1)+'/'+emails.length+' · Perfil '+pos+'/'+mesmas.length);const erros=fila.contas.filter(c=>c.erro);failures.hidden=!erros.length;texto(failures,erros.map(c=>'@'+c.username+': '+c.erro).join('\n'));}else failures.hidden=true;
    const current=steps.find(e=>!['concluido','erro'].includes(e.status));
    if(scene)mono.atualizarCenaProgresso(scene,mono.visualProgresso(job));
    const lista=root.querySelector('ol'),ativos=new Set();
    steps.forEach((e,index)=>{
      ativos.add(e.id);let row=rows.get(e.id);
      if(!row){const li=make('li'),icon=make('i'),body=make('div'),title=make('span'),result=make('p');body.append(title,result);li.append(icon,body);row={li,icon,title,result};
        if(mono&&desenho){const spec=mono.PERSONAGENS_PROGRESSO[e.id]||mono.PERSONAGENS_PROGRESSO.cadastro;row.mini=make('span');row.mini.className='mp-mini';row.mini.setAttribute('aria-hidden','true');row.mini.append(desenho.criarBot(spec[0],spec[1],28));icon.append(row.mini);}rows.set(e.id,row);}
      row.li.className=e.status==='erro'?'error':e.aviso?'warn':e.status==='concluido'?'ok':e===current&&job.status==='ativo'?'active':'';
      texto(row.title,e.nome);texto(row.result,e.resultado);row.result.hidden=!e.resultado;
      if(row.mini)row.mini.dataset.estado=e===current&&mono.visualProgresso(job).estado==='ativo'?'ativo':e.status;
      else texto(row.icon,e.status==='erro'||e.aviso?'!':e.status==='concluido'?'✓':String(index+1));
      if(lista.children[index]!==row.li)lista.insertBefore(row.li,lista.children[index]||null);
    });
    for(const [id,row]of rows)if(!ativos.has(id)){row.li.remove();rows.delete(id);}root.querySelector('.panel').scrollTop=scroll;
  }
  async function consultar(){
    if(busy||closed)return;busy=true;
    try{const r=await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_DOCK_STATUS'});if(r?.ok)mostrar(r.job||null);else if(r?.licenca==='bloqueada')mostrar({status:'bloqueado',nota:r.nota,etapas:[]});}catch{}finally{busy=false;}
  }
  async function ciclo(){if(closed)return;if(!document.hidden)await consultar();if(!closed)timer=setTimeout(ciclo,last?.status==='ativo'?2500:15000);}
  globalThis.EstudioCompanionDock={versao:VERSION,atualizar:()=>consultar(),destruir(){closed=true;clearTimeout(timer);document.removeEventListener('visibilitychange',visibilidade);host?.remove();}};
  ciclo();
})();

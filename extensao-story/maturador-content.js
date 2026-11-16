(() => {
  if(globalThis.__ESTUDIO_MATURADOR__?.versao==='2.2.1')return;
  const state=globalThis.__ESTUDIO_MATURADOR__={versao:'2.2.1',jobId:null,parado:false,navegacao:null,ocupado:false};
  const visible=e=>!!e && e.getBoundingClientRect().width>0 && e.getBoundingClientRect().height>0 && getComputedStyle(e).visibility!=='hidden';
  const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const text=e=>normal(e?.innerText || e?.getAttribute('aria-label'));
  const espera=ms=>new Promise(r=>setTimeout(r,ms));
  function ativo(id){if(state.parado || state.jobId!==id)throw Error('Preparação pausada.');}
  async function aguardar(fn,id,ms=10000){const inicio=Date.now();while(Date.now()-inicio<ms){ativo(id);const r=fn();if(r)return r;await espera(250);}return null;}
  function usuario(){
    const nomes=[...document.querySelectorAll('a[href]')].flatMap(a=>{
      if(!visible(a))return [];
      const m=new URL(a.href,location.origin).pathname.match(/^\/([a-z0-9._]+)\/?$/i);if(!m || /^(explore|reels|direct|accounts|stories|p|reel)$/i.test(m[1]))return [];
      const labels=[a.getAttribute('aria-label'),...[...a.querySelectorAll('img[alt]')].map(i=>i.alt)].filter(Boolean);
      const own=labels.some(l=>normal(l).replace(/^(foto do perfil de|profile picture of)\s+/,'')===m[1].toLowerCase());
      return labels.some(l=>/^(perfil|profile)$/.test(normal(l))) || own && a.getBoundingClientRect().left<260 ? [m[1].toLowerCase()] : [];
    });const unicos=[...new Set(nomes)];return unicos.length===1?unicos[0]:null;
  }
  function conta(c){const u=usuario();if(u!==c.username)throw Error(u?'A conta mudou para @'+u+'. Volte à conta @'+c.username+'.':'Não consegui confirmar a conta. Abra o Instagram completo e confira o perfil antes de continuar.');}
  function desafio(){return /\/(challenge|checkpoint)\//.test(location.pathname) || /captcha|confirme sua identidade|verifique sua identidade|confirm your identity|suspensa|suspended/.test(normal(document.querySelector('main h1,main h2,[role="alert"]')?.innerText));}
  function definir(el,value){const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
  const botao=re=>[...document.querySelectorAll('button,[role="button"],input[type="submit"]')].find(e=>visible(e) && !e.disabled && re.test(text(e) || normal(e.value)));
  function clicar(e,id){ativo(id);if(!e)return false;e.click();return true;}
  function aviso(nota,id,pausar=true){
    let host=document.getElementById('estudio-maturador-status');if(!host){host=document.createElement('div');host.id='estudio-maturador-status';host.style.cssText='position:fixed;right:18px;bottom:18px;z-index:2147483647;width:300px;max-width:calc(100vw - 36px)';const sh=host.attachShadow({mode:'open'});sh.innerHTML='<style>*{box-sizing:border-box}section{font:13px/1.6 system-ui;background:#111827;color:#f1f5ff;border:1px solid #718ef766;border-radius:16px;padding:18px;box-shadow:0 15px 50px #0005}b{font-size:12px}p{margin:8px 0 12px}button{border:1px solid #7892d4;background:#253968;color:white;border-radius:9px;padding:8px 12px;cursor:pointer}</style><section><b>Seu Estúdio · Preparar Instagram</b><p role="status"></p><button type="button">Pausar preparação</button></section>';sh.querySelector('button').onclick=()=>{state.parado=true;clearTimeout(state.navegacao?.timer);chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_TAB_PAUSE',jobId:state.jobId}).catch(()=>{});sh.querySelector('p').textContent='Pausado. Continue no Maturador quando quiser.';};document.documentElement.append(host);}host.shadowRoot.querySelector('p').textContent=nota;host.shadowRoot.querySelector('button').hidden=!pausar;
  }
  const pendente=(nota,extra={})=>({nota,...extra});
  const relatar=(m,nota)=>chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_EVENT',jobId:m.jobId,etapa:m.etapa,nota}).catch(()=>{});
  async function cadastro(m){
    const {config:c,jobId:id}=m;
    if(usuario()===c.username)return {concluido:true,nota:'Cadastro confirmado: @'+c.username+' está conectado.'};
    if(usuario())return pendente('Há outra conta conectada neste perfil do Chrome. Saia dela antes de cadastrar.');
    const code=document.querySelector('input[name="email_confirmation_code"],input[name="security_code"],input[name="confirmationCode"],input[autocomplete="one-time-code"]');
    if(code && visible(code)){
      if(!m.codigo)return pendente('Aguardando o código enviado ao e-mail. Abra a mensagem no Gmail ou cole o código no Maturador.');
      await relatar(m,'Preenchendo o código de confirmação recebido por e-mail.');definir(code,m.codigo);if(!clicar(botao(/^(continuar|confirmar|avancar|next|confirm|continue)$/),id))return pendente('Confira o código no Instagram e confirme pela página.');
      await espera(1200);return {andamento:true,nota:'Código enviado. Conferindo o resultado do cadastro…'};
    }
    const form=document.querySelector('input[name="emailOrPhone"]');
    if(form && visible(form)){
      if(m.verificar || m.cadastroEnviado)return pendente('O cadastro anterior ficou sem confirmação. Confira os dados e o resultado no Instagram antes de continuar.');
      if(!m.senha)return pendente('Digite novamente a senha no Maturador para preencher o cadastro.',{precisaSenha:true});
      const campos=[form,document.querySelector('input[name="fullName"]'),document.querySelector('input[name="username"]'),document.querySelector('input[name="password"]')];
      if(campos.some(e=>!e))return pendente('O formulário de cadastro mudou. Complete os dados nesta página do Instagram.');
      await relatar(m,'Preenchendo os dados do cadastro no Instagram.');campos.forEach((e,i)=>definir(e,[c.email,c.nome,c.username,m.senha][i]));
      if(!clicar(botao(/^(cadastre-se|cadastrar-se|cadastrar|sign up|inscrever-se)$/),id))return pendente('Dados preenchidos. Confira e envie o cadastro na página do Instagram.');
      await espera(1500);return {andamento:true,cadastroEnviado:true,nota:'Cadastro enviado. Acompanhando as próximas confirmações do Instagram…'};
    }
    const selects=[...document.querySelectorAll('select')].filter(visible);
    if(selects.length===3 && /nascimento|birthday|date of birth/.test(normal(document.body.innerText))){
      const [ano,mes,dia]=c.nascimento.split('-').map(Number);let preenchidos=0;
      for(const sel of selects){const label=normal(sel.getAttribute('title') || sel.getAttribute('aria-label') || sel.name);const valor=/ano|year/.test(label)?ano:/mes|month/.test(label)?mes:/dia|day/.test(label)?dia:null;if(valor!==null){definir(sel,String(valor));preenchidos++;}}
      if(preenchidos===3 && !m.verificar && clicar(botao(/^(avancar|continuar|next|continue)$/),id)){await espera(1000);return {andamento:true,nota:'Data de nascimento preenchida. Aguardando confirmação do e-mail…'};}
      return pendente('Confira a data de nascimento no Instagram, avance e continue no Maturador.');
    }
    return pendente('Conclua a tela de cadastro aberta no Instagram e clique em Continuar. A preparação seguirá quando @'+c.username+' estiver conectado.');
  }
  function fotoAtual(){return [...document.querySelectorAll('img')].find(i=>visible(i) && /foto.*perfil|profile.*picture/i.test(i.alt) && i.getBoundingClientRect().left>180)?.src || '';}
  async function foto(m){
    const {jobId:id,config:c}=m;conta(c);
    if(m.verificar)return pendente('O envio da foto ficou sem confirmação. Confira a foto no Instagram antes de continuar.');
    await relatar(m,'Localizando o campo de foto de perfil.');const antes=fotoAtual();let input=document.querySelector('input[type="file"][accept*="image"]');
    if(!input){clicar(botao(/^(mudar foto|alterar foto|change photo|change profile photo|alterar foto do perfil)$/),id);input=await aguardar(()=>document.querySelector('input[type="file"][accept*="image"]'),id,3000);}
    if(!input)return pendente('O Instagram não apresentou o campo de foto. Abra Mudar foto e clique em Continuar no Maturador.');
    await relatar(m,'Enviando a foto escolhida para o perfil.');const blob=await (await fetch(c.foto)).blob();ativo(id);conta(c);const transfer=new DataTransfer();transfer.items.add(new File([blob],'perfil.'+(blob.type==='image/png'?'png':'jpg'),{type:blob.type}));input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));
    const ok=await aguardar(()=>{const src=fotoAtual();return src && src!==antes && /^https:/.test(src);},id,12000);
    return ok?{concluido:true,nota:'O Instagram exibiu a nova foto de perfil.'}:pendente('Foto enviada ao formulário. Confira o recorte e o resultado no Instagram; depois continue.');
  }
  async function bio(m){
    const {jobId:id,config:c}=m;conta(c);
    const area=[...document.querySelectorAll('textarea')].find(e=>visible(e) && (e.name==='biography' || e.id==='pepBio' || /bio/i.test(e.getAttribute('aria-label')||'') || document.querySelectorAll('textarea').length===1));
    if(!area)return pendente('Não encontrei o campo Bio. Abra Editar perfil e continue.');
    if(area.value===c.bio && m.verificar)return {concluido:true,nota:'Bio conferida após recarregar o Instagram.'};
    if(m.verificar)return pendente('A bio salva não corresponde ao texto escolhido. Confira o Instagram antes de tentar novamente.');
    if(area.value===c.bio)return {concluido:true,nota:'A bio já corresponde ao texto escolhido.'};
    await relatar(m,'Preenchendo e salvando a nova biografia.');definir(area,c.bio);await espera(350);conta(c);
    if(!clicar(botao(/^(enviar|salvar|submit|save|concluir|done)$/),id))return pendente('Bio preenchida. Confira e salve no Instagram antes de continuar.');
    await espera(1400);return {recarregar:true,nota:'Bio enviada. Recarregando para conferir o texto salvo…'};
  }
  async function profissional(m){
    const {jobId:id,config:c}=m;conta(c);
    const body=normal(document.body.innerText);
    if(/sua conta profissional esta pronta|your professional account is ready|agora voce tem uma conta profissional|you now have a professional account/.test(body))return {concluido:true,nota:'O Instagram confirmou a conta profissional.'};
    if(m.verificar)return pendente('Confira o resultado da conversão no Instagram. Continue para verificar a etapa atual.');
    const radios=[...document.querySelectorAll('[role="radio"],input[type="radio"]')].filter(visible);
    if(radios.length){
      const alvo=c.tipo==='creator'?/criador de conteudo|creator/:/comercial|business/;
      const r=radios.find(e=>alvo.test(normal(e.getAttribute('aria-label') || e.closest('label')?.innerText || e.parentElement?.innerText)));
      if(r){await relatar(m,'Selecionando o tipo de conta profissional.');if(r.getAttribute('aria-checked')!=='true' && !r.checked)clicar(r,id);await espera(250);if(clicar(botao(/^(avancar|continuar|next|continue)$/),id))return {andamento:true,nota:'Tipo de conta selecionado. Avançando…'};}
    }
    if(/selecione uma categoria|select a category|choose a category/.test(body)){
      const search=document.querySelector('input[type="search"],input[placeholder*="Pesquisar"],input[placeholder*="Search"]');if(search && !search.value){definir(search,c.categoria);await espera(700);}
      const options=[...document.querySelectorAll('label,[role="radio"],[role="option"]')].filter(visible);
      const option=options.find(e=>text(e)===normal(c.categoria));
      if(!option)return pendente('Selecione a categoria “'+c.categoria+'” no Instagram e conclua a conversão. Depois clique em Continuar.');
      await relatar(m,'Selecionando a categoria e aguardando a confirmação do Instagram.');clicar(option,id);await espera(250);if(clicar(botao(/^(concluir|done|continuar|continue)$/),id))return {andamento:true,nota:'Categoria escolhida. Aguardando confirmação da conta profissional…'};
    }
    if(/criador de conteudo|creator|conta profissional|professional account/.test(body) && clicar(botao(/^(avancar|continuar|next|continue)$/),id))return {andamento:true,nota:'Avançando na configuração profissional…'};
    return pendente('Conclua as opções profissionais na aba do Instagram e continue. A seleção de categoria, sozinha, não confirma a conversão.');
  }
  function navegar(m){
    const {jobId:id,config:c}=m;conta(c);
    if(state.navegacao?.jobId===id && !state.navegacao.parada)return {andamento:true};
    const n=state.navegacao={jobId:id,segundos:m.tempoSegundos||0,roladas:m.roladas||0,ultimo:performance.now(),proximo:0,parada:false};
    async function ciclo(){
      if(state.parado || state.jobId!==id){n.parada=true;return;}
      try {
        conta(c);if(desafio())throw Error('O Instagram pediu uma verificação.');
        const agora=performance.now(),delta=Math.min(2,(agora-n.ultimo)/1000);n.ultimo=agora;
        if(document.visibilityState==='visible'){
          n.segundos=Math.min(c.minutos*60,n.segundos+delta);
          if(n.segundos>=n.proximo && n.segundos<c.minutos*60){
            if(c.destino==='reels'){const next=botao(/^(proximo|next|proximo reel|next reel)$/);if(!next)throw Error('Não encontrei o botão do próximo Reel. Confira a página antes de continuar.');clicar(next,id);}
            else window.scrollBy({top:Math.round(innerHeight*.7),behavior:'smooth'});
            n.roladas++;n.proximo=n.segundos+c.intervalo;
          }
        }
        const done=n.segundos>=c.minutos*60;
        aviso((done?'Navegação concluída.':document.hidden?'Navegação pausada enquanto esta aba está oculta.':'Navegando em @'+c.username+'…')+' '+Math.floor(n.segundos)+' / '+c.minutos*60+' segundos · '+n.roladas+' avanços',id,!done);
        if(done || Math.floor(n.segundos)%5===0){const result=await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_PROGRESS',jobId:id,segundos:n.segundos,roladas:n.roladas,concluido:done});if(!result?.ok){n.parada=true;return;}}
        if(done){n.parada=true;return;}n.timer=setTimeout(ciclo,1000);
      } catch {n.parada=true;aviso('Navegação interrompida. Confira a conta e a página antes de continuar.',id,false);await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_TAB_PAUSE',jobId:id}).catch(()=>{});}
    }ciclo();return {andamento:true,nota:'Navegação iniciada. Mantenha a aba do Instagram visível.'};
  }
  chrome.runtime.onMessage.addListener((m,s,r)=>{
    if(s.id && s.id!==chrome.runtime.id)return false;
    if(m.tipo==='ESTUDIO_MAT_PING'){r({ok:true,versao:'2.2.1'});return false;}
    if(m.tipo==='ESTUDIO_MAT_STOP'){if(m.jobId===state.jobId){state.parado=true;if(state.navegacao){clearTimeout(state.navegacao.timer);state.navegacao.parada=true;}aviso('Preparação interrompida. Acompanhe no Maturador.',m.jobId,false);}r({ok:true});return false;}
    if(m.tipo!=='ESTUDIO_MAT_STEP')return false;
    if(state.ocupado){r(pendente('A etapa anterior ainda está sendo executada. Confira o Instagram.'));return false;}
    state.ocupado=true;state.jobId=m.jobId;state.parado=false;
    (async()=>{if(location.origin!=='https://www.instagram.com')throw Error('Abra o Instagram oficial.');if(desafio())return pendente('O Instagram pediu uma verificação. Resolva-a na página e depois continue no Maturador.');aviso('Preparando '+m.etapa+' para @'+m.config.username+'…',m.jobId);return await ({cadastro,foto,bio,profissional,navegacao:navegar}[m.etapa]?.(m) || pendente('Etapa desconhecida.'));})().then(r,e=>r(pendente(e.message))).finally(()=>{state.ocupado=false;});return true;
  });
})();

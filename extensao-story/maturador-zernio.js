// Bootstrap uses only visible Zernio controls. API keys and signed handoffs stay
// in TRUSTED_CONTEXTS session storage, never job summaries or page messages.
(() => {
  const PREFIX='foxpriv-zernio-secret:',origins=['https://zernio.com/*'];
  const read=async id=>(await chrome.storage.session.get(PREFIX+id))[PREFIX+id];
  async function guardar(id,grupos,origin,contas){
    if(!Array.isArray(grupos)||!grupos.length||grupos.length>10)throw Error('Revise as duplas Zernio pelo Hydra Scale.');
    const safe=grupos.map(g=>({email:String(g.email||''),usuarios:Array.isArray(g.usuarios)?g.usuarios.map(String):[],ticket:String(g.ticket||'')}));
    for(let i=0;i<contas.length;i+=2){const g=safe[i/2],expected=contas.slice(i,i+2).map(c=>c.username);if(!g||g.email!==contas[i].email||g.ticket.length<40||g.ticket.length>4096||g.usuarios.length!==expected.length||expected.some(u=>!g.usuarios.includes(u)))throw Error('A dupla Zernio mudou. Revise a lista antes de iniciar.');}
    if(safe.length!==Math.ceil(contas.length/2))throw Error('Duplas Zernio inválidas.');
    const previous=await read(id);
    if(previous?.origin===origin)for(const g of safe){const old=previous.grupos.find(x=>x.email===g.email);if(old?.token)g.token=old.token;}
    await chrome.storage.session.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
    await chrome.storage.session.set({[PREFIX+id]:{origin,grupos:safe}});
  }
  async function api(secret,g,username,acao,token){
    let r;try{r=await fetch(secret.origin+'/api/maturador-zernio/operar',{method:'POST',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket:g.ticket,username,acao,...(token?{token}:{})}),signal:AbortSignal.timeout(45000)});}catch{throw Error('A conexão com o Hydra Scale falhou. A chave continua temporariamente na extensão; clique em Continuar.');}
    const b=await r.json();if(!r.ok)throw Error(b.erro||'A Zernio não confirmou esta etapa.');return b;
  }
  async function passo(j,{checkpoint,ativo}){
    const secret=await read(j.id),cofre=await EstudioCadastro.ler(j.id),g=secret?.grupos[Math.floor((j.lote?.indice||0)/2)];
    if(!g||!cofre?.senha)return{bloqueado:true,nota:'Retome pelo Hydra Scale para renovar a autorização Zernio e as senhas temporárias.',credenciais:!cofre?.senha};
    const state=j.zernio||(j.zernio={}),username=j.config.username;
    if(!g.usuarios.includes(username))return{bloqueado:true,nota:'O @ final mudou. Revise a dupla Zernio antes de conectar.'};
    const result=await api(secret,g,username,state.oauth?'conferir':g.token?'chave':'preparar',g.token);
    if(!await ativo())return{andamento:true,nota:'Fluxo pausado.'};
    if(result.concluido){delete g.token;await chrome.storage.session.set({[PREFIX+j.id]:secret});return{concluido:true,nota:'@'+username+' conectado ao Hydra Scale · dupla Zernio com uma única chave.'};}
    let tab=state.tabId?await chrome.tabs.get(state.tabId).catch(()=>null):null;
    if(result.authUrl){
      const u=new URL(result.authUrl);if(u.protocol!=='https:'||!['zernio.com','www.instagram.com','instagram.com'].includes(u.hostname))return{bloqueado:true,nota:'Endereço de autorização não reconhecido.'};
      state.oauth=true;state.esperas=0;await checkpoint();if(!await ativo())return{andamento:true};
      if(tab)await chrome.tabs.update(tab.id,{url:u.href});else{tab=await chrome.tabs.create({url:u.href,active:false});state.tabId=tab.id;await checkpoint();}
      return{andamento:true,nota:'Conectando @'+username+' à Zernio. Confira a autorização do Instagram na aba aberta.'};
    }
    if(state.oauth){
      if(!tab){state.oauth=false;delete state.autorizou;return{andamento:true,nota:'Reabrindo a autorização Zernio desta conta…'};}
      state.esperas=(state.esperas||0)+1;
      if(!state.autorizou&&tab?.status!=='loading'&&tab?.url&&['instagram.com','www.instagram.com'].includes(new URL(tab.url).hostname)){
        state.autorizou=true;await checkpoint();if(!await ativo())return{andamento:true};
        const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:autorizar,args:[username]});
        if(r?.result?.bloqueado)return r.result;
      }
      return state.esperas>45?{bloqueado:true,nota:'Conclua a autorização do Instagram na aba Zernio e clique em Continuar. A conexão ainda não foi confirmada.'}:{andamento:true,nota:'Aguardando a confirmação da conexão de @'+username+' na Zernio…'};
    }
    if(!tab){tab=await chrome.tabs.create({url:'https://zernio.com/signup',active:false});state.tabId=tab.id;await checkpoint();return{andamento:true,nota:'Abrindo a Zernio para '+g.email+'…'};}
    if(tab.status==='loading')return{andamento:true,nota:'Carregando a Zernio…'};
    if(new URL(tab.url).origin!=='https://zernio.com')return{bloqueado:true,nota:'A aba saiu da Zernio oficial. Confira o endereço antes de continuar.'};
    const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:pagina,args:[g.email,cofre.senha,{enviado:state.enviado,gerando:state.gerando,menu:state.menu,identificado:state.identificado}]});
    const v=r?.result||{bloqueado:true,nota:'A página Zernio não respondeu.'};
    if(v.contaVerificada)state.identificado=Date.now();
    if(v.token){g.token=v.token;await chrome.storage.session.set({[PREFIX+j.id]:secret});return{andamento:true,nota:'Chave capturada. Conferindo o dono e preparando a conexão…'};}
    if(v.acao==='signin'){state.enviado=false;await checkpoint();await chrome.tabs.update(tab.id,{url:'https://zernio.com/signin'});return{andamento:true,nota:'Este e-mail já tem Zernio. Reutilizando o cadastro existente…'};}
    if(v.acao==='submit'||v.acao==='gerar'){
      if(v.acao==='submit')state.enviado=true;else state.gerando=true;
      await checkpoint();if(!await ativo())return{andamento:true};
      // Checkpoint is written before the irreversible click. Never repeat it on timeout.
      await chrome.scripting.executeScript({target:{tabId:tab.id},func:clicar,args:[v.acao]});
      return{andamento:true,nota:v.acao==='submit'?'Cadastro/login enviado à Zernio. Aguardando confirmação…':'Criando a chave Zernio de leitura e escrita…'};
    }
    if(v.menu)state.menu=true;
    return v;
  }
  function clicar(acao){
    if(location.origin!=='https://zernio.com')return;
    const visible=e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const re=acao==='gerar'?/^Create key$/i:/^(Create account|Sign in|Log in)$/i;
    const buttons=[...document.querySelectorAll('button')].filter(e=>visible(e)&&!e.disabled&&re.test(e.textContent.trim()));
    if(buttons.length===1)buttons[0].click();
  }
  function pagina(email,senha,state){
    if(location.origin!=='https://zernio.com')return{bloqueado:true,nota:'Abra somente a Zernio oficial.'};
    const visible=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const buttons=()=>[...document.querySelectorAll('button,a,[role="button"]')].filter(visible);
    const find=re=>buttons().find(e=>re.test(e.textContent.trim()));
    const set=(e,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
    const text=document.body.innerText;
    if(/already (?:exists|registered)|email.*(?:already|in use)/i.test(text)&&location.pathname==='/signup')return{acao:'signin'};
    if(['/signup','/signin'].includes(location.pathname)){
      const expand=find(/^(Sign up with email|Sign in with email)$/i);if(expand){expand.click();return{andamento:true,nota:'Preparando o login Zernio por e-mail…'};}
      const e=[...document.querySelectorAll('input[type="email"]')].find(visible),p=[...document.querySelectorAll('input[type="password"]')].find(visible);
      if(!e||!p)return{bloqueado:true,nota:'Conclua o login ou a confirmação de e-mail da Zernio na aba aberta e clique em Continuar.'};
      if(state.enviado)return{bloqueado:true,nota:'Confira a resposta do cadastro/login Zernio na aba. Se já tem cadastro com outra senha, entre manualmente e clique em Continuar.'};
      set(e,email);set(p,senha);
      const submit=find(/^(Create account|Sign in|Log in)$/i);
      if(submit&&!submit.disabled)return{acao:'submit'};
      return{bloqueado:true,nota:'Conclua a verificação Cloudflare na aba Zernio. Depois clique em Continuar no Hydra Scale.'};
    }
    if(!location.pathname.startsWith('/dashboard'))return{bloqueado:true,nota:'Conclua a confirmação de e-mail ou a apresentação da Zernio na aba aberta e clique em Continuar.'};
    // No key is created until the expected login is visibly identified.
    const mails=(text.toLowerCase().match(/[a-z0-9.+_-]+@[a-z0-9.-]+\.[a-z]{2,}/g)||[]);
    const values=[...document.querySelectorAll('input,code,pre')].filter(visible).map(e=>e.value||e.textContent||'');
    const tokens=[...new Set([...values,text].flatMap(s=>s.match(/\bsk_[a-zA-Z0-9_-]{16,200}\b/g)||[]))];
    if(state.gerando&&tokens.length===1)return{token:tokens[0]};
    if(!mails.includes(email.toLowerCase())&&!(state.identificado&&Date.now()-state.identificado<300000)){
      const menu=find(/^(Personal|Account|Conta)\b/i);
      if(menu&&!state.menu){menu.click();return{andamento:true,menu:true,nota:'Conferindo o e-mail da conta Zernio…'};}
      return{bloqueado:true,nota:'Abra o menu da conta na Zernio e confirme o e-mail '+email+'. Se estiver em outro cadastro, saia dele e entre com este e-mail. Depois clique em Continuar.'};
    }
    const ok=r=>({...r,contaVerificada:mails.includes(email.toLowerCase())});
    if(state.gerando)return{bloqueado:true,nota:'A criação da chave já foi solicitada. Deixe a chave completa visível na aba e clique em Continuar. Ela não será criada outra vez automaticamente.'};
    if(!location.pathname.includes('api-keys')){const link=find(/^API Keys$/i);if(link){link.click();return ok({andamento:true,nota:'Abrindo as chaves da conta Zernio…'});}return ok({bloqueado:true,nota:'Abra API Keys no painel Zernio e clique em Continuar.'});}
    const inputs=[...document.querySelectorAll('input')].filter(e=>visible(e)&&['text',''].includes(e.type)),name=inputs.find(e=>/key name/i.test(e.labels?.[0]?.textContent||e.placeholder||''))||(inputs.length===1?inputs[0]:null);
    const create=find(/^Create key$/i);
    if(name&&create){
      set(name,'CONTA USER · Hydra Scale');
      const rw=find(/^Read and write$/i);if(rw)rw.click();
      const all=[...document.querySelectorAll('input[type="checkbox"],[role="switch"]')].filter(visible);
      if(all.length===1){const on=all[0].checked===true||all[0].getAttribute('aria-checked')==='true';if(!on)all[0].click();}
      if(!rw||all.length!==1)return ok({bloqueado:true,nota:'Confira Read and write e All profiles antes de criar a chave.'});
      return ok(create.disabled?{bloqueado:true,nota:'Confira Read and write e All profiles antes de criar a chave.'}:{acao:'gerar'});
    }
    const open=find(/^(New API key|New key|Create API key)$/i);if(open){open.click();return ok({andamento:true,nota:'Preparando uma chave para os dois perfis…'});}
    return{bloqueado:true,nota:'Abra New API key na Zernio e clique em Continuar.'};
  }
  function autorizar(username){
    if(!['https://www.instagram.com','https://instagram.com'].includes(location.origin))return{bloqueado:true,nota:'Confira a autorização no Instagram oficial.'};
    if(!/oauth|authorize/i.test(location.pathname))return{bloqueado:true,nota:'Conclua o login ou a autorização do Instagram na aba Zernio e clique em Continuar.'};
    const text=document.body.innerText.toLowerCase(),escaped=username.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    if(!new RegExp('(^|[^a-z0-9._])@?'+escaped+'([^a-z0-9._]|$)').test(text))return{bloqueado:true,nota:'Confira que a autorização mostra @'+username+'. Confirme na aba e clique em Continuar.'};
    const b=[...document.querySelectorAll('button,[role="button"]')].find(e=>e.getBoundingClientRect().width>0&&!e.disabled&&/^(Allow|Permitir|Authorize|Autorizar|Continue as |Continuar como )/i.test(e.textContent.trim()));
    if(b)b.click();return{andamento:true};
  }
  globalThis.EstudioZernio={origins,guardar,ler:read,passo,pagina,autorizar,apagar:id=>chrome.storage.session?.remove(PREFIX+id)};
})();

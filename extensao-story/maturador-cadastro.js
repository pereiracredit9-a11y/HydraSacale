// Only the worker reads credentials. Session storage is memory-only and is never
// exposed to content scripts, reports, autosave or the website status response.
(() => {
  const PREFIX='estudio-cadastro-secret:', origins=['https://mail.google.com/*','https://accounts.google.com/*'];
  // Número comprado no SMS Bear (55 + DDD + número): o código chega por SMS, pela API do painel.
  const numeroSms=v=>{const d=String(v||'').replace(/\D/g,'');return /^55\d{10,11}$/.test(d)?d:'';};
  const provedor=email=>numeroSms(email)?'sms':/^[a-z0-9.+_-]+@(?:gmail|googlemail)\.com$/.test(String(email).toLowerCase())?'gmail':/^[a-z0-9.+_-]+@(?:(?:outlook|hotmail)\.com(?:\.br)?|live\.com|msn\.com)$/.test(String(email).toLowerCase())?'outlook':/^[a-z0-9.+_-]+@(?:mail|email|yandex|icloud)\.com$/.test(String(email).toLowerCase())?'hydra':null;
  const user=s=>String(s||'').trim().replace(/^@/,'').toLowerCase();
  function validar(contas,senha){
    if(!Array.isArray(contas)||!contas.length||contas.length>50)throw Error('Informe de 1 a 50 contas nesta lista.');
    if(typeof senha!=='string'||senha.length<8||senha.length>200)throw Error('A senha padrão do Instagram deve ter de 8 a 200 caracteres.');
    const emails=new Map(),usuarios=new Set();
    return contas.map((item,i)=>{
      const email=String(item.email||'').trim().toLowerCase(),username=user(item.username);
      const numero=numeroSms(email);
      if(numero){
        if(!/^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/.test(username)||username.includes('..'))throw Error('Linha '+(i+1)+': confira o usuário do Instagram.');
        if(usuarios.has(username))throw Error('Cada conta precisa de um usuário diferente.');usuarios.add(username);
        // Número do SMS Bear: sem caixa de entrada e sem senha de e-mail; o código chega pela API do painel.
        return {email:numero,username,senha:'',pulaLogin:true,sms:true};
      }
      if(!provedor(email))throw Error('Linha '+(i+1)+': informe um Gmail, Outlook/Hotmail ou número comprado no SMS Bear.');
      const canonical=provedor(email)==='gmail'?email.split('@')[0].split('+')[0].replaceAll('.',''):'outlook:'+email.split('@')[0].split('+')[0]+'@'+email.split('@')[1];
      emails.set(canonical,(emails.get(canonical)||0)+1);if(emails.get(canonical)>5)throw Error('A lista permite até 5 cadastros por e-mail.');
      if(!/^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/.test(username)||username.includes('..'))throw Error('Linha '+(i+1)+': confira o usuário do Instagram.');
      if(usuarios.has(username))throw Error('Cada conta precisa de um usuário diferente.');usuarios.add(username);
      // Comprado no Hydra SMS (mail.com/email.com, ou Gmail marcado hydra:true): o código vem do painel pela API, sem caixa de entrada nem login.
      const hydra=provedor(email)==='hydra'||item.hydra===true&&provedor(email)==='gmail';
      const tempTf=item.tempTf===true&&['gmail','outlook'].includes(provedor(email));
      if(!hydra&&!tempTf&&!item.pulaLogin&&(typeof item.senha!=='string'||!item.senha||item.senha.length>200))throw Error('Linha '+(i+1)+': informe a senha do e-mail, ou marque "já estou conectado".');
      return {email,username,senha:hydra||tempTf?'':item.senha||'',pulaLogin:hydra||tempTf||!!item.pulaLogin,...(hydra?{hydra:true}:{}),...(tempTf?{tempTf:true}:{})};
    });
  }
  async function guardar(id,contas,senha,seguranca=''){
    if(!chrome.storage.session)throw Error('Atualize o Chrome para usar credenciais temporárias.');
    await chrome.storage.session.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
    await chrome.storage.session.set({[PREFIX+id]:{contas,senha,seguranca:/^[a-z0-9.+_-]+@(?:gmail|googlemail)\.com$/.test(String(seguranca).trim().toLowerCase())?String(seguranca).trim().toLowerCase():''}});
  }
  const ler=async id=>(await chrome.storage.session.get(PREFIX+id))[PREFIX+id];
  const apagar=async id=>chrome.storage.session?.remove(PREFIX+id);
  async function permitido(email,comprado=false){if(comprado||provedor(email)==='hydra'||provedor(email)==='sms')return true;return chrome.permissions.contains({origins:provedor(email)==='outlook'?EstudioOutlook.origins:origins});}
  const destino=email=>'https://mail.google.com/mail/u/?authuser='+encodeURIComponent(email);
  const canonicoGmail=email=>String(email||'').trim().toLowerCase().split('@')[0].split('+')[0].replaceAll('.','');
  function identificarGmail(){
    if(location.origin!=='https://mail.google.com')return '';
    const extrair=s=>(String(s||'').match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/ig)||[]).map(s=>s.toLowerCase());
    const titulo=[...new Set(extrair(document.title))];if(titulo.length===1)return titulo[0];
    const visivel=e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const contas=[...new Set([...document.querySelectorAll('a[href*="SignOutOptions"],a[aria-label*="Google"],button[aria-label*="Google"]')].filter(visivel).flatMap(e=>extrair(e.getAttribute('aria-label')||e.getAttribute('title'))))];
    return contas.length===1?contas[0]:'';
  }
  // Encerra só a sessão do Instagram (cookie sessionid) no perfil de cookies da aba. Outros cookies
  // (dados de login salvos, contas lembradas) ficam. true só depois de reler e confirmar que saiu.
  async function encerrarSessao(tabId){
    const store=tabId!=null&&(await chrome.cookies.getAllCookieStores()).find(s=>s.tabIds.includes(tabId));
    const consulta={domain:'instagram.com',...(store?{storeId:store.id}:{})};
    const sessoes=async()=>(await chrome.cookies.getAll(consulta)).filter(c=>c.name==='sessionid'&&c.value!=='');
    for(const c of await sessoes())await chrome.cookies.remove({url:'https://'+String(c.domain||'www.instagram.com').replace(/^\./,'')+(c.path||'/'),name:c.name,...(c.storeId?{storeId:c.storeId}:{})}).catch(()=>null);
    return !(await sessoes()).length;
  }
  async function abrirCadastro(){
    const tabs=await chrome.tabs.query({url:['https://www.instagram.com/*','https://instagram.com/*']}),tab=tabs.find(t=>t.active)||tabs[0];
    // Pedido do dono: no modo Criar conta, a conta aberta é desconectada deste Chrome e o cadastro abre direto.
    if(!await encerrarSessao(tab?.id))throw Error('Não consegui encerrar a sessão do Instagram neste Chrome. Saia da conta no Instagram (Sair / Terminar sessão) e clique em Criar conta de novo.');
    const sessaoAtiva=false,url='https://www.instagram.com/accounts/emailsignup/';
    if(tab){if(!String(tab.url||'').startsWith(url))await chrome.tabs.update(tab.id,{url,active:true});else await chrome.tabs.update(tab.id,{active:true});return {tab:await chrome.tabs.get(tab.id),sessaoAtiva};}
    return {tab:await chrome.tabs.create({url,active:true}),sessaoAtiva};
  }
  async function abrir(j,credencial){
    const provider=provedor(j.config.email)||'gmail';
    if(!await permitido(j.config.email))throw Error('No ícone da extensão, clique em '+(provider==='outlook'?'Permitir Outlook e login Microsoft.':'Permitir acesso ao Gmail e ao login Google.'));
    let tab;if(j.gmail?.tabId)tab=await chrome.tabs.get(j.gmail.tabId).catch(()=>null);
    if(!tab&&provider==='gmail')for(const candidata of await chrome.tabs.query({url:['https://mail.google.com/*']})){
      try{const [r]=await chrome.scripting.executeScript({target:{tabId:candidata.id},func:identificarGmail,args:[]});if(typeof r?.result==='string'&&provedor(r.result)==='gmail'&&canonicoGmail(r.result)===canonicoGmail(j.config.email)){tab=candidata;break;}}catch{}
    }
    if(!tab){
      // "Já estou conectado": abre direto na caixa de entrada, nunca na tela de login.
      const url=provider==='outlook'?(credencial?.pulaLogin?EstudioOutlook.destino(j.config.email):EstudioOutlook.login(j.config.email)):destino(j.config.email);
      tab=await chrome.tabs.create({url,active:false});await chrome.tabs.update(tab.id,{autoDiscardable:false}).catch(()=>{});
    }
    await chrome.tabs.update(tab.id,{autoDiscardable:false}).catch(()=>{});
    j.gmail={...(j.gmail||{}),tabId:tab.id,pulaLogin:!!credencial?.pulaLogin};return tab;
  }
  async function passo(j,credencial,buscarCodigo=false){
    // Número do SMS Bear: o código não passa por caixa nenhuma — o painel consulta o
    // pedido no fornecedor e entrega ao Companion. Nada de abrir e-mail ou login.
    if(provedor(j.config.email)==='sms'||j.lote?.contas?.[j.lote.indice]?.sms===true){j.gmail=j.gmail||{};return buscarCodigo?{esperar:true,sms:true,nota:'Aguardando o SMS do Instagram no número comprado. Mantenha esta tela do Seu Estúdio aberta.'}:{pronto:true,nota:'Número do SMS Bear pronto. Abrindo o cadastro…'};}
    if(provedor(j.config.email)==='hydra'||j.lote?.contas?.[j.lote.indice]?.hydra===true){j.gmail=j.gmail||{};return buscarCodigo?{esperar:true,hydra:true,nota:'Aguardando o código do e-mail comprado via API. Mantenha esta tela do Seu Estúdio aberta.'}:{pronto:true,nota:'E-mail comprado via API pronto. Abrindo o cadastro…'};}
    const tab=await abrir(j,credencial),g=j.gmail;
    // Gmail keeps connections open and a background tab can stay "loading"; after 15 s read it anyway.
    g.carregandoDesde=g.carregandoDesde||Date.now();
    if(tab.status==='loading'&&Date.now()-g.carregandoDesde<15000)return {esperar:true,nota:'Aguardando o Gmail carregar…'};
    const url=tab.url||tab.pendingUrl;if(!url)return {esperar:true,nota:'Aguardando o endereço da aba do Gmail…'};
    const u=new URL(url);
    if(provedor(j.config.email)==='outlook'){
      if(['https://login.live.com','https://login.microsoftonline.com','https://account.live.com'].includes(u.origin)){
        if(credencial?.pulaLogin){
          const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:EstudioOutlook.trocarSemSenha,args:[j.config.email]});
          const result=r?.result||{bloqueado:true,nota:'A Microsoft não respondeu.'};
          if(result.bloqueado&&/apresentou uma etapa adicional/.test(result.nota||'')){
            const tentativas=(g.etapaDesconhecida=(g.etapaDesconhecida||0)+1);
            if(tentativas<=4)return{esperar:true,nota:'Aguardando a tela da Microsoft terminar de carregar…'};
          }else delete g.etapaDesconhecida;
          return result;
        }
        if(!credencial)return{bloqueado:true,credenciais:true,nota:'As credenciais temporárias expiraram. Digite novamente as senhas para continuar.'};
        const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:EstudioOutlook.entrar,args:[j.config.email,credencial.senha,{email:g.emailEnviado,senha:g.senhaEnviada,seg:g.segEnviado,caixaDireta:g.caixaDiretaTentada},credencial.seguranca||'']});
        const result=r?.result||{bloqueado:true,nota:'O login Microsoft não respondeu.'};
        if(result.emailEnviado)g.emailEnviado=Date.now();if(result.senhaEnviada)g.senhaEnviada=Date.now();if(result.segEnviado){g.segEnviado=Date.now();g.segInicio=Date.now()-30000;}
        if(result.abrirCaixa){
          if(g.caixaDiretaTentada)return{bloqueado:true,nota:'A Microsoft ainda pede uma etapa adicional. Conclua na aba do Outlook e continue.'};
          g.caixaDiretaTentada=true;g.carregandoDesde=Date.now();
          await chrome.tabs.update(tab.id,{url:'https://outlook.live.com/mail/0/'});
          return{esperar:true,nota:'Abrindo a caixa de entrada oficial e conferindo a conta informada…'};
        }
        if(result.codigoSeguranca)return codigoSeguranca(j,tab,credencial.seguranca);
        // A mensagem genérica "etapa adicional" às vezes é só a tela da Microsoft ainda carregando
        // (ex.: "Escolha uma conta" aparecendo com animação). Dá algumas voltas antes de pedir ajuda.
        if(result.bloqueado&&/apresentou uma etapa adicional/.test(result.nota||'')){
          const tentativas=(g.etapaDesconhecida=(g.etapaDesconhecida||0)+1);
          if(tentativas<=4)return{esperar:true,nota:'Aguardando a tela da Microsoft terminar de carregar…'};
        }else delete g.etapaDesconhecida;
        return result;
      }
      if(u.origin!=='https://outlook.live.com')return{bloqueado:true,nota:'A aba da Microsoft está em '+u.hostname+', que a extensão ainda não trata. Conclua a etapa na aba e clique em Continuar.'};
      const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:EstudioOutlook.ler,args:[j.config.email,j.inicioConta||j.criadoEm,!!buscarCodigo,g.codigosUsados||[]]});
      const result=r?.result||{esperar:true,nota:'Aguardando os controles do Outlook…'};
      if(result.entrar){
        // Uma leitura isolada de "conta errada" pode ser um estado intermediário da página (painel ainda
        // carregando). Só age na segunda vez seguida, para não encerrar sessão à toa.
        g.entrarSeguidas=(g.entrarSeguidas||0)+1;
        if(g.entrarSeguidas<2)return{esperar:true,nota:'Conferindo de novo a identidade da conta no Outlook…'};
        // Outlook aberto com outra conta: 1ª vez abre o login; depois encerra a sessão Microsoft e inicia uma nova.
        const tentativas=g.loginTentativas||0;
        if(tentativas>=3){
          const [c]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:EstudioOutlook.contasVisiveis}).catch(()=>[]);
          const contas=(c?.result||[]).map(x=>x.nome?x.nome+' ('+x.email+')':x.email).join(', ');
          return{bloqueado:true,nota:'Não consegui confirmar sozinho a conta '+j.config.email+' no Outlook.'+(contas?' Contas na tela: '+contas+'.':'')+' Clique na conta '+j.config.email+' (ou "Entrar com uma conta diferente") na aba aberta e depois em Continuar.'};
        }
        g.loginTentativas=tentativas+1;g.loginAberto=true;g.entrarSeguidas=0;delete g.emailEnviado;delete g.senhaEnviada;delete g.caixaDiretaTentada;
        const destinoLogin=EstudioOutlook.login(j.config.email);
        await chrome.tabs.update(tab.id,{url:tentativas===0||credencial?.pulaLogin?destinoLogin:'https://login.live.com/logout.srf?ru='+encodeURIComponent(destinoLogin)});
        return{esperar:true,nota:credencial?.pulaLogin?'Selecione a conta informada na Microsoft para continuar.':tentativas===0?'Abrindo o login Microsoft da conta informada…':'Encerrando a sessão anterior e iniciando uma nova no Outlook…'};
      }
      g.entrarSeguidas=0;
      return result;
    }
    if(u.origin==='https://accounts.google.com'){
      if(credencial?.pulaLogin)return{bloqueado:true,nota:'Você marcou "já estou conectado" para '+j.config.email+', mas o Chrome não está logado nesse Gmail. Entre manualmente na aba ou desmarque a opção e informe a senha.'};
      if(!credencial)return {bloqueado:true,credenciais:true,nota:'As credenciais temporárias expiraram. Digite novamente as senhas para continuar.'};
      const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:loginGoogle,args:[j.config.email,credencial.senha,{email:g.emailEnviado,senha:g.senhaEnviada}]});
      const result=r?.result||{bloqueado:true,nota:'O login Google não respondeu.'};
      if(result.emailEnviado)g.emailEnviado=Date.now();if(result.senhaEnviada)g.senhaEnviada=Date.now();
      return result;
    }
    if(u.origin!=='https://mail.google.com')return {bloqueado:true,nota:'A aba de e-mail saiu do Gmail oficial. Confira a aba antes de continuar.'};
    let r;
    try{[r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:lerGmail,args:[j.config.email,j.inicioConta||j.criadoEm,!!buscarCodigo,!!g.buscaAberta,g.codigosUsados||[]]});}
    catch(e){return {bloqueado:true,nota:'Não consegui ler o Gmail desta aba ('+String(e?.message||e).slice(0,140)+'). Confira se a aba mostra a caixa de entrada de '+j.config.email+' e clique em Continuar.'};}
    const result=r?.result||{esperar:true,nota:'Aguardando os controles do Gmail…'};
    if(result.entrar){
      if(g.loginAberto)return {bloqueado:true,nota:'Entre no Gmail indicado na aba aberta e clique em Continuar.'};
      g.loginAberto=true;
      await chrome.tabs.update(tab.id,{url:'https://accounts.google.com/AddSession?service=mail&Email='+encodeURIComponent(j.config.email)+'&continue='+encodeURIComponent(destino(j.config.email))});
      return {esperar:true,nota:'Abrindo o login de '+j.config.email+' no Google…'};
    }
    if(result.buscar){
      const query='from:(security@mail.instagram.com OR no-reply@mail.instagram.com) to:'+j.config.email+' after:'+Math.floor((j.inicioConta||j.criadoEm)/1000-5);
      g.buscaAberta=true;await chrome.tabs.update(tab.id,{url:destino(j.config.email)+'#search/'+encodeURIComponent(query)});
      return {esperar:true,nota:'Buscando o novo código do Instagram neste Gmail…'};
    }
    return result;
  }
  // Código de segurança da Microsoft enviado ao e-mail de segurança (Gmail do usuário, aberto neste Chrome).
  async function codigoSeguranca(j,tab,seg){
    const g=j.gmail,q='from:(account-security-noreply@accountprotection.microsoft.com) newer_than:1d';
    if(!await chrome.permissions.contains({origins}))return{bloqueado:true,nota:'Para ler o código de segurança, clique no ícone da extensão em Permitir acesso ao Gmail e ao login Google.'};
    if(g.codigoMsEnviado&&Date.now()-g.codigoMsEnviado<45000)return{esperar:true,nota:'Aguardando a Microsoft aceitar o código de segurança…'};
    if(g.codigoMsEnviado)return{bloqueado:true,nota:'A Microsoft não aceitou o código de segurança. Confira a aba e continue.'};
    let gt=g.segTabId?await chrome.tabs.get(g.segTabId).catch(()=>null):null;
    if(!gt){gt=await chrome.tabs.create({url:destino(seg)+'#search/'+encodeURIComponent(q),active:false});g.segTabId=gt.id;await chrome.tabs.update(gt.id,{autoDiscardable:false}).catch(()=>{});return{esperar:true,nota:'Abrindo o Gmail de segurança para ler o código…'};}
    g.segBuscaDesde=g.segBuscaDesde||Date.now();
    if(Date.now()-g.segBuscaDesde>150000)return{bloqueado:true,nota:'O código da Microsoft não chegou ao Gmail de segurança. Confira e clique em Continuar.'};
    let r;try{[r]=await chrome.scripting.executeScript({target:{tabId:gt.id},func:lerCodigoMicrosoft,args:[seg,g.segInicio||Date.now()-120000]});}
    catch(e){return{bloqueado:true,nota:'Não consegui ler o Gmail de segurança ('+String(e?.message||e).slice(0,100)+'). Confira se ele está aberto e entre nele.'};}
    const res=r?.result||{esperar:true,nota:'Aguardando o Gmail de segurança…'};
    if(!res.codigo)return res;
    const [d]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:digitarCodigo,args:[res.codigo]});
    if(!d?.result)return{esperar:true,nota:'Aguardando o campo do código na Microsoft…'};
    g.codigoMsEnviado=Date.now();delete g.segBuscaDesde;chrome.tabs.remove(gt.id).catch(()=>{});delete g.segTabId;
    return{esperar:true,nota:'Código de segurança enviado à Microsoft.'};
  }
  function digitarCodigo(codigo){
    const v=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const definirCampo=(e,val)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,val);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
    const b=[...document.querySelectorAll('[data-testid="primaryButton"],#iNext,#idSIButton9,button[type="submit"],input[type="submit"]')].find(v);
    const digitos=String(codigo).split('');
    // Algumas telas usam uma caixinha por dígito, em vez de um campo só.
    const grupo=[...document.querySelectorAll('input[maxlength="1"]')].filter(v);
    if(grupo.length===digitos.length&&grupo.length>=4){
      grupo.forEach((campo,i)=>{campo.focus?.();definirCampo(campo,digitos[i]);campo.dispatchEvent(new KeyboardEvent('keyup',{key:digitos[i],bubbles:true}));});
      grupo[grupo.length-1].dispatchEvent(new Event('blur',{bubbles:true}));
      if(b)b.click();return true;
    }
    const c=[...document.querySelectorAll('input[name="otc"],input[name="iOttText"],input[autocomplete="one-time-code"],#idTxtBx_SAOTCC_OTC,input[aria-label*="código" i],input[aria-label*="code" i],input[inputmode="numeric"],input[type="tel"],input[type="text"],input:not([type])')].find(v);
    if(!c||!b)return false;
    definirCampo(c,codigo);b.click();return true;
  }
  function lerCodigoMicrosoft(seg,inicio){
    if(location.origin!=='https://mail.google.com')return{bloqueado:true,nota:'Origem de e-mail inválida.'};
    const v=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    if(!document.title.toLowerCase().includes(seg))return{esperar:true,nota:'Conferindo se o Gmail aberto é '+seg+'…'};
    const corpos=[...document.querySelectorAll('.adn .a3s')].filter(v);
    if(corpos.length===1){
      const m=corpos[0].closest('.adn'),remetente=(m.querySelector('.gD[email]')?.getAttribute('email')||'').toLowerCase();
      const quando=Number(m.getAttribute('data-internal-date')||m.querySelector('[data-internal-date]')?.getAttribute('data-internal-date')||0);
      const t=corpos[0].innerText||'',hit=t.match(/(?:c[oó]digo de seguran[cç]a|security code)\s*:?\s*(\d{6})/i);
      if(/microsoft\.com$/.test(remetente)&&hit&&(!quando||quando>=inicio-90000))return{codigo:hit[1],nota:'Código de segurança Microsoft encontrado.'};
    }
    const linha=[...document.querySelectorAll('tr.zA')].filter(v).find(r=>/microsoft/i.test(r.innerText)&&/(c[oó]digo de seguran[cç]a|security code)/i.test(r.innerText));
    if(linha){linha.click();return{esperar:true,nota:'Abrindo o e-mail de segurança da Microsoft…'};}
    return{esperar:true,nota:'Aguardando o código chegar ao Gmail de segurança…'};
  }
  function loginGoogle(email,senha,enviado){
    if(location.origin!=='https://accounts.google.com')return {bloqueado:true,nota:'Origem de login inválida.'};
    const visible=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const set=(el,value)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));};
    const emailAtivo=document.querySelector('[data-email]')?.getAttribute('data-email')||document.querySelector('#profileIdentifier')?.textContent?.trim();
    if(emailAtivo&&/^[^\s@]+@[^\s@]+$/.test(emailAtivo)&&emailAtivo.toLowerCase()!==email)return {bloqueado:true,nota:'O Google está mostrando outra conta. Selecione o Gmail informado antes de continuar.'};
    if(document.querySelector('iframe[src*="recaptcha"],input[name="totpPin"],input[name="idvPin"],input[name="ootpPin"]')||/\/challenge\/(?!pwd(?:\/|$))/.test(location.pathname))return {bloqueado:true,nota:'O Google pediu uma verificação. Resolva a confirmação na aba do Gmail e clique em Continuar.'};
    const erro=[...document.querySelectorAll('[role="alert"],[aria-live="assertive"]')].find(e=>visible(e)&&e.textContent.trim());
    if(erro)return {bloqueado:true,nota:'O Google informou um erro no login. Confira a mensagem diretamente na aba.'};
    const id=document.querySelector('input[type="email"]');
    if(visible(id)){
      if(enviado.email&&Date.now()-enviado.email<45000)return {esperar:true,nota:'Aguardando o Google avançar após o e-mail…'};
      if(enviado.email)return {bloqueado:true,nota:'O Google não avançou após o e-mail. Confira a aba de login.'};
      const next=document.querySelector('#identifierNext button,#identifierNext');if(!next||next.disabled)return {esperar:true,nota:'Aguardando o campo de e-mail do Google…'};
      set(id,email);next.click();return {esperar:true,emailEnviado:true,nota:'E-mail preenchido no login Google. Aguardando a senha…'};
    }
    const pw=[...document.querySelectorAll('input[type="password"]')].find(visible);
    if(pw){
      if(!emailAtivo||emailAtivo.toLowerCase()!==email)return {bloqueado:true,nota:'Não consegui confirmar o Gmail desta tela de senha. Confira a conta no Google.'};
      if(enviado.senha&&Date.now()-enviado.senha<45000)return {esperar:true,nota:'Aguardando o Google confirmar a senha…'};
      if(enviado.senha)return {bloqueado:true,nota:'O Google não confirmou o login. Confira a senha ou a verificação na aba.'};
      const next=document.querySelector('#passwordNext button,#passwordNext');if(!next||next.disabled)return {esperar:true,nota:'Aguardando o botão de login do Google…'};
      set(pw,senha);next.click();return {esperar:true,senhaEnviada:true,nota:'Senha preenchida no Google. Aguardando o acesso ao Gmail…'};
    }
    const account=[...document.querySelectorAll('[data-identifier]')].find(e=>visible(e)&&e.getAttribute('data-identifier')?.toLowerCase()===email);
    if(account){account.click();return {esperar:true,nota:'Selecionando o Gmail informado…'};}
    return {bloqueado:true,nota:'O Google apresentou uma etapa adicional. Conclua o login na aba aberta e continue.'};
  }
  function lerGmail(email,inicio,buscar,buscaAberta,usadosLista){
    const usados=new Set((Array.isArray(usadosLista)?usadosLista:[]).map(String));
    if(location.origin!=='https://mail.google.com')return {bloqueado:true,nota:'Origem de e-mail inválida.'};
    const visible=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const extrair=s=>(String(s||'').match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/ig)||[]).map(s=>s.toLowerCase());
    const titulo=[...new Set(extrair(document.title))];
    const contas=[...new Set([...document.querySelectorAll('a[href*="SignOutOptions"],a[aria-label*="Google"],button[aria-label*="Google"]')].filter(visible).flatMap(e=>extrair(e.getAttribute('aria-label')||e.getAttribute('title'))))];
    const atual=titulo.length===1?titulo[0]:contas.length===1?contas[0]:'';
    const canonico=e=>String(e||'').toLowerCase().split('@')[0].split('+')[0].replaceAll('.','');
    if(!atual)return {esperar:true,nota:'Conferindo qual conta está aberta no Gmail…'};
    if(!/^[^@]+@(?:gmail|googlemail)\.com$/.test(atual)||canonico(atual)!==canonico(email))return {entrar:true};
    if(!buscar)return {pronto:true,nota:'Gmail confirmado: '+email+'. Iniciando o cadastro no Instagram…'};
    const esperado='after:'+Math.floor(inicio/1000-5),query=decodeURIComponent(location.hash);
    if(!buscaAberta||!query.startsWith('#search/')||!query.includes(esperado)||!query.includes('to:'+email)||!query.includes('from:(security@mail.instagram.com OR no-reply@mail.instagram.com)'))return {buscar:true};
    // Fast path: Instagram puts the code in the subject ("740690 is your Instagram code"), so read the list row.
    // Only the newest matching row from Instagram, addressed to this inbox and not older than this signup, is accepted.
    const padrao=/(?:^|\D)(\d{6})\s+(?:is your Instagram code|é seu código do Instagram|e seu codigo do Instagram)|código do Instagram[^\d]{0,24}(\d{6})/i;
    for(const row of [...document.querySelectorAll('tr.zA')].filter(visible)){
      const t=row.innerText||'',hit=t.match(padrao);
      if(!hit||!/instagram/i.test(t.split('\n')[0]+' '+(row.querySelector('.yW')?.innerText||'')))continue;
      if(/(?:signed up|sign up|cadastr)/i.test(t)&&!t.toLowerCase().includes(email.split('@')[0]))continue;
      const quando=[...row.querySelectorAll('span[title]')].map(s=>Date.parse(s.getAttribute('title'))).find(n=>!Number.isNaN(n));
      if(quando&&quando<inicio-90000)continue;if(usados.has(hit[1]||hit[2]))continue;
      return {codigo:hit[1]||hit[2],nota:'Código encontrado no assunto do e-mail do Instagram.'};
    }
    const bodies=[...document.querySelectorAll('.adn .a3s')].filter(visible);
    if(bodies.length===1){
      const message=bodies[0].closest('.adn'),sender=message.querySelector('.gD[email]')?.getAttribute('email')?.toLowerCase();
      const recipients=[...message.querySelectorAll('[email]')].map(e=>e.getAttribute('email')?.toLowerCase());
      if(!/^[^@]+@(?:mail\.)?instagram\.com$/.test(sender||'')||!recipients.includes(email))return {bloqueado:true,nota:'Não consegui conferir o remetente e o destinatário do código. Expanda os detalhes da mensagem no Gmail.'};
      const timestamp=message.getAttribute('data-internal-date')||message.querySelector('[data-internal-date]')?.getAttribute('data-internal-date');
      if(timestamp&&Number(timestamp)<inicio-5000){const linha=[...document.querySelectorAll('tr.zA')].find(visible);if(linha){linha.click();return {esperar:true,nota:'A mensagem aberta é de um cadastro anterior. Abrindo a mais nova…'};}return {esperar:true,semMensagem:true,nota:'Aguardando o novo código do Instagram chegar ao Gmail…'};}
      const text=bodies[0].innerText||'',codes=[...new Set([...text.matchAll(/(?:^|\D)(\d{6})(?=\D|$)/g)].map(m=>m[1]))];
      if(!/instagram/i.test(text)||!/c[oó]digo|code|confirm|verifica/i.test(text)||codes.length!==1)return {bloqueado:true,nota:'Não consegui identificar um único código nesta mensagem. Cole o código no Maturador.'};
      if(usados.has(codes[0]))return {esperar:true,semMensagem:true,nota:'Esse código já foi usado. Aguardando o novo código do Instagram…'};
      return {codigo:codes[0],nota:'Código encontrado na mensagem do cadastro atual.'};
    }
    const row=[...document.querySelectorAll('.zA')].find(visible);
    if(row){row.click();return {esperar:true,nota:'Abrindo a mensagem de confirmação mais recente…'};}
    return {esperar:true,semMensagem:true,nota:'Aguardando a mensagem de confirmação chegar ao Gmail…'};
  }
  // Modo Criar conta: a sessão do Instagram é encerrada (encerrarSessao) antes de cada cadastro; Maturar conta nunca desloga.
  // Lê, nas abas já logadas, quais Gmail/Outlook estão conectados. Não digita e-mail nem senha.
  // Lê as contas Microsoft do Chrome: abre o menu do avatar (se estiver fechado), lê o painel e fecha.
  async function identificarOutlook(){
    // Roda em todos os quadros da aba; só lê os da própria Microsoft.
    if(!['https://outlook.live.com','https://login.live.com','https://account.live.com','https://login.microsoftonline.com'].includes(location.origin))return null;
    // Procura também dentro de componentes isolados (shadow DOM).
    const todos=sel=>{const saida=[],andar=raiz=>{saida.push(...raiz.querySelectorAll(sel));for(const e of raiz.querySelectorAll('*'))if(e.shadowRoot)andar(e.shadowRoot);};andar(document);return saida;};
    const emails=s=>(String(s||'').match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/ig)||[]).map(s=>s.toLowerCase());
    const visivel=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const espera=ms=>new Promise(r=>setTimeout(r,ms));
    const achados=[],add=email=>{if(email&&!achados.some(x=>x.email===email))achados.push({email,nome:''});};
    for(const email of emails(document.title))add(email);
    for(const e of todos('#mectrl_currentAccount_secondary,#mectrl_currentAccount_primary,[data-testid="account-email"]').filter(visivel))for(const email of emails(e.textContent))add(email);
    const gatilho=()=>todos('#O365_MainLink_Me,#mectrl_main_trigger,[data-testid="mectrl_main_trigger"],#meInitialsButton,#mePhotoButton,#meControl,[data-testid="meControl"],button[aria-label*="Account manager" i],button[aria-label*="Gerenciador de contas" i],button[aria-label*="Gestor de contas" i]').find(visivel);
    const marcador=()=>todos('button,a,div,span').find(e=>visivel(e)&&!e.children.length&&/^(terminar sess[ãa]o|sign out)$/i.test(String(e.textContent||'').trim()));
    let aberto=marcador(),abrimos=false;
    if(!aberto){
      const t=gatilho();
      if(t){t.click();abrimos=true;for(let i=0;i<20&&!aberto;i++){await espera(200);aberto=marcador();}}
    }
    if(aberto){
      // Sobe só até o painel da conta (curto, com poucos e-mails), nunca até a caixa de entrada.
      let painel=aberto;
      for(let n=aberto.parentElement,i=0;n&&n!==document.body&&i<8;n=n.parentElement,i++){
        const t=String(n.innerText||'');if(t.length>1500||emails(t).length>8)break;
        if(t.length>String(painel.innerText||'').length)painel=n;
      }
      for(const email of emails(painel.innerText))add(email);
      if(abrimos){
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));
        await espera(200);
        const t=gatilho();if(marcador()&&t)t.click();
      }
    }
    return {contas:achados,avatar:!!gatilho(),menu:!!aberto};
  }
  async function contasConectadas(){
    const achadas=[],diag=[];
    const add=(email,nome='',meta={})=>{const e=String(email||'').trim().toLowerCase(),p=provedor(e);if(!p||achadas.some(x=>x.email===e))return;achadas.push({provedor:p,email:e,nome:String(nome||'').replace(/\s+/g,' ').trim().slice(0,60),...(meta.origem==='seletor'?{origem:'seletor',sessaoConfirmada:false}:{})});};
    const permGmail=await chrome.permissions.contains({origins});
    if(!permGmail)diag.push('Gmail: sem permissão. Clique no ícone da extensão e em "Permitir Gmail e login Google".');
    else{
      const abas=await chrome.tabs.query({url:['https://mail.google.com/*']}).catch(()=>[]);
      let lidas=0;
      for(const t of abas){try{const [r]=await chrome.scripting.executeScript({target:{tabId:t.id},func:identificarGmail,args:[]});if(r?.result){add(r.result);lidas++;}}catch{}}
      diag.push(abas.length?'Gmail: '+abas.length+' aba(s) aberta(s), conta lida em '+lidas+'.':'Gmail: nenhuma aba do Gmail aberta neste Chrome.');
    }
    const permOutlook=await chrome.permissions.contains({origins:EstudioOutlook.origins});
    if(!permOutlook)diag.push('Outlook: sem permissão. Clique no ícone da extensão e em "Permitir Outlook e login Microsoft".');
    else{
      const abas=await chrome.tabs.query({url:['https://outlook.live.com/*','https://login.live.com/*','https://account.live.com/*','https://login.microsoftonline.com/*']}).catch(()=>[]);
      let lidas=0,avatar=false,menu=false,quadros=0,erro='';
      for(const t of abas){
        try{
          const resultados=await chrome.scripting.executeScript({target:{tabId:t.id,allFrames:true},func:identificarOutlook,args:[]});
          const antes=achadas.length;
          for(const {result:r} of resultados){if(!r)continue;quadros++;avatar=avatar||r.avatar;menu=menu||r.menu;for(const c of r.contas)add(c.email,c.nome);}
          if(achadas.length===antes&&globalThis.EstudioEmailReader){
            let extras;const cmd={func:EstudioEmailReader.lerCaixaInstagram,args:[{abrirMenu:true,lerCodigos:false}]};
            try{extras=await chrome.scripting.executeScript({...cmd,target:{tabId:t.id,allFrames:true}});}catch{extras=await chrome.scripting.executeScript({...cmd,target:{tabId:t.id}});}
            for(const {result:r} of extras){if(!r)continue;avatar=avatar||r.avatar;menu=menu||r.menu;for(const c of r.contas||[])add(c.email,c.nome);}
          }
          if(achadas.length>antes)lidas++;
          const [m]=await chrome.scripting.executeScript({target:{tabId:t.id},func:EstudioOutlook.contasVisiveis});
          for(const c of m?.result||[])add(c.email,c.nome);
        }catch(e){erro=String(e?.message||e).replace(/\S+@\S+\.\w+/g,'[e-mail]').slice(0,140);}
      }
      if(globalThis.EstudioEmailReader&&chrome.tabs.create){
        let seletor;
        try{
          seletor=await chrome.tabs.create({url:'https://login.live.com/login.srf?wa=wsignin1.0&wreply='+encodeURIComponent('https://outlook.live.com/owa/')+'&prompt=select_account',active:false});
          for(let n=0;n<12;n++){
            const tab=await chrome.tabs.get(seletor.id);const u=new URL(tab.url||tab.pendingUrl);
            if(['https://login.live.com','https://login.microsoftonline.com','https://account.live.com'].includes(u.origin)){
              let frames;const cmd={func:EstudioEmailReader.listarContasMicrosoft,args:[]};
              try{frames=await chrome.scripting.executeScript({...cmd,target:{tabId:seletor.id,allFrames:true}});}catch{frames=await chrome.scripting.executeScript({...cmd,target:{tabId:seletor.id}});}
              const cs=frames.flatMap(r=>r.result||[]);for(const c of cs)add(c.email,c.nome,c);if(cs.length){diag.push('Seletor Microsoft: '+cs.length+' conta(s) reconhecida(s). Contas lembradas podem pedir login.');break;}
            }
            await new Promise(r=>setTimeout(r,400));
          }
        }catch{diag.push('Não consegui consultar o seletor Microsoft. Abra o seletor de contas no Outlook e identifique novamente.');}
        finally{if(seletor?.id)await chrome.tabs.remove(seletor.id).catch(()=>{});}
      }
      if(!abas.length)diag.push('Outlook: nenhuma aba do Outlook aberta neste Chrome.');
      else{
        diag.push('Outlook: '+abas.length+' aba(s) aberta(s), conta lida em '+lidas+'. Para ver as outras contas Microsoft, abra o avatar no Outlook e clique em Identificar de novo.');
        if(!achadas.some(c=>c.provedor==='outlook'))diag.push('Pista: avatar '+(avatar?'encontrado':'não encontrado')+', menu '+(menu?'aberto':'não abriu')+', '+quadros+' quadro(s) lido(s).');
        if(erro)diag.push('Erro ao ler a aba: '+erro);
      }
    }
    const nota=(achadas.length?'Escolha um e-mail em Usar minhas contas e continue em Criar contas.':'Nenhuma conta identificada.')+' '+diag.join(' ');
    return {contas:achadas,nota};
  }
  globalThis.EstudioCadastro={validar,guardar,ler,apagar,permitido,abrir,abrirCadastro,encerrarSessao,passo,provedor,contasConectadas,identificarOutlook};
})();

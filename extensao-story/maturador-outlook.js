// Outlook pessoal: executado somente nas origens oficiais com permissão opcional.
// Funções injetadas são independentes: nenhuma senha é gravada na página ou no disco.
(() => {
  const origins=['https://outlook.live.com/*','https://login.live.com/*','https://login.microsoftonline.com/*','https://account.live.com/*'];
  const destino=email=>'https://outlook.live.com/mail/0/?login_hint='+encodeURIComponent(email);
  const login=email=>'https://login.live.com/login.srf?wa=wsignin1.0&wreply='+encodeURIComponent('https://outlook.live.com/owa/')+'&login_hint='+encodeURIComponent(email)+'&prompt=select_account';
  function entrar(email,senha,enviado){
    if(!['https://login.live.com','https://login.microsoftonline.com'].includes(location.origin))return{bloqueado:true,nota:'Conclua a verificação na página oficial da Microsoft e continue.'};
    const visible=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const one=s=>[...document.querySelectorAll(s)].find(visible);
    const text=e=>String(e?.getAttribute('data-username')||e?.textContent||'').trim().toLowerCase();
    const set=(e,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
    if(one('iframe[src*="captcha"],input[name="otc"],input[name="ProofConfirmation"],#idDiv_SAOTCS_Proofs,#idDiv_SAOTCC_Description'))return{bloqueado:true,nota:'A Microsoft pediu uma verificação. Conclua na aba do Outlook e clique em Continuar.'};
    if(one('#usernameError,#passwordError,#errorMessage,[role="alert"]')?.textContent.trim())return{bloqueado:true,nota:'A Microsoft informou um erro. Confira o login diretamente na aba do Outlook.'};
    const next=one('#idSIButton9,button[type="submit"],input[type="submit"]'),id=one('input[name="loginfmt"],input[type="email"]');
    if(id){
      if(enviado.email)return{bloqueado:true,nota:'A Microsoft não avançou após o e-mail. Confira a aba do Outlook.'};
      if(!next||next.disabled)return{esperar:true,nota:'Aguardando o login Microsoft…'};
      set(id,email);next.click();return{esperar:true,emailEnviado:true,nota:'E-mail preenchido na Microsoft. Aguardando a senha…'};
    }
    const pw=one('input[name="passwd"],input[type="password"]');
    if(pw){
      const identidade=one('#displayName,#idDiv_PWD_Username,#userDisplayName,[data-testid="identityBanner"]');
      if(text(identidade)!==email)return{bloqueado:true,nota:'Não consegui confirmar a conta desta tela de senha. Selecione o Outlook informado.'};
      if(enviado.senha)return{bloqueado:true,nota:'A Microsoft não confirmou o login. Confira a senha ou a verificação na aba.'};
      if(!next||next.disabled)return{esperar:true,nota:'Aguardando o botão de login Microsoft…'};
      set(pw,senha);next.click();return{esperar:true,senhaEnviada:true,nota:'Senha preenchida na Microsoft. Aguardando o Outlook…'};
    }
    const account=[...document.querySelectorAll('[data-username]')].find(e=>visible(e)&&text(e)===email);
    if(account){account.click();return{esperar:true,nota:'Selecionando a conta Outlook informada…'};}
    const other=one('#otherTile,[data-test-id="otherTile"]');
    if(other){other.click();return{esperar:true,nota:'Abrindo o login de outra conta Microsoft…'};}
    // Não aceita automaticamente persistência de sessão, termos, recuperação ou verificações.
    return{bloqueado:true,nota:'A Microsoft apresentou uma etapa adicional. Conclua na aba do Outlook e continue.'};
  }
  function ler(email,inicio,buscar){
    if(location.origin!=='https://outlook.live.com')return{bloqueado:true,nota:'Origem de e-mail inválida para o Outlook.'};
    const visible=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const all=s=>[...document.querySelectorAll(s)].filter(visible),one=s=>all(s)[0];
    const emails=s=>(String(s||'').match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/ig)||[]).map(s=>s.toLowerCase());
    const identity=all('#mectrl_currentAccount_secondary,#mectrl_currentAccount_primary,[data-testid="account-email"]');
    const account=one('#O365_MainLink_Me,#mectrl_main_trigger,[data-testid="mectrl_main_trigger"]');
    const active=identity.flatMap(e=>emails(e.textContent));
    if(!active.length)active.push(...emails(account?.getAttribute('aria-label')||''),...emails(document.title));
    if(!active.includes(email)){
      if(active.length)return{entrar:true};
      if(account&&account.getAttribute('aria-expanded')!=='true'){account.click();return{esperar:true,nota:'Conferindo a identidade da conta aberta no Outlook…'};}
      return{esperar:true,nota:'Conferindo a identidade da conta aberta no Outlook…'};
    }
    if(!buscar)return{pronto:true,nota:'Outlook confirmado: '+email+'. Iniciando o cadastro no Instagram…'};
    // Somente mensagem aberta com remetente, destinatário e data verificáveis.
    // Não lê códigos de previews da caixa de entrada, onde esses dados são incompletos.
    const bodies=all('[role="document"],.allowTextSelection[data-testid="message-body"],div[id^="UniqueMessageBody"]');
    const leaves=bodies.filter(b=>!bodies.some(other=>other!==b&&b.contains(other)));
    if(leaves.length>1)return{bloqueado:true,nota:'Abra somente a nova mensagem de confirmação do Instagram; recolha as outras mensagens da conversa no Outlook.'};
    const body=leaves[0];
    if(body){
      const message=body.closest('[data-convid], [data-testid="message"], [role="article"], article, [aria-label="Reading Pane"], [aria-label="Painel de Leitura"], [role="region"]');
      if(!message)return{bloqueado:true,nota:'Expanda os detalhes da mensagem do Instagram no Outlook para conferir remetente, destinatário e data.'};
      const sender=message.querySelector('[data-testid="message-from"],[data-test-id="message-from"],[data-testid="sender-email"],.ms-Persona-primaryText [email],[aria-label^="From:"],[aria-label^="De:"]');
      const senderEmail=String(sender?.getAttribute('email')||sender?.getAttribute('data-email')||emails(sender?.getAttribute('aria-label')||sender?.textContent)[0]||'').toLowerCase();
      const recipients=[...message.querySelectorAll('[data-testid="message-to"],[data-test-id="message-to"],[data-testid="recipient-email"],[aria-label^="To:"],[aria-label^="Para:"]')].flatMap(e=>emails(e.getAttribute('email')||e.getAttribute('data-email')||e.getAttribute('aria-label')||e.textContent));
      if(!/^[^@]+@(?:mail\.)?instagram\.com$/.test(senderEmail)||!recipients.includes(email))return{bloqueado:true,nota:'Expanda os detalhes do e-mail no Outlook: preciso confirmar o remetente Instagram e o destinatário desta conta.'};
      const time=message.querySelector('time[datetime],[data-testid="message-date"]'),raw=time?.getAttribute('datetime')||time?.getAttribute('title')||time?.textContent||'',when=Date.parse(raw);
      if(!Number.isFinite(when))return{bloqueado:true,nota:'Não consegui confirmar a data desta mensagem no Outlook. Expanda os detalhes ou cole o código no Maturador.'};
      if(when<inicio-5000)return{bloqueado:true,nota:'A mensagem aberta é anterior ao cadastro atual. Abra o novo código no Outlook.'};
      const content=String(body.innerText||''),codes=[...new Set([...content.matchAll(/(?:^|\D)(\d{6})(?=\D|$)/g)].map(m=>m[1]))];
      if(!/instagram/i.test(content)||!/c[oó]digo|code|confirm|verifica/i.test(content)||codes.length!==1)return{bloqueado:true,nota:'Não consegui identificar um único código nesta mensagem. Cole o código no Maturador.'};
      return{codigo:codes[0],nota:'Código encontrado na mensagem do cadastro atual no Outlook.'};
    }
    const search=one('input[aria-label="Search"],input[aria-label="Pesquisar"],input[placeholder="Search"],input[placeholder="Pesquisar"],input[role="combobox"]');
    const query='from:(security@mail.instagram.com OR no-reply@mail.instagram.com) to:'+email+' received:>='+new Date(inicio-5000).toISOString().slice(0,10);
    if(search&&search.value!==query){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,query);search.dispatchEvent(new Event('input',{bubbles:true}));search.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true}));search.dispatchEvent(new KeyboardEvent('keyup',{key:'Enter',code:'Enter',bubbles:true}));return{esperar:true,nota:'Buscando o novo código do Instagram no Outlook…'};}
    if(!search||search.value!==query)return{bloqueado:true,nota:'Abra no Outlook a mensagem de confirmação recebida agora e clique em Continuar.'};
    const row=all('[role="option"],[role="listitem"]').find(e=>/instagram/i.test(e.innerText||'')&&/\b\d{6}\b/.test(e.innerText||''));
    if(row){row.click();return{esperar:true,nota:'Abrindo a mensagem do Instagram no Outlook…'};}
    return{esperar:true,semMensagem:true,nota:'Aguardando a confirmação chegar ao Outlook…'};
  }
  globalThis.EstudioOutlook={origins,destino,login,entrar,ler};
})();

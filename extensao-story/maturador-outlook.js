// Outlook pessoal: executado somente nas origens oficiais com permissão opcional.
// Funções injetadas são independentes: nenhuma senha é gravada na página ou no disco.
(() => {
  const origins=['https://outlook.live.com/*','https://login.live.com/*','https://login.microsoftonline.com/*','https://account.live.com/*'];
  const destino=email=>'https://outlook.live.com/mail/0/?login_hint='+encodeURIComponent(email);
  const login=email=>'https://login.live.com/login.srf?wa=wsignin1.0&wreply='+encodeURIComponent('https://outlook.live.com/owa/')+'&login_hint='+encodeURIComponent(email)+'&prompt=select_account';
  function entrar(email,senha,enviado,seguranca){
    if(!['https://login.live.com','https://login.microsoftonline.com','https://account.live.com'].includes(location.origin))return{bloqueado:true,nota:'Conclua a verificação na página oficial da Microsoft e continue.'};
    const visible=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const one=s=>[...document.querySelectorAll(s)].find(visible);
    const text=e=>String(e?.getAttribute('data-username')||e?.textContent||'').trim().toLowerCase();
    const set=(e,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};
    const todos=s=>[...document.querySelectorAll(s)].filter(visible);
    const porTexto=re=>todos('button,a,[role="button"],input[type="submit"],input[type="button"]').find(e=>re.test(String(e.innerText||e.value||e.getAttribute('aria-label')||'').trim()));
    const corpo=String(document.body?.innerText||'').toLowerCase();
    const primario=one('[data-testid="primaryButton"],#iNext,#idSIButton9,button[type="submit"],input[type="submit"]');
    const campoCodigo=one('input[name="otc"],input[name="iOttText"],input[autocomplete="one-time-code"],#idTxtBx_SAOTCC_OTC,input[aria-label*="código" i],input[aria-label*="code" i],input[inputmode="numeric"],input[type="tel"]')||(/(insira|digite|enter)[^.]{0,40}(c[oó]digo|code)|c[oó]digo de (verifica|seguran)|verify your (email|identity)|verifique seu e-?mail/.test(corpo)?one('input[type="text"],input:not([type])'):null);
    // A caixa pode já estar acessível após a senha, apesar do convite para cadastrar recuperação.
    // Tenta a rota oficial uma vez. Código obrigatório e CAPTCHA continuam aguardando validação.
    const protecaoOpcional=/ajude a proteger|help us protect|proteger sua conta|adicione um endere[cç]o de e-?mail|add (an )?email/.test(corpo);
    const desafio=one('iframe[src*="captcha"],input[name="ProofConfirmation"],#idDiv_SAOTCS_Proofs,#idDiv_SAOTCC_Description');
    if(enviado.senha&&!enviado.caixaDireta&&protecaoOpcional&&!campoCodigo&&!desafio)
      return{abrirCaixa:true,esperar:true,nota:'Conferindo se a caixa de entrada já está disponível após o login…'};
    // Etapas pós-login que a Microsoft intercala: termos, "continuar conectado", segurança da conta.
    if(/atualizando\s+os\s+nossos\s+termos|atualizamos\s+o\s+contrato|updating\s+our\s+terms|we.?re\s+updating\s+our\s+terms/.test(corpo)&&(primario||porTexto(/^(avan[cç]ar|next|aceitar|accept|continuar)$/i))){(primario||porTexto(/^(avan[cç]ar|next|aceitar|accept|continuar)$/i)).click();return{esperar:true,nota:'Aceitando a atualização de termos da Microsoft…'};}
    if(/continuar conectado|stay signed in/.test(corpo)){const sim=one('#idSIButton9')||porTexto(/^(sim|yes)$/i)||primario;if(sim){sim.click();return{esperar:true,nota:'Mantendo a conta Microsoft conectada…'};}}
    if(/(informa[cç][oõ]es de seguran[cç]a|security info).*(adicionad|added)|(adicionad|added).*(informa[cç][oõ]es de seguran[cç]a|security info)/s.test(corpo)&&(primario||porTexto(/^(ok|conclu[ií]do|done|avan[cç]ar|next)$/i))){(porTexto(/^(ok|conclu[ií]do|done)$/i)||primario).click();return{esperar:true,nota:'Segurança da conta Microsoft concluída.'};}
    if(campoCodigo&&seguranca)return{codigoSeguranca:true,nota:'Buscando o código de segurança no seu e-mail de segurança…'};
    if(/ajude a proteger|help us protect|proteger sua conta/.test(corpo)&&!campoCodigo){
      if(seguranca){const add=porTexto(/adicionar e-?mail|add email|add an email/i)||primario;if(add){add.click();return{esperar:true,nota:'Abrindo a adição do e-mail de segurança…'};}}
      const pular=porTexto(/ignorar|pular|agora n[aã]o|skip|not now|cancelar/i);
      if(pular){pular.click();return{esperar:true,nota:'Pulando a proteção opcional da conta…'};}
      return{bloqueado:true,nota:'A Microsoft pediu um e-mail de segurança. Informe o e-mail de segurança no formulário ou conclua na aba.'};
    }
    if(seguranca&&(/\/proofs\//i.test(location.pathname)||/adicione um endere[cç]o de e-?mail|add (an )?email/.test(corpo))&&!campoCodigo){
      const campo=one('input[type="email"],input[name="EmailAddress"],input[type="text"]');
      if(campo){
        if(enviado.seg&&Date.now()-enviado.seg<45000)return{esperar:true,nota:'Aguardando a Microsoft enviar o código de segurança…'};
        if(enviado.seg)return{bloqueado:true,nota:'A Microsoft não avançou após o e-mail de segurança. Confira a aba.'};
        if(!primario||primario.disabled)return{esperar:true,nota:'Aguardando o botão do e-mail de segurança…'};
        set(campo,seguranca);primario.click();return{esperar:true,segEnviado:true,nota:'E-mail de segurança informado. Aguardando o código…'};
      }
    }
    if(campoCodigo||one('iframe[src*="captcha"],input[name="ProofConfirmation"],#idDiv_SAOTCS_Proofs,#idDiv_SAOTCC_Description'))return{bloqueado:true,nota:'A Microsoft pediu uma verificação. Conclua na aba do Outlook e clique em Continuar.'};
    if(one('#usernameError,#passwordError,#errorMessage,[role="alert"]')?.textContent.trim())return{bloqueado:true,nota:'A Microsoft informou um erro. Confira o login diretamente na aba do Outlook.'};
    const next=one('#idSIButton9,button[type="submit"],input[type="submit"]'),id=one('input[name="loginfmt"],input[type="email"]');
    if(id){
      if(enviado.email&&Date.now()-enviado.email<45000)return{esperar:true,nota:'Aguardando a Microsoft avançar após o e-mail…'};
      if(enviado.email)return{bloqueado:true,nota:'A Microsoft não avançou após o e-mail. Confira a aba do Outlook.'};
      if(!next||next.disabled)return{esperar:true,nota:'Aguardando o login Microsoft…'};
      set(id,email);next.click();return{esperar:true,emailEnviado:true,nota:'E-mail preenchido na Microsoft. Aguardando a senha…'};
    }
    const pw=one('input[name="passwd"],input[type="password"]');
    if(pw){
      const identidade=one('#displayName,#idDiv_PWD_Username,#userDisplayName,[data-testid="identityBanner"]');
      if(text(identidade)!==email)return{bloqueado:true,nota:'Não consegui confirmar a conta desta tela de senha. Selecione o Outlook informado.'};
      if(enviado.senha&&Date.now()-enviado.senha<45000)return{esperar:true,nota:'Aguardando a Microsoft confirmar a senha…'};
      if(enviado.senha)return{bloqueado:true,nota:'A Microsoft não confirmou o login. Confira a senha ou a verificação na aba.'};
      if(!next||next.disabled)return{esperar:true,nota:'Aguardando o botão de login Microsoft…'};
      set(pw,senha);next.click();return{esperar:true,senhaEnviada:true,nota:'Senha preenchida na Microsoft. Aguardando o Outlook…'};
    }
    // Clique de verdade no cartão inteiro (a Microsoft ignora .click() no texto interno do cartão).
    const clicar=e=>{
      let alvo=e;
      for(let n=e;n&&n!==document.body;n=n.parentElement){const r=n.getBoundingClientRect();if(r.width>=180&&r.height>=36&&r.height<=140&&(n.matches('button,[role="button"],a,[role="option"],[role="listitem"],li,[tabindex]')||getComputedStyle(n).cursor==='pointer')){alvo=n;break;}}
      const r=alvo.getBoundingClientRect(),o={bubbles:true,cancelable:true,view:window,clientX:r.left+r.width/2,clientY:r.top+r.height/2,button:0};
      alvo.focus?.();
      for(const t of['pointerdown','mousedown','pointerup','mouseup'])alvo.dispatchEvent(new(t.startsWith('pointer')?PointerEvent:MouseEvent)(t,o));
      alvo.click();
    };
    // Tela "Escolha uma conta\": clica na conta certa; se ela não estiver na lista, entra com uma conta diferente.
    // Cartão da conta já conectada ("Escolha uma conta"): aceita o e-mail dentro de um texto maior
    // (nome + e-mail, "Conectado"), em aria-label/title, ou com espaços invisíveis no meio.
    const limpo=v=>String(v||'').replace(/[​-‏‪-‮⁠﻿]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
    const temEmail=v=>new RegExp('(^|[^a-z0-9._%+-])'+email.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[^a-z0-9.-])').test(limpo(v));
    const account=[...document.querySelectorAll('[data-username],[data-email]')].find(e=>visible(e)&&limpo(e.getAttribute('data-username')||e.getAttribute('data-email'))===email)
      ||todos('div,span,small,p,button,a,[role="button"],[role="option"],[role="listitem"],li,[tabindex]').filter(e=>(temEmail(e.textContent)&&String(e.textContent||'').length<220)||temEmail(e.getAttribute('aria-label'))||temEmail(e.getAttribute('title'))).filter(e=>!/entrar com uma conta diferente|usar outra conta|use another account|sign in with a different account/i.test(String(e.textContent||''))).sort((a,b)=>String(a.textContent||'').length-String(b.textContent||'').length).map(e=>e.closest('button,[role="button"],a,[role="option"],[role="listitem"],[tabindex],li')||e)[0];
    if(account){clicar(account);return{esperar:true,nota:'Selecionando a conta Outlook informada…'};}
    const other=one('#otherTile,[data-test-id="otherTile"]')||porTexto(/entrar com uma conta diferente|usar outra conta|use another account|sign in with a different account|sign in with another account/i)||todos('div,span,li').filter(e=>/^(entrar com uma conta diferente|usar outra conta|use another account)$/i.test(String(e.textContent||'').trim())).map(e=>e.closest('button,[role="button"],a,[role="listitem"],[tabindex],li')||e)[0];
    if(other){clicar(other);return{esperar:true,nota:'Entrando com a conta '+email+'…'};}
    // Não aceita automaticamente persistência de sessão, termos, recuperação ou verificações.
    return{bloqueado:true,nota:'A Microsoft apresentou uma etapa adicional. Conclua na aba do Outlook e continue.'};
  }
  function ler(email,inicio,buscar,usadosLista){
    if(location.origin!=='https://outlook.live.com')return{bloqueado:true,nota:'Origem de e-mail inválida para o Outlook.'};
    const visible=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const all=s=>[...document.querySelectorAll(s)].filter(visible),one=s=>all(s)[0];
    const emails=s=>(String(s||'').match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/ig)||[]).map(s=>s.toLowerCase());
    const identity=all('#mectrl_currentAccount_secondary,#mectrl_currentAccount_primary,[data-testid="account-email"]');
    const account=one('#O365_MainLink_Me,#mectrl_main_trigger,[data-testid="mectrl_main_trigger"]');
    const active=identity.flatMap(e=>emails(e.textContent));
    if(!active.length)active.push(...emails(account?.getAttribute('aria-label')||''),...emails(document.title));
    // Outlook novo: o nome da conta aparece (às vezes truncado com “…”) no topo da árvore de pastas.
    // Só olha a árvore de pastas: e-mails de remetentes na lista de mensagens nunca contam como conta aberta.
    if(!active.length){
      for(const e of all('[role="tree"] *,[role="treeitem"]')){
        if(e.children.length)continue;
        const t=String(e.textContent||'').trim().toLowerCase();
        if(!/^[a-z0-9._+-]{4,}@/.test(t))continue;
        const cortado=t.match(/^([a-z0-9._+-]+@[a-z0-9.-]*)(?:…|\.\.\.)$/);
        if(cortado)active.push(email.startsWith(cortado[1])?email:'outra-conta');
        else active.push(...emails(t));
        break;
      }
    }
    // Painel de conta (avatar no topo): já aberto, ou abre para conferir, com o texto
    // "Terminar sessão" / "Iniciar sessão com uma conta diferente" que só existe nele.
    if(!active.length){
      const marcador=all('button,a,div,span').find(e=>/terminar sess[ãa]o|sign\s*out|iniciar sess[ãa]o com uma conta difere|sign in with a different account/i.test(String(e.textContent||'').trim()));
      if(marcador){
        let painel=marcador;for(let n=marcador,i=0;n&&n!==document.body&&i<6;n=n.parentElement,i++)if(n.innerText&&n.innerText.length>painel.innerText.length)painel=n;
        // Este painel lista a conta atual e também outras contas já conhecidas neste navegador
        // (sem precisar de senha de novo). Se a conta pedida estiver ali, troca direto para ela.
        const linha=[...painel.querySelectorAll('div,span,small,p,button,a')].find(e=>!e.children.length&&emails(e.textContent)[0]===email);
        if(linha){
          const clicavel=linha.closest('button,[role="button"],a,[role="listitem"],[tabindex],li')||linha.parentElement;
          const r=clicavel.getBoundingClientRect(),o={bubbles:true,cancelable:true,view:window,clientX:r.left+r.width/2,clientY:r.top+r.height/2,button:0};
          clicavel.focus?.();for(const t of['pointerdown','mousedown','pointerup','mouseup'])clicavel.dispatchEvent(new(t.startsWith('pointer')?PointerEvent:MouseEvent)(t,o));clicavel.click();
          return{esperar:true,nota:'Trocando para a conta '+email+' já conhecida neste navegador…'};
        }
        const achados=emails(painel.innerText);
        if(achados.length===1)active.push(achados[0]);
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));
      }else if(account){account.click();return{esperar:true,nota:'Conferindo a conta pelo menu do Outlook…'};}
    }
    // Janelas de dicas/promoções cobrem a tela e travam a leitura: fecha só as claramente opcionais.
    const dica=all('button').find(b=>/^(n[aã]o tenho interesse|not interested)$/i.test(String(b.innerText||'').trim()));
    if(dica&&!active.length){dica.click();return{esperar:true,nota:'Fechando um aviso do Outlook…'};}
    if(!active.includes(email)){
      if(active.length)return{entrar:true};
      if(account&&account.getAttribute('aria-expanded')!=='true'){account.click();return{esperar:true,nota:'Conferindo a identidade da conta aberta no Outlook…'};}
      return{esperar:true,nota:'Conferindo a identidade da conta aberta no Outlook…'};
    }
    if(!buscar)return{pronto:true,nota:'Outlook confirmado: '+email+'. Iniciando o cadastro no Instagram…'};
    // Somente mensagem aberta com remetente, destinatário e data verificáveis.
    // Não lê códigos de previews da caixa de entrada, onde esses dados são incompletos.
    // Mesmo e-mail em várias contas: códigos já usados nesta caixa nunca são lidos de novo.
    const usados=new Set((Array.isArray(usadosLista)?usadosLista:[]).map(String));
    const bodies=all('[role="document"],.allowTextSelection[data-testid="message-body"],div[id^="UniqueMessageBody"]');
    const leaves=bodies.filter(b=>!bodies.some(other=>other!==b&&b.contains(other)));
    const avaliar=body=>{
      let message=body.closest('[data-convid], [data-testid="message"], [role="article"], article, [aria-label="Reading Pane"], [aria-label="Painel de Leitura"], [role="region"]')||body.parentElement;
      if(!message)return{bloqueado:true,nota:'Expanda os detalhes da mensagem do Instagram no Outlook para conferir remetente, destinatário e data.'};
      // O Outlook pode colocar o corpo numa região interna, separada do cabeçalho.
      // Sobe apenas dentro do painel que contém uma única mensagem aberta.
      for(let n=message.parentElement,i=0;n&&n!==document.body&&i<5;n=n.parentElement,i++){
        const abertos=[...n.querySelectorAll('[role="document"],.allowTextSelection[data-testid="message-body"],div[id^="UniqueMessageBody"]')].filter(visible);
        const unicos=abertos.filter(b=>!abertos.some(outro=>outro!==b&&b.contains(outro)));
        if(unicos.length!==1)break;
        const remetenteVisivel=[...n.querySelectorAll('[email],[data-email],a[href^="mailto:"],button,[role="button"],span')].some(e=>visible(e)&&!body.contains(e)&&/(?:security|no-reply)@mail\.instagram\.com/i.test([e.getAttribute('email'),e.getAttribute('data-email'),e.getAttribute('title'),e.getAttribute('aria-label'),e.textContent].filter(Boolean).join(' ')));
        if(remetenteVisivel||n.querySelector('[data-testid="message-from"],[data-testid="sender-email"],[email],a[href^="mailto:"],button[aria-expanded]')){message=n;break;}
      }
      const cabecalho=[...message.querySelectorAll('[email],[data-email],a[href^="mailto:"],button,[role="button"],[title],[aria-label],time,span')].filter(e=>visible(e)&&!body.contains(e));
      const enderecos=e=>emails([e.getAttribute('email'),e.getAttribute('data-email'),e.getAttribute('href'),e.getAttribute('aria-label'),e.getAttribute('title'),e.textContent].filter(Boolean).join(' '));
      const sender=message.querySelector('[data-testid="message-from"],[data-test-id="message-from"],[data-testid="sender-email"],.ms-Persona-primaryText [email],[aria-label^="From:"],[aria-label^="De:"]');
      const senderEmail=String(sender?.getAttribute('email')||sender?.getAttribute('data-email')||emails(sender?.getAttribute('aria-label')||sender?.textContent)[0]||cabecalho.flatMap(enderecos).find(e=>/^(?:security|no-reply)@mail\.instagram\.com$/.test(e))||'').toLowerCase();
      let recipients=[...message.querySelectorAll('[data-testid="message-to"],[data-test-id="message-to"],[data-testid="recipient-email"],[aria-label^="To:"],[aria-label^="Para:"]')].flatMap(e=>emails(e.getAttribute('email')||e.getAttribute('data-email')||e.getAttribute('aria-label')||e.textContent));
      const content=String(body.innerText||'');
      // O cabeçalho recolhido mostra apenas "Para: Você". O rodapé da mensagem oficial
      // também identifica explicitamente o destinatário, sem usar e-mails de outras linhas da caixa.
      if(!recipients.length){const rodape=content.match(/(?:this message was sent to|esta mensagem foi enviada para)\s+([a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,})/i);if(rodape)recipients=[rodape[1].toLowerCase().replace(/\.$/,'')];}
      if(!/^[^@]+@(?:mail\.)?instagram\.com$/.test(senderEmail)||!recipients.includes(email))return{bloqueado:true,nota:'Não consegui conferir a mensagem desta conta. Abra o novo e-mail do Instagram ou cole o código no Maturador.'};
      const time=message.querySelector('time[datetime],[data-testid="message-date"]');
      const dataCabecalho=cabecalho.flatMap(e=>[e.getAttribute('title'),e.getAttribute('aria-label'),e.textContent]).find(t=>/\b\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}/.test(t||''));
      const raw=time?.getAttribute('datetime')||time?.getAttribute('title')||time?.textContent||dataCabecalho||'';
      const br=String(raw).match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      const when=br?+new Date(+br[3],+br[2]-1,+br[1],+br[4],+br[5],+(br[6]||0)):Date.parse(raw),precisao=br&&!br[6]?59999:0;
      if(!Number.isFinite(when))return{bloqueado:true,nota:'Não consegui confirmar a data desta mensagem no Outlook. Expanda os detalhes ou cole o código no Maturador.'};
      if(when+precisao<inicio-5000)return{bloqueado:true,nota:'A mensagem aberta é anterior ao cadastro atual. Abra o novo código no Outlook.'};
      const codes=[...new Set([...content.matchAll(/(?:^|\D)(\d{6})(?=\D|$)/g)].map(m=>m[1]))];
      if(!/instagram/i.test(content)||!/c[oó]digo|code|confirm|verifica/i.test(content)||codes.length!==1)return{bloqueado:true,nota:'Não consegui identificar um único código nesta mensagem. Cole o código no Maturador.'};
      return{codigo:codes[0],nota:'Código encontrado na mensagem do cadastro atual no Outlook.'};
    };
    // Linha mais nova da lista com código ainda não usado. O assunto oficial traz o código ("123456 is your Instagram code")
    // e a lista do Outlook mostra só hora:minuto, por isso a janela de tempo considera o minuto inteiro.
    const linhaNova=()=>{const agora=new Date();return all('[role="option"],[role="listitem"],[data-convid]').filter(e=>!e.querySelector('[role="option"],[role="listitem"]')).map(e=>{const t=String(e.innerText||'');const c=t.match(/(?:^|\D)(\d{6})\s+(?:is your Instagram code|é seu código do Instagram|e seu codigo do Instagram)/i);if(!c||usados.has(c[1]))return null;const h=t.match(/(?:^|\s)(\d{1,2}):(\d{2})(?=\s|$)/);if(!h)return null;const d=new Date(agora);d.setHours(+h[1],+h[2],0,0);if(d-agora>3600000)d.setDate(d.getDate()-1);return{e,codigo:c[1],quando:+d,top:e.getBoundingClientRect().top};}).filter(x=>x&&x.quando+59999>=inicio-5000).sort((a,b)=>b.quando-a.quando||a.top-b.top)[0]||null;};
    let problema=null;
    for(const body of leaves){const r=avaliar(body);if(r.codigo&&!usados.has(r.codigo))return r;if(!r.codigo&&!/anterior ao cadastro/.test(r.nota||''))problema=problema||r;}
    const nova=linhaNova();
    if(nova){const q=new Date(nova.quando);return{codigo:nova.codigo,nota:'Código lido no e-mail mais novo do Instagram nesta caixa ('+String(q.getHours()).padStart(2,'0')+':'+String(q.getMinutes()).padStart(2,'0')+').'};}
    if(problema&&leaves.length===1)return problema;
    const search=one('input[aria-label="Search"],input[aria-label="Pesquisar"],input[placeholder="Search"],input[placeholder="Pesquisar"],input[role="combobox"]');
    const query='from:(security@mail.instagram.com OR no-reply@mail.instagram.com) to:'+email+' received:>='+new Date(inicio-5000).toISOString().slice(0,10);
    if(search&&search.value!==query){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,query);search.dispatchEvent(new Event('input',{bubbles:true}));search.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true}));search.dispatchEvent(new KeyboardEvent('keyup',{key:'Enter',code:'Enter',bubbles:true}));return{esperar:true,nota:'Buscando o novo código do Instagram no Outlook…'};}
    if(!search||search.value!==query)return{bloqueado:true,nota:'Abra no Outlook a mensagem de confirmação recebida agora e clique em Continuar.'};
    const row=all('[role="option"],[role="listitem"]').find(e=>/instagram/i.test(e.innerText||'')&&(String(e.innerText||'').match(/\b\d{6}\b/g)||[]).some(c=>!usados.has(c)));
    if(row){row.click();return{esperar:true,nota:'Abrindo a mensagem do Instagram no Outlook…'};}
    return{esperar:true,semMensagem:true,nota:'Aguardando a confirmação chegar ao Outlook…'};
  }
  // Lista as contas que a tela "Escolha uma conta" (ou o painel do avatar) está mostrando agora,
  // só para compor uma mensagem clara quando a extensão não consegue confirmar sozinha.
  function contasVisiveis(){
    const visible=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const emails=s=>(String(s||'').match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/ig)||[]).map(s=>s.toLowerCase());
    // Só varre a página se houver um marcador claro de tela de conta; nunca em cima de uma lista de
    // mensagens, onde e-mails de remetente nunca devem ser confundidos com contas disponíveis.
    const marcador=[...document.querySelectorAll('div,span,p,h1,h2')].find(e=>visible(e)&&/escolha uma conta|choose an account|terminar sess[ãa]o|sign out|iniciar sess[ãa]o com uma conta difere|sign in with a different account/i.test(String(e.textContent||'').trim()));
    if(!marcador)return[];
    const vistos=new Set(),contas=[];
    for(const e of [...document.querySelectorAll('div,span,small,p,button,a')]){
      if(!visible(e)||e.children.length)continue;
      const email=emails(e.textContent)[0];if(!email||vistos.has(email))continue;
      const cartao=e.closest('button,[role="button"],a,[role="listitem"],li')||e.parentElement;
      const nome=[...(cartao?.querySelectorAll('div,span,b,strong')||[])].map(n=>String(n.textContent||'').trim()).find(t=>t&&!t.includes('@')&&t.length<40)||'';
      vistos.add(email);contas.push({email,nome});
    }
    return contas.slice(0,6);
  }
  // Modo "já estou conectado": nunca digita e-mail nem senha. Só trata telas que não pedem
  // credencial (termos, continuar conectado) e troca de conta clicando num cartão já conhecido.
  function trocarSemSenha(email){
    if(!['https://login.live.com','https://login.microsoftonline.com','https://account.live.com'].includes(location.origin))return{bloqueado:true,nota:'Conclua a troca de conta na página oficial da Microsoft e continue.'};
    const visible=e=>!!e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
    const one=s=>[...document.querySelectorAll(s)].find(visible);
    const text=e=>String(e?.getAttribute('data-username')||e?.textContent||'').trim().toLowerCase();
    const todos=s=>[...document.querySelectorAll(s)].filter(visible);
    const porTexto=re=>todos('button,a,[role="button"],input[type="submit"],input[type="button"]').find(e=>re.test(String(e.innerText||e.value||e.getAttribute('aria-label')||'').trim()));
    const corpo=String(document.body?.innerText||'').toLowerCase();
    const primario=one('[data-testid="primaryButton"],#iNext,#idSIButton9,button[type="submit"],input[type="submit"]');
    if(/atualizando\s+os\s+nossos\s+termos|atualizamos\s+o\s+contrato|updating\s+our\s+terms|we.?re\s+updating\s+our\s+terms/.test(corpo)&&(primario||porTexto(/^(avan[cç]ar|next|aceitar|accept|continuar)$/i))){(primario||porTexto(/^(avan[cç]ar|next|aceitar|accept|continuar)$/i)).click();return{esperar:true,nota:'Aceitando a atualização de termos da Microsoft…'};}
    if(/continuar conectado|stay signed in/.test(corpo)){const sim=one('#idSIButton9')||porTexto(/^(sim|yes)$/i)||primario;if(sim){sim.click();return{esperar:true,nota:'Mantendo a conta Microsoft conectada…'};}}
    const clicar=e=>{
      let alvo=e;
      for(let n=e;n&&n!==document.body;n=n.parentElement){const r=n.getBoundingClientRect();if(r.width>=180&&r.height>=36&&r.height<=140&&(n.matches('button,[role="button"],a,[role="option"],[role="listitem"],li,[tabindex]')||getComputedStyle(n).cursor==='pointer')){alvo=n;break;}}
      const r=alvo.getBoundingClientRect(),o={bubbles:true,cancelable:true,view:window,clientX:r.left+r.width/2,clientY:r.top+r.height/2,button:0};
      alvo.focus?.();for(const t of['pointerdown','mousedown','pointerup','mouseup'])alvo.dispatchEvent(new(t.startsWith('pointer')?PointerEvent:MouseEvent)(t,o));alvo.click();
    };
    // Cartão da conta já conectada ("Escolha uma conta"): aceita o e-mail dentro de um texto maior
    // (nome + e-mail, "Conectado"), em aria-label/title, ou com espaços invisíveis no meio.
    const limpo=v=>String(v||'').replace(/[​-‏‪-‮⁠﻿]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
    const temEmail=v=>new RegExp('(^|[^a-z0-9._%+-])'+email.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[^a-z0-9.-])').test(limpo(v));
    const account=[...document.querySelectorAll('[data-username],[data-email]')].find(e=>visible(e)&&limpo(e.getAttribute('data-username')||e.getAttribute('data-email'))===email)
      ||todos('div,span,small,p,button,a,[role="button"],[role="option"],[role="listitem"],li,[tabindex]').filter(e=>(temEmail(e.textContent)&&String(e.textContent||'').length<220)||temEmail(e.getAttribute('aria-label'))||temEmail(e.getAttribute('title'))).filter(e=>!/entrar com uma conta diferente|usar outra conta|use another account|sign in with a different account/i.test(String(e.textContent||''))).sort((a,b)=>String(a.textContent||'').length-String(b.textContent||'').length).map(e=>e.closest('button,[role="button"],a,[role="option"],[role="listitem"],[tabindex],li')||e)[0];
    if(account){clicar(account);return{esperar:true,nota:'Selecionando a conta '+email+' já conectada…'};}
    if(temEmail(document.body?.innerText)&&primario&&!primario.disabled&&!one('input[name="loginfmt"],input[type="email"],input[name="passwd"],input[type="password"]')&&/^(continuar|continue|avan[cç]ar|next|sim|yes|entrar|sign in)$/i.test(String(primario.innerText||primario.value||'').trim())){primario.click();return{esperar:true,nota:'Continuando com a conta '+email+' já conectada…'};}
    if(one('input[name="loginfmt"],input[type="email"],input[name="passwd"],input[type="password"]'))
      return{bloqueado:true,nota:'Você marcou "já estou conectado" para '+email+', mas o Chrome não está logado nessa conta. Entre manualmente na aba do Outlook ou desmarque a opção e informe a senha.'};
    return{bloqueado:true,nota:'A Microsoft apresentou uma etapa adicional. Conclua na aba do Outlook e continue.'};
  }
  globalThis.EstudioOutlook={origins,destino,login,entrar,ler,contasVisiveis,trocarSemSenha};
})();

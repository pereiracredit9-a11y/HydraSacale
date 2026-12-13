(() => {
  if(globalThis.__ESTUDIO_MATURADOR__?.versao==='1.1.7')return;
  const state=globalThis.__ESTUDIO_MATURADOR__={versao:'1.1.7',jobId:null,parado:false,navegacao:null,ocupado:false};
  const visible=e=>!!e && e.getBoundingClientRect().width>0 && e.getBoundingClientRect().height>0 && getComputedStyle(e).visibility!=='hidden';
  const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const text=e=>normal(e?.innerText || e?.getAttribute('aria-label'));
  const espera=ms=>new Promise(r=>setTimeout(r,ms));
  function ativo(id){if(globalThis.__ESTUDIO_MATURADOR__!==state || state.parado || state.jobId!==id)throw Error('Preparação pausada.');}
  async function aguardar(fn,id,ms=10000){const inicio=Date.now();while(Date.now()-inicio<ms){ativo(id);const r=fn();if(r)return r;await espera(250);}return null;}
  function usuario(){
    if(globalThis.EstudioInstagramIdentity)return EstudioInstagramIdentity.usuario(document,location,getComputedStyle);
    const nomes=[...document.querySelectorAll('a[href]')].flatMap(a=>{
      if(!visible(a))return [];
      const m=new URL(a.href,location.origin).pathname.match(/^\/([a-z0-9._]+)\/?$/i);if(!m || /^(explore|reels|direct|accounts|stories|p|reel)$/i.test(m[1]))return [];
      const labels=[a.getAttribute('aria-label'),...[...a.querySelectorAll('img[alt]')].map(i=>i.alt)].filter(Boolean);
      const own=labels.some(l=>normal(l).replace(/^(foto do perfil de|profile picture of)\s+/,'')===m[1].toLowerCase());
      return labels.some(l=>/^(perfil|profile)$/.test(normal(l))) || own && a.getBoundingClientRect().left<260 ? [m[1].toLowerCase()] : [];
    });const unicos=[...new Set(nomes)];return unicos.length===1?unicos[0]:null;
  }
  async function conta(c){const u=usuario();if(u&&u!==c.username){const e=Error('A conta mudou para @'+u+'. Volte à conta @'+c.username+'.');e.bloqueado=true;throw e;}if(state.identity?.username===c.username&&Date.now()-state.identity.checkedAt<15000)return state.identity;const r=await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_ACCOUNT',jobId:state.jobId});if(!r?.ok||r.identity?.username!==c.username){const e=Error(r?.nota||'A sessão não pôde ser confirmada. Confira o login do Instagram.');e.bloqueado=true;throw e;}state.identity=r.identity;return r.identity;}
  function desafio(){return /\/(challenge|checkpoint)\//.test(location.pathname) || /captcha|confirme sua identidade|verifique sua identidade|confirm your identity|suspensa|suspended/.test(normal(document.querySelector('main h1,main h2,[role="alert"]')?.innerText));}
  // Instagram's "try again later / action blocked" notices appear in dialogs; keep going would worsen the limit.
  function acaoBloqueada(){
    const texto=[...document.querySelectorAll('[role="dialog"],[role="alert"]')].filter(visible).map(e=>normal(e.innerText)).join(' ');
    return /tente novamente mais tarde|tenta novamente mais tarde|try again later|acao bloqueada|action blocked|restringimos determinadas atividades|we restrict certain activity|temporariamente bloquead|temporarily blocked/.test(texto);
  }
  // Human-like pacing: random interval (60%-150%), varied scroll and the occasional longer pause. Opt-in per run.
  const ritmo=(c,base)=>{if(c.ritmoHumano!==true)return base;const f=.6+Math.random()*.9;return Math.max(2,base*f)+(Math.random()<.12?3+Math.random()*7:0);};
  const rolagem=(c,f)=>c.ritmoHumano===true?f*(.7+Math.random()*.3):f;
  function definir(el,value){const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
  function conferirCadastro(id){
    ativo(id);
    if(desafio()||acaoBloqueada()){const e=Error('O Instagram pediu uma verificação ou limitou a atividade. Resolva na página antes de continuar.');e.bloqueado=true;throw e;}
  }
  async function preencherCadastro(el,valor,id,c){
    conferirCadastro(id);
    const texto=String(valor??'');if(String(el.value??'')===texto)return;
    if(c.ritmoHumano!==true){definir(el,texto);return;}
    el.scrollIntoView?.({block:'center'});el.focus?.();await espera(300);conferirCadastro(id);
    definir(el,'');const letras=[...texto],intervalo=Math.min(65,3000/Math.max(1,letras.length));let parcial='';
    for(const letra of letras){conferirCadastro(id);if(!visible(el)||el.isConnected===false)throw Error('O formulário mudou durante o preenchimento. Confira a página antes de continuar.');parcial+=letra;definir(el,parcial);await espera(intervalo);}
    el.blur?.();await espera(350);conferirCadastro(id);
  }
  const botao=re=>[...document.querySelectorAll('button,[role="button"],input[type="submit"]')].find(e=>visible(e) && !e.disabled && re.test(text(e) || normal(e.value)));
  function clicar(e,id){ativo(id);if(!e)return false;e.click();return true;}
  // Clique "de verdade" (ponteiro + mouse + click), para telas da Meta que ignoram só .click().
  function cliqueReal(e,id){
    ativo(id);if(!e)return false;
    try{e.scrollIntoView?.({block:'center'});}catch{}
    try{
      if(typeof e.dispatchEvent==='function'&&typeof MouseEvent==='function'){
        const r=e.getBoundingClientRect?.()||{left:0,top:0,width:0,height:0};
        const o={bubbles:true,cancelable:true,view:window,clientX:r.left+r.width/2,clientY:r.top+r.height/2,button:0};
        for(const t of ['pointerdown','mousedown','pointerup','mouseup']){const E=t.startsWith('pointer')&&typeof PointerEvent==='function'?PointerEvent:MouseEvent;e.dispatchEvent(new E(t,o));}
      }
    }catch{}
    e.click();return true;
  }
  function aviso(nota,id,pausar=true){
    globalThis.EstudioCompanionDock?.atualizar({id,nota,etapas:state.etapas||[],status:pausar&&!state.parado?'ativo':'pausado'});
  }
  const pendente=(nota,extra={})=>({nota,...extra});
  const relatar=(m,nota)=>chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_EVENT',jobId:m.jobId,etapa:m.etapa,nota}).catch(()=>{});
  async function entradaAposCadastro(m){
    const {config:c,jobId:id}=m;
    if(location.origin!=='https://www.instagram.com')return {bloqueado:true,nota:'A guia saiu do Instagram oficial.'};
    if(desafio()||acaoBloqueada()||/\/accounts\/login\/two_factor/.test(location.pathname))return {bloqueado:true,nota:'O Instagram pediu uma verificação. Resolva na guia e continue pelo painel.'};
    const atual=usuario();
    if(atual)return atual===c.username?{login:false,sessaoAtiva:true}:{bloqueado:true,nota:'A conta conectada mudou. Confira a guia antes de continuar.'};
    const nome=document.querySelector('input[name="username"],input[autocomplete="username"]');
    const senha=document.querySelector('input[name="password"],input[autocomplete="current-password"]');
    const cadastro=document.querySelector('input[name="fullName"],input[name="emailOrPhone"]');
    const entrar=botao(/^(entrar|log in|login|iniciar sessao|iniciar sesion)$/);
    if(!visible(nome)||!visible(senha)||visible(cadastro)||!entrar)return {login:false};
    if(m.consultar)return {login:true};
    if(m.autorizado!==true||!m.senha||!/^[a-z0-9._]{1,30}$/.test(c.username))return {bloqueado:true,nota:'Confira o acesso da conta criada antes de continuar.'};
    await relatar(m,'Retomando o acesso da conta para continuar as etapas restantes.');
    await preencherCadastro(nome,c.username,id,c);await preencherCadastro(senha,m.senha,id,c);conferirCadastro(id);
    if(!cliqueReal(entrar,id))return {bloqueado:true,nota:'Não consegui enviar o login. Confira a guia desta conta.'};
    return {login:true,loginEnviado:true,andamento:true,nota:'Login enviado. Aguardando o Instagram confirmar a sessão desta conta.'};
  }
  async function cadastro(m){
    const {config:c,jobId:id}=m;
    if(usuario()===c.username)return {concluido:true,nota:'Cadastro confirmado: @'+c.username+' está conectado.'};
    if(usuario())return pendente('Há outra conta conectada neste perfil do Chrome. Saia dela antes de cadastrar.');
    const campoDeDados=e=>['email','password'].includes(e.type)||/^(emailorphone|email|fullname|username|password)$/i.test(e.name||'');
    const rotuloCodigo=e=>{
      if(campoDeDados(e))return false;
      // The signup container can mention a future confirmation code while its
      // email/password fields are still empty. Only the field's own label counts.
      const pai=e.parentElement,isolado=pai?.querySelectorAll?.('input')?.length===1?pai.innerText:'';
      const rotulos=String(e.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean).map(id=>document.getElementById?.(id)?.innerText||'');
      return /codigo de confirmacao|confirmation code|security code|codigo de seguranca/.test(normal([e.name,e.placeholder,e.getAttribute('aria-label'),e.closest?.('label')?.innerText,...rotulos,isolado].filter(Boolean).join(' ')));
    };
    const candidato=document.querySelector('input[name="email_confirmation_code"],input[name="security_code"],input[name="confirmationCode"],input[autocomplete="one-time-code"]');
    const code=candidato&&visible(candidato)&&!campoDeDados(candidato)?candidato:[...document.querySelectorAll('input')].find(e=>visible(e)&&!['hidden','checkbox','radio','submit','button','password'].includes(e.type)&&rotuloCodigo(e));
    if(code && visible(code)){
      // Número do SMS Bear: o código chega por SMS, sem caixa de entrada.
      const porSms=/^\d{10,13}$/.test(String(c?.email||'').replace(/\D/g,''));
      if(m.prepararCadastro)return {bloqueado:true,nota:'Esta guia já está na confirmação de código. Confira o cadastro antes de autorizar uma nova solicitação.'};
      // "Não recebeu o código?" abre uma janela com "Reenviar código de confirmação". Escolhe essa opção e pede o e-mail novo.
      const opcaoTexto=re=>[...document.querySelectorAll('[role="dialog"] *,button,[role="button"],a,[tabindex]')].filter(e=>visible(e)&&re.test(text(e))).sort((a,b)=>text(a).length-text(b).length)[0];
      const opReenviar=opcaoTexto(/^(reenviar codigo( de confirmacao)?|resend (the )?(confirmation )?code)$/);
      if(opReenviar){
        if(c.sirius&&!m.siriusReenvioPronto)return {andamento:true,prepararNovoCodigo:true,nota:'Preparando a Sirius antes de reenviar no Instagram.'};
        state.reenvios=(state.reenvios||0)+1;
        if(state.reenvios>4)return {erro:true,nota:'O Instagram não aceitou o código após 4 reenvios.'};
        await relatar(m,'Reenviando o código de confirmação ('+state.reenvios+'/4)…');cliqueReal(opReenviar,id);state.ultimoCodigo=null;state.codigoRepetido=0;await espera(1200);
        return {andamento:true,codigoEmail:true,pedirNovoCodigo:true,nota:porSms?'Novo código solicitado ao Instagram. Consultando o SMS…':'Novo código solicitado ao Instagram. Consultando o e-mail…'};
      }
      if(m.forcarReenvio){
        const reenviar=opcaoTexto(/^(nao recebeu o codigo\??|nao recebi o codigo\??|didn.?t (get|receive) (the |a )?code\??|resend code|reenviar codigo|enviar novo codigo)$/);
        if(reenviar){cliqueReal(reenviar,id);await espera(900);return {andamento:true,nota:'Abrindo o reenvio do código no Instagram.'};}
        return pendente('Sirius pronta. Toque em reenviar o código no Instagram.',{codigoEmail:true});
      }
      if(!m.codigo)return pendente(porSms?'Aguardando o código enviado por SMS ao número comprado. O painel entrega sozinho.':'Aguardando o código enviado ao e-mail. Abra a mensagem no Gmail ou cole o código no Maturador.',{codigoEmail:true});
      // Mesmo código do ciclo anterior ainda na tela: o Instagram não aceitou. Em vez de repetir o
      // mesmo valor para sempre, pede um código novo e avisa o background para buscar um e-mail mais recente.
      if(state.ultimoCodigo===m.codigo){
        state.codigoRepetido=(state.codigoRepetido||0)+1;
        if(state.codigoRepetido>=2){
          const reenviar=opcaoTexto(/^(nao recebeu o codigo\??|nao recebi o codigo\??|nao recebeste o codigo\??|didn.?t (get|receive) (the |a )?code\??|resend code|reenviar codigo|enviar novo codigo)$/);
          if(reenviar){
            // Link "Não recebeu o código?": abre a janela; no próximo ciclo a opção "Reenviar" é escolhida acima.
            await relatar(m,'O código anterior não confirmou. Abrindo "Não recebeu o código?"…');cliqueReal(reenviar,id);await espera(900);
            return {andamento:true,codigoEmail:true,nota:'Escolhendo reenviar o código de confirmação…'};
          }
        }
      }else{state.ultimoCodigo=m.codigo;state.codigoRepetido=0;}
      await relatar(m,porSms?'Preenchendo o código de confirmação recebido por SMS.':'Preenchendo o código de confirmação recebido por e-mail.');await preencherCadastro(code,m.codigo,id,c);conferirCadastro(id);if(!cliqueReal(botao(/^(continuar|confirmar|avancar|seguinte|next|confirm|continue)$/),id))return pendente('Confira o código no Instagram e confirme pela página.');
      await espera(1200);return {andamento:true,nota:'Código enviado. Conferindo o resultado do cadastro…'};
    }
    // Fields are located by name first and then by label/placeholder, because the Meta-account signup page changes names.
    const info=e=>normal([e.name,e.placeholder,e.getAttribute('aria-label'),e.autocomplete,e.closest('label')?.innerText,e.id&&document.querySelector('label[for="'+CSS.escape(e.id)+'"]')?.innerText,e.parentElement?.innerText].filter(Boolean).join(' '));
    const entradas=[...document.querySelectorAll('input')].filter(e=>visible(e)&&!['hidden','checkbox','radio','submit','button','file'].includes(e.type));
    // Rótulo do próprio campo (nome, placeholder, aria-label, <label>) vale antes do texto do elemento-pai,
    // que na página da Meta pode conter o formulário inteiro. pt-BR, pt-PT e inglês.
    const proprio=e=>normal([e.name,e.placeholder,e.getAttribute('aria-label'),e.autocomplete,e.closest('label')?.innerText,e.id&&document.querySelector('label[for="'+CSS.escape(e.id)+'"]')?.innerText].filter(Boolean).join(' '));
    const usados=new Set();
    const achar=(sel,re,nao)=>{const e=document.querySelector(sel);if(e&&visible(e)){usados.add(e);return e;}
      const livre=x=>!usados.has(x)&&!(nao&&nao.test(proprio(x)));
      const r=entradas.find(x=>livre(x)&&re.test(proprio(x)))||entradas.find(x=>livre(x)&&!proprio(x).trim()&&re.test(info(x)));if(r)usados.add(r);return r;};
    const RE_EMAIL=/emailorphone|e-?mail|telemovel|celular|mobile number|phone number/,RE_SENHA=/password|senha|palavra-?passe/,RE_USUARIO=/username|nome de usuario|nome de utilizador|\butilizador\b/;
    const form=achar('input[name="emailOrPhone"]',RE_EMAIL);
    if(!(form&&visible(form))){
      // Tela "Entrar no Instagram" com perfis lembrados: segue para o cadastro pelo botão "Criar nova conta".
      const criar=[...document.querySelectorAll('button,[role="button"],a')].find(e=>visible(e)&&!e.disabled&&/^(criar nova conta|criar conta|create new account)$/.test(text(e)));
      if(criar&&(state.criarTent=(state.criarTent||0)+1)<=4){await relatar(m,'Abrindo "Criar nova conta" no Instagram.');clicar(criar,id);await espera(1800);return {andamento:true,nota:'Abrindo o cadastro de nova conta…'};}
      // Na própria tela de cadastro, nunca parar em silêncio: diz o que não foi reconhecido.
      if(/^\/accounts\/emailsignup\/?/.test(location.pathname)&&!document.querySelectorAll('select').length)return pendente('Não reconheci o campo de e-mail (ou telemóvel) no cadastro do Instagram. Preencha o formulário nesta página e clique em Continuar no Maturador. Campos vistos: '+(entradas.map(proprio).map(s=>s.slice(0,30)).join(' | ').slice(0,140)||'nenhum'));
    }
    if(form && visible(form)){
      if(m.verificar)return pendente('O cadastro anterior ficou sem confirmação. Confira os dados e o resultado no Instagram antes de continuar.');
      if(m.cadastroEnviado){
        // The form is still on screen after "Enviar": give a slow submit a few seconds, then retry (the page rejected it).
        await espera(3500);
        const ainda=document.querySelector('input[name="emailOrPhone"]')||entradas.find(x=>RE_EMAIL.test(proprio(x)));
        if(!ainda||!visible(ainda))return {andamento:true,nota:'Cadastro enviado. Acompanhando as próximas confirmações do Instagram…'};
        state.cadTent=(state.cadTent||0)+1;
        if(state.cadTent>3){const erros=[...document.querySelectorAll('[role="alert"],[aria-live]')].filter(visible).map(e=>e.innerText.trim()).filter(Boolean).join(' · ').slice(0,160);return {erro:true,nota:'O Instagram não aceitou o cadastro'+(erros?': '+erros:'')+'.'};}
      }
      if(!m.senha)return pendente('Digite novamente a senha no Maturador para preencher o cadastro.',{precisaSenha:true});
      // Senha e @ antes do nome: "Nome de utilizador" contém a palavra "nome".
      const senhaCampo=achar('input[name="password"]',RE_SENHA),usuarioCampo=achar('input[name="username"]',RE_USUARIO),nomeCampo=achar('input[name="fullName"]',/fullname|nome completo|full name|\bnome\b/,RE_USUARIO);
      const campos=[form,nomeCampo,usuarioCampo,senhaCampo];
      const faltam=['e-mail (ou telemóvel)','nome completo','nome de usuário (utilizador)','senha (palavra-passe)'].filter((_,i)=>!campos[i]);
      if(faltam.length)return pendente('Não reconheci no cadastro do Instagram o campo: '+faltam.join(', ')+'. Complete os dados nesta página e clique em Continuar no Maturador. Campos vistos: '+entradas.map(proprio).map(s=>s.slice(0,30)).join(' | ').slice(0,140));
      // Nome = exatamente o nome do painel; Nome de usuário/utilizador = o @ escolhido.
      let usuarioUsado=c.username;
      // Número comprado: vai em E.164 (+55…) no campo "Número de celular ou email".
      const contato=/^\d{10,14}$/.test(String(c.email||''))?'+'+c.email:c.email;
      const valores=()=>[contato,c.nome,usuarioUsado,m.senha];
      await relatar(m,'Preenchendo os dados do cadastro no Instagram.');for(let i=0;i<campos.length;i++)await preencherCadastro(campos[i],valores()[i],id,c);
      // Birthday on the same page. The Meta signup uses div[role=combobox] (options live in a hidden listbox
      // named by aria-controls and only react to the full pointer sequence); older pages use native <select>.
      const dataAnterior=state.nascimentoCadastro;
      const dataConferida=dataAnterior?.data===c.nascimento&&dataAnterior.campos.every((e,i)=>e.isConnected!==false&&visible(e)&&String(e.value??e.innerText)===dataAnterior.valores[i]);
      if(c.nascimento&&!dataConferida){
        const [ano,mes,dia]=c.nascimento.split('-').map(Number);
        const meses=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
        const clique=e=>['pointerdown','mousedown','pointerup','mouseup','click'].forEach(t=>e.dispatchEvent(new (t.startsWith('p')?PointerEvent:MouseEvent)(t,{bubbles:true,cancelable:true,view:window,button:0})));
        // O rótulo real é "Selecionar o dia/mês/ano" (não começa com a palavra); o texto visível
        // da caixa muda para o valor assim que uma data já está selecionada por padrão.
        const rotuloCampo=e=>normal(e.getAttribute('aria-label')||(e.innerText||'').split('\n')[0]);
        // pt-PT mostra só "Dia", "Mês", "Ano" na caixa; [aria-haspopup="listbox"] cobre caixas sem role=combobox (não confirmado).
        const combos=[...new Set(document.querySelectorAll('[role="combobox"],[aria-haspopup="listbox"]'))].filter(e=>visible(e)&&/\b(dia|mes|ano|day|month|year)\b/.test(rotuloCampo(e)));
        const selects3=[...document.querySelectorAll('select')].filter(visible);
        let faltou=false;
        if(combos.length===3){
          for(const box of combos){conferirCadastro(id);
            const r=rotuloCampo(box),qual=/\b(dia|day)\b/.test(r)?'dia':/\b(mes|month)\b/.test(r)?'mes':'ano',alvo=qual==='dia'?String(dia):qual==='mes'?meses[mes-1]:String(ano);
            if(box.getAttribute('aria-expanded')!=='true'){clique(box);await espera(450);}
            const lista=document.getElementById(box.getAttribute('aria-controls')||'')||document.querySelector('[role="listbox"]');
            const ops=[...(lista?.querySelectorAll('[role="option"]')||[])];
            const op=ops.find(o=>normal(o.innerText)===alvo)||(qual==='mes'?ops[mes-1]:null);
            if(!op){faltou=(faltou||'')+qual;continue;}
            op.scrollIntoView?.({block:'center'});await espera(120);clique(op);await espera(450);
            if(!normal(box.innerText).includes(normal(op.innerText)))faltou=(faltou||'')+qual;
          }
        }else if(selects3.length===3){
          for(const sel of selects3){conferirCadastro(id);
            const n=sel.options.length,rotulo=normal(sel.getAttribute('title')||sel.getAttribute('aria-label')||sel.name||'');
            const valor=/ano|year/.test(rotulo)?ano:/mes|month/.test(rotulo)?mes:/dia|day/.test(rotulo)?dia:n>=28&&n<=33?dia:n>=11&&n<=14?mes:ano;
            const opt=[...sel.options].find(o=>o.value===String(valor))||[...sel.options].find(o=>Number(o.textContent)===valor);
            if(opt)definir(sel,opt.value);else faltou=true;
          }
        }else if(/data de nascimento|date of birth|birthday/.test(normal(document.body.innerText)))faltou='caixas';
        if(faltou){const quais=faltou==='caixas'?'não achei as caixas Dia, Mês e Ano ('+combos.length+' de 3)':'não consegui escolher '+[['dia','Dia'],['mes','Mês'],['ano','Ano']].filter(([q])=>String(faltou).includes(q)).map(([,n])=>n).join(', ');
          return pendente('Data de nascimento: '+quais+'. Escolha Dia, Mês e Ano no Instagram e clique em Continuar.');}
        const controles=combos.length===3?combos:selects3;
        if(controles.length===3)state.nascimentoCadastro={data:c.nascimento,campos:controles,valores:controles.map(e=>String(e.value??e.innerText))};
      }
      // @ já existente: o campo fica inválido (aria-invalid) ou um aviso cita o nome de usuário. Usa a próxima variação
      // e devolve o @ usado (usuarioCadastro) para a rotina seguir com ele. Texto do aviso em pt-PT não confirmado.
      const avisoUsuario=()=>{const t=normal([...document.querySelectorAll('[role="alert"],[aria-live]')].filter(visible).map(e=>e.innerText).join(' '));return /nome de usuario|nome de utilizador|username/.test(t)&&USUARIO_INDISPONIVEL.test(t);};
      const recusado=()=>usuarioCampo.getAttribute?.('aria-invalid')==='true'||avisoUsuario();
      const tentados=[usuarioUsado];
      for(let i=0;i<6&&recusado();i++){
        const cand=variantesUsuario(c.username).find(v=>!tentados.includes(v));if(!cand)break;
        tentados.push(cand);usuarioUsado=cand;await relatar(m,'@'+tentados.at(-2)+' já existe no Instagram; tentando @'+cand+'.');definir(usuarioCampo,cand);await espera(1500);
      }
      if(recusado())return {erro:true,nota:'O Instagram recusou o @ '+tentados.map(u=>'@'+u).join(', ')+'.'};
      // O Instagram pode ajustar o nome exibido. Um nome não vazio é suficiente para seguir;
      // e-mail, @ e senha ainda precisam manter exatamente os valores escolhidos.
      const errados=['e-mail (ou telemóvel)','nome completo','nome de usuário (utilizador)','senha (palavra-passe)'].filter((_,i)=>i===1?!String(campos[i].value??'').trim():String(campos[i].value??'')!==String(valores()[i]));
      if(errados.length)return pendente('O Instagram não manteve o valor do campo: '+errados.join(', ')+'. Confira o formulário nesta página e clique em Continuar no Maturador.');
      // "Enviar" stays disabled until the page accepts every field; wait for it briefly.
      // pt-PT (não confirmados pelo print): "Seguinte", "Registar", "Registar-se", "Submeter".
      const ENVIAR=/^(cadastre-se|cadastrar-se|cadastrar|sign up|inscrever-se|inscreve-te|registar|registar-se|regista-te|avancar|continuar|seguinte|next|continue|enviar|submeter|submit)$/;
      // O "Enviar" da página da Meta ignora .click() sozinho: usa o clique de verdade. "Já tenho uma conta" nunca casa aqui.
      const enviarBtn=()=>{const b=botao(ENVIAR);return b&&b.getAttribute?.('aria-disabled')!=='true'&&!/ja tenho|already have|entrar|log in/.test(text(b))?b:null;};
      for(let i=0;i<8&&!enviarBtn();i++)await espera(400);
      conferirCadastro(id);
      if(m.prepararCadastro&&enviarBtn())return {andamento:true,cadastroPreparado:true,nota:'Dados e nascimento preenchidos. Aguardando a vez de solicitar o código desta conta.'};
      if(!cliqueReal(enviarBtn(),id))return pendente('Dados preenchidos, mas não achei o botão de enviar o cadastro. Confira e envie na página do Instagram e clique em Continuar no Maturador.');
      await espera(1500);return {andamento:true,cadastroEnviado:true,...(usuarioUsado!==c.username?{usuarioCadastro:usuarioUsado}:{}),nota:usuarioUsado!==c.username?'Cadastro enviado com @'+usuarioUsado+' (o @'+c.username+' já existia). Acompanhando as próximas confirmações do Instagram…':'Cadastro enviado. Acompanhando as próximas confirmações do Instagram…'};
    }
    const selects=[...document.querySelectorAll('select')].filter(visible);
    if(selects.length===3 && /nascimento|birthday|date of birth/.test(normal(document.body.innerText))){
      const [ano,mes,dia]=c.nascimento.split('-').map(Number);let preenchidos=0;
      for(const sel of selects){const label=normal(sel.getAttribute('title') || sel.getAttribute('aria-label') || sel.name);const valor=/ano|year/.test(label)?ano:/mes|month/.test(label)?mes:/dia|day/.test(label)?dia:null;if(valor!==null){definir(sel,String(valor));preenchidos++;}}
      if(preenchidos===3 && !m.verificar && clicar(botao(/^(avancar|continuar|seguinte|next|continue)$/),id)){await espera(1000);return {andamento:true,nota:'Data de nascimento preenchida. Aguardando confirmação do e-mail…'};}
      return pendente('Confira a data de nascimento no Instagram, avance e continue no Maturador.');
    }
    return pendente('Conclua a tela de cadastro aberta no Instagram e clique em Continuar. A preparação seguirá quando @'+c.username+' estiver conectado. [Tela: '+String(document.querySelector('h1,h2,[role="heading"]')?.innerText||location.pathname).replace(/\s+/g,' ').slice(0,60)+']');
  }
  function arquivoFoto(data){
    if(typeof data!=='string'||data.length>7*1024*1024)throw Error('Escolha uma foto JPG ou PNG de até 5 MB.');
    const m=data.match(/^data:(image\/(?:jpeg|png));base64,([a-z0-9+/]+={0,2})$/i);
    if(!m||m[2].length%4)throw Error('A foto não está no formato JPG/PNG esperado. Selecione a imagem novamente.');
    let bin;try{bin=atob(m[2]);}catch{throw Error('Não consegui ler a foto. Selecione a imagem novamente.');}
    if(!bin.length||bin.length>5*1024*1024)throw Error('Escolha uma foto JPG ou PNG de até 5 MB.');
    const bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));
    return new File([bytes],'perfil.'+(m[1].toLowerCase()==='image/png'?'png':'jpg'),{type:m[1].toLowerCase()});
  }
  function compositorPublicacao(){
    const re=/criar nova publicacao|nova publicacao|create new post|compartilhando|sharing|adicionar localizacao|add location|marcar pessoas|tag people/;
    return [...document.querySelectorAll('[role="dialog"],dialog,[aria-modal="true"]')].some(d=>visible(d)&&re.test(text(d)));
  }
  async function foto(m){
    const {jobId:id,config:c}=m;
    if(!/^\/accounts\/edit\/?$/.test(location.pathname)||compositorPublicacao())return {bloqueado:true,nota:'A foto de perfil só pode ser enviada em Editar perfil, sem compositor de publicação aberto. Feche a publicação e continue.'};
    const identity=await conta(c),antes=String(identity?.fotoUrl||'').split('?')[0];
    if(m.verificar)return pendente('O envio anterior da foto está sem confirmação. Confira o avatar em Editar perfil antes de reenviar.');
    const main=document.querySelector('main');
    const fotoRe=/^(mudar|alterar|trocar) (a )?(foto|fotografia)( (do|de) perfil)?$|^change (profile )?photo$|^edit (profile )?(photo|picture)$/;
    const btn=main&&[...main.querySelectorAll('button,[role="button"],a')].find(e=>visible(e)&&!e.disabled&&fotoRe.test(text(e)));
    if(!btn)return {tentarNovamente:true,nota:'Aguardando o botão de alterar foto dentro de Editar perfil. Nenhum campo de publicação será usado.'};
    let input=null,arquivo,negado=false;
    // Captura o input acionado pelo botão do avatar. Nunca usa o primeiro input global:
    // o Instagram mantém um uploader de publicação escondido na mesma página.
    const capturar=e=>{
      if(e.isTrusted||!e.target?.matches?.('input[type="file"]'))return;
      e.preventDefault();
      if(e.target.multiple||!/image\/(?:jpeg|png|\*)|\.jpe?g|\.png/i.test(e.target.accept||'')){negado=true;return;}
      input=e.target;
    };
    await relatar(m,'Abrindo exclusivamente o envio da foto do avatar.');
    document.addEventListener('click',capturar,true);
    try{
      cliqueReal(btn,id);
      if(!input&&!negado)await aguardar(()=>input||negado||[...document.querySelectorAll('[role="dialog"],dialog,[aria-modal="true"]')].find(d=>visible(d)&&/foto (do|de) perfil|fotografia (do|de) perfil|profile (photo|picture)/.test(text(d))),id,1500);
      if(!input&&!negado){
        const menus=[...document.querySelectorAll('[role="dialog"],dialog,[aria-modal="true"]')].filter(d=>visible(d)&&/foto (do|de) perfil|fotografia (do|de) perfil|profile (photo|picture)/.test(text(d))&&!compositorPublicacao());
        const upload=menus.flatMap(d=>[...d.querySelectorAll('button,[role="button"],a')]).find(e=>visible(e)&&/^(carregar foto|carregar fotografia|enviar foto|enviar fotografia|upload photo|upload picture)$/.test(text(e)));
        if(upload)cliqueReal(upload,id);
      }
      if(!input&&!negado)await aguardar(()=>input||negado,id,1500);
    }finally{document.removeEventListener('click',capturar,true);}
    if(!input||negado)return pendente('Não consegui vincular o campo à foto do avatar. Nenhuma imagem foi enviada. Abra Alterar foto em Editar perfil e confira.');
    ativo(id);await conta(c);
    if(compositorPublicacao()||input.isConnected===false)return {bloqueado:true,nota:'A tela mudou durante a escolha do avatar. A foto não foi enviada.'};
    arquivo=arquivoFoto(c.foto);const transfer=new DataTransfer();transfer.items.add(arquivo);
    await relatar(m,'Enviando a foto somente para o avatar do perfil.');
    input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));
    let salvou=false;
    for(let k=0;k<10;k++){
      ativo(id);
      if(compositorPublicacao())return {bloqueado:true,nota:'O Instagram abriu uma publicação inesperada. A rotina parou sem clicar em Compartilhar.'};
      const recorte=[...document.querySelectorAll('[role="dialog"],dialog,[aria-modal="true"]')].find(d=>visible(d)&&/foto (do|de) perfil|fotografia (do|de) perfil|profile (photo|picture)/.test(text(d)));
      const salvar=recorte&&[...recorte.querySelectorAll('button,[role="button"]')].find(e=>visible(e)&&!e.disabled&&/^(salvar|guardar|concluir|done|save)$/.test(text(e)));
      if(salvar&&!salvou){salvou=true;cliqueReal(salvar,id);}
      const r=await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_ACCOUNT',jobId:id}).catch(()=>null),nova=String(r?.identity?.fotoUrl||'').split('?')[0];
      if(r?.ok&&r.identity?.username===c.username&&nova&&nova!==antes){state.identity=r.identity;return {concluido:true,nota:'O Instagram confirmou a nova foto do avatar.'};}
      await espera(2000);
    }
    return pendente('Foto enviada ao campo do avatar, mas a troca ainda não foi confirmada pelo Instagram. Confira a foto de perfil antes de reenviar.');
  }
  async function bio(m){
    const {jobId:id,config:c}=m;const identity=await conta(c),normalBio=s=>String(s||'').replace(/\r\n/g,'\n').trim();
    if(typeof identity.biography==='string'&&normalBio(identity.biography)===normalBio(c.bio))return {concluido:true,nota:'Biografia conferida na conta conectada.'};
    const area=await aguardar(()=>[...document.querySelectorAll('textarea')].find(e=>visible(e) && (e.name==='biography' || e.id==='pepBio' || /bio/i.test(e.getAttribute('aria-label')||'') || document.querySelectorAll('textarea').length===1)),id,8000);
    if(!area)return {tentarNovamente:true,nota:'Aguardando o Instagram carregar o campo de biografia…'};
    if(area.value===c.bio && m.verificar)return {concluido:true,nota:'Bio conferida após recarregar o Instagram.'};
    if(m.verificar)return {tentarNovamente:true,nota:'Aguardando a confirmação da biografia salva. Nenhum novo envio foi feito.'};
    if(area.value===c.bio)return {concluido:true,nota:'A bio já corresponde ao texto escolhido.'};
    if(typeof identity.biography==='string'&&normalBio(area.value)!==normalBio(identity.biography)){const pronto=await aguardar(()=>normalBio(area.value)===normalBio(identity.biography),id,4000);if(!pronto)return {tentarNovamente:true,nota:'Aguardando os dados atuais do perfil terminarem de carregar…'};}
    await relatar(m,'Preenchendo e salvando a nova biografia.');definir(area,c.bio);await espera(350);await conta(c);
    if(!clicar(botao(/^(enviar|salvar|guardar|submeter|submit|save|concluir|done)$/),id))return pendente('Bio preenchida. Confira e salve no Instagram antes de continuar.');
    await espera(1400);
    // A sessão do Instagram confirma o texto salvo sem recarregar; só recarrega se ela não confirmar.
    for(let k=0;k<5;k++){const r=await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_ACCOUNT',jobId:state.jobId}).catch(()=>null);if(r?.ok&&typeof r.identity?.biography==='string'&&normalBio(r.identity.biography)===normalBio(c.bio))return {concluido:true,nota:'Biografia salva e conferida na conta conectada.'};await espera(2000);}
    return {recarregar:true,nota:'Bio enviada. Recarregando para conferir o texto salvo…'};
  }
  // Nomes a tentar, em ordem: o escolhido; depois troca a última letra; depois acrescenta número; depois sufixos.
  function variantesUsuario(base,max=14){
    const limpo=String(base||'').toLowerCase().replace(/[^a-z0-9._]/g,'').slice(0,30),out=[];
    const add=v=>{v=v.replace(/\.{2,}/g,'.').slice(0,30);if(v.length>=3&&!v.startsWith('.')&&!v.endsWith('.')&&!out.includes(v))out.push(v);};
    add(limpo);const letras='abcdefghijklmnopqrstuvwxyz',corpo=limpo.slice(0,-1),i=letras.indexOf(limpo.slice(-1));
    for(const l of [...letras.slice(i+1),...letras.slice(0,Math.max(0,i))].slice(0,5))add(corpo+l);
    for(let n=1;n<=9;n++)add(limpo.slice(0,29)+n);
    for(const s of ['_01','.01','_x','_oficial'])add(limpo.slice(0,30-s.length)+s);
    return out.slice(0,max);
  }
  const campoUsuario=()=>[...document.querySelectorAll('input')].find(e=>visible(e)&&(e.name==='username'||e.id==='pepUsername'||/nome de usuario|nome de utilizador|username/.test(normal(e.getAttribute('aria-label')||e.placeholder||''))));
  const USUARIO_INDISPONIVEL=/(nao esta disponivel|not available|isn.t available|ja esta em uso|already (taken|in use)|em uso|nao pode usar|can.t use|invalido|invalid username|nome de usuario nao)/;
  async function usuarioNovo(m){
    const {jobId:id,config:c}=m,alvo=c.novoUsuario;
    const identity=await conta(c);if(!alvo)return {concluido:true,nota:'Nenhum novo @ solicitado.'};
    if(identity.username===alvo)return {concluido:true,usuarioFinal:alvo,nota:'A conta já se chama @'+alvo+'.'};
    const campo=await aguardar(campoUsuario,id,6000);
    if(!campo){
      const carregou=/\bbio\b/.test(normal(document.body.innerText))&&/(genero|gender|site|website)/.test(normal(document.body.innerText));
      if(!carregou)return {tentarNovamente:true,nota:'Aguardando a tela Editar perfil carregar…'};
      aviso('O Instagram não tem o campo de @ em Editar perfil. O @ não foi alterado.',id,false);
      return pendente('O Instagram não mostra o campo de @ em Editar perfil (a troca de nome de usuário fica na Central de Contas da Meta). O @ de @'+c.username+' não foi alterado; foto e bio não são afetadas.');
    }
    const lista=variantesUsuario(alvo),regiao=()=>normal((campo.closest('form,main')||document.body).innerText);
    for(const [n,cand] of lista.entries()){
      if(acaoBloqueada())return {bloqueado:true,nota:'O Instagram limitou a troca de nome de usuário por agora. Tente de novo mais tarde.'};
      await relatar(m,'Tentando @'+cand+(n?' (tentativa '+(n+1)+')':'')+'…');
      definir(campo,cand);await espera(1200);
      if(USUARIO_INDISPONIVEL.test(regiao())&&!botao(/^(enviar|salvar|guardar|submeter|submit|save)$/))continue;
      if(!clicar(botao(/^(enviar|salvar|guardar|submeter|submit|save|concluir|done)$/),id)){if(USUARIO_INDISPONIVEL.test(regiao()))continue;return pendente('Nome digitado. Confira e salve no Instagram antes de continuar.');}
      await espera(1500);
      const confirma=[...document.querySelectorAll('[role="dialog"] button,[role="dialog"] [role="button"]')].find(e=>visible(e)&&/^(salvar|save|confirmar|confirm|sim|yes|alterar|trocar)$/.test(text(e)));if(confirma){clicar(confirma,id);await espera(1500);}
      if(USUARIO_INDISPONIVEL.test(regiao()))continue;
      for(let k=0;k<4;k++){const r=await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_ACCOUNT',jobId:state.jobId}).catch(()=>null);if(r?.ok&&r.identity?.username===cand)return {concluido:true,usuarioFinal:cand,nota:n?'Nome indisponível; ficou @'+cand+' (tentativa '+(n+1)+').':'Nome de usuário alterado para @'+cand+'.'};await espera(1200);}
      return pendente('Nome enviado ('+cand+'), mas o Instagram não confirmou. Confira em Editar perfil antes de repetir.');
    }
    return pendente('Nenhum dos '+lista.length+' nomes parecidos com @'+alvo+' foi aceito. Escolha outro nome base.');
  }  async function profissional(m){
    const {jobId:id,config:c}=m;const identity=await conta(c);
    const body=normal(document.body.innerText).replace(/\s+/g,' ');
    const tipoAtual=Number(identity.accountType)||0;
    const jaProfissional=tipoAtual>=2;
    const pronto=/sua conta profissional (esta|foi) pronta|sua conta profissional (criada|confirmada|ativada)|conta profissional (criada|confirmada|ativada)|sua conta agora e profissional|your professional account is ready|creator profile is ready|business profile is ready|perfil de criador esta pronto|(?:teu|seu) perfil de criador(?:\/a)?(?: de conteudos?)? do instagram esta pronto|agora voce tem uma conta profissional|you now have a professional account|you(?:'re| are) now (?:a )?professional/.test(body);
    const fim=botao(/^(concluido|concluir|continue|continuar|done|finish|ok|entendi|got it)$/);
    // Tela final: a conta já é profissional e só falta o Concluído/Done. Antes o botão
    // não era clicado e a etapa terminava como erro.
    if(pronto||(jaProfissional&&fim&&!/selecione uma categoria|selecionar uma categoria|select a category|choose a category|qual categoria/.test(body))){if(fim)cliqueReal(fim,id);return {concluido:true,nota:'O Instagram confirmou a conta profissional. Configuração concluída.'};}
    const wizard=/convert_to_professional_account/.test(location.pathname);
    if(!wizard&&jaProfissional)return {concluido:true,nota:'A conta já é do tipo profissional selecionado.'};
    // Ao retomar, percorre a etapa visível do assistente; não repete solicitações ocultas.
    // The flow is a wizard: type (creator/business) -> category -> contact info -> done. Each tick answers the screen in view.
    // Cartões de tipo de conta trazem título + descrição juntos (bem mais que 260 caracteres);
    // um limite curto demais descartava o próprio cartão antes de testar o texto.
    const itens=()=>[...document.querySelectorAll('[role="radio"],[role="option"],[role="button"],[role="menuitem"],button,label,li,div,span,h2,h3')].filter(e=>visible(e)&&text(e).length<700);
    const menor=lista=>lista.sort((a,b)=>text(a).length-text(b).length)[0];
    const CTA=/^(avancar|continuar|next|continue|concluir|concluido|done|comecar|get started|mudar para conta profissional|switch to professional account|ok|salvar|guardar|seguinte|save|enviar|submit)$/;
    state.profTent=(state.profTent||0);
    const tela=()=>String(document.querySelector('h1,h2,[role="heading"]')?.innerText||location.pathname).replace(/\s+/g,' ').slice(0,50);
    // Mesma tela repetida: depois de 5 tentativas sem o Instagram avançar, pula a etapa e segue para a próxima.
    const assinatura=tela()+'|'+body.slice(0,160);
    if(assinatura!==state.profAssin){state.profAssin=assinatura;state.profRep=0;}
    const desistiu=()=>{state.profRep=(state.profRep||0)+1;if(state.profRep>5){state.profRep=0;if(jaProfissional)return {concluido:true,nota:'A conta já está profissional; etapa encerrada.'};return {erro:true,nota:'O Instagram não avançou na conta profissional após 5 tentativas. Etapa pulada; confira esta conta depois.'};}return null;};
    // Modal must take precedence over the category screen behind it.
    const confirmar=[...document.querySelectorAll('[role="dialog"],dialog,[aria-modal="true"]')].filter(visible).find(e=>/(?:mudar|trocar) para (?:um )?(?:perfil|conta) profissional|switch to a professional/.test(text(e)));
    if(confirmar){const d=desistiu();if(d)return d;const opcoes=[...confirmar.querySelectorAll('button,[role="button"],a,[role="link"],[tabindex],div,span')].filter(e=>visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&/^(continuar|continue|mudar|trocar|switch|mudar para (?:a )?conta profissional|switch to (?:a )?professional account)$/.test(text(e)));const seguir=opcoes.find(e=>/^(BUTTON|A)$/.test(e.tagName)||['button','link'].includes(e.getAttribute('role')))||opcoes.sort((a,b)=>(a.children?.length||0)-(b.children?.length||0))[0];if(cliqueReal(seguir,id))return {andamento:true,nota:'Confirmando a mudança para perfil profissional.'};return pendente('Confira a confirmação de perfil profissional na aba.');}
    if(/ligar ao facebook|connect to facebook|associar ao facebook/.test(body)){const d=desistiu();if(d)return d;if(cliqueReal(botao(/^(agora nao|not now)$/),id))return {andamento:true,nota:'Continuando sem associar ao Facebook.'};return pendente('Não achei Agora não na etapa de associação ao Facebook.');}
    // 1) Creator / business choice (cards, radios or buttons).
    const tipoRe=c.tipo==='creator'?/criador de conteudo|^criador|creator/:/empresa|comercial|business/;
    if(/voce e (um )?criador|qual (?:a )?opcao|melhor descreve voce|que tipo de conta|which (option )?(best )?describes|describes you best|creator or business|criador de conteudo ou|empresa|(criador de conteudos?[\s\S]{0,400}comercial)/.test(body)&&!/selecione uma categoria|selecionar uma categoria|select a category|choose a category|qual categoria/.test(body)){
      // O cartão pode ser um div simples: sobe até o contêiner clicável que contém o texto e o círculo de seleção.
      let cartao=menor(itens().filter(e=>tipoRe.test(text(e))));
      if(cartao){
        const outroRe=c.tipo==='creator'?/empresa|comercial|business/:/criador|creator/;
        let raiz=cartao;for(let i=0;i<4&&raiz.parentElement;i++){const p=raiz.parentElement;if(!tipoRe.test(text(p))||outroRe.test(text(p))||text(p).length>260)break;raiz=p;}
        const marcado=e=>e.getAttribute('aria-checked')==='true'||!!e.querySelector('input:checked,[aria-checked="true"]')||e.matches('input:checked');
        const habilitado=e=>!!e&&!e.disabled&&e.getAttribute('aria-disabled')!=='true';
        const real=e=>{for(const t of ['pointerdown','mousedown','pointerup','mouseup','click'])e.dispatchEvent(new MouseEvent(t,{bubbles:true,cancelable:true,view:window}));};
        {const d=desistiu();if(d)return d;}
        await relatar(m,'Selecionando o tipo de conta profissional.');
        const avancar=botao(CTA);
        if(marcado(raiz)||marcado(cartao)||(habilitado(avancar)&&state.tipoTent>0)){if(habilitado(avancar)){state.tipoTent=0;cliqueReal(avancar,id);return {andamento:true,nota:'Tipo de conta selecionado. Avançando…'};}}
        state.tipoTent=(state.tipoTent||0)+1;
        const circulo=[...raiz.querySelectorAll('input[type="radio"],[role="radio"],div,span')].filter(x=>{const r=x.getBoundingClientRect();return r.width>=14&&r.width<=44&&Math.abs(r.width-r.height)<3;}).pop();
        const alvos=[()=>raiz.click(),()=>real(raiz),()=>circulo&&(circulo.click(),real(circulo)),()=>{const i=raiz.querySelector('input[type="radio"]');if(i){i.click();}},()=>{raiz.scrollIntoView?.({block:'center'});raiz.focus?.();raiz.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));}];
        alvos[(state.tipoTent-1)%alvos.length]();ativo(id);await espera(500);
        const depois=botao(CTA);if(habilitado(depois)&&(marcado(raiz)||marcado(cartao)||state.tipoTent>=2)){state.tipoTent=0;cliqueReal(depois,id);return {andamento:true,nota:'Tipo de conta selecionado. Avançando…'};}
        if(state.tipoTent>=10)return pendente('Não consegui marcar "'+(c.tipo==='creator'?'Criador de conteúdo':'Comercial')+'". Clique no cartão e em Avançar; a preparação segue depois.');
        return {andamento:true,nota:'Selecionando o tipo de conta…'};
      }
    }
    // 2) Category: search, pick the closest option (or the first suggestion) and confirm.
    if(/selecione uma categoria|selecionar uma categoria|select a category|choose a category|qual categoria|which category|categoria/.test(body)){
      const busca=document.querySelector('input[type="search"],input[placeholder*="esquis"],input[placeholder*="earch"]');
      if(busca&&!busca.value&&state.profTent<2){definir(busca,c.categoria);await espera(900);}
      const alvo=normal(c.categoria),alvos=[alvo,...(/^(blog|blogue) pessoal$/.test(alvo)?['blog pessoal','blogue pessoal','personal blog']:[]),...(alvo==='criador de conteudo'?['criador de conteudos','content creator','digital creator']:[])];
      let op=menor(itens().filter(e=>alvos.some(x=>text(e).includes(x))&&!CTA.test(text(e))));
      if(!op)op=itens().filter(e=>/^(radio|option)$/.test(e.getAttribute('role')||'')||e.matches('input[type=radio]'))[0];
      if(op){
        {const d=desistiu();if(d)return d;}
        await relatar(m,'Selecionando uma categoria da conta profissional.');cliqueReal(op,id);
        const radio=op.querySelector?.('input[type="radio"]')||op.closest?.('label')?.querySelector?.('input[type="radio"]');if(radio&&!radio.checked)cliqueReal(radio,id);
        await espera(450);const cta=botao(CTA);
        if(cta){cliqueReal(cta,id);return {andamento:true,nota:'Categoria escolhida. Avançando…'};}
        return {andamento:true,nota:'Categoria escolhida.'};
      }
    }
    // 3) Contact details: skip sharing them.
    if(/informacoes de contato|contact (info|details)|revise suas informacoes|review your contact/.test(body)){
      const pular=botao(/^(nao usar|don.?t use|pular|skip|nao compartilhar|agora nao|not now)/)||botao(CTA);
      if(cliqueReal(pular,id))return {andamento:true,nota:'Informações de contato dispensadas. Avançando…'};
    }
    // 4) Só falta o Concluído na tela final (o Instagram já converteu a conta).
    if(jaProfissional){const done=botao(/^(concluido|concluir|done|finish|ok|entendi|got it)$/);if(done){cliqueReal(done,id);return {concluido:true,nota:'Conta profissional confirmada. Configuração concluída.'};}}
    // 5) Any other intro / confirmation screen of the wizard.
    if(/conta profissional|professional account|ferramentas profissionais|professional tools/.test(body)&&cliqueReal(botao(CTA),id)){state.profTent=0;return {andamento:true,nota:'Avançando na configuração profissional…'};}
    state.profTent++;
    const botoes=[...new Set(itens().map(e=>text(e).slice(0,22)).filter(Boolean))].slice(0,6).join(', ');
    if(state.profTent<=4)return {tentarNovamente:true,nota:'Aguardando a tela da conta profissional carregar…'};
    return pendente(('Não reconheci esta tela da conta profissional [Tela: '+tela()+'; botões: '+botoes+']. Conclua na aba e continue.').slice(0,235));
  }
  // Reads only what is visible on the post being acted on; the worker re-validates every field.
  function infoPost(post,postKey){
    const [tipo,code]=postKey.split(':'),url='https://www.instagram.com/'+(tipo.toLowerCase()==='reel'?'reel':'p')+'/'+code+'/';
    const autor=[...post.querySelectorAll('a[href]')].filter(a=>!a.closest?.('nav')).map(a=>{try{const m=new URL(a.href,location.origin).pathname.match(/^\/([a-z0-9._]{1,30})\/?$/i);return m&&!/^(explore|reels|direct|accounts|stories|p|reel|about|legal)$/i.test(m[1])?m[1].toLowerCase():null;}catch{return null;}}).find(Boolean)||'';
    const textos=[...post.querySelectorAll('span[dir="auto"],h1')].map(e=>String(e.innerText||'').replace(/\s+/g,' ').trim()).filter(s=>s.length>3&&s.toLowerCase()!==autor&&!/^(seguir|follow|seguindo|following|curtir|like)$/i.test(normal(s)));
    return {url,autor,legenda:(textos.sort((a,b)=>b.length-a.length)[0]||'').slice(0,160)};
  }
  const linksDePost=el=>[...el.querySelectorAll('a[href]')].map(a=>{try{return new URL(a.href,location.origin).pathname.match(/^\/(?:[a-z0-9._]+\/)?(p|reels?)\/([a-z0-9_-]+)\//i);}catch{return null;}}).filter(Boolean);
  // Finds the post from its own Like/Save icons when the feed has no <article>. The container is the
  // smallest ancestor holding exactly one post code; an ambiguous container (several posts) is never used.
  function postPorIcones(noEcra){
    const rotulos=/^(curtir|like|descurtir|unlike|salvar|save|remover dos salvos|remove|unsave)/;
    const icones=[...document.querySelectorAll('[aria-label]')].filter(e=>visible(e)&&noEcra(e)&&rotulos.test(normal(e.getAttribute('aria-label'))));
    const achados=[];
    for(const ic of icones){
      let el=ic.parentElement;
      for(let d=0;el&&d<16;d++,el=el.parentElement){
        const links=linksDePost(el);if(!links.length)continue;
        const codigos=new Set(links.map(l=>l[2]));
        if(codigos.size===1){
          let melhor=el;const code=links[0][2];
          for(let g=0;g<5&&melhor.parentElement;g++){const sobe=melhor.parentElement,cs=new Set(linksDePost(sobe).map(l=>l[2]));if(cs.size===1&&cs.has(code))melhor=sobe;else break;}
          achados.push({post:melhor,postKey:(links[0][1].toLowerCase().startsWith('reel')?'reel':'p')+':'+code,dist:Math.abs(ic.getBoundingClientRect().top-innerHeight*.4)});
        }
        break;
      }
    }
    achados.sort((a,b)=>a.dist-b.dist);return achados[0]||null;
  }
  function comentariosProprios(root,username,comentario){
    return [...root.querySelectorAll('ul li,[role="listitem"]')].filter(item=>
      [...item.querySelectorAll('a[href]')].some(a=>{try{return new URL(a.href,location.origin).pathname.replace(/^\/|\/$/g,'').toLowerCase()===username;}catch{return false;}})&&
      [...item.querySelectorAll('span[dir="auto"]')].some(el=>String(el.innerText||'').trim()===comentario)
    ).length;
  }
  async function comentarPost(m,post,postKey){
    const id=m.jobId,c=m.config;
    const campo=root=>[...root.querySelectorAll('textarea,[contenteditable="true"][role="textbox"]')].find(el=>visible(el)&&/coment|comment/.test(normal([el.getAttribute('placeholder'),el.getAttribute('aria-label')].join(' '))));
    let root=post,input=campo(root);
    if(!input){
      const icon=[...post.querySelectorAll('[aria-label]')].find(el=>visible(el)&&/^(comentar|comment|comentarios|comments)$/.test(normal(el.getAttribute('aria-label'))));
      const abrir=icon&&(icon.closest('button,[role="button"]')||icon.parentElement);
      if(abrir){ativo(id);abrir.click();await espera(500);input=campo(root);}
      if(!input){const dialog=[...document.querySelectorAll('[role="dialog"]')].find(d=>visible(d)&&linksDePost(d).some(l=>(l[1].startsWith('reel')?'reel':'p')+':'+l[2]===postKey));if(dialog){root=dialog;input=campo(root);}}
    }
    if(!input){await relatar(m,'Comentário pulado: o post '+postKey+' não mostrou um campo de comentários identificado.');return;}
    if(String(input.value||input.textContent||'').trim()){await relatar(m,'Comentário pulado: o campo já contém um texto.');return;}
    const formulario=input.closest('form')||root;
    const publicar=()=>[...formulario.querySelectorAll('button,[role="button"],input[type="submit"]')].find(b=>visible(b)&&/^(publicar|post|enviar|send)$/.test(text(b)||normal(b.value)));
    if(!publicar()){await relatar(m,'Comentário pulado: botão de publicar não identificado em '+postKey+'.');return;}
    const auth=await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_POST_INTENT',jobId:id,postKey,acao:'comentar',info:infoPost(post,postKey)});
    if(!auth?.permitido||typeof auth.texto!=='string'||!auth.texto.trim())return;
    const antes=comentariosProprios(root,c.username,auth.texto);
    let confirmado=false;
    try{
      ativo(id);await conta(c);input.scrollIntoView?.({block:'center'});input.focus();
      if(input.isContentEditable){input.textContent=auth.texto;input.dispatchEvent(new Event('input',{bubbles:true}));}else definir(input,auth.texto);
      const btn=await aguardar(()=>{const b=publicar();return b&&!b.disabled&&b.getAttribute('aria-disabled')!=='true'?b:null;},id,2500);
      if(btn){ativo(id);btn.click();confirmado=!!await aguardar(()=>comentariosProprios(root,c.username,auth.texto)>antes,id,5000);}
    }finally{
      await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_POST_RESULT',jobId:id,postKey,acao:'comentar',confirmado});
    }
    if(acaoBloqueada()){const e=Error('O Instagram limitou os comentários. A rotina foi interrompida.');e.bloqueado=true;e.acaoBloqueada=true;throw e;}
  }
  async function interagir(m){
    const c=m.config,id=m.jobId;if(!c.curtir&&!c.salvarPosts&&!c.comentar)return;
    // Tells the user why nothing happened, at most once per reason every 30 s.
    const aviso=(chave,nota)=>{const n=state.navegacao;if(!n)return;n.avisos=n.avisos||{};if(Date.now()-(n.avisos[chave]||0)<30000)return;n.avisos[chave]=Date.now();return relatar(m,nota);};
    const naTela=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.bottom>80&&r.top<innerHeight;};
    const noEcra=e=>{const r=e.getBoundingClientRect();return !(r.bottom<=0||r.top>=innerHeight);};
    const articles=[...document.querySelectorAll('article,[role="article"]')].filter(naTela).sort((a,b)=>Math.abs(a.getBoundingClientRect().top-innerHeight*.25)-Math.abs(b.getBoundingClientRect().top-innerHeight*.25));
    let post=articles[0],postKey='';
    if(post){const link=[...post.querySelectorAll('a[href]')].map(a=>{try{return new URL(a.href,location.origin).pathname.match(/^\/(p|reel)\/([a-z0-9_-]+)\//i);}catch{return null;}}).find(Boolean);if(link)postKey=link[1]+':'+link[2];}
    // Feed without <article>: locate the post from its own Like/Save icons.
    if(!postKey){const alt=postPorIcones(noEcra);if(alt){post=alt.post;postKey=alt.postKey;}}
    // Página/modal de um post aberto (vindo do Explorar): o endereço identifica o post.
    if(!postKey){const pg=location.pathname.match(/^\/(?:[a-z0-9._]+\/)?p\/([a-z0-9_-]{5,})\/?/i);if(pg){post=[...document.querySelectorAll('[role="dialog"]')].filter(visible).find(d=>linksDePost(d).length||d.querySelector('[aria-label]'))||document.querySelector('main')||document.body;postKey='p:'+pg[1];if(visitados().has(postKey)){fecharPost();return;}}}
    // The Reels viewer: the reel in view is identified by the address bar.
    if(!postKey){const reel=location.pathname.match(/^\/(?:reel|reels)\/([a-z0-9_-]{5,})\/?/i);if(reel){post=document.querySelector('main')||document.body;postKey='reel:'+reel[1];}}
    if(!post||!postKey){
      const nav=state.navegacao;if(nav&&c.destino==='feed'&&c.fallbackReels===true){nav.semPosts=(nav.semPosts||0)+1;if(nav.semPosts>=3){const r=await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_FEED_EMPTY',jobId:id});if(r?.ok){nav.parada=true;return;}}}
      const rotulos=[...new Set([...document.querySelectorAll('svg[aria-label],[role="button"][aria-label]')].filter(visible).map(e=>String(e.getAttribute('aria-label')).slice(0,22)))].slice(0,7).join(', ');
      await aviso('sempost',('Curtir/salvar: não encontrei um post na tela (artigos '+document.querySelectorAll('article').length+', links de post '+document.querySelectorAll('a[href*="/p/"],a[href*="/reel/"]').length+', página '+location.pathname.slice(0,24)+'). Rótulos visíveis: '+(rotulos||'nenhum')+'.').slice(0,235));return;
    }
    for(const [acao,enabled,re,confirmado] of [['curtir',c.curtir,/^(curtir|like|gostei|gosto)$/,/^(descurtir|unlike|curtido|nao gosto)$/],['salvar',c.salvarPosts,/^(salvar|guardar|save|adicionar aos salvos|add to saved)$/,/^(remover|remove|unsave|remover dos salvos|salvo|guardado|anular guardar)/]]){
      if(!enabled)continue;ativo(id);await conta(c);
      // The action bar sits below the image and is often under the fold: look at the whole post, then scroll the icon into view.
      const verbo=acao==='curtir'?'curtido':'salvo',labels=()=>[...post.querySelectorAll('[aria-label]')].filter(e=>visible(e));
      if(labels().some(e=>confirmado.test(normal(e.getAttribute('aria-label'))))){await aviso('ja-'+acao,'Post '+postKey+' já estava '+verbo+'; mantido sem alterar.');continue;}
      const icon=labels().find(e=>re.test(normal(e.getAttribute('aria-label'))));
      // Some builds wrap the icon in a plain div without role="button": fall back to the closest clickable ancestor, then the icon itself.
      const button=icon&&(icon.closest('button,[role="button"],a[role="link"],[tabindex]')||icon.parentElement||icon);
      if(!button){const vistos=[...new Set(labels().map(e=>String(e.getAttribute('aria-label')).slice(0,18)))].slice(0,8).join(', ');await aviso('nobtn-'+acao,('Não achei o botão de '+(acao==='curtir'?'curtir':'salvar')+' no post '+postKey+'. Rótulos do post: '+(vistos||'nenhum')+'.').slice(0,235));continue;}
      const auth=await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_POST_INTENT',jobId:id,postKey,acao,info:infoPost(post,postKey)});
      if(!auth?.permitido){if(auth?.limite)await aviso('limite-'+acao,'Limite de '+(acao==='curtir'?'curtidas':'posts salvos')+' desta rotina atingido. A navegação continua até completar o tempo escolhido.');continue;}
      ativo(id);if(!noEcra(icon)){icon.scrollIntoView?.({block:'center'});await espera(500);}button.click();const done=await aguardar(()=>labels().some(e=>confirmado.test(normal(e.getAttribute('aria-label')))),id,3500);
      await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_POST_RESULT',jobId:id,postKey,acao,confirmado:!!done});
    }
    if(c.comentar)await comentarPost(m,post,postKey);
    visitados().add(postKey);salvarVisitados();
    // Num post aberto a partir do Explorar, volta para a grade e escolhe o próximo.
    if((c.destino==='explorar'||state.navegacao?.abriuPost)&&/^\/(?:[a-z0-9._]+\/)?(p|reels?)\/[a-z0-9_-]{5,}/i.test(location.pathname)){if(state.navegacao)state.navegacao.abriuPost=false;fecharPost();}
  }
  function visitados(){if(!state.visitados){let l=[];try{l=JSON.parse(sessionStorage.getItem('estudio-mat-visitados')||'[]');}catch{}state.visitados=new Set(Array.isArray(l)?l.slice(-300):[]);}return state.visitados;}
  function salvarVisitados(){try{sessionStorage.setItem('estudio-mat-visitados',JSON.stringify([...visitados()].slice(-300)));}catch{}}
  function fecharPost(){const fechar=[...document.querySelectorAll('[aria-label]')].filter(visible).find(e=>/^(fechar|close)$/.test(normal(e.getAttribute('aria-label'))));const b=fechar&&(fechar.closest('button,[role="button"]')||fechar.parentElement);if(b){b.click();return;}if(history.length>1)history.back();else location.assign('/explore/');}
  function abrirPostExplorar(id){
    const abertos=state.navegacao?.abertos||(state.navegacao.abertos=new Set());
    const links=[...document.querySelectorAll('main a[href]')].filter(e=>{const r=e.getBoundingClientRect();return visible(e)&&r.top<innerHeight&&r.bottom>0;});
    for(const link of links){
      let path;try{path=new URL(link.href,location.origin).pathname;}catch{continue;}
      const match=path.match(/^\/(p|reel)\/([a-z0-9_-]{5,})\/?$/i);
      const chave=match&&(match[1].toLowerCase()==='reel'?'reel':'p')+':'+match[2];
      if(!match||visitados().has(chave)||abertos.has(chave))continue;
      ativo(id);abertos.add(chave);link.click();state.navegacao.abriuPost=true;return true;
    }
    return false;
  }
  async function navegar(m){
    const {jobId:id,config:c}=m;await conta(c);
    if(state.navegacao?.jobId===id&&!state.navegacao.parada){state.navegacao.pump();return {andamento:true,nota:c.segundoPlano===false?'Navegação em execução.':'Navegação em execução, inclusive em outras abas.'};}
    const n=state.navegacao={jobId:id,segundos:m.tempoSegundos||0,roladas:m.roladas||0,ultimo:Date.now(),proximo:m.tempoSegundos||0,parada:false,busy:false,heartbeat:0};
    n.pump=async()=>{
      if(n.busy||state.parado||state.jobId!==id){if(state.parado)n.parada=true;return;}n.busy=true;clearTimeout(n.timer);
      try{
        await conta(c);if(desafio()){const e=Error('O Instagram pediu uma verificação de identidade.');e.bloqueado=true;throw e;}
        if(acaoBloqueada()){const e=Error('O Instagram limitou temporariamente esta atividade (ação bloqueada). A rotina parou: aguarde algumas horas antes de tentar de novo.');e.bloqueado=true;e.acaoBloqueada=true;throw e;}
        const agora=Date.now(),delta=Math.max(0,Math.min(10,(agora-n.ultimo)/1000));n.ultimo=agora;
        if(c.segundoPlano!==false||document.visibilityState==='visible'){
          n.segundos=Math.min(c.minutos*60,n.segundos+delta);
          if(n.segundos>=n.proximo&&n.segundos<c.minutos*60){
            if(c.destino==='explorar'&&/^\/explore\//.test(location.pathname)){
              if(!abrirPostExplorar(id)){
                n.semGrade=(n.semGrade||0)+1;
                if(n.semGrade===3)await relatar(m,'Nenhum post novo apareceu no Explorar desta região. A rotina vai continuar procurando sem curtir ou salvar conteúdo de outra região.');
                window.scrollBy({top:Math.round(innerHeight*rolagem(c,.85)),behavior:'instant'});
              }else n.semGrade=0;
            }else{
              await interagir(m);ativo(id);
              if(c.destino==='explorar'){
                if(/^\/(p|reel)\/[a-z0-9_-]{5,}/i.test(location.pathname))fecharPost();
                else window.scrollBy({top:Math.round(innerHeight*rolagem(c,.45)),behavior:'instant'});
              }
              else if(c.destino==='reels'){
              const next=botao(/^(proximo|seguinte|next|proximo reel|next reel)$/);if(next)clicar(next,id);else window.scrollBy({top:Math.round(innerHeight*rolagem(c,.9)),behavior:'instant'});
              }else window.scrollBy({top:Math.round(innerHeight*rolagem(c,.85)),behavior:'instant'});
            }
            n.roladas++;n.proximo=n.segundos+ritmo(c,c.intervalo);
          }
        }
        const done=n.segundos>=c.minutos*60;
        aviso((done?'Navegação concluída.':'Executando em @'+c.username+' · '+(document.hidden?'segundo plano':'aba aberta'))+' · '+Math.floor(n.segundos)+' / '+c.minutos*60+' s · '+n.roladas+' avanços',id,!done);
        if(done||agora-n.heartbeat>=4000){n.heartbeat=agora;const result=await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_PROGRESS',jobId:id,segundos:n.segundos,roladas:n.roladas,concluido:done});if(!result?.ok){n.parada=true;return;}}
        if(done){n.parada=true;return;}
      }catch(e){n.parada=true;aviso(e.message||'Navegação interrompida.',id,false);await chrome.runtime.sendMessage({tipo:'ESTUDIO_MAT_TAB_PAUSE',jobId:id,nota:e.message,bloqueado:!!e.bloqueado,acaoBloqueada:!!e.acaoBloqueada}).catch(()=>{});}
      finally{n.busy=false;if(!n.parada&&!state.parado)n.timer=setTimeout(n.pump,1000);}
    };n.pump();return {andamento:true,nota:'Navegação iniciada. Você pode usar outras abas; o Chrome precisa permanecer aberto.'};
  }

  // O worker abre cada perfil escolhido e persiste a intenção antes do clique.
  async function seguir(m){
    const {jobId:id,config:c}=m;await conta(c);
    const alvo=String(m.perfilSeguir||'').toLowerCase(),lista=String(c.perfisSeguir||'').split(/\s+/);
    if(!c.seguir||!lista.includes(alvo)||alvo===c.username||location.pathname.replace(/^\/|\/$/g,'').toLowerCase()!==alvo)return {erro:true,nota:'O perfil aberto não corresponde ao perfil autorizado para seguir.'};
    if(acaoBloqueada()){const e=Error('O Instagram limitou temporariamente esta atividade. A rotina parou.');e.bloqueado=true;throw e;}
    const header=document.querySelector('main header');
    if(!header)return {tentarNovamente:true,nota:'Aguardando o cabeçalho de @'+alvo+' carregar.'};
    const botoes=()=>[...header.querySelectorAll('button,[role="button"]')].filter(visible),situacao=()=>botoes().find(b=>/^(seguindo|following|solicitado|requested)$/.test(text(b)));
    const atual=situacao();if(atual)return {concluido:true,estado:/solicitado|requested/.test(text(atual))?'solicitado':'ja-seguia',nota:'@'+alvo+': '+text(atual)+'.'};
    if(m.verificar)return {erro:true,estado:'indefinido',nota:'O envio para @'+alvo+' ficou sem confirmação. Não será repetido automaticamente.'};
    const achar=()=>botoes().find(b=>!b.disabled&&/^(seguir|follow|seguir de volta|follow back)$/.test(text(b)));
    // O cabeçalho pode aparecer antes dos botões de ação carregarem; dá mais alguns segundos antes de desistir.
    const btn=achar()||await aguardar(achar,id,6000);
    if(!btn)return {erro:true,estado:'indefinido',nota:'Botão Seguir não identificado no perfil @'+alvo+'.'};
    await relatar(m,'Seguindo o perfil escolhido @'+alvo+'.');ativo(id);btn.click();
    const ok=await aguardar(situacao,id,4500);
    if(acaoBloqueada()){const e=Error('O Instagram limitou esta atividade. A rotina parou.');e.bloqueado=true;throw e;}
    return ok?{concluido:true,estado:/solicitado|requested/.test(text(ok))?'solicitado':'confirmado',nota:'@'+alvo+': '+text(ok)+'.'}:{erro:true,estado:'indefinido',nota:'Sem confirmação ao seguir @'+alvo+'. Confira no Instagram.'};
  }
  // Troca de tela pelo menu do próprio Instagram, sem carregar a página de novo.
  // Editar perfil não fica na barra lateral: sem o link direto, abre o próprio perfil (passo intermediário).
  function abrirPeloMenu(rota,username){
    if(!['/','/reels/','/accounts/edit/'].includes(rota))return {ok:false};
    const link=[...document.querySelectorAll('a[href="'+rota+'"]')].find(visible);if(link){link.click();return {ok:true,passo:'final'};}
    const u=String(username||'').trim().replace(/^@/,'').toLowerCase();
    if(rota==='/accounts/edit/'&&/^[a-z0-9._]{1,30}$/.test(u)){const perfil=[...document.querySelectorAll('a[href="/'+u+'/"]')].find(visible);if(perfil){perfil.click();return {ok:true,passo:'perfil'};}}
    return {ok:false};
  }
  // Próxima conta da lista sem deslogar a atual: Mais → Trocar de conta → Adicionar/Criar conta → Cadastre-se.
  // Um clique por chamada; o worker chama de novo até a tela de cadastro abrir. Nunca clica em Sair.
  function novaConta(){
    if(desafio())return {bloqueado:true,nota:'O Instagram pediu uma verificação. Resolva-a na página e depois continue no Maturador.'};
    if(/^\/accounts\/emailsignup\/?/.test(location.pathname))return {pronto:true,nota:'Cadastro da nova conta aberto pelo Instagram.'};
    const sair=/^(sair|sair de todas as contas|log ?out|log out of all accounts|desconectar|encerrar sessao)\b/;
    const clicaveis=()=>[...document.querySelectorAll('a,button,[role="button"],[role="menuitem"],[role="link"]')].filter(e=>visible(e)&&!sair.test(text(e)));
    const achar=re=>clicaveis().find(e=>re.test(text(e)));
    const clicar=(e,nota)=>{e.click();return {andamento:true,nota};};
    const cadastro=[...document.querySelectorAll('a[href*="/accounts/emailsignup"]')].find(visible)||achar(/^(criar nova conta|create new account|cadastre-se|inscreva-se|sign up)$/);
    if(cadastro)return clicar(cadastro,'Abrindo o cadastro da nova conta pelo Instagram…');
    const adicionar=achar(/^(adicionar conta|add account|adicionar conta do instagram|add instagram account|entrar em uma conta existente|log into an existing account|log in to an existing account)$/);
    if(adicionar)return clicar(adicionar,'Adicionando outra conta pelo menu do Instagram (a atual continua conectada)…');
    const trocar=achar(/^(trocar de conta|trocar contas|alternar contas|alternar conta|mudar de conta|switch accounts?)$/);
    if(trocar)return clicar(trocar,'Abrindo "Trocar de conta" no Instagram…');
    const mais=achar(/^(mais|more)$/)||[...document.querySelectorAll('svg[aria-label]')].filter(visible).find(s=>/^(configuracoes|settings|mais|more)$/.test(text(s)))?.closest('a,button,[role="button"],[role="link"]');
    if(mais&&visible(mais))return clicar(mais,'Abrindo o menu Mais do Instagram…');
    return {semBotao:true,nota:'Não encontrei o botão de adicionar ou criar conta no Instagram.'};
  }
  // Convite de testador do app: na própria sessão da conta recém-criada, abre as
  // permissões do Instagram, aceita o convite pendente e, quando a Hydra entrega o
  // link, conclui a autorização da API oficial com esta conta. Nunca reprova a
  // conta: no pior caso avisa e segue para a próxima.
  // A fase fica no sessionStorage porque o Instagram recarrega a página no meio.
  const CHAVE_TESTADOR = 'hydra-testador';
  const chaveTestador = (m) => CHAVE_TESTADOR + ':' + String(m.jobId || '') + ':' + String(m.config?.username || '');
  const faseTestador = (m) => { try { return sessionStorage.getItem(chaveTestador(m)) || ''; } catch { return ''; } };
  const marcarTestador = (m, fase) => { try { if (fase) sessionStorage.setItem(chaveTestador(m), fase); else sessionStorage.removeItem(chaveTestador(m)); } catch {} };
  // O convite sai do servidor logo depois do cadastro, mas o Instagram pode demorar
  // para listá-lo. Em vez de desistir, a tela de permissões recarrega algumas vezes.
  const CHAVE_ESPERA = 'hydra-testador-espera';
  const chaveEspera = (m) => CHAVE_ESPERA + ':' + String(m.jobId || '') + ':' + String(m.config?.username || '');
  const esperaTestador = (m) => { try { return Number(sessionStorage.getItem(chaveEspera(m))) || 0; } catch { return 0; } };
  const marcarEspera = (m, n) => { try { if (n) sessionStorage.setItem(chaveEspera(m), String(n)); else sessionStorage.removeItem(chaveEspera(m)); } catch {} };
  const ESPERAS_MAX = 12;
  async function aceitarTestador(m) {
    const autorizacao = String(m.config?.oauthInstagram || '');
    const naAutorizacao = (() => { try { const u = new URL(autorizacao); return u.host === location.host && u.pathname === location.pathname; } catch { return false; } })();
    const permissao = /^\/accounts\/manage_access/.test(location.pathname);
    const rotulo = (b) => text(b).replace(/\s+/g, ' ').trim();
    const clicaveis = () => [...document.querySelectorAll('button,[role="button"],a[role="button"],a')].filter(visible);
    let fase = faseTestador(m);
    if (fase === 'fim') { marcarTestador(m, ''); fase = ''; }

    // 3 · Autorização da API oficial: a conta já está logada, basta permitir.
    if (fase === 'api') {
      if (!autorizacao) { marcarTestador(m, 'fim'); return {concluido: true, aviso: true, nota: 'Convite de testador aceito nesta conta.'}; }
      if (!naAutorizacao) {
        setTimeout(() => location.assign(autorizacao), 150);
        return {andamento: true, nota: 'Abrindo a autorização da API oficial para esta conta…'};
      }
      await espera(900);
      const negar = /cancelar|cancel|negar|declin|recusar/i;
      const permitir = clicaveis().find((b) => /^(permitir|allow|autorizar|authorize)$/i.test(rotulo(b)))
        || clicaveis().find((b) => /permitir|allow|autorizar|authorize/i.test(rotulo(b)) && !negar.test(rotulo(b)));
      marcarTestador(m, 'fim');
      if (!permitir) return {concluido: true, aviso: true, nota: 'A tela da API não mostrou "Permitir". Abra Minha conta → Instagram para concluir a conexão.'};
      permitir.click();
      return {concluido: true, nota: 'Autorização da API oficial concedida nesta conta. A conexão aparece em Minha conta assim que o Instagram redirecionar.'};
    }

    // 1 · Permissões da conta, onde o convite do app aparece.
    if (!permissao) {
      marcarTestador(m, 'convite');
      setTimeout(() => location.assign('https://www.instagram.com/accounts/manage_access/'), 150);
      return {andamento: true, nota: 'Abrindo as permissões da conta para aceitar o convite de testador…'};
    }

    // 2 · Aceite do convite pendente (sem convite, segue para a API ou conclui).
    marcarTestador(m, 'convite');
    await espera(900);
    const abaConvites = clicaveis().find((b) => /testador|tester|convite/i.test(rotulo(b)) && !/^(aceitar|accept)/i.test(rotulo(b)));
    if (abaConvites) { abaConvites.click(); await espera(1000); }
    const negarConvite = /cancelar|cancel|negar|declin|recusar|remover|remove|revogar|desconectar/i;
    const aceitar = clicaveis().find((b) => /^(aceitar|accept)$/i.test(rotulo(b)))
      || clicaveis().find((b) => /aceitar|accept/i.test(rotulo(b)) && !negarConvite.test(rotulo(b)));
    if (!aceitar) {
      // Sem convite listado ainda: o servidor pode estar enviando agora. Recarrega a
      // própria tela de permissões por até ~1 minuto antes de desistir.
      const esperas = esperaTestador(m);
      if (esperas < ESPERAS_MAX) {
        marcarEspera(m, esperas + 1);
        marcarTestador(m, 'convite');
        setTimeout(() => location.reload(), 4000);
        return {andamento: true, nota: `Esperando o convite de testador chegar (${esperas + 1}/${ESPERAS_MAX})…`};
      }
      marcarEspera(m, 0);
      if (autorizacao) { marcarTestador(m, 'api'); return {andamento: true, nota: 'O convite não apareceu. Abrindo a autorização da API oficial…'}; }
      marcarTestador(m, 'fim');
      setTimeout(() => location.assign('https://www.instagram.com/'), 150);
      return {concluido: true, aviso: true, nota: 'Nenhum convite de testador pendente nesta conta.'};
    }
    marcarEspera(m, 0);
    marcarTestador(m, 'api');
    aceitar.click();
    await espera(1500);
    if (autorizacao) return {andamento: true, nota: 'Convite de testador aceito. Abrindo a autorização da API oficial…'};
    marcarTestador(m, 'fim');
    setTimeout(() => location.assign('https://www.instagram.com/'), 150);
    return {concluido: true, nota: 'Convite de testador aceito nesta conta.'};
  }

  chrome.runtime.onMessage.addListener((m,s,r)=>{
    if(globalThis.__ESTUDIO_MATURADOR__!==state)return false;
    if(s.id && s.id!==chrome.runtime.id)return false;
    if(m.tipo==='ESTUDIO_MAT_PING'){r({ok:true,versao:'1.1.7'});return false;}
    if(m.tipo==='ESTUDIO_MAT_STORY_COMPOSE'){state.jobId=m.jobId;state.identity=m.identity;state.parado=false;(async()=>{await conta(m.config);if(!globalThis.EstudioStoryComposer)throw Error('Recarregue o Instagram depois de atualizar a extensão.');return {ok:true,composed:await EstudioStoryComposer.compose(m.config.story)};})().then(r,e=>r({ok:false,nota:e.message}));return true;}
    if(m.tipo==='ESTUDIO_MAT_STOP'){if(m.jobId===state.jobId){state.parado=true;if(state.navegacao){clearTimeout(state.navegacao.timer);state.navegacao.parada=true;}aviso('Preparação interrompida. Acompanhe no Maturador.',m.jobId,false);}r({ok:true});return false;}
    if(m.tipo==='ESTUDIO_MAT_NAV'){r(abrirPeloMenu(m.rota,m.username));return false;}
    if(m.tipo==='ESTUDIO_MAT_NOVA_CONTA'){if(state.ocupado){r({andamento:true,nota:'Aguardando a operação anterior terminar…'});return false;}r(novaConta());return false;}
    if(m.tipo==='ESTUDIO_MAT_LOGIN'){
      if(state.ocupado){r({esperar:true,nota:'Aguardando a operação anterior.'});return false;}
      state.ocupado=true;state.jobId=m.jobId;state.parado=false;
      entradaAposCadastro(m).then(r,e=>r({bloqueado:true,nota:e.message})).finally(()=>{state.ocupado=false;});return true;
    }

    if(m.tipo!=='ESTUDIO_MAT_STEP')return false;
    if(state.ocupado){r({andamento:true,nota:'Aguardando a operação anterior terminar…'});return false;}
    state.ocupado=true;state.jobId=m.jobId;state.parado=false;state.identity=m.identity||null;if(m.etapas){state.etapas=m.etapas;state.etapaAtual=m.etapa;}
    (async()=>{if(location.origin!=='https://www.instagram.com')throw Error('Abra o Instagram oficial.');if(desafio())return {bloqueado:true,nota:'O Instagram pediu uma verificação. Resolva-a na página e depois continue no Maturador.'};aviso('Preparando '+m.etapa+' para @'+m.config.username+'…',m.jobId);return await ({cadastro,foto,bio,usuario:usuarioNovo,profissional,navegacao:navegar,seguir,testador:aceitarTestador}[m.etapa]?.(m) || pendente('Etapa desconhecida.'));})().then(r,e=>r(pendente(e.message,{bloqueado:!!e.bloqueado}))).finally(()=>{state.ocupado=false;});return true;
  });
})();

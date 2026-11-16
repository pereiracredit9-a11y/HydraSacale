(() => {
  const C = EstudioMaturadorCore, PREFIX = 'estudio-maturador-v1:', ALARM = 'estudio-maturador-tick';
  const locks = new Set(), segredos = new Map();
  let criando = false;
  const origem = s => {try{return new URL(s.url || s.tab?.url).origin;}catch{return '';}};
  const permitido = s => {try{const u=new URL(s.url || s.tab?.url);return ['https://seuestudio.vercel.app','https://escallehot.vercel.app'].includes(u.origin) || u.protocol==='http:' && ['localhost','127.0.0.1'].includes(u.hostname);}catch{return false;}};
  const todos = async () => Object.entries(await chrome.storage.local.get(null)).filter(([k]) => k.startsWith(PREFIX));
  const ler = async k => (await chrome.storage.local.get(k))[k];
  const writes=new Map();
  function gravar(k,j){const op=(writes.get(k)||Promise.resolve()).catch(()=>{}).then(async()=>{const old=await ler(k);if(old?.id===j.id&&(old.revisao||0)>(j.revisao||0))return old;if(old?.id===j.id){j.eventos=old.eventos||j.eventos;const merged=new Map((old.interacoes||[]).map(i=>[i.postKey+'/'+i.acao,i]));for(const i of j.interacoes||[]){const key=i.postKey+'/'+i.acao,prev=merged.get(key);if(!prev||prev.estado==='enviando')merged.set(key,i);}j.interacoes=[...merged.values()];j.tempoSegundos=Math.max(j.tempoSegundos||0,old.tempoSegundos||0);j.roladas=Math.max(j.roladas||0,old.roladas||0);j.etapas=j.etapas.map(e=>{const prev=old.etapas.find(p=>p.id===e.id);return prev&&C.terminada(prev)&&!C.terminada(e)?prev:e;});}j.atualizadoEm=Date.now();const assinatura=j.status+':'+j.nota;if(j.nota&&j.ultimoEvento!==assinatura){j.eventos=[...(j.eventos||[]),{id:crypto.randomUUID(),em:j.atualizadoEm,etapa:j.acaoEtapa||j.etapas.find(e=>!C.terminada(e))?.id||null,status:j.status,nivel:j.nivel||'info',mensagem:j.nota}].slice(-200);j.ultimoEvento=assinatura;}await chrome.storage.local.set({[k]:j});return j;});writes.set(k,op);return op;}
  function chave(m,s) {if(typeof m.ownerKey!=='string' || !m.ownerKey || m.ownerKey.length>240)throw Error('Entre no Seu Estúdio para identificar o fluxo.');return PREFIX+origem(s)+':'+m.ownerKey;}
  async function enviar(tabId,m) {
    let status;try {status=await chrome.tabs.sendMessage(tabId,{tipo:'ESTUDIO_MAT_PING'});} catch {await chrome.scripting.executeScript({target:{tabId},files:['instagram-identity.js','story-draft.js','content-instagram.js','maturador-content.js']});}
    if(status?.versao&&status.versao!=='2.4.0')throw Error('Recarregue o Instagram para carregar a nova versão da extensão.');
    return chrome.tabs.sendMessage(tabId,m);
  }
  const stop = j => chrome.tabs.sendMessage(j.tabId,{tipo:'ESTUDIO_MAT_STOP',jobId:j.id}).catch(()=>{});
  function agendar(k) {setTimeout(()=>tick(k).catch(()=>{}),1600);}
  async function identificar(j){
    try{return await EstudioStoryTransport.identity(j.config.username);}catch(e){
      if(/conta.*mudou|sessão.*não confirmada|entre no instagram|login_required|challenge|checkpoint/i.test(e.message))throw e;
      const dom=await chrome.tabs.sendMessage(j.tabId,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'}).catch(()=>null);
      if(dom?.sessionLooksActive&&dom.username===j.config.username)return {username:dom.username,checkedAt:Date.now(),fonte:'dom'};
      throw e;
    }
  }
  async function restaurarAba(j){if(typeof j.autoDiscardableAnterior==='boolean')await chrome.tabs.update(j.tabId,{autoDiscardable:j.autoDiscardableAnterior}).catch(()=>{});}
  async function tick(k) {
    if(locks.has(k))return;locks.add(k);
    try{
      let j=await ler(k);if(!j||j.status!=='ativo')return;
      const step=j.etapas.find(s=>!C.terminada(s));
      if(!step){j.status=j.etapas.some(s=>s.status==='erro')?'concluido-com-erros':'concluido';j.nivel=j.status==='concluido'?'success':'warn';j.nota=j.status==='concluido'?'Rotina concluída. Todas as etapas foram confirmadas.':'Rotina finalizada com erros. Confira os resultados no relatório.';segredos.delete(j.id);await gravar(k,j);await restaurarAba(j);return;}
      const tab=await chrome.tabs.get(j.tabId);
      if(new URL(tab.url).origin!=='https://www.instagram.com')throw Error('A aba saiu do Instagram. Volte à conta correta antes de continuar.');
      if(tab.status==='loading'||tab.frozen){j.nota=tab.frozen?'O Chrome congelou a aba. Aguardando a aba voltar a responder.':'Aguardando o Instagram terminar de carregar…';j.nivel='info';await gravar(k,j);agendar(k);return;}
      if(j.rota!==step.id){
        const routes={cadastro:'/accounts/emailsignup/',foto:'/accounts/edit/',bio:'/accounts/edit/',profissional:'/accounts/convert_to_professional_account/',story:'/',dm:'/direct/inbox/',navegacao:j.config.destino==='reels'?'/reels/':'/'};
        j.rota=step.id;j.acaoEtapa=step.id;j.nota='Abrindo o Instagram para '+step.nome.toLowerCase()+'…';j.nivel='info';j=await gravar(k,j);if(j.status!=='ativo')return;await chrome.tabs.update(j.tabId,{url:'https://www.instagram.com'+routes[step.id]});agendar(k);return;
      }
      let identity=null;
      if(step.id!=='cadastro')identity=await identificar(j);
      const revisao=j.revisao||0,verificar=!!j.intent||!!j.verificarEtapa;
      j=await ler(k);if(j.status!=='ativo'||(j.revisao||0)!==revisao)return;
      j.identity=identity;j.intent={etapa:step.id,em:Date.now()};j=await gravar(k,j);if(j.status!=='ativo')return;
      let r;
      if(step.id==='dm'){
        j.nota='Enviando uma mensagem para a própria conta @'+j.config.username+'.';j=await gravar(k,j);if(j.status!=='ativo')return;
        const sent=await EstudioStoryTransport.selfMessage(j.id,j.config.username,j.config.dmTexto);
        r=sent.ok?{concluido:true,nota:'Mensagem confirmada para a própria conta. ID '+sent.itemId}:{erro:true,nota:sent.note};
      }else if(step.id==='story'){
        if(j.storyPhase==='sending')r={erro:true,nota:'Story com envio sem confirmação. Confira o Instagram; não será publicado novamente.'};
        else{
          const composition=await enviar(j.tabId,{tipo:'ESTUDIO_MAT_STORY_COMPOSE',jobId:j.id,config:j.config,identity});
          if(!composition?.ok)r={erro:true,nota:composition?.nota||'Não foi possível preparar o Story.'};
          else{
            await EstudioStoryTransport.prepare('routine',{draftId:j.id,expectedUsername:j.config.username,draft:{...j.config.story,...composition.composed}});
            j=await ler(k);if(j.status!=='ativo'||(j.revisao||0)!==revisao)return;
            j.storyPhase='sending';j.nota='Imagem preparada. Publicando o Story autorizado na revisão…';j=await gravar(k,j);if(j.status!=='ativo')return;
            const published=await EstudioStoryTransport.publish('routine',{draftId:j.id,expectedUsername:j.config.username});r=published.published&&published.linkVerified===true&&(!j.config.story.mention||published.mentionVerified===true)?{concluido:true,nota:published.note}:{erro:true,nota:published.note};
          }
        }
      }else{
        const secret=segredos.get(j.id);segredos.delete(j.id);
        r=await enviar(j.tabId,{tipo:'ESTUDIO_MAT_STEP',jobId:j.id,etapa:step.id,config:j.config,identity,verificar,cadastroEnviado:!!j.cadastroEnviado,senha:secret?.senha,codigo:secret?.codigo,tempoSegundos:j.tempoSegundos||0,roladas:j.roladas||0});
      }
      j=await ler(k);if(j.status!=='ativo'||(j.revisao||0)!==revisao)return;
      const atual=j.etapas.find(s=>s.id===step.id);delete j.intent;delete j.verificarEtapa;j.falhasComunicacao=0;
      if(r?.cadastroEnviado)j.cadastroEnviado=true;
      if(r?.recarregar){j.verificarEtapa=true;j.nota=r.nota;j.nivel='info';await gravar(k,j);await chrome.tabs.reload(j.tabId);agendar(k);return;}
      if(r?.tentarNovamente){if(verificar)j.verificarEtapa=true;j.tentativas=(j.tentativas||0)+1;if(j.tentativas<=12){j.nota=r.nota||'Aguardando o carregamento da etapa…';j.nivel='info';await gravar(k,j);agendar(k);return;}r={erro:true,nota:'A página não disponibilizou os controles desta etapa após as tentativas de carregamento.'};}
      if(r?.concluido){atual.status='concluido';atual.resultado=r.nota;j.nivel='success';j.nota=r.nota||step.nome+' confirmada.';j.tentativas=0;j.avancos=0;if(step.id==='foto')j.config.foto='';if(step.id==='story')delete j.config.story;await gravar(k,j);agendar(k);}
      else if(r?.andamento){atual.status='executando';j.nivel='info';j.nota=r.nota||j.nota||'Executando…';if(step.id!=='navegacao')j.avancos=(j.avancos||0)+1;if(j.avancos>24){atual.status='erro';atual.resultado='A etapa não foi confirmada após as tentativas.';j.nota=atual.resultado;j.nivel='error';j.avancos=0;}await gravar(k,j);if(step.id!=='navegacao')agendar(k);}
      else if(r?.bloqueado||step.id==='cadastro'){atual.status='aguardando';j.status='aguardando';j.nivel='warn';j.nota=r?.nota||'O Instagram pediu uma confirmação.';j.precisaSenha=!!r?.precisaSenha;await gravar(k,j);}
      else{atual.status='erro';atual.resultado=r?.nota||'Etapa sem confirmação.';j.nota=atual.resultado;j.nivel='error';j.avancos=0;await gravar(k,j);agendar(k);}
    }catch(e){
      const j=await ler(k);if(j?.status==='ativo'){
        if(/conta.*mudou|sessão|login|challenge|checkpoint|saiu do Instagram|entre no instagram|recarregue|versão/i.test(e.message)){j.status='aguardando';j.nota=e.message;j.nivel='error';}
        else{j.falhasComunicacao=(j.falhasComunicacao||0)+1;j.nota='Reconectando à aba do Instagram ('+j.falhasComunicacao+'/3)…';j.nivel='warn';if(j.falhasComunicacao>3){j.status='aguardando';j.nota='A aba não respondeu. Confira se o Instagram está aberto; o progresso foi salvo.';}}
        await gravar(k,j);if(j.status==='ativo')agendar(k);
      }
    }finally{locks.delete(k);}
  }

  async function executar(m,sender) {
    const k=chave(m,sender), j=await ler(k);
    if(m.tipo==='ESTUDIO_MAT_STATUS')return {ok:true,versao:'2.4.0',job:C.resumo(j),gmail:await chrome.permissions.contains({origins:['https://mail.google.com/*']})};
    if(m.tipo==='ESTUDIO_MAT_START') {
      if(criando)throw Error('Uma preparação já está sendo iniciada.');criando=true;
      try {
        if((await todos()).some(([,v])=>!C.finalizados.includes(v.status)))throw Error('Conclua ou cancele a preparação atual neste Chrome antes de iniciar outra.');
        const {config,etapas}=C.validar(m.config);
        if(config.modo==='nova' && (typeof m.senha!=='string' || m.senha.length<8 || m.senha.length>200))throw Error('Informe uma senha de 8 a 200 caracteres para o cadastro.');
        let tab;
        if(config.modo==='existente'){
          const tabs=await chrome.tabs.query({url:['https://www.instagram.com/*']});
          tab=tabs.find(t=>t.id===Number(m.tabId));if(!tab)throw Error('Teste a conexão e selecione a aba do Instagram.');
          await identificar({tabId:tab.id,config});
        } else {
          const tabs=await chrome.tabs.query({url:['https://www.instagram.com/*']});
          for(const t of tabs){let status;try{status=await chrome.tabs.sendMessage(t.id,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'});}catch{}if(status?.sessionLooksActive)throw Error('Este perfil do Chrome já está conectado ao Instagram. Use uma sessão sem conta conectada para cadastrar uma nova.');}
          tab=await chrome.tabs.create({url:'https://www.instagram.com/accounts/emailsignup/',active:true});
        }
        const job={id:crypto.randomUUID(),config,etapas,tabId:tab.id,status:'ativo',nivel:'info',nota:'Iniciando a preparação…',criadoEm:Date.now(),tempoSegundos:0,roladas:0,autoDiscardableAnterior:tab.autoDiscardable,interacoes:[]};
        await chrome.tabs.update(tab.id,{autoDiscardable:false});
        if(m.senha)segredos.set(job.id,{senha:m.senha});await gravar(k,job);agendar(k);return {ok:true,job:C.resumo(job)};
      }finally{criando=false;}
    }
    if(!j || j.id!==m.jobId)throw Error('Este fluxo não pertence ao contexto selecionado. Atualize o acompanhamento.');
    if(m.tipo==='ESTUDIO_MAT_OPEN'){await chrome.tabs.update(j.tabId,{active:true});return {ok:true};}
    if(m.tipo==='ESTUDIO_MAT_PAUSE' || m.tipo==='ESTUDIO_MAT_CANCEL'){
      j.status=m.tipo==='ESTUDIO_MAT_CANCEL'?'cancelado':'pausado';j.revisao=(j.revisao||0)+1;j.nivel='warn';j.nota=j.status==='cancelado'?'Preparação cancelada. As alterações já concluídas foram preservadas.':'Preparação pausada por você. O progresso foi salvo.';segredos.delete(j.id);await gravar(k,j);await stop(j);await restaurarAba(j);return {ok:true,job:C.resumo(j)};
    }
    if(C.finalizados.includes(j.status))throw Error('Esta preparação já terminou.');
    if(m.tipo==='ESTUDIO_MAT_GMAIL') {
      if(j.status!=='aguardando' || j.etapas.find(e=>!C.terminada(e))?.id!=='cadastro')throw Error('Aguarde o cadastro pedir o código de e-mail.');
      if(!await chrome.permissions.contains({origins:['https://mail.google.com/*']}))throw Error('Clique no ícone da extensão e em Permitir leitura do código no Gmail.');
      const tabs=await chrome.tabs.query({url:['https://mail.google.com/*']});
      if(tabs.length!==1)throw Error('Deixe uma única aba do Gmail aberta com a mensagem de confirmação desta conta.');
      const [result]=await chrome.scripting.executeScript({target:{tabId:tabs[0].id},func:lerMensagemGmail,args:[j.config.email,j.criadoEm]});
      if(!result?.result?.texto)throw Error(result?.result?.erro || 'Abra a mensagem de confirmação desta conta no Gmail.');
      const code=C.codigo(result.result.texto);segredos.set(j.id,{codigo:code});j.status='ativo';j.nota='Código encontrado na mensagem aberta. Confirmando no Instagram…';await gravar(k,j);agendar(k);return {ok:true,job:C.resumo(j)};
    }
    if(m.tipo==='ESTUDIO_MAT_CONFIRM') {
      const etapa=j.etapas.find(e=>!C.terminada(e));
      if(j.status!=='aguardando' || !['foto','profissional'].includes(etapa?.id) || m.confirmado!==true)throw Error('Confira a alteração no Instagram e marque a confirmação da etapa.');
      const status=await chrome.tabs.sendMessage(j.tabId,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'});
      if(!status?.sessionLooksActive || status.username!==j.config.username)throw Error('Confirme a conta @'+j.config.username+' antes de concluir a etapa.');
      etapa.status='concluido';etapa.fonte='confirmado-pelo-usuario';if(etapa.id==='foto')j.config.foto='';j.status='ativo';j.avancos=0;delete j.intent;j.nota='Etapa conferida por você no Instagram.';await gravar(k,j);agendar(k);return {ok:true,job:C.resumo(j)};
    }
    if(m.tipo==='ESTUDIO_MAT_RESUME') {
      if(!['pausado','aguardando'].includes(j.status))throw Error('Esta preparação já está em execução.');
      if((m.codigo || m.senha) && j.etapas.find(e=>!C.terminada(e))?.id!=='cadastro')throw Error('Código e senha são usados somente no cadastro.');
      if(m.codigo && !/^\d{6}$/.test(m.codigo))throw Error('O código deve ter seis dígitos.');
      if(m.senha && (typeof m.senha!=='string' || m.senha.length<8 || m.senha.length>200))throw Error('Informe uma senha de 8 a 200 caracteres.');
      if(m.codigo || m.senha)segredos.set(j.id,{codigo:m.codigo,senha:m.senha});
      j.status='ativo';j.revisao=(j.revisao||0)+1;j.avancos=0;j.falhasComunicacao=0;j.nivel='info';j.nota='Retomando da etapa pendente…';await chrome.tabs.update(j.tabId,{autoDiscardable:false});await gravar(k,j);agendar(k);return {ok:true,job:C.resumo(j)};
    }
    throw Error('Comando não reconhecido.');
  }
  function lerMensagemGmail(email,inicio) {
    const visivel=e=>!!e && e.getBoundingClientRect().width>0 && e.getBoundingClientRect().height>0;
    const corpos=[...document.querySelectorAll('.adn .a3s')].filter(visivel);
    if(corpos.length!==1)return {erro:'Abra apenas a mensagem de confirmação mais recente; recolha as outras mensagens da conversa.'};
    const mensagem=corpos[0].closest('.adn'), header=mensagem.querySelector('.gD[email]');
    const remetente=header?.getAttribute('email')?.toLowerCase() || '';
    if(!/^[^@]+@(?:mail\.)?instagram\.com$/.test(remetente))return {erro:'A mensagem aberta não tem remetente do Instagram.'};
    const destinatarios=[...mensagem.querySelectorAll('[email]')].map(e=>e.getAttribute('email')?.toLowerCase());
    if(!destinatarios.includes(email.toLowerCase()))return {erro:'Expanda os detalhes do destinatário no Gmail. O e-mail precisa corresponder ao cadastro.'};
    const timestamp=mensagem.querySelector('[data-legacy-message-id]')?.getAttribute('data-internal-date') || mensagem.getAttribute('data-internal-date');
    if(timestamp && Number(timestamp)<inicio-120000)return {erro:'Essa mensagem é anterior ao cadastro atual. Abra o novo código.'};
    const texto=corpos[0].innerText || '';
    if(!/instagram/i.test(texto) || !/c[oó]digo|code|confirm|verifica/i.test(texto))return {erro:'A mensagem aberta não parece ser uma confirmação do Instagram.'};
    // Only this message body is returned to the extension, never the inbox or attachments.
    return {texto:texto.slice(0,16000)};
  }
  const actionQueues=new Map();
  function interacao(k,m){const operation=(actionQueues.get(k)||Promise.resolve()).catch(()=>{}).then(async()=>{
    let j=await ler(k);if(!j||j.status!=='ativo'||j.etapas.find(e=>!C.terminada(e))?.id!=='navegacao'||!['curtir','salvar'].includes(m.acao)||!/^((p|reel):)[a-z0-9_-]{1,80}$/i.test(m.postKey||''))return {ok:false,permitido:false};
    const enabled=m.acao==='curtir'?j.config.curtir:j.config.salvarPosts,limit=m.acao==='curtir'?j.config.limiteCurtidas:j.config.limiteSalvos;if(!enabled)return {ok:false,permitido:false};
    j.interacoes=j.interacoes||[];const existing=j.interacoes.find(i=>i.postKey===m.postKey&&i.acao===m.acao);
    if(m.tipo==='ESTUDIO_MAT_POST_INTENT'){
      if(existing||j.interacoes.filter(i=>i.acao===m.acao).length>=limit)return {ok:true,permitido:false};
      const rev=j.revisao||0;await identificar(j);j=await ler(k);if(j.status!=='ativo'||(j.revisao||0)!==rev)return {ok:false,permitido:false};
      j.interacoes=j.interacoes||[];j.interacoes.push({postKey:m.postKey,acao:m.acao,estado:'enviando',em:Date.now()});j.nota=(m.acao==='curtir'?'Curtindo':'Salvando')+' post '+m.postKey+'.';j.nivel='info';const saved=await gravar(k,j);return {ok:true,permitido:saved.status==='ativo'&&(saved.revisao||0)===rev};
    }
    if(!existing||existing.estado!=='enviando')return {ok:false};existing.estado=m.confirmado===true?'confirmado':'indefinido';existing.atualizadoEm=Date.now();j.nota=(m.acao==='curtir'?'Curtida':'Post salvo')+(m.confirmado===true?' confirmado em ':' sem confirmação em ')+m.postKey+'.';j.nivel=m.confirmado===true?'success':'warn';await gravar(k,j);return {ok:true};
  });actionQueues.set(k,operation);return operation;}
  chrome.runtime.onMessage.addListener((m,s,r)=>{
    if(!/^ESTUDIO_MAT_(STATUS|START|PAUSE|CANCEL|RESUME|GMAIL|CONFIRM|OPEN)$/.test(m?.tipo || '') || !permitido(s))return false;
    executar(m,s).then(r,e=>r({ok:false,nota:e.message}));return true;
  });
  chrome.runtime.onMessage.addListener((m,s,r)=>{
    if(!['ESTUDIO_MAT_PROGRESS','ESTUDIO_MAT_TAB_PAUSE','ESTUDIO_MAT_EVENT','ESTUDIO_MAT_ACCOUNT','ESTUDIO_MAT_POST_INTENT','ESTUDIO_MAT_POST_RESULT'].includes(m?.tipo) || origem(s)!=='https://www.instagram.com' || !s.tab?.id)return false;
    (async()=>{const entry=(await todos()).find(([,j])=>j.id===m.jobId && j.tabId===s.tab.id);if(!entry)return {ok:false};const [k,j]=entry;if(j.status!=='ativo')return {ok:false};
      if(m.tipo==='ESTUDIO_MAT_ACCOUNT')return {ok:true,identity:await identificar(j)};
      if(['ESTUDIO_MAT_POST_INTENT','ESTUDIO_MAT_POST_RESULT'].includes(m.tipo))return interacao(k,m);
      if(m.tipo==='ESTUDIO_MAT_EVENT'){if(m.etapa!==j.etapas.find(e=>!C.terminada(e))?.id || typeof m.nota!=='string' || m.nota.length>240)return {ok:false};j.acaoEtapa=m.etapa;j.nota=m.nota;j.nivel='info';await gravar(k,j);}
      else if(m.tipo==='ESTUDIO_MAT_TAB_PAUSE'){j.status=m.bloqueado?'aguardando':'pausado';j.revisao=(j.revisao||0)+1;j.nota=m.nota?String(m.nota).slice(0,240):'Pausado por você no Instagram.';j.nivel=m.bloqueado?'error':'warn';await gravar(k,j);await stop(j);}
      else if(j.etapas.find(e=>!C.terminada(e))?.id==='navegacao'){
        j.tempoSegundos=Math.max(j.tempoSegundos||0,Math.min(j.config.minutos*60,Number(m.segundos)||0));j.roladas=Math.max(j.roladas||0,Math.min(10000,Number(m.roladas)||0));
        if(m.concluido && j.tempoSegundos>=j.config.minutos*60){j.etapas.find(e=>e.id==='navegacao').status='concluido';j.etapas.find(e=>e.id==='navegacao').resultado='Navegação concluída com '+j.roladas+' avanços.';j.status=j.etapas.some(e=>e.status==='erro')||(j.interacoes||[]).some(i=>i.estado==='indefinido')?'concluido-com-erros':'concluido';j.nota=j.status==='concluido'?'Rotina concluída. Progresso salvo automaticamente.':'Rotina finalizada. Há ações sem confirmação; confira o relatório.';j.nivel=j.status==='concluido'?'success':'warn';delete j.intent;}await gravar(k,j);if(C.finalizados.includes(j.status))await restaurarAba(j);
    }return {ok:true};})().then(r,e=>r({ok:false,nota:e.message}));return true;
  });
  chrome.tabs.onUpdated.addListener((id,info)=>{if(info.status==='complete')todos().then(entries=>entries.filter(([,j])=>j.tabId===id && j.status==='ativo').forEach(([k])=>agendar(k)));});
  chrome.tabs.onRemoved.addListener(id=>{todos().then(async entries=>{for(const [k,j]of entries)if(j.tabId===id && !C.finalizados.includes(j.status)){j.status='pausado';j.nota='A aba foi fechada. Reabra o Instagram e inicie uma nova preparação após cancelar esta.';segredos.delete(j.id);await gravar(k,j);}});});
  chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM)todos().then(entries=>entries.filter(([,j])=>j.status==='ativo').forEach(([k])=>tick(k)));});
  chrome.runtime.onStartup.addListener(()=>todos().then(async entries=>{for(const [k,j]of entries)if(j.status==='ativo'){j.status='pausado';j.nota='O Chrome reiniciou. Confira a conta e continue a preparação.';await gravar(k,j);}}));
  chrome.alarms.create(ALARM,{periodInMinutes:.5});
})();

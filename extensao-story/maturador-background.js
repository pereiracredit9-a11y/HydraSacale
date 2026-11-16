(() => {
  const C = EstudioMaturadorCore, PREFIX = 'estudio-maturador-v1:', ALARM = 'estudio-maturador-tick';
  const locks = new Set(), segredos = new Map();
  let criando = false;
  const origem = s => {try{return new URL(s.url || s.tab?.url).origin;}catch{return '';}};
  const permitido = s => {try{const u=new URL(s.url || s.tab?.url);return ['https://seuestudio.vercel.app','https://escallehot.vercel.app'].includes(u.origin) || u.protocol==='http:' && ['localhost','127.0.0.1'].includes(u.hostname);}catch{return false;}};
  const todos = async () => Object.entries(await chrome.storage.local.get(null)).filter(([k]) => k.startsWith(PREFIX));
  const ler = async k => (await chrome.storage.local.get(k))[k];
  const gravar = async (k,j) => {j.atualizadoEm=Date.now();const assinatura=j.status+':'+j.nota;if(j.nota&&j.ultimoEvento!==assinatura){j.eventos=[...(j.eventos||[]),{id:crypto.randomUUID(),em:j.atualizadoEm,etapa:j.acaoEtapa||j.etapas.find(e=>e.status!=='concluido')?.id||null,status:j.status,mensagem:j.nota}].slice(-100);j.ultimoEvento=assinatura;}await chrome.storage.local.set({[k]:j}); return j;};
  function chave(m,s) {if(typeof m.ownerKey!=='string' || !m.ownerKey || m.ownerKey.length>240)throw Error('Entre no Seu Estúdio para identificar o fluxo.');return PREFIX+origem(s)+':'+m.ownerKey;}
  async function enviar(tabId,m) {
    try {await chrome.tabs.sendMessage(tabId,{tipo:'ESTUDIO_MAT_PING'});} catch {await chrome.scripting.executeScript({target:{tabId},files:['maturador-content.js']});}
    return chrome.tabs.sendMessage(tabId,m);
  }
  const stop = j => chrome.tabs.sendMessage(j.tabId,{tipo:'ESTUDIO_MAT_STOP',jobId:j.id}).catch(()=>{});
  function agendar(k) {setTimeout(()=>tick(k).catch(()=>{}),1600);}
  async function tick(k) {
    if(locks.has(k))return; locks.add(k);
    try {
      let j=await ler(k);if(!j || j.status!=='ativo')return;
      const s=j.etapas.find(s=>s.status!=='concluido');
      if(!s){j.status='concluido';j.nota='Preparação concluída. Você já pode usar os fluxos de conteúdo.';segredos.delete(j.id);await gravar(k,j);return;}
      const tab=await chrome.tabs.get(j.tabId);
      if(new URL(tab.url).origin!=='https://www.instagram.com')throw Error('Volte à aba do Instagram para continuar.');
      if(tab.status==='loading')return;
      if(j.rota!==s.id){
        const paths={cadastro:'/accounts/emailsignup/',foto:'/accounts/edit/',bio:'/accounts/edit/',profissional:'/accounts/convert_to_professional_account/',navegacao:j.config.destino==='reels'?'/reels/':'/'};
        j.rota=s.id;j.acaoEtapa=s.id;j.nota='Abrindo o Instagram para '+s.nome.toLowerCase()+'…';await gravar(k,j);await chrome.tabs.update(j.tabId,{url:'https://www.instagram.com'+paths[s.id],active:true});agendar(k);return;
      }
      const verificar=!!j.intent || !!j.verificarEtapa, revisao=j.revisao||0;
      // Save the intent before dispatch. A worker restart only inspects an uncertain mutation.
      j.intent={etapa:s.id,em:Date.now()};await gravar(k,j);
      const secret=segredos.get(j.id);segredos.delete(j.id);
      const r=await enviar(j.tabId,{tipo:'ESTUDIO_MAT_STEP',jobId:j.id,etapa:s.id,config:j.config,verificar,cadastroEnviado:!!j.cadastroEnviado,senha:secret?.senha,codigo:secret?.codigo,tempoSegundos:j.tempoSegundos||0,roladas:j.roladas||0});
      j=await ler(k);if(j?.status!=='ativo' || (j.revisao||0)!==revisao)return;
      const current=j.etapas.find(e=>e.id===s.id);
      delete j.intent;delete j.verificarEtapa;if(r?.cadastroEnviado)j.cadastroEnviado=true;
      if(r?.recarregar){j.verificarEtapa=true;j.nota=r.nota;await gravar(k,j);await chrome.tabs.reload(j.tabId);agendar(k);return;}
      if(r?.concluido){current.status='concluido';if(s.id==='foto')j.config.foto='';j.nota=r.nota || current.nome+' concluída.';j.precisaSenha=false;j.avancos=0;await gravar(k,j);agendar(k);}
      else if(r?.andamento){current.status='executando';j.nota=r.nota || 'Acompanhando o Instagram…';if(s.id!=='navegacao'){j.avancos=(j.avancos||0)+1;if(j.avancos>24){j.status='aguardando';j.nota='Confira esta etapa no Instagram e clique em Continuar.';}}await gravar(k,j);if(s.id!=='navegacao'&&j.status==='ativo')agendar(k);}
      else {current.status='aguardando';j.status='aguardando';j.nota=r?.nota || 'Confira a etapa no Instagram e continue.';j.precisaSenha=!!r?.precisaSenha;await gravar(k,j);}
    } catch {
      const j=await ler(k);if(j?.status==='ativo'){j.status='aguardando';j.nota='A comunicação com o Instagram foi interrompida. Confira a etapa na aba antes de continuar.';await gravar(k,j);}
    } finally {locks.delete(k);}
  }
  async function executar(m,sender) {
    const k=chave(m,sender), j=await ler(k);
    if(m.tipo==='ESTUDIO_MAT_STATUS')return {ok:true,versao:'2.2.1',job:C.resumo(j),gmail:await chrome.permissions.contains({origins:['https://mail.google.com/*']})};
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
          const status=await chrome.tabs.sendMessage(tab.id,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'});
          if(!status?.sessionLooksActive || status.username!==config.username)throw Error('A aba deve estar conectada exatamente em @'+config.username+'. Confira o perfil e teste novamente.');
        } else {
          const tabs=await chrome.tabs.query({url:['https://www.instagram.com/*']});
          for(const t of tabs){let status;try{status=await chrome.tabs.sendMessage(t.id,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'});}catch{}if(status?.sessionLooksActive)throw Error('Este perfil do Chrome já está conectado ao Instagram. Use uma sessão sem conta conectada para cadastrar uma nova.');}
          tab=await chrome.tabs.create({url:'https://www.instagram.com/accounts/emailsignup/',active:true});
        }
        const job={id:crypto.randomUUID(),config,etapas,tabId:tab.id,status:'ativo',nota:'Iniciando a preparação…',criadoEm:Date.now(),tempoSegundos:0,roladas:0};
        if(m.senha)segredos.set(job.id,{senha:m.senha});await gravar(k,job);agendar(k);return {ok:true,job:C.resumo(job)};
      }finally{criando=false;}
    }
    if(!j || j.id!==m.jobId)throw Error('Este fluxo não pertence ao contexto selecionado. Atualize o acompanhamento.');
    if(m.tipo==='ESTUDIO_MAT_OPEN'){await chrome.tabs.update(j.tabId,{active:true});return {ok:true};}
    if(m.tipo==='ESTUDIO_MAT_PAUSE' || m.tipo==='ESTUDIO_MAT_CANCEL'){
      j.status=m.tipo==='ESTUDIO_MAT_CANCEL'?'cancelado':'pausado';j.revisao=(j.revisao||0)+1;j.nota=j.status==='cancelado'?'Preparação cancelada. As alterações já concluídas foram preservadas.':'Preparação pausada. A ação já iniciada pode terminar; confira o Instagram antes de retomar.';segredos.delete(j.id);await gravar(k,j);await stop(j);return {ok:true,job:C.resumo(j)};
    }
    if(C.finalizados.includes(j.status))throw Error('Esta preparação já terminou.');
    if(m.tipo==='ESTUDIO_MAT_GMAIL') {
      if(j.status!=='aguardando' || j.etapas.find(e=>e.status!=='concluido')?.id!=='cadastro')throw Error('Aguarde o cadastro pedir o código de e-mail.');
      if(!await chrome.permissions.contains({origins:['https://mail.google.com/*']}))throw Error('Clique no ícone da extensão e em Permitir leitura do código no Gmail.');
      const tabs=await chrome.tabs.query({url:['https://mail.google.com/*']});
      if(tabs.length!==1)throw Error('Deixe uma única aba do Gmail aberta com a mensagem de confirmação desta conta.');
      const [result]=await chrome.scripting.executeScript({target:{tabId:tabs[0].id},func:lerMensagemGmail,args:[j.config.email,j.criadoEm]});
      if(!result?.result?.texto)throw Error(result?.result?.erro || 'Abra a mensagem de confirmação desta conta no Gmail.');
      const code=C.codigo(result.result.texto);segredos.set(j.id,{codigo:code});j.status='ativo';j.nota='Código encontrado na mensagem aberta. Confirmando no Instagram…';await gravar(k,j);agendar(k);return {ok:true,job:C.resumo(j)};
    }
    if(m.tipo==='ESTUDIO_MAT_CONFIRM') {
      const etapa=j.etapas.find(e=>e.status!=='concluido');
      if(j.status!=='aguardando' || !['foto','profissional'].includes(etapa?.id) || m.confirmado!==true)throw Error('Confira a alteração no Instagram e marque a confirmação da etapa.');
      const status=await chrome.tabs.sendMessage(j.tabId,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'});
      if(!status?.sessionLooksActive || status.username!==j.config.username)throw Error('Confirme a conta @'+j.config.username+' antes de concluir a etapa.');
      etapa.status='concluido';etapa.fonte='confirmado-pelo-usuario';if(etapa.id==='foto')j.config.foto='';j.status='ativo';j.avancos=0;delete j.intent;j.nota='Etapa conferida por você no Instagram.';await gravar(k,j);agendar(k);return {ok:true,job:C.resumo(j)};
    }
    if(m.tipo==='ESTUDIO_MAT_RESUME') {
      if(!['pausado','aguardando'].includes(j.status))throw Error('Esta preparação já está em execução.');
      if((m.codigo || m.senha) && j.etapas.find(e=>e.status!=='concluido')?.id!=='cadastro')throw Error('Código e senha são usados somente no cadastro.');
      if(m.codigo && !/^\d{6}$/.test(m.codigo))throw Error('O código deve ter seis dígitos.');
      if(m.senha && (typeof m.senha!=='string' || m.senha.length<8 || m.senha.length>200))throw Error('Informe uma senha de 8 a 200 caracteres.');
      if(m.codigo || m.senha)segredos.set(j.id,{codigo:m.codigo,senha:m.senha});
      j.status='ativo';j.revisao=(j.revisao||0)+1;j.avancos=0;j.nota='Retomando da etapa pendente…';await gravar(k,j);agendar(k);return {ok:true,job:C.resumo(j)};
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
  chrome.runtime.onMessage.addListener((m,s,r)=>{
    if(!/^ESTUDIO_MAT_(STATUS|START|PAUSE|CANCEL|RESUME|GMAIL|CONFIRM|OPEN)$/.test(m?.tipo || '') || !permitido(s))return false;
    executar(m,s).then(r,e=>r({ok:false,nota:e.message}));return true;
  });
  chrome.runtime.onMessage.addListener((m,s,r)=>{
    if(!['ESTUDIO_MAT_PROGRESS','ESTUDIO_MAT_TAB_PAUSE','ESTUDIO_MAT_EVENT'].includes(m?.tipo) || origem(s)!=='https://www.instagram.com' || !s.tab?.id)return false;
    (async()=>{const entry=(await todos()).find(([,j])=>j.id===m.jobId && j.tabId===s.tab.id);if(!entry)return {ok:false};const [k,j]=entry;if(j.status!=='ativo')return {ok:false};
      if(m.tipo==='ESTUDIO_MAT_EVENT'){if(m.etapa!==j.etapas.find(e=>e.status!=='concluido')?.id || typeof m.nota!=='string' || m.nota.length>240)return {ok:false};j.acaoEtapa=m.etapa;j.nota=m.nota;await gravar(k,j);}
      else if(m.tipo==='ESTUDIO_MAT_TAB_PAUSE'){j.status='pausado';j.revisao=(j.revisao||0)+1;j.nota='Pausado no Instagram.';await gravar(k,j);await stop(j);}
      else if(j.etapas.find(e=>e.status!=='concluido')?.id==='navegacao'){
        j.tempoSegundos=Math.max(j.tempoSegundos||0,Math.min(j.config.minutos*60,Number(m.segundos)||0));j.roladas=Math.max(j.roladas||0,Math.min(10000,Number(m.roladas)||0));
        if(m.concluido && j.tempoSegundos>=j.config.minutos*60){j.etapas.find(e=>e.id==='navegacao').status='concluido';j.status='concluido';j.nota='Navegação e preparação concluídas.';delete j.intent;}await gravar(k,j);
      }return {ok:true};})().then(r,()=>r({ok:false}));return true;
  });
  chrome.tabs.onUpdated.addListener((id,info)=>{if(info.status==='complete')todos().then(entries=>entries.filter(([,j])=>j.tabId===id && j.status==='ativo').forEach(([k])=>agendar(k)));});
  chrome.tabs.onRemoved.addListener(id=>{todos().then(async entries=>{for(const [k,j]of entries)if(j.tabId===id && !C.finalizados.includes(j.status)){j.status='pausado';j.nota='A aba foi fechada. Reabra o Instagram e inicie uma nova preparação após cancelar esta.';segredos.delete(j.id);await gravar(k,j);}});});
  chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM)todos().then(entries=>entries.filter(([,j])=>j.status==='ativo').forEach(([k])=>tick(k)));});
  chrome.runtime.onStartup.addListener(()=>todos().then(async entries=>{for(const [k,j]of entries)if(j.status==='ativo'){j.status='pausado';j.nota='O Chrome reiniciou. Confira a conta e continue a preparação.';await gravar(k,j);}}));
  chrome.alarms.create(ALARM,{periodInMinutes:.5});
})();

(() => {
  const C = EstudioMaturadorCore, PREFIX = 'estudio-maturador-v1:', ALARM = 'estudio-maturador-tick';
  const VERSAO = '1.1.7', locks = new Map(), segredos = new Map();
  const rotaNavegacao = c => c.destino==='explorar'
    ? (c.rotaNavegacao || {br:'/explore/tags/brasil/',us:'/explore/tags/unitedstates/'}[c.regiao]||'/explore/')
    : c.destino==='reels'?'/reels/':'/';
  let criando = false;
  const origem = s => {try{return new URL(s.url || s.tab?.url).origin;}catch{return '';}};
  const permitido = s => {try{const u=new URL(s.url || s.tab?.url);return ['https://hydrascale.com.br','https://www.hydrascale.com.br','https://hydrascale.vercel.app','https://hydra-sacale.vercel.app','https://escallehot.vercel.app'].includes(u.origin) || u.protocol==='http:' && ['localhost','127.0.0.1'].includes(u.hostname);}catch{return false;}};
  const todos = async () => Object.entries(await chrome.storage.local.get(null)).filter(([k]) => k.startsWith(PREFIX));
  const ler = async k => (await chrome.storage.local.get(k))[k];
  const writes=new Map();
  function gravar(k,j){const op=(writes.get(k)||Promise.resolve()).catch(()=>{}).then(async()=>{const old=await ler(k);if(old?.id===j.id&&((old.revisao||0)>(j.revisao||0)||(old.lote?.indice||0)>(j.lote?.indice||0)))return old;if(old?.id===j.id&&(old.lote?.indice||0)===(j.lote?.indice||0)&&(old.revisao||0)===(j.revisao||0)) {j.eventos=old.eventos||j.eventos;if((old.dockRevisao||0)>(j.dockRevisao||0)){j.dockAberto=old.dockAberto;j.dockRevisao=old.dockRevisao;}const merged=new Map((old.interacoes||[]).map(i=>[i.postKey+'/'+i.acao,i]));for(const i of j.interacoes||[]){const key=i.postKey+'/'+i.acao,prev=merged.get(key);if(!prev||prev.estado==='enviando')merged.set(key,i);}j.interacoes=[...merged.values()];j.tempoSegundos=Math.max(j.tempoSegundos||0,old.tempoSegundos||0);j.roladas=Math.max(j.roladas||0,old.roladas||0);j.etapas=j.etapas.map(e=>{const prev=old.etapas.find(p=>p.id===e.id);return prev&&C.terminada(prev)&&!C.terminada(e)?prev:e;});}j.atualizadoEm=Date.now();const assinatura=j.status+':'+j.nota;if(j.nota&&j.ultimoEvento!==assinatura){j.eventos=[...(j.eventos||[]),{id:crypto.randomUUID(),em:j.atualizadoEm,etapa:j.acaoEtapa||j.etapas.find(e=>!C.terminada(e))?.id||null,status:j.status,nivel:j.nivel||'info',mensagem:j.nota}].slice(-200);j.ultimoEvento=assinatura;}await chrome.storage.local.set({[k]:j});return j;});writes.set(k,op);return op;}
  function chave(m,s) {if(typeof m.ownerKey!=='string' || !m.ownerKey || m.ownerKey.length>240)throw Error('Entre no Hydra Scale para identificar o fluxo.');return PREFIX+origem(s)+':'+m.ownerKey;}
  async function enviar(tabId,m) {
    let status;try {status=await chrome.tabs.sendMessage(tabId,{tipo:'ESTUDIO_MAT_PING'});} catch {await chrome.scripting.executeScript({target:{tabId},files:['instagram-identity.js','story-draft.js','content-instagram.js','mono-desenho.js','mono-progresso.js','companion-dock.js','maturador-content.js']});}
    if(status?.versao&&status.versao!==VERSAO)throw Error('Recarregue o Instagram para carregar a nova versão da extensão.');
    return chrome.tabs.sendMessage(tabId,m);
  }
  const stop = j => chrome.tabs.sendMessage(j.tabId,{tipo:'ESTUDIO_MAT_STOP',jobId:j.id}).catch(()=>{});
  // O código exibido pela dock fica na memória e só sai para a aba proprietária.
  const codigosDock=new Map();
  function estadoCodigo(j,estado){
    if(j.confirmacaoEmail?.estado===estado&&j.confirmacaoEmail.email===j.config.email)return;
    j.confirmacaoEmail={estado,email:j.config.email,em:Date.now(),...(j.confirmacaoEmail?.recebidoEm?{recebidoEm:j.confirmacaoEmail.recebidoEm}:{})};
    if(estado==='recebido')j.confirmacaoEmail.recebidoEm=Date.now();
  }
  function guardarCodigo(j,codigo){
    segredos.set(j.id,{...segredos.get(j.id),codigo});
    codigosDock.set(j.id,{codigo,email:j.config.email,indice:j.lote?.indice||0,em:Date.now()});estadoCodigo(j,'recebido');
  }
  function codigoDaDock(j){
    const c=codigosDock.get(j.id);if(!c)return undefined;
    if(c.email!==j.config.email||c.indice!==(j.lote?.indice||0)||Date.now()-c.em>120000){codigosDock.delete(j.id);return undefined;}
    return c.codigo;
  }
  // Ritmo humano: pausa variável entre as etapas (1,4–3,4 s) e, de vez em quando, uma pausa maior, como quem para para olhar a tela.
  function agendar(k) {const base=1400+Math.random()*2000,olhar=Math.random()<0.15?1500+Math.random()*2500:0;setTimeout(()=>tick(k).catch(()=>{}),Math.round(base+olhar));}
  // Pausa declarada (aquecimento da conta): reavalia sozinha, sem depender da tela.
  function agendarEm(k,ms){setTimeout(()=>tick(k).catch(()=>{}),Math.max(1000,Math.round(ms)));}
  // Story logo depois do cadastro é o cenário clássico de descarte silencioso.
  // O aquecimento espera a conta esfriar (minutos), configurável no painel, com
  // variação para não repetir o mesmo tempo em todas as contas.
  const esperaDoStory = j => {
    const base=Math.min(60,Math.max(0,Math.round(Number(j.config?.esperaStoryMin)||0)));
    if(!base)return 0;
    const variacao=Math.round(base*(0.85+Math.random()*0.3));
    return Math.min(60,Math.max(1,variacao))*60000;
  };
  // Guarda a sessão no cofre assim que o cadastro termina: a conta deixa de depender
  // da aba aberta e pode publicar de novo depois, mesmo com o contexto fechado.
  async function guardarSessao(j){
    const cofre=globalThis.EstudioContaCofre;
    if(!cofre?.importarDaAba)return false;
    try{
      await cofre.definirDispositivo?.(j.config.dispositivo||'android');
      const conta=await cofre.importarDaAba(j.tabId);
      if(conta?.username){j.cofre=conta.username;delete j.cofreErro;return true;}
    }catch(e){j.cofreErro=String(e?.message||e).slice(0,160);}
    return false;
  }
  async function identificar(j){
    try{return await EstudioStoryTransport.identity(j.config.username);}catch(e){
      if(/conta.*mudou|sessão.*não confirmada|entre no instagram|login_required|challenge|checkpoint/i.test(e.message))throw e;
      const dom=await chrome.tabs.sendMessage(j.tabId,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'}).catch(()=>null);
      if(dom?.sessionLooksActive&&dom.username===j.config.username)return {username:dom.username,checkedAt:Date.now(),fonte:'dom'};
      throw e;
    }
  }
  // Logo após o cadastro, a API do Instagram pode atrasar em relação à sessão já
  // visível na aba. Só nesta confirmação aceitamos a sessão local da conta exata.
  async function identidadeCadastro(j,sessao){
    try{return await identificar(j);}catch(e){
      if(!sessao?.sessionLooksActive||sessao.username!==j.config.username||!/sessão.*não confirmada|entre no instagram|login_required/i.test(e.message))throw e;
      const novamente=await chrome.tabs.sendMessage(j.tabId,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'}).catch(()=>null);
      if(!novamente?.sessionLooksActive||novamente.username!==j.config.username)throw e;
      return {username:j.config.username,checkedAt:Date.now(),fonte:'sessao-instagram'};
    }
  }
  async function restaurarAba(j){if(typeof j.autoDiscardableAnterior==='boolean')await chrome.tabs.update(j.tabId,{autoDiscardable:j.autoDiscardableAnterior}).catch(()=>{});}
  const finais=new Set();
  async function limparCofre(j){segredos.delete(j.id);codigosDock.delete(j.id);await globalThis.EstudioZernio?.apagar(j.id).catch(()=>{});if(j.lote)await EstudioCadastro.apagar(j.id).catch(()=>{});}
  async function finalizar(k,j){
    if(!j.lote){segredos.delete(j.id);await gravar(k,j);await restaurarAba(j);return;}
    const index=j.lote.indice,guard=k+':'+index;if(finais.has(guard))return;finais.add(guard);
    try{
      const atual=await ler(k);if(!atual||atual.id!==j.id||atual.status!=='ativo'||(atual.revisao||0)!==(j.revisao||0)||(atual.lote?.indice||0)!==index||atual.lote.trocar)return;
      const item=j.lote.contas[index];
      if(!item.resultado){item.status=j.status;item.resultado={etapas:j.etapas.map(e=>({id:e.id,nome:e.nome,status:e.status,resultado:e.resultado})),eventos:(j.eventos||[]).slice(-60),comentarios:(j.interacoes||[]).filter(i=>i.acao==='comentar'&&i.estado==='confirmado').length,seguidos:(j.seguimentos||[]).filter(i=>i.estado==='confirmado').length,solicitacoes:(j.seguimentos||[]).filter(i=>i.estado==='solicitado').length,seguimentos:j.seguimentos||[],curtidas:(j.interacoes||[]).filter(i=>i.acao==='curtir'&&i.estado==='confirmado').length,salvos:(j.interacoes||[]).filter(i=>i.acao==='salvar'&&i.estado==='confirmado').length,posts:C.postsResumo(j),tempoSegundos:j.tempoSegundos||0,roladas:j.roladas||0};}
      if(index===j.lote.contas.length-1){
        j.status=j.lote.contas.some(c=>c.status==='concluido-com-erros')?'concluido-com-erros':'concluido';j.nivel=j.status==='concluido'?'success':'warn';j.nota='Lista finalizada: '+j.lote.contas.length+' conta(s). Confira o relatório de cada conta.';
        await gravar(k,j);await limparCofre(j);await restaurarAba(j);return;
      }
      // A checkpoint precedes the session switch. No unrelated signed-in account is removed.
      j.status='ativo';j.nivel='info';j.lote.trocar=true;j.nota='Rotina desta conta finalizada. Preparando a próxima conta da lista…';await gravar(k,j);agendar(k);
    }finally{finais.delete(guard);}
  }
  const AGUARDA_EMAIL=/^comprar-\d+@mail\.com$/,EMAIL_COMPRADO=/^[a-z0-9.+_-]+@(?:mail|email|gmail|yandex|icloud)\.com$/;
  async function pularConta(k,j,motivo){
    if(!j.lote||j.lote.pularFalhas===false||j.etapas.some(e=>e.id==='cadastro'&&e.status==='concluido'))return false;
    const fresh=await ler(k);if(!fresh||fresh.status!=='ativo'||fresh.id!==j.id||(fresh.revisao||0)!==(j.revisao||0)||(fresh.lote?.indice||0)!==j.lote.indice)return false;
    const atual=fresh.etapas.find(e=>!C.terminada(e));
    for(const e of fresh.etapas)if(!C.terminada(e)){e.status='erro';e.resultado=e===atual?motivo:'Etapa não executada: esta conta falhou e a fila continuou.';e.pulada=e!==atual;}
    fresh.lote.contas[fresh.lote.indice].erro=motivo;fresh.status='concluido-com-erros';fresh.nivel='warn';fresh.nota=motivo;
    if(fresh.confirmacaoEmail)estadoCodigo(fresh,'erro');segredos.delete(fresh.id);codigosDock.delete(fresh.id);
    await finalizar(k,fresh);return true;
  }
  async function proximaConta(k,j){
    const revisao=j.revisao||0;
    if(!j.lote?.contas[j.lote.indice]?.puladaManualmente)try{await EstudioStoryTransport.identity(j.config.username);}catch(e){
      const falhou=j.lote?.contas[j.lote.indice]?.erro&&!j.etapas.some(e=>e.id==='cadastro'&&e.status==='concluido');
      if(!falhou||!/não confirmada|nao confirmada|entre no instagram|login_required/i.test(e.message))throw e;
      const sessao=await enviar(j.tabId,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'});
      if(!sessao||typeof sessao.sessionLooksActive!=='boolean'||sessao.sessionLooksActive&&sessao.username!==j.config.username)throw Error('A sessão do Instagram mudou. Confira a aba antes de continuar a fila.');
    }
    const current=await ler(k);if(current.status!=='ativo'||(current.revisao||0)!==revisao)return;
    // Checkpoint makes a worker interruption during cleanup recoverable.
    j.lote.limpando=true;j=await gravar(k,j);if(j.status!=='ativo')return;
    // Modo Criar conta: encerra a sessão da conta que acabou e abre o cadastro direto (ativarProxima).
    if(!await sairDaConta(k,j,revisao))return;
    await ativarProxima(k,j,revisao);
  }
  // true só com a sessão do Instagram confirmada como encerrada; senão para com nota clara.
  async function sairDaConta(k,j,revisao){
    const saiu=await EstudioCadastro.encerrarSessao(j.tabId).catch(()=>false);
    j=await ler(k);if(j?.status!=='ativo'||(j.revisao||0)!==revisao)return false;
    if(saiu)return true;
    j.status='aguardando';j.nivel='warn';j.nota='Não consegui encerrar a sessão do Instagram para criar a próxima conta. Saia da conta no Instagram (Sair / Terminar sessão) e clique em Continuar no Maturador.';
    await gravar(k,j);return false;
  }
  async function ativarProxima(k,j,revisao){
    j=await ler(k);if(j.status!=='ativo'||(j.revisao||0)!==revisao)return;
    await stop(j);segredos.delete(j.id);codigosDock.delete(j.id);const n=++j.lote.indice,item=j.lote.contas[n];
    // Mesmo e-mail da conta anterior: o Outlook já está logado nesta aba, não mexe nele de novo.
    const mesmoEmail=String(j.config?.email||'').trim().toLowerCase()===String(item.email||'').trim().toLowerCase()&&!!j.gmail?.pronto;
    await globalThis.EstudioEmailUsage?.conferir(k,[item]);item.nascimento=item.nascimento||C.nascimentoAdulto();const plan=C.validar({...j.lote.modelo,email:item.email,username:item.username,nascimento:item.nascimento,indiceFoto:(Number(j.lote.modelo.indiceFoto)||0)+n});
    Object.assign(j,{config:plan.config,etapas:plan.etapas,tempoSegundos:0,roladas:0,interacoes:[],seguimentos:[],eventos:[],inicioConta:Date.now(),revisao:revisao+1,nivel:'info',nota:'Iniciando conta '+(n+1)+' de '+j.lote.contas.length+': @'+item.username+(mesmoEmail?'. E-mail já conectado, indo direto ao Instagram…':'.')});
    const chaves=['zernio','rota','intent','verificarEtapa','cadastroEnviado','emailPendente','storyPhase','identity','precisaSenha','precisaCredenciais','falhasComunicacao','tentativas','avancos','tentativasGmail','acaoEtapa','ultimoEvento','bloqueioInstagram','precisaEmail','rotaMenu','rotaMenuPasso','trocaTentativas','trocaConta','confirmacaoEmail','siriusPronto','siriusReenvioPronto','siriusForcarReenvio','autoTentativas','aquecerAte','aquecido','cofre','cofreErro'];
    if(!mesmoEmail)chaves.push('gmail');
    for(const key of chaves)delete j[key];
    if(mesmoEmail&&j.gmail){delete j.gmail.buscaAberta;delete j.gmail.carregandoDesde;}
    delete j.lote.trocar;delete j.lote.limpando;item.status='ativo';await gravar(k,j);
    // Sessão encerrada: abre o cadastro, a não ser que a aba já esteja nele.
    const aba=await chrome.tabs.get(j.tabId).catch(()=>null);
    if(!/^https:\/\/www\.instagram\.com\/accounts\/emailsignup\//.test(aba?.url||''))await chrome.tabs.update(j.tabId,{url:'https://www.instagram.com/accounts/emailsignup/'});
    agendar(k);
  }
  async function acompanharGmail(k,j,buscar=false){
    const cofre=await EstudioCadastro.ler(j.id),credencial=cofre?.contas[j.lote.indice]&&{...cofre.contas[j.lote.indice],seguranca:cofre.seguranca||''},rev=j.revisao||0;
    if(!credencial){j.status='aguardando';j.precisaCredenciais=true;j.nota='As senhas temporárias expiraram. Digite novamente as senhas das contas restantes para continuar.';await gravar(k,j);return;}
    const r=credencial.tempTf?(buscar?await EstudioTempEmail.codigo(k,credencial.email,j.inicioConta,j.gmail?.codigosUsados||[]):{pronto:true,nota:'E-mail Temp.tf pronto. Abrindo o cadastro…'}):await EstudioCadastro.passo(j,credencial,buscar);
    if(credencial.tempTf)j.gmail=j.gmail||{};
    const fresh=await ler(k);if(fresh.status!=='ativo'||(fresh.revisao||0)!==rev)return;
    fresh.gmail=j.gmail;if(buscar&&!r.codigo){estadoCodigo(fresh,'aguardando');const cadastro=fresh.etapas.find(e=>e.id==='cadastro');if(cadastro&&!C.terminada(cadastro))cadastro.status='aguardando';}fresh.nota=r.nota;fresh.nivel=r.bloqueado?'warn':(r.codigo||r.pronto)?'success':'info';
    if(r.hydra){fresh.status='aguardando';await gravar(k,fresh);return;}
    // Número do SMS Bear: o código vem do painel, não de caixa nenhuma. A conta fica
    // em espera (e o painel consegue entregar o código pela RESUME) em vez de gastar
    // as tentativas do e-mail e ser encerrada antes do SMS chegar.
    if(r.sms){fresh.status='aguardando';fresh.gmail=fresh.gmail||{};fresh.nota=r.nota||'Aguardando o SMS do Instagram no número comprado.';await gravar(k,fresh);return;}
    if(r.pronto){fresh.gmail.pronto=true;fresh.tentativasGmail=0;}
    if(r.codigo){guardarCodigo(fresh,r.codigo);fresh.gmail.codigosUsados=[...(fresh.gmail.codigosUsados||[]),r.codigo].slice(-20);delete fresh.emailPendente;fresh.tentativasGmail=0;}
    if(r.bloqueado){fresh.status='aguardando';fresh.precisaCredenciais=!!r.credenciais;}
    else if(!r.pronto&&!r.codigo){
      fresh.tentativasGmail=(fresh.tentativasGmail||0)+1;
      if(fresh.tentativasGmail>90){if(await pularConta(k,fresh,'O código não chegou no tempo de espera. Esta conta foi encerrada e a fila continuou.'))return;fresh.status='aguardando';fresh.nota='O e-mail não concluiu esta etapa. Confira a aba de e-mail e continue.';}
      // Refresh the same scoped search instead of repeatedly opening unrelated messages.
      else if(!credencial.tempTf&&r.semMensagem&&fresh.tentativasGmail%6===0)await chrome.tabs.reload(fresh.gmail.tabId);
    }
    await gravar(k,fresh);if(fresh.status==='ativo')agendar(k);
  }
  async function acompanharEntrada(k,j){
    if(!j.lote||j.config.modo!=='nova'||!j.cadastroEnviado)return false;
    const cadastroOk=j.etapas.some(e=>e.id==='cadastro'&&e.status==='concluido');
    if(!cadastroOk&&j.confirmacaoEmail?.estado!=='enviando'&&!j.acesso)return false;
    const tab=await chrome.tabs.get(j.tabId);if(tab.status==='loading')return false;
    const revisao=j.revisao||0;
    const atual=async()=>{const f=await ler(k);return f?.status==='ativo'&&(f.revisao||0)===revisao&&f.id===j.id;};
    const salvar=async(nota,pausar=false)=>{
      if(!await atual())return true;const f=await ler(k);f.nota=nota;f.nivel=pausar?'warn':'info';
      if(pausar){f.status='aguardando';f.acesso={...f.acesso,estado:'aguardando'};}
      await gravar(k,f);if(!pausar)agendar(k);return true;
    };
    const probe=await enviar(j.tabId,{tipo:'ESTUDIO_MAT_LOGIN',jobId:j.id,config:{username:j.config.username},consultar:true});
    if(!await atual())return true;
    if(probe?.bloqueado)return salvar(probe.nota||'Confira a verificação do Instagram nesta guia.',true);
    if(probe?.esperar)return salvar('Aguardando a operação anterior desta conta terminar.');
    if(!probe?.login){
      if(!j.acesso?.tentado)return false;
      try{await identificar(j);const f=await ler(k);if(!await atual())return true;f.acesso={...f.acesso,estado:'confirmado'};await gravar(k,f);return false;}
      catch(e){if(/conta.*mudou|challenge|checkpoint/i.test(e.message))throw e;
        if(Date.now()-(j.acesso.em||0)<30000)return salvar('Aguardando a sessão desta conta ser confirmada pelo Instagram.');
        return salvar('O acesso desta conta ainda não foi confirmado. Confira login ou verificação na guia e clique em Continuar. As etapas restantes foram preservadas.',true);
      }
    }
    if(j.acesso?.tentado){
      if(Date.now()-(j.acesso.em||0)<30000)return salvar('Aguardando o Instagram concluir o login enviado para esta conta.');
      return salvar('O Instagram ainda mostra o login. Entre nesta conta pela guia e clique em Continuar; a rotina continuará da etapa pendente.',true);
    }
    const cofre=await EstudioCadastro.ler(j.id);
    if(!cofre?.senha)return salvar('A senha temporária não está disponível para retomar o acesso. Entre nesta conta na guia e clique em Continuar.',true);
    // Record the login intent before clicking: navigation must never cause a second automatic submission.
    j=await ler(k);if(!await atual())return true;j.acesso={tentado:true,em:Date.now(),estado:'entrando'};
    j.nota='Retomando o acesso desta conta para continuar todas as etapas pendentes.';await gravar(k,j);
    let r;try{r=await enviar(j.tabId,{tipo:'ESTUDIO_MAT_LOGIN',jobId:j.id,config:{username:j.config.username,ritmoHumano:j.config.ritmoHumano},senha:cofre.senha,autorizado:true,etapa:j.etapas.find(e=>!C.terminada(e))?.id});}
    catch{r={andamento:true,nota:'Conferindo o resultado do login após a mudança de página.'};}
    return salvar(r?.nota||'Conferindo a sessão desta conta antes de continuar.',!!r?.bloqueado);
  }
  async function conferirCadastroManual(k,j){
    const codigoTentado=j.confirmacaoEmail?.estado==='enviando'||j.acesso?.estado==='confirmado';
    if((!j.emailPendente&&!codigoTentado)||!j.cadastroEnviado||j.etapas.find(e=>!C.terminada(e))?.id!=='cadastro')return false;
    const tab=await chrome.tabs.get(j.tabId);
    if(tab.status==='loading'||tab.frozen||new URL(tab.url).origin!=='https://www.instagram.com')return false;
    const sessao=await chrome.tabs.sendMessage(j.tabId,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'}).catch(()=>null);
    if(!sessao?.sessionLooksActive&&!codigoTentado)return false;
    if(sessao?.username&&sessao.username!==j.config.username)throw Error('A conta mudou para @'+sessao.username+'. Volte à conta @'+j.config.username+'.');
    let identity;try{identity=await identidadeCadastro(j,sessao);}catch(e){if(!sessao?.sessionLooksActive&&/entre no instagram|sessão.*não confirmada|login_required/i.test(e.message))return false;throw e;}
    if(identity?.username!==j.config.username)return false;
    const fresh=await ler(k);
    if(fresh?.status!=='ativo'||fresh.id!==j.id||(fresh.revisao||0)!==(j.revisao||0))return true;
    const etapa=fresh.etapas.find(e=>e.id==='cadastro');
    etapa.status='concluido';etapa.resultado='Cadastro confirmado pela sessão autenticada do Instagram.';
    delete fresh.emailPendente;estadoCodigo(fresh,'confirmado');delete fresh.intent;delete fresh.verificarEtapa;segredos.delete(j.id);
    fresh.identity=identity;fresh.tentativasGmail=0;fresh.avancos=0;fresh.nivel='success';fresh.nota='O Instagram já confirmou esta conta. Continuando a próxima etapa…';
    await guardarSessao(fresh);
    await globalThis.EstudioEmailUsage?.registrar(k,{email:fresh.config.email,username:fresh.config.username,registro:fresh.id+':'+(fresh.lote?.indice||0)});
    await gravar(k,fresh);agendar(k);return true;
  }
  async function confirmarCadastroAguardando(k,j){
    if(j?.status!=='aguardando'||!j.lote||!j.cadastroEnviado||j.bloqueioInstagram||j.precisaSenha||j.precisaCredenciais||j.etapas.find(e=>!C.terminada(e))?.id!=='cadastro')return false;
    if(!j.emailPendente&&!['enviando','recebido'].includes(j.confirmacaoEmail?.estado))return false;
    const tab=await chrome.tabs.get(j.tabId).catch(()=>null);if(!tab||tab.status==='loading'||!tab.url||new URL(tab.url).origin!=='https://www.instagram.com')return false;
    const sessao=await chrome.tabs.sendMessage(j.tabId,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'}).catch(()=>null);if(!sessao?.sessionLooksActive||sessao.username!==j.config.username)return false;
    let identity;try{identity=await identidadeCadastro(j,sessao);}catch{return false;}if(identity?.username!==j.config.username)return false;
    const f=await ler(k);if(f?.status!=='aguardando'||f.id!==j.id||(f.revisao||0)!==(j.revisao||0)||(f.lote?.indice||0)!==(j.lote?.indice||0))return false;
    f.status='ativo';f.acesso={...f.acesso,estado:'confirmado'};f.nota='Sessão da conta criada confirmada. Continuando a rotina automaticamente…';await gravar(k,f);agendar(k);return true;
  }
  async function pularEtapaManual(k,j,m){
    const f=await ler(k),etapa=f?.etapas.find(e=>!C.terminada(e));
    if(!f||f.id!==m.jobId||!['ativo','aguardando'].includes(f.status)||!etapa||etapa.id!==m.etapa||m.indice!==(f.lote?.indice??null))return {ok:false,nota:'A etapa mudou. Confira o progresso antes de tentar novamente.'};
    if(etapa.id==='cadastro'){
      const sessao=await chrome.tabs.sendMessage(f.tabId,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'}).catch(()=>null);
      if(sessao?.sessionLooksActive&&sessao.username===f.config.username){
        const identity=await identidadeCadastro(f,sessao);
        etapa.status='concluido';etapa.resultado='Cadastro confirmado pela sessão da conta selecionada.';
        await guardarSessao(f);
        f.identity=identity;f.acesso={...f.acesso,estado:'confirmado'};delete f.emailPendente;delete f.intent;delete f.verificarEtapa;
        estadoCodigo(f,'confirmado');segredos.delete(f.id);codigosDock.delete(f.id);
        await globalThis.EstudioEmailUsage?.registrar(k,{email:f.config.email,username:f.config.username,registro:f.id+':'+(f.lote?.indice||0)});
        f.nota='Conta @'+f.config.username+' confirmada. Seguindo para a próxima etapa.';
      }else{
        if(!f.lote)return {ok:false,nota:'Não foi possível confirmar esta conta. Confira o Instagram antes de avançar.'};
        const motivo='Cadastro pulado manualmente: a sessão de @'+f.config.username+' não foi confirmada.';
        for(const e of f.etapas)if(!C.terminada(e)){e.status='erro';e.resultado=e===etapa?motivo:'Não executada porque o cadastro foi pulado.';e.pulada=true;}
        const item=f.lote.contas[f.lote.indice];item.erro=motivo;item.puladaManualmente=true;
        delete f.emailPendente;delete f.intent;delete f.verificarEtapa;segredos.delete(f.id);codigosDock.delete(f.id);
        if(f.confirmacaoEmail)estadoCodigo(f,'erro');f.nota=motivo+' Seguindo para a próxima conta.';
      }
    }else{etapa.status='erro';etapa.pulada=true;etapa.resultado='Etapa pulada por você no Companion.';delete f.intent;delete f.verificarEtapa;f.nota=etapa.nome+' pulada. Seguindo para a próxima etapa.';}
    f.status='ativo';f.revisao=(f.revisao||0)+1;f.avancos=0;f.nivel='warn';await stop(f);await gravar(k,f);locks.delete(k);
    if(etapa.id==='cadastro'&&etapa.status==='erro')await finalizar(k,{...f,status:'concluido-com-erros'});else agendar(k);
    return {ok:true,job:await ler(k)};
  }
  async function tick(k) {
    if(locks.has(k))return;const trava={};locks.set(k,trava);
    try{
      let j=await ler(k);if(!j||j.status!=='ativo')return;
      if(j.lote?.trocar){
        if(j.lote.limpando){
          // If cleanup already removed the old session, resume the next account;
          // an unexpected current account still blocks, rather than deleting it.
          // Sessão anterior já fora do ar no meio da troca: confirma a saída e abre o cadastro.
          try{await EstudioStoryTransport.identity(j.config.username);}catch(e){if(/sessão.*não confirmada|entre no instagram|login_required/i.test(e.message)){const rev=j.revisao||0;if(await sairDaConta(k,j,rev))await ativarProxima(k,j,rev);return;}throw e;}
        }
        await proximaConta(k,j);return;
      }
      // Job antigo (antes desta versão) com outro Instagram conectado: encerra a sessão e abre o cadastro.
      if(j.trocaConta){
        const rev=j.revisao||0;if(!await sairDaConta(k,j,rev))return;
        j=await ler(k);if(j.status!=='ativo'||(j.revisao||0)!==rev)return;
        delete j.trocaConta;j.nivel='info';j.nota='Sessão anterior encerrada neste Chrome. Abrindo o cadastro da nova conta…';j=await gravar(k,j);if(j.status!=='ativo')return;
        await chrome.tabs.update(j.tabId,{url:'https://www.instagram.com/accounts/emailsignup/'});agendar(k);return;
      }
      // E-mail comprado na vez: o painel compra quando esta conta começa, para não expirar na fila.
      if(j.lote&&AGUARDA_EMAIL.test(j.config.email||'')){j.status='aguardando';j.precisaEmail={indice:j.lote.indice};j.nivel='info';j.nota='Comprando o e-mail desta conta. Mantenha o Seu Estúdio aberto.';await gravar(k,j);return;}
      if(j.lote&&j.config.sirius&&!j.siriusPronto&&!j.cadastroEnviado){j.status='aguardando';j.precisaEmail={indice:j.lote.indice,reutilizar:true,ciclo:0};j.nivel='info';j.nota='Preparando o novo código na Sirius antes de continuar no Instagram.';await gravar(k,j);return;}
      if(j.lote&&(j.emailPendente||j.confirmacaoEmail?.estado==='enviando'||j.acesso?.estado==='confirmado')&&await conferirCadastroManual(k,j))return;
      if(j.lote&&j.cadastroEnviado&&!j.etapas.some(e=>e.id==='cadastro'&&C.terminada(e))&&(j.confirmacaoEmail?.estado==='enviando'||j.acesso)&&await acompanharEntrada(k,j))return;
      if(j.lote&&(!j.gmail?.pronto||j.emailPendente)){await acompanharGmail(k,j,!!j.emailPendente);return;}
      const step=j.etapas.find(s=>!C.terminada(s));
      if(!step){j.status=j.etapas.some(s=>s.status==='erro'||s.aviso)||(j.interacoes||[]).some(i=>i.estado==='indefinido')?'concluido-com-erros':'concluido';j.nivel=j.status==='concluido'?'success':'warn';j.nota=j.status==='concluido'?'Rotina concluída. Todas as etapas foram confirmadas.':'Rotina finalizada. Há avisos ou erros; confira os resultados no relatório.';await finalizar(k,j);return;}
      // Aquecimento antes do Story: conta recém-criada publicando nos primeiros
      // segundos é descartada pelo Instagram com frequência.
      if(step.id==='story'&&!j.aquecido){
        const espera=esperaDoStory(j);
        if(espera>0){
          j.aquecerAte=j.aquecerAte||Date.now()+espera;
          const falta=j.aquecerAte-Date.now();
          if(falta>0){
            j.nota='Conta em aquecimento: o Story entra em '+Math.ceil(falta/60000)+' min. Isso evita o descarte de Story em conta recém-criada.';
            j.nivel='info';await gravar(k,j);agendarEm(k,Math.min(falta+1000,60000));return;
          }
        }
        j.aquecido=true;
      }
      if(step.id==='zernio'){
        // This stage owns a separate OAuth tab; never navigate the Instagram routine tab.
        await identificar(j);const revision=j.revisao||0,index=j.lote?.indice||0;
        const ativo=async()=>{const f=await ler(k);return f?.status==='ativo'&&(f.revisao||0)===revision&&(f.lote?.indice||0)===index;};
        let r;try{r=await EstudioZernio.passo(j,{ativo,checkpoint:async()=>{if(await ativo())await gravar(k,j);}});}catch(e){r={bloqueado:true,nota:e.message||'Confira a conexão Zernio antes de continuar.'};}
        if(!await ativo())return;
        const metadata=j.zernio;j=await ler(k);j.zernio=metadata;const current=j.etapas.find(e=>e.id==='zernio');
        // Keep only operational metadata, never a key or signed ticket.
        current.status=r.concluido?'concluido':r.bloqueado?'aguardando':'executando';
        if(r.concluido)current.resultado=r.nota;
        j.nota=r.nota||'Preparando a conexão Zernio…';j.nivel=r.bloqueado?'warn':r.concluido?'success':'info';
        if(r.bloqueado){j.status='aguardando';if(r.credenciais)j.precisaCredenciais=true;}
        await gravar(k,j);if(j.status==='ativo')agendar(k);return;
      }
      const tab=await chrome.tabs.get(j.tabId);
      if(new URL(tab.url).origin!=='https://www.instagram.com')throw Error('A aba saiu do Instagram. Volte à conta correta antes de continuar.');
      if(tab.status==='loading'||tab.frozen){j.nota=tab.frozen?'O Chrome congelou a aba. Aguardando a aba voltar a responder.':'Aguardando o Instagram terminar de carregar…';j.nivel='info';await gravar(k,j);agendar(k);return;}
      if(j.lote&&j.etapas.some(e=>e.id==='cadastro'&&e.status==='concluido')&&(/^\/accounts\/login/.test(new URL(tab.url).pathname)||new URL(tab.url).pathname==='/'||j.acesso?.estado==='entrando')&&await acompanharEntrada(k,j))return;
      const alvoSeguir=step.id==='seguir'?C.perfis(j.config.perfisSeguir).find(p=>!(j.seguimentos||[]).some(i=>i.username===p)):null;
      if(step.id==='seguir'&&!alvoSeguir){step.status=(j.seguimentos||[]).some(i=>i.estado==='indefinido')?'erro':'concluido';step.resultado='Perfis processados: '+(j.seguimentos||[]).map(i=>'@'+i.username+' ('+i.estado+')').join(', ');j.nota=step.resultado;j.nivel=step.status==='erro'?'warn':'success';await gravar(k,j);agendar(k);return;}
      // Foto, bio, usuário e nome vivem em /accounts/edit/: uma rota só, sem reabrir a página a cada etapa.
      const rotaEtapa=alvoSeguir?'seguir:'+alvoSeguir:(['foto','bio','usuario','nome'].includes(step.id)?'editar-perfil':step.id);
      // Se a aba saiu da edição (ex.: Central de Contas no usuário/nome), volta; senão segue na mesma página.
      // @ e nome são trocados na Central de Contas e o Direct vai pela sessão: nenhum precisa abrir tela antes.
      const semRota=['usuario','nome','dm'].includes(step.id),caminho=new URL(tab.url).pathname;
      if(!semRota&&(j.rota!==rotaEtapa||(rotaEtapa==='editar-perfil'&&!caminho.startsWith('/accounts/edit')))){
        const routes={cadastro:'/accounts/emailsignup/',foto:'/accounts/edit/',bio:'/accounts/edit/',usuario:'/accounts/edit/',nome:'/accounts/edit/',profissional:'/accounts/convert_to_professional_account/',story:'/',dm:'/direct/inbox/',navegacao:rotaNavegacao(j.config),seguir:'/'+alvoSeguir+'/',testador:'/accounts/manage_access/'};
        // Já na tela certa (ex.: cadastro aberto pela troca de contas), não carrega o endereço de novo.
        const destino=(routes[step.id]||'/'),peloMenu=['/','/reels/','/accounts/edit/'].includes(destino),trocou=j.rota!==rotaEtapa,chegou=trocou&&caminho===destino;
        j.acaoEtapa=step.id;
        // Primeiro tenta o menu do próprio Instagram; só carrega a página se o link não existir ou a tela não mudar.
        // Editar perfil pode levar dois cliques (perfil → Editar perfil).
        if(!chegou&&peloMenu&&trocou&&(j.rotaMenu!==rotaEtapa||j.rotaMenuPasso==='perfil')){
          let nav=null;try{nav=await enviar(j.tabId,{tipo:'ESTUDIO_MAT_NAV',jobId:j.id,rota:destino,username:j.config.username});}catch{}
          const aberto=nav===true||nav?.ok===true;
          if(aberto){const passo=nav?.passo==='perfil'&&j.rotaMenuPasso!=='perfil'?'perfil':'final';j.rotaMenu=rotaEtapa;j.rotaMenuPasso=passo;j.nota='Abrindo '+step.nome.toLowerCase()+' pelo menu do Instagram…';j.nivel='info';j=await gravar(k,j);agendar(k);return;}
        }
        delete j.rotaMenu;delete j.rotaMenuPasso;j.rota=rotaEtapa;
        if(!chegou){j.nota='Abrindo o Instagram para '+step.nome.toLowerCase()+'…';j.nivel='info';j=await gravar(k,j);if(j.status!=='ativo')return;await chrome.tabs.update(j.tabId,{url:'https://www.instagram.com'+destino});agendar(k);return;}   // nunca monta endereço com 'undefined'
        j=await gravar(k,j);if(j.status!=='ativo')return;
      }
      let identity=null;
      if(step.id!=='cadastro')identity=await identificar(j);
      const revisao=j.revisao||0,verificar=!!j.intent||!!j.verificarEtapa;
      j=await ler(k);if(j.status!=='ativo'||(j.revisao||0)!==revisao)return;
      j.identity=identity;j.intent={etapa:step.id,em:Date.now()};j=await gravar(k,j);if(j.status!=='ativo')return;
      let r,nomeJunto=null;
      if(step.id==='dm'){
        j.nota='Enviando uma mensagem para a própria conta @'+j.config.username+'.';j=await gravar(k,j);if(j.status!=='ativo')return;
        const sent=await EstudioStoryTransport.selfMessage(j.lote?j.id+'-'+j.lote.indice:j.id,j.config.username,j.config.dmTexto);
        r=sent.ok?{concluido:true,nota:'Mensagem confirmada para a própria conta. ID '+sent.itemId}:{erro:true,nota:sent.note};
      }else if(step.id==='usuario'){
        j.nota='Abrindo a Central de Contas para trocar o nome de usuário…';j=await gravar(k,j);if(j.status!=='ativo')return;
        // Com o nome também pendente, as duas trocas usam a mesma visita e voltam ao Instagram uma vez só.
        const nomePendente=j.etapas.some(e=>e.id==='nome'&&!C.terminada(e));
        r=await EstudioAccountCenter.trocarUsuario({tabId:j.tabId,atual:j.config.username,alvo:j.config.novoUsuario,relatar:()=>{},...(nomePendente?{voltar:false}:{})});
        if(nomePendente){
          try{nomeJunto=await EstudioAccountCenter.trocarNome({tabId:j.tabId,atual:r?.usuarioFinal||j.config.username,nome:j.config.nomePerfil,relatar:()=>{},...(r?.perfilId?{perfilId:r.perfilId}:{})});}
          catch(e){await chrome.tabs.update(j.tabId,{url:'https://www.instagram.com/accounts/edit/'}).catch(()=>{});nomeJunto={erro:true,nota:'Não consegui trocar o nome: '+String(e.message||e).slice(0,160)};}
        }
      }else if(step.id==='nome'){
        j.nota='Abrindo a Central de Contas para trocar o nome do perfil…';j=await gravar(k,j);if(j.status!=='ativo')return;
        r=await EstudioAccountCenter.trocarNome({tabId:j.tabId,atual:j.config.username,nome:j.config.nomePerfil,relatar:()=>{}});
      }else if(step.id==='story'){
        if(j.storyPhase==='sending')r={erro:true,nota:'Story com envio sem confirmação. Confira o Instagram; não será publicado novamente.'};
        else{
          // Relê a conta neste instante: a conversão para profissional pode ter acabado
          // de liberar o sticker, e a leitura anterior não serve para decidir o link.
          try{const agora=await EstudioStoryTransport.identity(j.config.username);if(agora?.username===j.config.username)identity=agora;}catch{}
          // Antes de publicar, garante a sessão no cofre: o Story continua saindo depois,
          // sem a conta logada no navegador e sem a aba do Instagram.
          if(!j.cofre){const guardou=await guardarSessao(j);if(guardou)j=await gravar(k,j);if(j.status!=='ativo')return;}
          // O link entra sempre: a figurinha é desenhada na própria imagem e o sticker
          // nativo do Instagram fica por cima dela. Se o Instagram recusar o sticker, o
          // mesmo Story sobe com o desenho (e com o destaque), sem perder a conta.
          const storyBase=j.config.story||{};
          // Capa do destaque: foto diferente por conta, preparada pelo painel.
          const capaDestaque=String(j.config.capaDestaques?.[j.lote?.indice||0]||"");
          const modoLink=['sempre','nunca'].includes(storyBase.linkNativo)?storyBase.linkNativo:'auto';
          // 'auto' protege a conta nova: o sticker nativo só entra em conta já existente
          // ou aquecida; a conta criada agora sai com o link só desenhado (mesmo visual).
          const tentarNativo=!!storyBase.link&&(modoLink==='sempre'||(modoLink==='auto'&&j.config.modo!=='nova'));
          const draftIdBase=j.lote?j.id+'-'+j.lote.indice:j.id;
          let composicao=null,configUsada=storyBase;
          const publicar=async(semLink)=>{
            configUsada=semLink?{...storyBase,semLink:true,link:'',buttonText:''}:storyBase;
            const comp=await enviar(j.tabId,{tipo:'ESTUDIO_MAT_STORY_COMPOSE',jobId:j.id,config:{...j.config,story:configUsada},identity});
            if(!comp?.ok)return {erro:true,nota:comp?.nota||'Não foi possível preparar o Story.'};
            const draftId=draftIdBase+(semLink?'-semlink':'');
            try{await EstudioStoryTransport.prepare(j.tabId,{draftId,expectedUsername:j.config.username,draft:{...configUsada,...comp.composed,...(capaDestaque?{highlightCover:capaDestaque}:{})}});}
            catch(e){return {erro:true,nota:e.message||'Não consegui preparar o Story.'};}
            const atual=await ler(k);if(atual.status!=='ativo'||(atual.revisao||0)!==revisao)return {parado:true};
            j=atual;j.storyPhase='sending';j.nota='Imagem preparada. Publicando o Story autorizado na revisão…';j=await gravar(k,j);if(j.status!=='ativo')return {parado:true};
            const envio=await EstudioStoryTransport.publish(j.tabId,{draftId,expectedUsername:j.config.username});
            composicao={comp,draftId,...envio};
            return envio;
          };
          let published=await publicar(!tentarNativo);
          if(published?.parado)return;
          // Recusa explícita do sticker de link: nada foi publicado, então o mesmo Story
          // sobe com o link só desenhado (visual igual) e o destaque é criado.
          if(tentarNativo&&published&&!published.erro&&!published.published&&published.uncertain!==true&&published.naoApareceu!==true){
            j.storyPhase='';j=await gravar(k,j);
            const semSticker=await publicar(true);
            if(semSticker?.parado)return;
            published=semSticker;
          }
          if(published?.erro)r=published;
          else if(published?.published){
            const pendentes=[...(published.semLink!==true&&published.linkVerified!==true?['link']:[]),...(j.config.story.mention&&published.mentionVerified!==true?['menção']:[])];
            r={concluido:true,aviso:pendentes.length>0||published.semLink===true,nota:pendentes.length?'Story publicado pelo Instagram. Conferência pendente: '+pendentes.join(' e ')+'. Confira no visualizador; o Story não será reenviado.':published.note};
            // Repetição do Story: a mesma composição volta a cada N horas usando o
            // agendador durável da extensão (alarme do Chrome, sobrevive a fechar a aba).
            const horas=Math.min(168,Math.max(1,Number(j.config.repetirHoras)||0));
            if(horas>0&&globalThis.EstudioStoryScheduler){
              try{
                const draftId=draftIdBase+'-rep'+(configUsada.semLink?'-semlink':'');
                await EstudioStoryTransport.prepare(j.tabId,{draftId,expectedUsername:j.config.username,draft:{...configUsada,...composicao?.comp?.composed,...(capaDestaque?{highlightCover:capaDestaque}:{})}});
                await EstudioStoryScheduler.schedule({ownerOrigin:'https://criador.hydra',ownerKey:String(j.id),tabId:j.tabId,draftId,expectedUsername:j.config.username,when:Date.now()+horas*3600000,repeatEveryMs:horas*3600000,campaignId:String(j.id),campaignName:'Criador'});
                r.nota=(r.nota?r.nota+' ':'')+`Story repetindo a cada ${horas} h nesta conta.`;
              }catch(e){r.aviso=true;r.nota=(r.nota?r.nota+' ':'')+'Não consegui agendar a repetição: '+String(e.message||e).slice(0,120);}
            }
          }else r={erro:true,nota:published?.note||'O Instagram não confirmou o Story.'};
        }
      }else{
        let secret=segredos.get(j.id);if(step.id==='cadastro'&&secret?.codigo){estadoCodigo(j,'enviando');j=await gravar(k,j);if(j.status!=='ativo')return;}
        if(j.lote&&step.id==='cadastro'){const cofre=await EstudioCadastro.ler(j.id);secret={...secret,senha:cofre?.senha};}
        r=await enviar(j.tabId,{tipo:'ESTUDIO_MAT_STEP',jobId:j.id,etapa:step.id,etapas:j.etapas.map(e=>({id:e.id,nome:e.nome,status:e.status})),config:j.config,identity,verificar,perfilSeguir:alvoSeguir,cadastroEnviado:!!j.cadastroEnviado,siriusReenvioPronto:!!j.siriusReenvioPronto,forcarReenvio:!!j.siriusForcarReenvio,senha:secret?.senha,codigo:secret?.codigo,tempoSegundos:j.tempoSegundos||0,roladas:j.roladas||0});
        // Guarda o código enquanto a mesma tela de confirmação ainda está pendente (o clique pode não ter avançado);
        // só libera quando a etapa terminou, mudou de tela ou já pediu um código novo ao Instagram.
        if(!(step.id==='cadastro'&&secret?.codigo&&r?.andamento&&!r?.concluido&&!r?.codigoEmail&&!r?.pedirNovoCodigo))segredos.delete(j.id);
      }
      j=await ler(k);if(j.status!=='ativo'||(j.revisao||0)!==revisao)return;
      const atual=j.etapas.find(s=>s.id===step.id);delete j.intent;delete j.verificarEtapa;j.falhasComunicacao=0;
      if(nomeJunto){const etapaNome=j.etapas.find(s=>s.id==='nome');etapaNome.status=nomeJunto.concluido?'concluido':'erro';etapaNome.resultado=nomeJunto.nota;}
      if(step.id==='seguir'&&(r?.concluido||r?.erro)){
        j.seguimentos=[...(j.seguimentos||[]).filter(i=>i.username!==alvoSeguir),{username:alvoSeguir,estado:r.concluido&&['confirmado','ja-seguia','solicitado'].includes(r.estado)?r.estado:'indefinido'}];
        atual.status='executando';j.nota=r.nota||'Perfil processado: @'+alvoSeguir;j.nivel=r.concluido?'success':'warn';j.avancos=0;await gravar(k,j);agendar(k);return;
      }
      if(r?.prepararNovoCodigo&&j.config.sirius){j.siriusCiclo=(j.siriusCiclo||0)+1;j.status='aguardando';j.precisaEmail={indice:j.lote.indice,reutilizar:true,reenvio:true,ciclo:j.siriusCiclo};j.nota='Solicitando novo código na Sirius antes de reenviar no Instagram.';await gravar(k,j);return;}
      if(r?.pedirNovoCodigo){delete j.siriusReenvioPronto;delete j.siriusForcarReenvio;segredos.delete(j.id);}
      if(r?.cadastroEnviado)j.cadastroEnviado=true;
      // @ trocado no cadastro (o escolhido já existia): a conta segue com o @ que o Instagram aceitou.
      if(step.id==='cadastro'&&typeof r?.usuarioCadastro==='string'&&/^[a-z0-9._]{1,30}$/.test(r.usuarioCadastro)){j.config.username=r.usuarioCadastro;j.usuarioFinal=r.usuarioCadastro;if(j.lote?.contas?.[j.lote.indice])j.lote.contas[j.lote.indice].username=r.usuarioCadastro;}
      if(r?.codigoEmail&&j.lote){if(r?.pedirNovoCodigo)j.inicioConta=Date.now();j.emailPendente=true;atual.status='aguardando';estadoCodigo(j,'aguardando');codigosDock.delete(j.id);j.nota=r?.pedirNovoCodigo?(r.nota||'Novo código solicitado ao Instagram. Consultando o e-mail…'):'Esperando o código de confirmação em '+j.config.email+'. A extensão está acompanhando esta caixa…';await gravar(k,j);agendar(k);return;}
      if(r?.recarregar){j.verificarEtapa=true;j.nota=r.nota;j.nivel='info';await gravar(k,j);await chrome.tabs.reload(j.tabId);agendar(k);return;}
      if(r?.tentarNovamente){if(verificar)j.verificarEtapa=true;j.tentativas=(j.tentativas||0)+1;if(j.tentativas<=12){j.nota=r.nota||'Aguardando o carregamento da etapa…';j.nivel='info';await gravar(k,j);agendar(k);return;}r={erro:true,nota:'A página não disponibilizou os controles desta etapa após as tentativas de carregamento.'};}
      if(r?.erro&&await pularConta(k,j,r.nota||'Esta conta falhou. A fila continuou.'))return;
      if(r?.concluido){if(step.id==='cadastro'&&j.confirmacaoEmail)estadoCodigo(j,'confirmado');if(step.id==='cadastro'){await identificar(j).catch(()=>{});j.aquecerAte=j.aquecerAte||Date.now()+esperaDoStory(j);const guardou=await guardarSessao(j);if(guardou)r.nota=(r.nota?r.nota+' ':'')+'Sessão guardada no cofre: esta conta publica Story de novo sem precisar logar.';if(j.cadastroEnviado)await globalThis.EstudioEmailUsage?.registrar(k,{email:j.config.email,username:j.config.username,registro:j.id+':'+(j.lote?.indice||0)});}atual.status='concluido';atual.aviso=r.aviso===true;atual.resultado=r.nota;j.nivel=r.aviso?'warn':'success';j.nota=r.nota||step.nome+' confirmada.';j.tentativas=0;j.avancos=0;if(step.id==='foto')j.config.foto='';if(step.id==='story')delete j.config.story;if(step.id==='usuario'&&r.usuarioFinal){const anterior=j.config.username;j.usuarioFinal=r.usuarioFinal;j.config.username=r.usuarioFinal;try{await globalThis.EstudioContaCofre?.renomear?.(anterior,j.usuarioFinal);}catch{}}await gravar(k,j);agendar(k);}
      else if(r?.andamento){atual.status='executando';j.nivel='info';j.nota=r.nota||j.nota||'Executando…';if(step.id!=='navegacao')j.avancos=(j.avancos||0)+1;if(j.avancos>24){if(await pularConta(k,j,'A etapa '+step.nome+' não foi confirmada após as tentativas. A fila continuou.'))return;atual.status='erro';atual.resultado='A etapa não foi confirmada após as tentativas.';j.nota=atual.resultado;j.nivel='error';j.avancos=0;}await gravar(k,j);if(step.id!=='navegacao')agendar(k);}
      else if(r?.bloqueado||step.id==='cadastro'){atual.status='aguardando';j.status='aguardando';j.nivel='warn';j.nota=r?.nota||'O Instagram pediu uma confirmação.';j.precisaSenha=!!r?.precisaSenha;await gravar(k,j);}
      else{if(await pularConta(k,j,r?.nota||'Etapa sem confirmação.'))return;atual.status='erro';atual.resultado=r?.nota||'Etapa sem confirmação.';j.nota=atual.resultado;j.nivel='error';j.avancos=0;await gravar(k,j);agendar(k);}
    }catch(e){
      const j=await ler(k);if(j?.status==='ativo'){
        if(!/conta.*mudou|challenge|checkpoint/i.test(e.message)&&/sessão|login|entre no instagram/i.test(e.message)&&await acompanharEntrada(k,j).catch(()=>false))return;
        if(/conta.*mudou|sessão|login|challenge|checkpoint|saiu do Instagram|entre no instagram|recarregue|versão/i.test(e.message)){j.status='aguardando';j.nota=e.message;j.nivel='error';}
        else{j.falhasComunicacao=(j.falhasComunicacao||0)+1;const noGmail=j.lote&&(!j.gmail?.pronto||j.emailPendente);j.nota=(noGmail?'Erro ao acompanhar o e-mail: '+String(e.message||e).slice(0,160)+' — tentativa ':'Reconectando à aba do Instagram (')+j.falhasComunicacao+(noGmail?'/3.':'/3)…');j.nivel='warn';if(j.falhasComunicacao>3){if(await pularConta(k,j,'A aba não respondeu após as tentativas. A conta ficou com erro e a fila continuou.'))return;j.status='aguardando';j.nota='A aba não respondeu. Confira se o Instagram está aberto; o progresso foi salvo.';}}
        await gravar(k,j);if(j.status==='ativo')agendar(k);
      }
    }finally{if(locks.get(k)===trava)locks.delete(k);}
  }

  async function executar(m,sender) {
    const k=chave(m,sender), j=await ler(k);
    if(m.tipo==='ESTUDIO_MAT_RETRY_PENDING'){
      if(!j||!j.lote||j.lote.contas.length!==1)throw Error('Retomada disponível na sessão isolada desta conta.');
      if(j.etapas.some(e=>e.id==='cadastro'&&e.status==='concluido'))return {ok:true,criada:true,job:C.resumo(j)};
      if(typeof m.senha!=='string'||m.senha.length<8)throw Error('A senha da fila não está mais disponível. Revise a lista antes de reiniciar.');
      await EstudioCadastro.guardar(j.id,[{email:j.config.email,username:j.config.username,pulaLogin:true}],m.senha,'');
      j.status='ativo';j.revisao=(j.revisao||0)+1;j.tentativas=0;j.avancos=0;j.falhasComunicacao=0;j.tentativasGmail=0;delete j.intent;delete j.precisaCredenciais;delete j.precisaSenha;
      const cadastro=j.etapas.find(e=>e.id==='cadastro');cadastro.status='pendente';j.nota='Retomando apenas este cadastro pendente, na mesma sessão e com o mesmo usuário.';
      await gravar(k,j);locks.delete(k);agendar(k);return {ok:true,job:C.resumo(j)};
    }
    if(m.tipo==='ESTUDIO_MAT_TEMP_EMAIL')return {ok:true,...await EstudioTempEmail.gerar(k,m.provedor)};
    if(m.tipo==='ESTUDIO_MAT_CODIGOS_OPEN'){await chrome.tabs.create({url:chrome.runtime.getURL('email-codes.html'),active:true});return {ok:true,nota:'Central de códigos aberta na extensão.'};}
    if(m.tipo==='ESTUDIO_MAT_EMAIL_ACCESS'){if(!['gmail','outlook'].includes(m.provedor))throw Error('Escolha Gmail ou Outlook.');await chrome.tabs.create({url:chrome.runtime.getURL('email-access.html')+'?provedor='+m.provedor,active:true});return {ok:true,nota:'Confirme o acesso na aba da extensão e volte para identificar suas contas.'};}
    if(m.tipo==='ESTUDIO_MAT_CONTAS_CONECTADAS')return {ok:true,...(await EstudioCadastro.contasConectadas())};
    if(m.tipo==='ESTUDIO_MAT_STATUS'){const statusJob=await confirmarCadastroAguardando(k,j)?await ler(k):j;return {ok:true,versao:VERSAO,job:C.resumo(statusJob),usosEmail:await globalThis.EstudioEmailUsage?.listar(k)||{},gmail:await Promise.resolve(globalThis.EstudioCadastro?.permitido()).catch(()=>false),outlook:await Promise.resolve(globalThis.EstudioCadastro?.permitido("conta@outlook.com")).catch(()=>false)};}
    if(m.tipo==='ESTUDIO_MAT_START') {
      if(criando)throw Error('Uma preparação já está sendo iniciada.');criando=true;
      try {
        if(await globalThis.EstudioMaturadorAuxiliar?.temFilaAtiva())throw Error('Conclua ou cancele a fila do auxiliar local antes de iniciar outra preparação neste Chrome.');
        // Uma preparação por vez no Chrome. Preparação SÓ de identidade (foto/bio/@/nome) que ficou pausada, aguardando ou parada há mais de 5 minutos
        // é abandono (aba trocada, página recarregada): é cancelada aqui para não bloquear todas as próximas contas. Rotina de verdade nunca é cancelada.
        const bloqueantes=[];
        for(const [chave,v] of (await todos()).filter(([,v])=>!C.finalizados.includes(v.status))){
          const so=v.config?.modo==='existente'&&!v.lote&&!v.config.navegar&&!v.config.seguir&&!v.config.dm&&!v.config.publicarStory&&!v.config.profissional&&!v.config.conectarZernio;
          const parada=['pausado','aguardando'].includes(v.status)||Date.now()-(v.atualizadoEm||v.criadoEm||0)>5*60000;
          if(so&&parada){v.status='cancelado';v.revisao=(v.revisao||0)+1;v.nivel='warn';v.nota='Preparação de identidade antiga cancelada para liberar o Chrome.';v.atualizadoEm=Date.now();await chrome.storage.local.set({[chave]:v});}
          else bloqueantes.push(chave);
        }
        if(bloqueantes.length)throw Error('Conclua ou cancele a preparação atual neste Chrome antes de iniciar outra.');
        // Perfil de aparelho escolhido no criador: muda o hash do dispositivo usado nas chamadas.
        await globalThis.EstudioContaCofre?.definirDispositivo?.(m.config?.dispositivo || 'android').catch(()=>{});
        let contas;
        if(m.contas){
          if(m.config?.modo!=='nova'||m.confirmarLista!==true)throw Error('Revise a lista de cadastros e confirme o uso dos seus e-mails.');
          contas=EstudioCadastro.validar(m.contas,m.senha);await globalThis.EstudioEmailUsage?.conferir(k,contas);
          for(const conta of contas)if(conta.tempTf)await EstudioTempEmail.conferir(k,conta.email);
          for(const conta of contas)if(!await EstudioCadastro.permitido(conta.email,conta.hydra===true||conta.tempTf===true))throw Error('No ícone da extensão, clique em '+(EstudioCadastro.provedor(conta.email)==='outlook'?'Permitir Outlook e login Microsoft.':'Permitir acesso ao Gmail e ao login Google.'));
        }
        const nascimentos=m.config?.modo==='nova'?(contas||[null]).map(()=>C.nascimentoAdulto()):[];
        const entrada=nascimentos.length?{...m.config,nascimento:nascimentos[0]}:m.config;
        const {config,etapas}=C.validar(contas?{...entrada,email:contas[0].email,username:contas[0].username}:entrada);
        if(config.conectarZernio){
          if(!contas)throw Error('A conexão Zernio usa a lista de cadastro em duplas.');
          if(!await chrome.permissions.contains({origins:EstudioZernio.origins}))throw Error('No ícone da extensão, clique em Permitir conexão Zernio.');
          if(!Array.isArray(m.zernioPlan))throw Error('Revise as duplas Zernio pelo Hydra Scale.');
        }
        if(config.modo==='nova' && (typeof m.senha!=='string' || m.senha.length<8 || m.senha.length>200))throw Error('Informe uma senha de 8 a 200 caracteres para o cadastro.');
        let tab,sessaoAtiva=false;
        if(config.modo==='existente'){
          const tabs=await chrome.tabs.query({url:['https://www.instagram.com/*']});
          tab=tabs.find(t=>t.id===Number(m.tabId));if(!tab)throw Error('Teste a conexão e selecione a aba do Instagram.');
          await globalThis.EstudioInstagramSession?.ensure(tab.id,config.username);
          await identificar({tabId:tab.id,config});
          globalThis.EstudioAbaSelo?.marcar(tab.id,{conta:config.username,texto:'aplicando foto, bio e @…',limparEm:120000});
        } else {
          ({tab,sessaoAtiva}=await EstudioCadastro.abrirCadastro());
        }
        const job={id:crypto.randomUUID(),config,etapas,tabId:tab.id,status:'ativo',nivel:'info',nota:'Iniciando a preparação…',criadoEm:Date.now(),tempoSegundos:0,roladas:0,autoDiscardableAnterior:tab.autoDiscardable,interacoes:[],...(sessaoAtiva?{trocaConta:true}:{}),...(contas?{autoRetomar:true}:{})};
        try{
          if(contas){
            job.lote={indice:0,pularFalhas:true,modelo:{...config,confirmarStory:m.config.confirmarStory===true},contas:contas.map((c,i)=>({email:c.email,username:c.username,nascimento:nascimentos[i],status:i===0?'ativo':'pendente',...(c.hydra?{hydra:true}:{}),...(c.tempTf?{tempTf:true}:{})}))};job.inicioConta=job.criadoEm;
            await EstudioCadastro.guardar(job.id,contas,m.senha,m.emailSeguranca);
            if(config.conectarZernio)await EstudioZernio.guardar(job.id,m.zernioPlan,origem(sender),contas);
          }
          await chrome.tabs.update(tab.id,{autoDiscardable:false});
          if(m.senha&&!contas)segredos.set(job.id,{senha:m.senha});await gravar(k,job);
        }catch(e){await limparCofre(job);throw e;}
        agendar(k);return {ok:true,job:C.resumo(job)};
      }finally{criando=false;}
    }
    if(!j || j.id!==m.jobId)throw Error('Este fluxo não pertence ao contexto selecionado. Atualize o acompanhamento.');
    if(m.tipo==='ESTUDIO_MAT_EMAIL'){
      const email=String(m.email||'').trim().toLowerCase(),i=j.lote?.indice,item=j.lote?.contas[i];
      if(!item||m.indice!==i||C.finalizados.includes(j.status)||(j.status!=='aguardando'&&item.email!==email)||!EMAIL_COMPRADO.test(email)||AGUARDA_EMAIL.test(email))throw Error('Este e-mail não pertence à conta que está sendo criada.');
      if(j.status==='aguardando'&&item.email===email&&m.preparado===true&&j.config.sirius&&j.precisaEmail?.reutilizar){
        if(j.precisaEmail.reenvio){j.siriusReenvioPronto=true;j.siriusForcarReenvio=true;delete j.emailPendente;segredos.delete(j.id);}else j.siriusPronto=true;
        delete j.precisaEmail;j.status='ativo';j.revisao=(j.revisao||0)+1;j.nota='Sirius pronta. Continuando no Instagram.';
        await gravar(k,j);agendar(k);return {ok:true,job:C.resumo(j)};
      }
      if(item.email===email)return {ok:true,job:C.resumo(j)};
      if(!AGUARDA_EMAIL.test(item.email)||j.lote.contas.some(c=>c.email===email)&&!j.config.sirius)throw Error('Esta conta não está esperando um e-mail.');
      const cofre=await EstudioCadastro.ler(j.id);
      // Todo e-mail entregue aqui foi comprado no Hydra SMS: o código vem pela API, nunca por login no Gmail.
      item.hydra=true;
      if(cofre){cofre.contas[i]={...cofre.contas[i],email,hydra:true,pulaLogin:true,senha:''};await EstudioCadastro.guardar(j.id,cofre.contas,cofre.senha,cofre.seguranca);}
      item.email=email;j.config.email=email;delete j.precisaEmail;delete j.gmail;j.status='ativo';j.revisao=(j.revisao||0)+1;j.inicioConta=Date.now();j.nivel='info';j.nota='E-mail '+email+' pronto. Abrindo o cadastro…';
      await gravar(k,j);agendar(k);return {ok:true,job:C.resumo(j)};
    }
    // Número refundado pelo fornecedor: o painel compra outro e manda aqui. O cadastro
    // desta conta volta para a estaca zero com o número novo, na mesma aba.
    if(m.tipo==='ESTUDIO_MAT_TROCA_NUMERO'){
      const numero=String(m.numero||'').replace(/\D/g,'');
      if(!j.lote)throw Error('A troca de número vale só para conta da fila.');
      if(m.indice!==j.lote.indice)throw Error('Este número pertence a outra conta da fila.');
      if(!/^55\d{10,11}$/.test(numero))throw Error('Informe um número brasileiro no formato 55 + DDD + número.');
      if(C.finalizados.includes(j.status))throw Error('Esta preparação já terminou.');
      const cadastro=j.etapas.find(e=>e.id==='cadastro');
      if(!cadastro||cadastro.status==='concluido')throw Error('O cadastro desta conta já foi confirmado; o número não pode mais ser trocado.');
      const i=j.lote.indice,item=j.lote.contas[i];
      const cofre=await EstudioCadastro.ler(j.id);
      if(cofre?.contas?.[i])await EstudioCadastro.guardar(j.id,cofre.contas.map((c,k)=>k===i?{...c,email:numero,senha:'',pulaLogin:true,sms:true}:c),cofre.senha,cofre.seguranca||'');
      item.email=numero;item.numero=numero;item.sms=true;
      j.config.email=numero;
      cadastro.status='pendente';cadastro.resultado='';delete cadastro.fonte;
      delete j.cadastroEnviado;delete j.emailPendente;delete j.confirmacaoEmail;delete j.gmail;
      delete j.acesso;delete j.intent;delete j.verificarEtapa;delete j.bloqueioInstagram;delete j.preparaCadastro;
      j.status='ativo';j.revisao=(j.revisao||0)+1;j.autoTentativas=0;j.tentativasGmail=0;j.avancos=0;
      j.falhasComunicacao=0;j.nivel='info';j.inicioConta=Date.now();
      j.nota='Número '+numero+' ligado a esta conta. Recomeçando o cadastro do zero.';
      segredos.delete(j.id);
      await chrome.tabs.update(j.tabId,{url:'https://www.instagram.com/accounts/emailsignup/',autoDiscardable:false}).catch(()=>null);
      await gravar(k,j);agendar(k);return {ok:true,job:C.resumo(j)};
    }
    if(m.tipo==='ESTUDIO_MAT_GMAIL_OPEN'){if(!j.lote||C.finalizados.includes(j.status))throw Error('Esta rotina não tem e-mail vinculado.');const tab=await EstudioCadastro.abrir(j);await gravar(k,j);await chrome.tabs.update(tab.id,{active:true});return {ok:true,job:C.resumo(j)};}
    if(m.tipo==='ESTUDIO_MAT_ZERNIO_OPEN'){if(!j.zernio?.tabId)throw Error('A aba Zernio ainda não foi aberta.');await chrome.tabs.update(j.zernio.tabId,{active:true});return {ok:true};}
    if(m.tipo==='ESTUDIO_MAT_OPEN'){await chrome.tabs.update(j.tabId,{active:true});return {ok:true};}
    if(m.tipo==='ESTUDIO_MAT_PAUSE' || m.tipo==='ESTUDIO_MAT_CANCEL'){
      j.status=m.tipo==='ESTUDIO_MAT_CANCEL'?'cancelado':'pausado';j.revisao=(j.revisao||0)+1;j.nivel='warn';j.nota=j.status==='cancelado'?'Preparação cancelada. As alterações já concluídas foram preservadas.':m.motivo==='conexao-ausente'?'Preparação pausada automaticamente: a conexão com a extensão principal ficou sem resposta. Reconecte e continue da etapa pendente.':'Preparação pausada por você. O progresso foi salvo.';segredos.delete(j.id);await gravar(k,j);if(j.status==='cancelado')await limparCofre(j);await stop(j);await restaurarAba(j);return {ok:true,job:C.resumo(j)};
    }
    if(C.finalizados.includes(j.status))throw Error('Esta preparação já terminou.');
    if(m.tipo==='ESTUDIO_MAT_GMAIL') {
      if(j.status!=='aguardando' || j.etapas.find(e=>!C.terminada(e))?.id!=='cadastro')throw Error('Aguarde o cadastro pedir o código de e-mail.');
      if(!await chrome.permissions.contains({origins:['https://mail.google.com/*']}))throw Error('Clique no ícone da extensão e em Permitir leitura do código no Gmail.');
      const tabs=await chrome.tabs.query({url:['https://mail.google.com/*']});
      if(tabs.length!==1)throw Error('Deixe uma única aba do Gmail aberta com a mensagem de confirmação desta conta.');
      const [result]=await chrome.scripting.executeScript({target:{tabId:tabs[0].id},func:lerMensagemGmail,args:[j.config.email,j.criadoEm]});
      if(!result?.result?.texto)throw Error(result?.result?.erro || 'Abra a mensagem de confirmação desta conta no Gmail.');
      const code=C.codigo(result.result.texto);guardarCodigo(j,code);j.status='ativo';j.nota='Código encontrado na mensagem aberta. Confirmando no Instagram…';await gravar(k,j);agendar(k);return {ok:true,job:C.resumo(j)};
    }
    if(m.tipo==='ESTUDIO_MAT_CONFIRM') {
      const etapa=j.etapas.find(e=>!C.terminada(e));
      if(j.status!=='aguardando' || !['foto','profissional'].includes(etapa?.id) || m.confirmado!==true)throw Error('Confira a alteração no Instagram e marque a confirmação da etapa.');
      const status=await chrome.tabs.sendMessage(j.tabId,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'});
      if(!status?.sessionLooksActive || status.username!==j.config.username)throw Error('Confirme a conta @'+j.config.username+' antes de concluir a etapa.');
      etapa.status='concluido';etapa.fonte='confirmado-pelo-usuario';if(etapa.id==='foto')j.config.foto='';j.status='ativo';j.avancos=0;delete j.intent;j.nota='Etapa conferida por você no Instagram.';await gravar(k,j);agendar(k);return {ok:true,job:C.resumo(j)};
    }
    if(m.tipo==='ESTUDIO_MAT_AUTO'){if(C.finalizados.includes(j.status))throw Error('Esta preparação já terminou.');j.autoRetomar=!!m.ativo;await gravar(k,j);return {ok:true,job:C.resumo(j)};}
    if(m.tipo==='ESTUDIO_MAT_RESUME') {
      if(m.indice!==undefined&&m.indice!==j.lote?.indice)throw Error('Este código pertence a outra conta da fila.');
      if(!['pausado','aguardando'].includes(j.status))throw Error('Esta preparação já está em execução.');
      if((m.codigo || (m.senha&&!j.lote)) && j.etapas.find(e=>!C.terminada(e))?.id!=='cadastro')throw Error('Código e senha são usados somente no cadastro.');
      if(m.codigo && !/^\d{6}$/.test(m.codigo))throw Error('O código deve ter seis dígitos.');
      if(m.senha && (typeof m.senha!=='string' || m.senha.length<8 || m.senha.length>200))throw Error('Informe uma senha de 8 a 200 caracteres.');
      if(j.lote&&!m.contas&&!await EstudioCadastro.ler(j.id)){j.precisaCredenciais=true;await gravar(k,j);throw Error('As senhas temporárias expiraram. Digite novamente as senhas das contas restantes para continuar.');}
      if(j.lote&&m.contas){
        const contas=EstudioCadastro.validar(m.contas,m.senha),esperadas=j.lote.contas.slice(j.lote.indice);
        if(contas.length!==esperadas.length||contas.some((c,i)=>c.email!==esperadas[i].email||c.username!==esperadas[i].username))throw Error('Digite as senhas das mesmas contas pendentes, na mesma ordem.');
        const prev=await EstudioCadastro.ler(j.id);await EstudioCadastro.guardar(j.id,[...(prev?.contas||j.lote.contas).slice(0,j.lote.indice),...contas],m.senha,m.emailSeguranca||prev?.seguranca);delete j.precisaCredenciais;if(j.gmail){delete j.gmail.emailEnviado;delete j.gmail.senhaEnviada;delete j.gmail.loginAberto;delete j.gmail.loginTentativas;}
      }
      if(m.codigo || m.senha)segredos.set(j.id,{codigo:m.codigo,senha:m.senha});
      if(m.pedirNovoCodigo&&j.config.sirius&&j.emailPendente){j.siriusCiclo=(j.siriusCiclo||0)+1;j.precisaEmail={indice:j.lote.indice,reutilizar:true,reenvio:true,ciclo:j.siriusCiclo};j.status='aguardando';j.nota='Preparando novo código na Sirius.';await gravar(k,j);return {ok:true,job:C.resumo(j)};}
      if(m.codigo){guardarCodigo(j,m.codigo);delete j.emailPendente;delete j.precisaEmail;delete j.siriusForcarReenvio;j.tentativasGmail=0;if(j.gmail){j.gmail.pronto=true;j.gmail.codigosUsados=[...(j.gmail.codigosUsados||[]),m.codigo].slice(-20);}}
      if(j.config.conectarZernio&&m.zernioPlan)await EstudioZernio.guardar(j.id,m.zernioPlan,origem(sender),j.lote.contas);
      if(j.zernio){j.zernio.menu=false;j.zernio.esperas=0;}
      delete j.bloqueioInstagram;if(j.gmail){delete j.gmail.loginTentativas;delete j.gmail.loginAberto;delete j.gmail.emailEnviado;delete j.gmail.senhaEnviada;delete j.gmail.segEnviado;delete j.gmail.codigoMsEnviado;delete j.gmail.entrarSeguidas;}j.status='ativo';j.revisao=(j.revisao||0)+1;j.avancos=0;j.falhasComunicacao=0;j.tentativasGmail=0;j.nivel='info';j.nota='Retomando da etapa pendente…';await chrome.tabs.update(j.tabId,{autoDiscardable:false});await gravar(k,j);
      // Uma volta anterior presa (aba que não respondeu) segurava a trava e a retomada ficava muda; a revisão nova já descarta o resultado dela.
      locks.delete(k);agendar(k);return {ok:true,job:C.resumo(j)};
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
  // The post URL is rebuilt from the validated postKey; author and caption are bounded plain text.
  const infoSegura=(i,key)=>{if(!i||typeof i!=='object')return {};const [t,c]=key.split(':');return {url:'https://www.instagram.com/'+(t.toLowerCase()==='reel'?'reel':'p')+'/'+c+'/',autor:/^[a-z0-9._]{1,30}$/i.test(i.autor||'')?i.autor.toLowerCase():'',legenda:typeof i.legenda==='string'?i.legenda.replace(/[\u0000-\u001f]/g,' ').slice(0,160):''};};
  const actionQueues=new Map();
  function interacao(k,m){const operation=(actionQueues.get(k)||Promise.resolve()).catch(()=>{}).then(async()=>{
    let j=await ler(k);if(!j||j.status!=='ativo'||j.etapas.find(e=>!C.terminada(e))?.id!=='navegacao'||!['curtir','salvar','comentar'].includes(m.acao)||!/^((p|reel):)[a-z0-9_-]{1,80}$/i.test(m.postKey||''))return {ok:false,permitido:false};
    const enabled=m.acao==='comentar'?j.config.comentar:m.acao==='curtir'?j.config.curtir:j.config.salvarPosts,limit=m.acao==='comentar'?j.config.limiteComentarios:m.acao==='curtir'?j.config.limiteCurtidas:j.config.limiteSalvos;if(!enabled)return {ok:false,permitido:false};
    j.interacoes=j.interacoes||[];const existing=j.interacoes.find(i=>i.postKey===m.postKey&&i.acao===m.acao);
    if(m.tipo==='ESTUDIO_MAT_POST_INTENT'){
      if(existing)return {ok:true,permitido:false};if(j.interacoes.filter(i=>i.acao===m.acao).length>=limit)return {ok:true,permitido:false,limite:true};
      const rev=j.revisao||0;await identificar(j);j=await ler(k);if(j.status!=='ativo'||(j.revisao||0)!==rev)return {ok:false,permitido:false};
      j.interacoes=j.interacoes||[];const info=infoSegura(m.info,m.postKey),textos=C.comentarios(j.config.comentariosTexto),comentario=m.acao==='comentar'?textos[j.interacoes.filter(i=>i.acao==='comentar').length%textos.length]:'';if(m.acao==='comentar'&&!comentario)return {ok:false,permitido:false};j.interacoes.push({comentario,postKey:m.postKey,acao:m.acao,estado:'enviando',em:Date.now(),...info});j.nota=(m.acao==='comentar'?'Comentando':m.acao==='curtir'?'Curtindo':'Salvando')+' post '+(info.autor?'de @'+info.autor+' ':'')+m.postKey+'.';j.nivel='info';const saved=await gravar(k,j);return {ok:true,permitido:saved.status==='ativo'&&(saved.revisao||0)===rev,texto:comentario};
    }
    if(!existing||existing.estado!=='enviando')return {ok:false};existing.estado=m.confirmado===true?'confirmado':'indefinido';existing.atualizadoEm=Date.now();j.nota=(m.acao==='comentar'?'Comentário':m.acao==='curtir'?'Curtida':'Post salvo')+(m.confirmado===true?' confirmado em ':' sem confirmação em ')+m.postKey+(existing.autor?' (@'+existing.autor+')':'')+(m.confirmado===true&&existing.legenda?' — "'+existing.legenda.slice(0,80)+'"':'')+'.';j.nivel=m.confirmado===true?'success':'warn';await gravar(k,j);return {ok:true};
  });actionQueues.set(k,operation);return operation;}
  chrome.runtime.onMessage.addListener((m,s,r)=>{
    if(!['ESTUDIO_MAT_DOCK_STATUS','ESTUDIO_MAT_DOCK_PAUSE','ESTUDIO_MAT_DOCK_VIEW','ESTUDIO_MAT_DOCK_NEXT'].includes(m?.tipo)||!['https://www.instagram.com','https://accountscenter.instagram.com'].includes(origem(s))||!s.tab?.id)return false;
    (async()=>{
      const entries=(await todos()).filter(([,j])=>j.tabId===s.tab.id).sort((a,b)=>(b[1].atualizadoEm||0)-(a[1].atualizadoEm||0));
      const entry=entries.find(([,j])=>j.status==='ativo')||entries[0];
      if(!entry)return {ok:true,job:null};const [k,j]=entry;
      if(m.tipo==='ESTUDIO_MAT_DOCK_VIEW'){if(j.id!==m.jobId||typeof m.aberto!=='boolean')return {ok:false};j.dockAberto=m.aberto;j.dockRevisao=(j.dockRevisao||0)+1;await gravar(k,j);}
      if(m.tipo==='ESTUDIO_MAT_DOCK_PAUSE'){
        if(j.id!==m.jobId||j.status!=='ativo')return {ok:false};
        j.status='pausado';j.revisao=(j.revisao||0)+1;j.nota='Pausado por você na dock. Continue pelo Maturador.';j.nivel='warn';await gravar(k,j);await stop(j);
      }
      if(m.tipo==='ESTUDIO_MAT_DOCK_NEXT'){const result=await pularEtapaManual(k,j,m);if(!result.ok)return result;}
      const fresh=await ler(k);
      return {ok:true,job:{id:fresh.id,username:fresh.config.username,status:fresh.status,nota:fresh.nota,dockAberto:fresh.dockAberto===true,atualizadoEm:fresh.atualizadoEm,emailPendente:fresh.emailPendente===true,cadastroEnviado:fresh.cadastroEnviado===true,precisaCredenciais:fresh.precisaCredenciais===true,precisaSenha:fresh.precisaSenha===true,lote:C.resumo(fresh).lote,confirmacaoEmail:fresh.confirmacaoEmail?{...fresh.confirmacaoEmail,codigo:codigoDaDock(fresh)}:null,etapas:fresh.etapas.map(e=>({id:e.id,nome:e.nome,status:e.status,resultado:e.resultado,aviso:e.aviso===true}))}};
    })().then(r,e=>r({ok:false,nota:e.message}));return true;
  });
  chrome.runtime.onMessage.addListener((m,s,r)=>{
    if(!/^ESTUDIO_MAT_(STATUS|START|PAUSE|CANCEL|RESUME|RETRY_PENDING|GMAIL|GMAIL_OPEN|ZERNIO_OPEN|CONFIRM|OPEN|AUTO|CONTAS_CONECTADAS|CODIGOS_OPEN|EMAIL_ACCESS|EMAIL|TEMP_EMAIL)$/.test(m?.tipo || '') || !permitido(s))return false;
    executar(m,s).then(r,e=>r({ok:false,nota:e.message}));return true;
  });
  chrome.runtime.onMessage.addListener((m,s,r)=>{
    if(!['ESTUDIO_MAT_FEED_EMPTY','ESTUDIO_MAT_PROGRESS','ESTUDIO_MAT_TAB_PAUSE','ESTUDIO_MAT_EVENT','ESTUDIO_MAT_ACCOUNT','ESTUDIO_MAT_POST_INTENT','ESTUDIO_MAT_POST_RESULT'].includes(m?.tipo) || origem(s)!=='https://www.instagram.com' || !s.tab?.id)return false;
    (async()=>{const entry=(await todos()).find(([,j])=>j.id===m.jobId && j.tabId===s.tab.id);if(!entry)return {ok:false};const [k,j]=entry;if(j.status!=='ativo')return {ok:false};
      if(m.tipo==='ESTUDIO_MAT_FEED_EMPTY'){if(j.etapas.find(e=>!C.terminada(e))?.id!=='navegacao'||!j.config.fallbackReels||j.config.destino!=='feed')return {ok:false};j.config.destino='reels';delete j.rota;j.nota='O feed desta conta não tem posts identificáveis. Continuando a navegação no Reels.';await gravar(k,j);agendar(k);return {ok:true};}
      if(m.tipo==='ESTUDIO_MAT_ACCOUNT')return {ok:true,identity:await identificar(j)};
      if(['ESTUDIO_MAT_POST_INTENT','ESTUDIO_MAT_POST_RESULT'].includes(m.tipo))return interacao(k,m);
      if(m.tipo==='ESTUDIO_MAT_EVENT'){if(m.etapa!==j.etapas.find(e=>!C.terminada(e))?.id || typeof m.nota!=='string' || m.nota.length>240)return {ok:false};j.acaoEtapa=m.etapa;j.nota=m.nota;j.nivel='info';await gravar(k,j);}
      else if(m.tipo==='ESTUDIO_MAT_TAB_PAUSE'){if(m.acaoBloqueada===true)j.bloqueioInstagram=true;j.status=m.bloqueado?'aguardando':'pausado';j.revisao=(j.revisao||0)+1;j.nota=m.nota?String(m.nota).slice(0,240):'Pausado por você no Instagram.';j.nivel=m.bloqueado?'error':'warn';await gravar(k,j);await stop(j);}
      else if(j.etapas.find(e=>!C.terminada(e))?.id==='navegacao'){
        j.tempoSegundos=Math.max(j.tempoSegundos||0,Math.min(j.config.minutos*60,Number(m.segundos)||0));j.roladas=Math.max(j.roladas||0,Math.min(10000,Number(m.roladas)||0));
        if(m.concluido && j.tempoSegundos>=j.config.minutos*60 && (j.lote||j.etapas.some(e=>e.id!=='navegacao'&&!C.terminada(e)))){
          // The list finalizer (in tick) records this account's result and moves on exactly once.
          const nav=j.etapas.find(e=>e.id==='navegacao');nav.status='concluido';nav.resultado='Navegação concluída com '+j.roladas+' avanços.';delete j.intent;j.nota=nav.resultado;j.nivel='success';await gravar(k,j);agendar(k);return {ok:true};
        }
        if(m.concluido && j.tempoSegundos>=j.config.minutos*60){j.etapas.find(e=>e.id==='navegacao').status='concluido';j.etapas.find(e=>e.id==='navegacao').resultado='Navegação concluída com '+j.roladas+' avanços.';j.status=j.etapas.some(e=>e.status==='erro'||e.aviso)||(j.interacoes||[]).some(i=>i.estado==='indefinido')?'concluido-com-erros':'concluido';j.nota=j.status==='concluido'?'Rotina concluída. Progresso salvo automaticamente.':'Rotina finalizada. Há ações sem confirmação; confira o relatório.';j.nivel=j.status==='concluido'?'success':'warn';delete j.intent;}await gravar(k,j);if(C.finalizados.includes(j.status))await restaurarAba(j);
    }return {ok:true};})().then(r,e=>r({ok:false,nota:e.message}));return true;
  });
  chrome.tabs.onUpdated.addListener((id,info)=>{if(info.status==='complete')todos().then(entries=>entries.filter(([,j])=>j.tabId===id && j.status==='ativo').forEach(([k])=>agendar(k)));});
  chrome.tabs.onRemoved.addListener(id=>{todos().then(async entries=>{for(const [k,j]of entries)if(j.tabId===id && !C.finalizados.includes(j.status)){j.status='pausado';j.nota='A aba foi fechada. Reabra o Instagram e inicie uma nova preparação após cancelar esta.';segredos.delete(j.id);await gravar(k,j);}});});
  // "Continuar automaticamente": a cada 30s (o mesmo alarme que mantém o tick vivo mesmo com o
  // service worker suspenso) tenta sozinho, sem precisar do painel aberto nem de alguém clicar.
  async function autoRetomar(k,j){
    if(j.status!=='aguardando'||!j.autoRetomar||j.precisaCredenciais||j.precisaSenha)return;
    // Esperando a Sirius (painel) por mais de ~15 min: a conta fica com erro e a fila segue. Compra de e-mail nova não entra aqui.
    if(j.precisaEmail){
      if(!j.lote||!j.precisaEmail.reutilizar||j.lote.trocar)return;
      j.autoTentativas=(j.autoTentativas||0)+1;if(j.autoTentativas<=AUTO_MAX_EMAIL){await gravar(k,j);return;}
      delete j.precisaEmail;j.status='ativo';j.revisao=(j.revisao||0)+1;await gravar(k,j);
      return desistirDaConta(k,j,'A Sirius não entregou o código desta conta em 15 minutos. Ficou com erro e a fila seguiu para a próxima.');
    }
    delete j.bloqueioInstagram;if(j.gmail){delete j.gmail.loginTentativas;delete j.gmail.loginAberto;delete j.gmail.emailEnviado;delete j.gmail.senhaEnviada;delete j.gmail.segEnviado;delete j.gmail.codigoMsEnviado;delete j.gmail.entrarSeguidas;}
    j.status='ativo';j.revisao=(j.revisao||0)+1;j.avancos=0;j.falhasComunicacao=0;j.tentativasGmail=0;j.nivel='info';j.nota='Continuando sozinho (automático)…';
    // Lote: a mesma conta travada por ~10 min (20 tentativas) fica com erro e a fila segue para a próxima.
    const desistir=j.lote&&!j.lote.trocar&&(j.autoTentativas=(j.autoTentativas||0)+1)>AUTO_MAX;
    await chrome.tabs.update(j.tabId,{autoDiscardable:false}).catch(()=>{});await gravar(k,j);
    if(desistir)return desistirDaConta(k,j,'Conta travada por mais de 10 minutos. Ficou com erro e a fila seguiu para a próxima.');
    agendar(k);
  }
  const AUTO_MAX=20,AUTO_MAX_EMAIL=30;
  async function desistirDaConta(k,j,motivo){
    const atual=j.etapas.find(e=>!C.terminada(e));
    for(const e of j.etapas)if(!C.terminada(e)){e.status='erro';e.resultado=e===atual?motivo:'Etapa não executada: a conta travou e a fila continuou.';e.pulada=e!==atual;}
    j.lote.contas[j.lote.indice].erro=motivo;j.status='concluido-com-erros';j.nivel='warn';j.nota=motivo;
    if(j.confirmacaoEmail)estadoCodigo(j,'erro');segredos.delete(j.id);codigosDock.delete(j.id);
    await finalizar(k,j);
  }
  chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM)todos().then(entries=>{entries.filter(([,j])=>j.status==='ativo').forEach(([k])=>tick(k));entries.filter(([,j])=>j.status==='aguardando'&&j.autoRetomar).forEach(async([k,j])=>{if(!await confirmarCadastroAguardando(k,j))await autoRetomar(k,await ler(k));});});});
  chrome.runtime.onStartup.addListener(()=>todos().then(async entries=>{for(const [k,j]of entries)if(j.status==='ativo'){j.status='pausado';j.nota='O Chrome reiniciou. Confira a conta e continue a preparação.';await gravar(k,j);}}));
  chrome.alarms.create(ALARM,{periodInMinutes:.5});
})();

// Parent extension owns the licensed connection, mailbox credentials and pairing
// capability. Nothing from the helper may choose a mailbox outside its reviewed list.
(()=>{
  const BASE='http://127.0.0.1:4777',KEY='hydra-auxiliar-local',caixas=new Map();let ocupado=false;
  // Protocolo da ponte, não a versão do pacote: o auxiliar novo responde "ponte".
  const PONTE='1.1.4';
  let iniciando=false;
  const terminou=status=>['concluido','concluido-com-erros','cancelado'].includes(status);
  globalThis.EstudioMaturadorAuxiliar={temFilaAtiva:async()=>iniciando||!!(await chrome.storage.session.get(KEY))[KEY]?.filaAtiva};
  const caixa=email=>{const s=String(email).toLowerCase(),[nome,dominio]=s.split('@');return /^(gmail|googlemail)\.com$/.test(dominio)?'gmail:'+nome.split('+')[0].replaceAll('.',''):nome.split('+')[0]+'@'+dominio;};
  const origem=s=>{try{return new URL(s.url||s.tab?.url).origin;}catch{return '';}};
  const permitido=s=>{try{const u=new URL(s.url||s.tab?.url);return ['https://hydrascale.com.br','https://www.hydrascale.com.br','https://hydrascale.vercel.app','https://hydra-sacale.vercel.app','https://escallehot.vercel.app'].includes(u.origin)||u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname);}catch{return false;}};
  async function pedir(rota,d,token,o={}){
    let r;try{r=await fetch(BASE+rota,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(d),redirect:'error',signal:AbortSignal.timeout(20000)});}catch{throw Error('Abra “Iniciar auxiliar do Maturador.cmd” no computador e conecte o auxiliar.');}
    const v=await r.json();if(!r.ok)throw Error(v.erro||'O auxiliar não respondeu.');
    // Fila nova exige o auxiliar com cloaker e proxy (aponte o botão "Baixar auxiliar").
    if(o.exigirPonte&&v.ponte!==PONTE)throw Error('Auxiliar '+(v.versao||'antigo')+' desatualizado: baixe o auxiliar novo no painel, encerre o anterior e conecte o código novo.');
    return v;
  }
  async function conferirPonte(token){
    try{await pedir('/ponte',{},token,{exigirPonte:true});}
    catch(e){throw Error(/desatualizado/.test(e.message)?e.message:'Auxiliar antigo: baixe o auxiliar novo no painel, encerre o anterior e conecte o código novo.');}
  }
  async function consultarEstado(pair,ownerKey,key,respostasApi=[]){
        let r=await pedir('/estado',{ownerKey},pair.token);const respostas=[],apiPedidos=[];
        for(const p of r.pedidos||[]){
          if(!pair.contas?.some(c=>c.email===p.email)||typeof p.itemId!=='string'||!Number.isFinite(p.inicio)){respostas.push({id:p.id,resultado:{bloqueado:true,nota:'Caixa de entrada fora da lista autorizada.'}});continue;}
          if(pair.sirius){
            const resposta=respostasApi.find(v=>v.id===p.id);
            if(resposta){const v=resposta.resultado||{};respostas.push({id:p.id,resultado:{pronto:v.pronto===true,esperar:v.esperar===true,bloqueado:v.bloqueado===true,nota:String(v.nota||'').slice(0,240),...(/^\d{6}$/.test(v.codigo||'')?{codigo:v.codigo}:{})}});}
            else apiPedidos.push({...p,filaId:r.fila?.id});
            continue;
          }
          let j=caixas.get(p.itemId);if(!j){j={id:p.jobId,config:{email:p.email},inicioConta:p.inicio,criadoEm:p.inicio,gmail:{},lote:{indice:0,contas:[{email:p.email}]}};caixas.set(p.itemId,j);}
          const chaveCaixa=caixa(p.email),usados=(pair.usados||{})[chaveCaixa]||[];j.gmail.codigosUsados=[...new Set([...(j.gmail.codigosUsados||[]),...usados])];
          let resultado=await EstudioCadastro.passo(j,{pulaLogin:true},!!p.buscar);
          if(resultado.codigo&&(!/^\d{6}$/.test(resultado.codigo)||usados.includes(resultado.codigo)))resultado={esperar:true,nota:'Aguardando um código novo, diferente dos cadastros anteriores.'};
          if(resultado.codigo){pair.usados=pair.usados||{};pair.usados[chaveCaixa]=[...usados,resultado.codigo].slice(-100);j.gmail.codigosUsados=[...j.gmail.codigosUsados,resultado.codigo];await chrome.storage.session.set({[KEY]:pair});}
          // Inbox tabs belong to this parent Chrome, never to the Instagram-only worker.
          if(p.buscar&&resultado.semMensagem){
            j.gmail.consultasSemMensagem=(j.gmail.consultasSemMensagem||0)+1;
            if(j.gmail.consultasSemMensagem%6===0&&Number.isInteger(j.gmail.tabId)){
              const aba=await chrome.tabs.get(j.gmail.tabId).catch(()=>null);
              if(aba&&/^https:\/\/(?:mail\.google\.com|outlook\.live\.com)\//.test(aba.url||''))await chrome.tabs.reload(aba.id);
            }
          }else j.gmail.consultasSemMensagem=0;
          respostas.push({id:p.id,resultado});
        }
        if(respostas.length)r=await pedir('/estado',{ownerKey,respostas},pair.token);
        for(const i of r.fila?.itens||[])if(i.job?.etapas?.some(e=>e.id==='cadastro'&&e.status==='concluido'))await globalThis.EstudioEmailUsage?.registrar('estudio-maturador-v1:'+key,{email:i.email,username:i.username,registro:r.fila.id+':'+i.indice});
        await chrome.storage.session.set({[KEY]:{...pair,filaAtiva:!!r.fila&&!terminou(r.fila.status)}});return {ok:true,fila:r.fila,apiPedidos,versao:r.versao,ponte:r.ponte};
  }
  async function acompanharAutomatico(){
    if(ocupado)return;ocupado=true;
    try{
      if(!globalThis.EstudioLicenca||!await EstudioLicenca.liberado())return;
      const pair=(await chrome.storage.session.get(KEY))[KEY];
      if(!pair?.filaAtiva||!pair.ownerKey||!pair.contexto)return;
      await consultarEstado(pair,pair.ownerKey,pair.contexto);
    }catch{/* O painel mostra o erro na próxima consulta; o auxiliar pausa se a conexão não voltar. */}
    finally{ocupado=false;}
  }
  const ALARME_AUXILIAR="hydra-auxiliar-acompanhar";
  chrome.alarms?.onAlarm?.addListener(a=>{if(a.name===ALARME_AUXILIAR)return acompanharAutomatico();});
  chrome.alarms?.create(ALARME_AUXILIAR,{periodInMinutes:0.5});
  chrome.runtime.onMessage.addListener((m,s,responder)=>{
    if(!/^ESTUDIO_MAT_LOCAL_(PAIR|START|STATUS|CONTROL)$/.test(m?.tipo||'')||!permitido(s))return false;
    (async()=>{
      if(ocupado)throw Error('Aguarde a operação do auxiliar terminar.');ocupado=true;
      try{
        if(m.tipo==='ESTUDIO_MAT_LOCAL_PAIR'){
          const r=await pedir('/parear',{codigo:String(m.codigo||'')},undefined,{exigirPonte:true});await chrome.storage.session.set({[KEY]:{token:r.token}});return {ok:true};
        }
        const pair=(await chrome.storage.session.get(KEY))[KEY];if(!pair?.token)throw Error('Conecte o auxiliar local primeiro.');
        const ownerKey=m.ownerKey;if(typeof ownerKey!=='string'||!ownerKey||ownerKey.length>240)throw Error('Entre no Hydra Scale.');
        const key=origem(s)+':'+ownerKey;
        if(m.tipo==='ESTUDIO_MAT_LOCAL_START'){
          iniciando=true;
          const normais=Object.entries(await chrome.storage.local.get(null)).filter(([k,j])=>k.startsWith('estudio-maturador-v1:')&&j&&!terminou(j.status));
          if(normais.length)throw Error('Conclua ou cancele a preparação deste Chrome antes de iniciar o auxiliar.');
          const validas=EstudioCadastro.validar(m.contas,m.senha);
          // Proxy e aparelho viajam junto com a conta: quem abre o Chrome é o auxiliar.
          const extras=i=>{const o=Array.isArray(m.contas)?m.contas[i]||{}:{};return {...(typeof o.proxy==='string'&&o.proxy.trim()?{proxy:o.proxy.trim().slice(0,400)}:{}),...(typeof o.dispositivo==='string'&&o.dispositivo.trim()?{dispositivo:o.dispositivo.trim().slice(0,20)}:{})};};
          const contas=validas.map((c,i)=>({...c,...extras(i)}));
          if(m.confirmarLista!==true||m.config?.modo!=='nova'||contas.some(c=>!c.pulaLogin||c.tempTf||c.hydra&&!m.config.sirius)||m.config.sirius&&contas.some(c=>!c.hydra||!/@gmail\.com$/.test(c.email)))throw Error('Escolha suas caixas Gmail/Outlook já conectadas.');
          await globalThis.EstudioEmailUsage?.conferir('estudio-maturador-v1:'+key,contas);
          for(const c of contas)if(!await EstudioCadastro.permitido(c.email,m.config.sirius===true))throw Error('Permita o acesso ao Gmail/Outlook na extensão.');
          const enviar=contas.map(c=>({email:c.email,username:c.username,pulaLogin:true,...(m.config.sirius?{hydra:true}:{}),...(c.proxy?{proxy:c.proxy}:{}),...(c.dispositivo?{dispositivo:c.dispositivo}:{})}));
          // Handshake antes da fila: auxiliar antigo não abre o lote sem cloaker/proxy.
          await conferirPonte(pair.token);
          const r=await pedir('/iniciar',{ownerKey,limite:Number(m.limite),contas:enviar,config:m.config,senha:m.senha,confirmarLista:true},pair.token,{exigirPonte:true});
          caixas.clear();await chrome.storage.session.set({[KEY]:{...pair,sirius:m.config.sirius===true,filaAtiva:true,usados:{},contexto:key,ownerKey,filaId:r.fila.id,contas:enviar.map(c=>({email:c.email,username:c.username,pulaLogin:true}))}});return r;
        }
        if(pair.contexto&&pair.contexto!==key)throw Error('O auxiliar está ligado a outro contexto do painel.');
        if(m.tipo==='ESTUDIO_MAT_LOCAL_CONTROL'){const r=await pedir('/controle',{ownerKey,filaId:m.filaId,acao:m.acao},pair.token);await chrome.storage.session.set({[KEY]:{...pair,filaAtiva:!terminou(r.fila?.status)}});return r;}
        return consultarEstado(pair,ownerKey,key,m.respostasApi||[]);
      }finally{ocupado=false;iniciando=false;}
    })().then(responder,e=>responder({ok:false,nota:e.message}));return true;
  });
})();

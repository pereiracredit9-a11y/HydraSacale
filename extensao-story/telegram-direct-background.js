/* Coordena o envio próprio de mídias entre grupos, de forma contínua:
 *  - roda no serviço de fundo: fechar o popup NÃO para nada (só o botão Pausar envio para);
 *  - limite do Telegram (FLOOD_WAIT/SLOWMODE) = espera sozinho e tenta a mesma mídia de novo (nada foi publicado);
 *  - o progresso é guardado: se o navegador/serviço reiniciar, o envio retoma sozinho de onde parou;
 *  - checkpoint antes de publicar: um envio sem confirmação nunca é repetido às cegas (a pessoa confere e escolhe);
 *  - velocidade escolhível (segura / normal / rápida) e a aba do Telegram fica silenciada enquanto envia. */
(() => {
  const marker='estudio-telegram-envio-pendente-v1',SNAP='estudio-telegram-job-v1',PAGINA='4.143.0'; // PAGINA = versao de telegram-direct-page.js
  let job=null,tarefa=null,fila=Promise.resolve();
  const serial=fn=>{const p=fila.then(fn,fn);fila=p.catch(()=>{});return p;};
  const ativo=()=>!!tarefa;
  const esperar=ms=>new Promise(r=>setTimeout(r,ms));
  // Pausa entre uma mídia e outra (ms). Ela sobe sozinha depois de um limite do Telegram e desce aos poucos.
  const VEL={seguro:3000,normal:1500,rapido:500};
  const base=j=>globalThis.__ESTUDIO_ATRASO_MS??(VEL[j?.velocidade]??VEL.normal);
  const margem=()=>globalThis.__ESTUDIO_FLOOD_MARGEM_S??2;
  const erro=(msg,extra)=>Object.assign(new Error(msg),extra);
  // Falhas definitivas de UMA mídia (nada foi publicado): pula e segue com as outras.
  const PULAR=/restri[cç][aã]o de c[oó]pia|n[aã]o est[aá] mais dispon[ií]vel|tipo da m[ií]dia mudou|mais de 10 m[ií]dias|montar o [aá]lbum/i;
  function validar(d){
    if(!/^-?\d{1,16}$/.test(d.origem||'')||Number(d.origem)===0||!Number.isSafeInteger(Number(d.origem)))throw Error('Escolha a origem.');
    if(!['video','imagem','ambos'].includes(d.filtro))throw Error('Filtro inválido.');
    const q=String(d.quantidade??'').trim();if(q&&(!/^\d+$/.test(q)||!Number.isSafeInteger(Number(q))||Number(q)<1))throw Error('Use uma quantidade inteira positiva ou deixe em branco.');
    return{origem:d.origem,filtro:d.filtro,quantidade:q};
  }
  const chamar=(tabId,acao,d)=>chrome.scripting.executeScript({target:{tabId},world:'MAIN',func:(acao,dados,versao)=>globalThis.EstudioTelegramDireto?.versao===versao?globalThis.EstudioTelegramDireto.executar(acao,dados):{ok:false,semScript:true},args:[acao,d,PAGINA]});
  async function main(tabId,acao,d={}){
    let tab;try{tab=await chrome.tabs.get(tabId);}catch{throw erro('A aba do Telegram foi fechada. Abra o Telegram Web K, conecte a aba e clique em Continuar.',{aba:true});}
    const u=new URL(tab.url);
    if(u.origin!=='https://web.telegram.org'||!u.pathname.startsWith('/k/'))throw erro('Abra o Telegram Web K nesta aba.',{aba:true});
    let results;
    try{
      results=await chamar(tabId,acao,d);
      if(results[0]?.result?.semScript){ // página nova/recarregada ou script antigo: injeta uma vez e repete
        await chrome.scripting.executeScript({target:{tabId},world:'MAIN',files:['telegram-legenda.js','telegram-direct-page.js']});
        results=await chamar(tabId,acao,d);
      }
    }catch(e){throw erro(e.message||'A aba do Telegram não respondeu.',{transitorio:true});}
    const r=results[0]?.result;
    if(!r?.ok)throw erro(r?.erro||'O Telegram não respondeu. Aguarde carregar e tente novamente.',{espera:Number(r?.espera)||0,rejeitado:!!r?.rejeitado,carregando:!!r?.carregando,pre:!!r?.pre,transitorio:!r?.erro});
    return r;
  }
  const estado=()=>job?{fase:job.fase,texto:job.texto,ativo:ativo(),total:job.total||0,carregadas:job.itens.length,escolhidas:job.escolhidas||0,enviadas:job.enviados.length,params:job.params||null,ultimaLegenda:job.ultimaLegenda,origem:job.origem,filtro:job.filtro,contexto:job.contexto,retomaEm:job.retomaEm||0,pulados:(job.pulados||[]).length,incerto:!!job.incerto,velocidade:job.velocidade||'normal'}:{fase:'novo',texto:'Escolha a origem e carregue as mídias.',ativo:false,total:0,carregadas:0,escolhidas:0,enviadas:0,params:null,velocidade:'normal'};

  // ---------- progresso guardado (sobrevive a reinício do serviço de fundo) ----------
  async function snapshot(){
    try{
      if(!job){await chrome.storage.local.remove(SNAP);return;}
      const{tab,contexto,origem,filtro,itens,enviados,params,pedido,plano,escolhidas,fase,texto,ultimaLegenda,incerto,total,atraso,pulados,velocidade,mutadoPorNos}=job;
      await chrome.storage.local.set({[SNAP]:{v:1,tab,contexto,origem,filtro,itens,enviados,params,pedido,plano,escolhidas,fase,texto,ultimaLegenda,incerto,total,atraso,pulados,velocidade,mutadoPorNos}});
    }catch{/* sem armazenamento: segue em memória */}
  }
  async function recuperar(){
    if(job||ativo())return;
    const bag=await chrome.storage.local.get([marker,SNAP]),v=bag[marker],s=bag[SNAP];
    if(s?.v===1){
      job={...s,itens:s.itens||[],enviados:s.enviados||[],pulados:s.pulados||[],parar:false};
      if(v){ // havia um envio no ar quando o serviço caiu: só a pessoa sabe se chegou
        job.fase='incerto';job.incerto=job.plano?.find(u=>u.id===v.mid)||{id:v.mid,ids:v.ids||[v.mid],...(v.grupo?{grupo:v.grupo}:{})};
        job.texto='O envio foi interrompido sem confirmação. Confira no destino se a última mídia chegou e escolha como continuar.';
      }else if(['enviando','aguardando'].includes(s.fase)&&job.params&&job.plano?.length){
        job.fase='enviando';job.texto='Retomando o envio automaticamente de onde parou…';iniciarTarefa(()=>enviar(job),true);
      }else if(s.fase==='buscando'){job.fase=job.itens.length?'lista-parcial':'parado';job.texto='A busca foi interrompida. Carregue as mídias de novo ou use as que já vieram.';}
    }else if(v)job={...v,itens:[],enviados:[],fase:'incerto',texto:'Um envio foi interrompido sem confirmação. Confira o destino antes de liberar uma nova transferência.'};
  }
  // A aba do Telegram fica silenciada enquanto o envio roda (cada mensagem enviada tocava um som do Telegram Web).
  async function silenciar(j,sim){
    try{
      const t=await chrome.tabs.get(j.tab);
      if(sim){if(!t.mutedInfo?.muted){await chrome.tabs.update(j.tab,{muted:true});j.mutadoPorNos=true;}}
      else if(j.mutadoPorNos){await chrome.tabs.update(j.tab,{muted:false});j.mutadoPorNos=false;}
    }catch{/* sem aba ou sem permissão: segue sem silenciar */}
  }
  function iniciarTarefa(fn,mudo=false){
    const j=job,ka=typeof setInterval==='function'?setInterval(()=>{try{chrome.storage.local.get(SNAP);}catch{/* mantém o serviço de fundo acordado */}},20000):0;
    tarefa=Promise.resolve().then(async()=>{if(mudo&&j)await silenciar(j,true);return fn();}).catch(e=>{if(job){job.fase='erro';job.texto=e.message;}}).finally(async()=>{if(ka)clearInterval(ka);if(mudo&&j)await silenciar(j,false);tarefa=null;snapshot();});
  }

  // ---------- esperas e novas tentativas ----------
  const hora=ms=>new Date(ms).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  const tempo=s=>s>=3600?`${Math.floor(s/3600)}h ${Math.floor(s%3600/60)}min`:s>=60?`${Math.floor(s/60)}min ${s%60}s`:`${s}s`;
  async function aguardar(j,seg,motivo){
    const fim=Date.now()+seg*1000;j.retomaEm=fim;j.fase='aguardando';snapshot();
    while(Date.now()<fim&&!j.parar){j.texto=`${motivo}. Retomo sozinho em ${tempo(Math.ceil((fim-Date.now())/1000))} (às ${hora(fim)}). Pode fechar esta janela.`;await esperar(Math.min(1000,Math.max(0,fim-Date.now())));}
    j.retomaEm=0;if(!j.parar){j.fase='enviando';}
  }
  // Limite de envios do Telegram (espera): nada foi publicado, então é seguro esperar e repetir. Falhas de carregamento da página também.
  async function comRetentativa(j,fn,antes=false){
    for(let t=0;;t++){
      try{return await fn();}
      catch(e){
        if(j.parar)throw e;
        if(e.espera){j.atraso=Math.min(12000,Math.max(base(j),j.atraso||0)*1.5||base(j));await aguardar(j,e.espera+margem(),`O Telegram pediu uma pausa de ${e.espera}s (limite de envios)`);if(j.parar)throw e;continue;}
        if(e.carregando&&t<60){await aguardar(j,5,'Aguardando o Telegram Web terminar de carregar');if(j.parar)throw e;continue;}
        if(antes&&e.transitorio&&t<30){await aguardar(j,5,'A aba do Telegram não respondeu, tentando de novo');if(j.parar)throw e;continue;}
        throw e;
      }
    }
  }
  function pausar(j,texto){j.fase='parado';j.texto=texto;j.retomaEm=0;snapshot();}

  async function carregar(j){
    let offset=0;const ids=new Set();
    while(!j.parar){
      const r=await comRetentativa(j,()=>main(j.tab,'pagina',{contexto:j.contexto,origem:j.origem,filtro:j.filtro,offset}),true);
      j.total=r.total;
      for(const v of r.itens)if(!ids.has(v.id)){ids.add(v.id);j.itens.push(v);}
      j.texto=`${j.itens.length} mídia(s) carregada(s) de ${j.total}.`;
      if(!r.offset||r.offset===offset||!r.itens.length||j.itens.length>=j.total)break;
      offset=r.offset;await esperar(250);
    }
    j.itens.sort((a,b)=>Number(a.id)-Number(b.id));j.fase=j.parar?'lista-parcial':'pronto';j.texto=j.parar?`Busca pausada: ${j.itens.length} mídia(s) disponíveis.`:`${j.itens.length} mídia(s) carregada(s). Escolha o destino e inicie o envio.`;snapshot();
  }
  // Unidades de envio: uma mídia solta, ou um álbum inteiro (mídias com o mesmo grupo vão juntas). A quantidade nunca corta um álbum no meio.
  function unidades(itens){
    const mapa=new Map(),lista=[];
    for(const it of itens){
      if(it.grupo){let u=mapa.get(it.grupo);if(!u){u={id:it.id,grupo:it.grupo,ids:[]};mapa.set(it.grupo,u);lista.push(u);}u.ids.push(it.id);}
      else lista.push({id:it.id,ids:[it.id]});
    }
    return lista;
  }
  function planejar(itens,quantidade){
    const q=quantidade?Number(quantidade):0,plano=[];let n=0;
    for(const u of unidades(itens)){if(q&&n>=q)break;plano.push(u);n+=u.ids.length;}
    return{plano,escolhidas:n};
  }
  globalThis.EstudioTelegramDiretoPlano=Object.freeze({unidades,planejar,VEL,PAGINA});
  const aleatorio=()=>{const b=crypto.getRandomValues(new Uint32Array(2));return BigInt.asIntN(64,(BigInt(b[0])<<32n)|BigInt(b[1])).toString();};

  async function enviar(j){
    const p=j.params,feitos=new Set(j.enviados);let seguidos=0;j.pulados=j.pulados||[];
    const textoPausa='Envio pausado. Clique em Continuar envio quando quiser: ele segue de onde parou.';
    for(const item of j.plano){
      if(item.ids.every(x=>feitos.has(x)||j.pulados.includes(x)))continue;
      if(j.parar){pausar(j,'Envio pausado por você. Clique em Continuar envio quando quiser: ele segue de onde parou.');return;}
      const dados={...p,contexto:j.contexto,mid:item.id};
      // Uma única ida à página por mídia: ela confere permissões e publica (se algo falhar ANTES de publicar, vem marcado como "pre").
      await chrome.storage.local.set({[marker]:{pedido:j.pedido,origem:p.origem,destino:p.destino,mid:item.id,ids:item.ids,...(item.grupo?{grupo:item.grupo}:{}),tab:j.tab,contexto:j.contexto}});
      j.fase='enviando';j.texto=item.grupo?`Enviando álbum de ${item.ids.length} mídia(s) (${j.enviados.length+1}/${j.escolhidas})…`:`Enviando mídia ${j.enviados.length+1}/${j.escolhidas} como uma mensagem nova…`;
      try{
        const r=item.grupo
          ?await comRetentativa(j,()=>main(j.tab,'enviarGrupo',{...dados,randomIds:Array.from({length:10},aleatorio)}),true)
          :await comRetentativa(j,()=>main(j.tab,'enviar',{...dados,randomId:aleatorio()}),true);
        if(item.grupo?(!r.ids?.length||r.destino!==p.destino):(!r.id||r.destino!==p.destino))throw Error('Resposta de envio divergente.');
        j.ultimaLegenda=String(r.legenda??'');
        for(const x of item.ids)if(!feitos.has(x)){feitos.add(x);j.enviados.push(x);}
        await chrome.storage.local.remove(marker);snapshot();
      }catch(e){
        // Falhou ANTES de publicar (conferência, limite, sem permissão, aba fechada): nada foi enviado, então não é "incerto".
        if(e.pre||e.espera||e.carregando||e.rejeitado||e.aba){
          await chrome.storage.local.remove(marker);
          if(j.parar||e.espera||e.carregando){pausar(j,textoPausa);return;}
          if(e.pre&&PULAR.test(e.message)){for(const x of item.ids)if(!j.pulados.includes(x))j.pulados.push(x);j.ultimoPulo=e.message;snapshot();continue;} // só esta mídia: segue com as outras
          pausar(j,e.message+' O envio ficou pausado; resolva e clique em Continuar envio.');return;
        }
        j.fase='incerto';j.incerto=item;j.texto=e.message+' Confira o destino: você escolhe se a mídia chegou ou se tenta de novo.';snapshot();return;
      }
      if(++seguidos>=15&&j.atraso>base(j)){j.atraso=Math.max(base(j),j.atraso*0.8);seguidos=0;}
      await esperar(Math.max(base(j),j.atraso||0)+Math.random()*base(j)*0.4);
    }
    j.fase='concluido';j.texto=`Concluído: ${j.enviados.length} mídia(s) confirmada(s) no destino, como mensagens próprias.${j.pulados.length?` ${j.pulados.length} foram puladas (${j.ultimoPulo||'indisponíveis ou protegidas'}).`:''}`;snapshot();
  }

  async function tratar(m,sender){
    if(sender.id!==chrome.runtime.id||!sender.url?.startsWith(chrome.runtime.getURL('')))throw Error('Origem não autorizada.');
    await recuperar();
    if(m.acao==='estado')return{estado:estado()};
    if(m.acao==='parar'){if(job)job.parar=true;return{estado:estado()};}
    if(m.acao==='velocidade'){ // vale na hora, mesmo com o envio rodando
      if(!VEL[m.velocidade])throw Error('Velocidade inválida.');
      if(job){job.velocidade=m.velocidade;job.atraso=0;snapshot();}
      return{estado:estado()};
    }
    if(m.acao==='legendas'){
      if(!Number.isInteger(m.tabId))throw Error('Conecte a aba do Telegram.');
      if(!job?.itens?.length)throw Error('Carregue as mídias da origem antes de ver legendas de exemplo.');
      const r=await main(m.tabId,'legendas',{contexto:job.contexto,origem:job.origem,mids:job.itens.slice(0,60).map(i=>i.id)});
      return{itens:r.itens};
    }
    if(ativo())throw Error('Aguarde a operação atual ou use Parar.');
    if(m.acao==='novo'){
      if(job?.fase==='incerto'&&m.conferido!==true)throw Error('Confira o grupo de destino antes de liberar o envio incerto.');
      await chrome.storage.local.remove(marker);job=null;await snapshot();return{estado:estado()};
    }
    // Depois de conferir o destino, segue do mesmo lote (sem refazer a lista nem perder o que já foi enviado).
    if(m.acao==='continuar'){
      if(!job||job.fase!=='incerto')throw Error('Não há envio incerto para continuar.');
      if(m.conferido!==true)throw Error('Marque que você conferiu o grupo de destino.');
      if(!job.params||!job.plano?.length||!job.itens?.length)throw Error('Não consigo continuar este lote. Use Recomeçar tudo.');
      if(m.chegou===true&&job.incerto)for(const x of job.incerto.ids)if(!job.enviados.includes(x))job.enviados.push(x);
      job.incerto=null;await chrome.storage.local.remove(marker);
      if(Number.isInteger(m.tabId))job.tab=m.tabId;
      job.parar=false;job.fase='enviando';job.texto='Retomando o envio…';await snapshot();
      iniciarTarefa(()=>enviar(job),true);return{estado:estado()};
    }
    if(job?.fase==='incerto')throw Error('Confira o destino e escolha como continuar (ou recomece tudo).');
    if(!Number.isInteger(m.tabId))throw Error('Conecte a aba do Telegram.');
    if(m.acao==='conectar'||m.acao==='aberto')return main(m.tabId,m.acao);
    if(m.acao==='carregar'){
      const p=validar(m);const r=await main(m.tabId,'conectar');
      job={tab:m.tabId,contexto:r.contexto,origem:p.origem,filtro:p.filtro,itens:[],enviados:[],pulados:[],fase:'buscando',texto:'Carregando as mídias da origem…',parar:false,velocidade:VEL[m.velocidade]?m.velocidade:'normal'};
      iniciarTarefa(()=>carregar(job));return{estado:estado()};
    }
    if(m.acao==='iniciar'){
      const modo=m.legendaModo==='original'?'original':'fixa',opcoes={};
      if(modo==='original'){for(const k of ['mencoes','links','telefones','emails','valores','soTitulo'])opcoes[k]=m.limpar?.[k]===true;const u=String(m.limpar?.minhaMencao||'').trim().replace(/^@/,'');opcoes.minhaMencao=opcoes.mencoes&&/^[A-Za-z0-9_]{3,32}$/.test(u)?'@'+u:'';}
      const p={...validar(m),destino:String(m.destino||''),legenda:String(m.legenda||''),legendaModo:modo,limpar:opcoes};
      if(!/^-\d{1,16}$/.test(p.destino)||p.destino===p.origem||!Number.isSafeInteger(Number(p.destino)))throw Error('Escolha um destino diferente da origem.');
      if(p.legenda.length>1024)throw Error('A legenda pode ter até 1024 caracteres.');
      if(!job||job.origem!==p.origem||job.filtro!==p.filtro||!job.itens.length)throw Error('Carregue as mídias desta origem e filtro primeiro.');
      if(!['pronto','lista-parcial','parado','erro'].includes(job.fase))throw Error('Use Nova transferência antes de enviar outro lote.');
      if(job.params&&JSON.stringify(job.params)!==JSON.stringify(p))throw Error('Para continuar, mantenha origem, destino, quantidade e legenda.');
      if(VEL[m.velocidade])job.velocidade=m.velocidade;
      job.tab=m.tabId;job.params=p;job.pedido=String(m.pedido||crypto.randomUUID());const pl=planejar(job.itens,p.quantidade);job.plano=pl.plano;job.escolhidas=pl.escolhidas;job.parar=false;job.fase='enviando';job.texto='Preparando o envio próprio das mídias…';
      snapshot();iniciarTarefa(()=>enviar(job),true);return{estado:estado()};
    }
    throw Error('Comando desconhecido.');
  }
  chrome.runtime.onMessage.addListener((m,sender,reply)=>{
    if(m?.tipo!=='ESTUDIO_TELEGRAM_DIRETO')return;
    serial(()=>tratar(m,sender)).then(r=>reply({ok:true,...r}),e=>reply({ok:false,erro:e.message}));return true;
  });
  // Ao acordar (navegador reaberto ou serviço reiniciado), retoma sozinho o que estava em andamento.
  serial(()=>recuperar()).catch(()=>{});
})();

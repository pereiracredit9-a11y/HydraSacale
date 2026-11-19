/* Coordena envio próprio. Checkpoint antes de publicar e nenhuma repetição incerta. */
(() => {
  const marker='estudio-telegram-envio-pendente-v1';
  let job=null,tarefa=null,fila=Promise.resolve(),contato=Date.now();
  const serial=fn=>{const p=fila.then(fn,fn);fila=p.catch(()=>{});return p;};
  const ativo=()=>!!tarefa;
  const esperar=ms=>new Promise(r=>setTimeout(r,ms));
  function validar(d){
    if(!/^-\d{1,16}$/.test(d.origem||'')||!Number.isSafeInteger(Number(d.origem)))throw Error('Escolha a origem.');
    if(!['video','imagem','ambos'].includes(d.filtro))throw Error('Filtro inválido.');
    const q=String(d.quantidade??'').trim();if(q&&(!/^\d+$/.test(q)||!Number.isSafeInteger(Number(q))||Number(q)<1))throw Error('Use uma quantidade inteira positiva ou deixe em branco.');
    return{origem:d.origem,filtro:d.filtro,quantidade:q};
  }
  async function main(tabId,acao,d={}){
    const tab=await chrome.tabs.get(tabId),u=new URL(tab.url);
    if(u.origin!=='https://web.telegram.org'||!u.pathname.startsWith('/k/'))throw Error('Abra o Telegram Web K nesta aba.');
    await chrome.scripting.executeScript({target:{tabId},world:'MAIN',files:['telegram-legenda.js','telegram-direct-page.js']});
    const results=await chrome.scripting.executeScript({target:{tabId},world:'MAIN',func:(acao,dados)=>globalThis.EstudioTelegramDireto.executar(acao,dados),args:[acao,d]});
    const r=results[0]?.result;if(!r?.ok)throw Error(r?.erro||'O Telegram não respondeu. Aguarde carregar e tente novamente.');return r;
  }
  const estado=()=>job?{fase:job.fase,texto:job.texto,ativo:ativo(),total:job.total||0,carregadas:job.itens.length,escolhidas:job.escolhidas||0,enviadas:job.enviados.length,params:job.params||null,ultimaLegenda:job.ultimaLegenda,origem:job.origem,filtro:job.filtro,contexto:job.contexto}:{fase:'novo',texto:'Escolha a origem e carregue as mídias.',ativo:false,total:0,carregadas:0,escolhidas:0,enviadas:0,params:null};
  async function recuperar(){
    const v=(await chrome.storage.local.get(marker))[marker];
    if(v&&!ativo()&&job?.fase!=='incerto')job={...v,itens:[],enviados:[],fase:'incerto',texto:'Um envio foi interrompido sem confirmação. Confira o destino antes de liberar uma nova transferência.'};
  }
  function iniciarTarefa(fn){tarefa=Promise.resolve().then(fn).catch(e=>{job.fase='erro';job.texto=e.message;}).finally(()=>{tarefa=null;if(job?.reset&&job.fase!=='incerto')job=null;});}
  async function carregar(j){
    let offset=0;const ids=new Set();
    while(!j.parar){
      if(Date.now()-contato>20000){j.parar=true;break;}
      const r=await main(j.tab,'pagina',{contexto:j.contexto,origem:j.origem,filtro:j.filtro,offset});
      j.total=r.total;
      for(const v of r.itens)if(!ids.has(v.id)){ids.add(v.id);j.itens.push(v);}
      j.texto=`${j.itens.length} mídia(s) carregada(s) de ${j.total}.`;
      if(!r.offset||r.offset===offset||!r.itens.length||j.itens.length>=j.total)break;
      offset=r.offset;await esperar(250);
    }
    j.itens.sort((a,b)=>Number(a.id)-Number(b.id));j.fase=j.parar?'lista-parcial':'pronto';j.texto=j.parar?`Busca pausada: ${j.itens.length} mídia(s) disponíveis.`:`${j.itens.length} mídia(s) carregada(s). Escolha o destino e inicie o envio.`;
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
  globalThis.EstudioTelegramDiretoPlano=Object.freeze({unidades,planejar});
  const aleatorio=()=>{const b=crypto.getRandomValues(new Uint32Array(2));return BigInt.asIntN(64,(BigInt(b[0])<<32n)|BigInt(b[1])).toString();};
  async function enviar(j){
    const p=j.params,feitos=new Set(j.enviados);
    for(const item of j.plano){
      if(item.ids.every(x=>feitos.has(x)))continue;
      if(j.parar||Date.now()-contato>20000){j.fase='parado';j.texto='Envio parado. Você pode continuar as mídias restantes nesta sessão.';return;}
      const dados={...p,contexto:j.contexto,mid:item.id};
      await main(j.tab,'validar',dados);
      if(j.parar){j.fase='parado';j.texto='Parado antes da próxima publicação.';return;}
      const randomId=aleatorio();
      const checkpoint={pedido:j.pedido,origem:p.origem,destino:p.destino,mid:item.id,tab:j.tab,contexto:j.contexto};
      await chrome.storage.local.set({[marker]:checkpoint});
      j.fase='enviando';j.texto=item.grupo?`Enviando álbum de ${item.ids.length} mídia(s) (${j.enviados.length+1}/${j.escolhidas})…`:`Enviando mídia ${j.enviados.length+1}/${j.escolhidas} como uma mensagem nova…`;
      try{
        if(item.grupo){
          const r=await main(j.tab,'enviarGrupo',{...dados,randomIds:Array.from({length:10},aleatorio)});
          if(!r.ids?.length||r.destino!==p.destino)throw Error('Resposta de envio divergente.');
          j.ultimaLegenda=String(r.legenda??'');
        }else{
          const r=await main(j.tab,'enviar',{...dados,randomId});
          if(!r.id||r.destino!==p.destino)throw Error('Resposta de envio divergente.');
          j.ultimaLegenda=String(r.legenda??'');
        }
        for(const x of item.ids)if(!feitos.has(x)){feitos.add(x);j.enviados.push(x);}
        await chrome.storage.local.remove(marker);
      }catch(e){j.fase='incerto';j.texto=e.message+' Confira o destino. Este arquivo não será reenviado automaticamente.';return;}
      await esperar(1200);
    }
    j.fase='concluido';j.texto=`Concluído: ${j.enviados.length} mídia(s) confirmada(s) no destino, como mensagens próprias.`;
  }
  async function tratar(m,sender){
    if(sender.id!==chrome.runtime.id||!sender.url?.startsWith(chrome.runtime.getURL('')))throw Error('Origem não autorizada.');
    contato=Date.now();await recuperar();
    if(m.acao==='estado')return{estado:estado()};
    if(m.acao==='parar'){if(job)job.parar=true;return{estado:estado()};}
    if(m.acao==='legendas'){
      if(!Number.isInteger(m.tabId))throw Error('Conecte a aba do Telegram.');
      if(!job?.itens?.length)throw Error('Carregue as mídias da origem antes de ver legendas de exemplo.');
      const r=await main(m.tabId,'legendas',{contexto:job.contexto,origem:job.origem,mids:job.itens.slice(0,60).map(i=>i.id)});
      return{itens:r.itens};
    }
    if(ativo())throw Error('Aguarde a operação atual ou use Parar.');
    if(m.acao==='novo'){
      if(job?.fase==='incerto'&&m.conferido!==true)throw Error('Confira o grupo de destino antes de liberar o envio incerto.');
      await chrome.storage.local.remove(marker);job=null;return{estado:estado()};
    }
    if(job?.fase==='incerto')throw Error('Confira o destino e libere o envio pendente antes de continuar.');
    if(!Number.isInteger(m.tabId))throw Error('Conecte a aba do Telegram.');
    if(m.acao==='conectar'||m.acao==='aberto')return main(m.tabId,m.acao);
    if(m.acao==='carregar'){
      const p=validar(m);const r=await main(m.tabId,'conectar');
      job={tab:m.tabId,contexto:r.contexto,origem:p.origem,filtro:p.filtro,itens:[],enviados:[],fase:'buscando',texto:'Carregando as mídias da origem…',parar:false};
      iniciarTarefa(()=>carregar(job));return{estado:estado()};
    }
    if(m.acao==='iniciar'){
      const modo=m.legendaModo==='original'?'original':'fixa',opcoes={};
      if(modo==='original'){for(const k of ['mencoes','links','telefones','emails','valores','soTitulo'])opcoes[k]=m.limpar?.[k]===true;const u=String(m.limpar?.minhaMencao||'').trim().replace(/^@/,'');opcoes.minhaMencao=opcoes.mencoes&&/^[A-Za-z0-9_]{3,32}$/.test(u)?'@'+u:'';}
      const p={...validar(m),destino:String(m.destino||''),legenda:String(m.legenda||''),legendaModo:modo,limpar:opcoes};
      if(!/^-\d{1,16}$/.test(p.destino)||p.destino===p.origem||!Number.isSafeInteger(Number(p.destino)))throw Error('Escolha um destino diferente da origem.');
      if(p.legenda.length>1024)throw Error('A legenda pode ter até 1024 caracteres.');
      if(!job||job.tab!==m.tabId||job.origem!==p.origem||job.filtro!==p.filtro||!job.itens.length)throw Error('Carregue as mídias desta origem e filtro primeiro.');
      if(!['pronto','lista-parcial','parado'].includes(job.fase))throw Error('Use Nova transferência antes de enviar outro lote.');
      if(job.params&&JSON.stringify(job.params)!==JSON.stringify(p))throw Error('Para continuar, mantenha origem, destino, quantidade e legenda.');
      job.params=p;job.pedido=String(m.pedido||crypto.randomUUID());const pl=planejar(job.itens,p.quantidade);job.plano=pl.plano;job.escolhidas=pl.escolhidas;job.parar=false;job.fase='enviando';job.texto='Preparando o envio próprio das mídias…';
      iniciarTarefa(()=>enviar(job));return{estado:estado()};
    }
    throw Error('Comando desconhecido.');
  }
  chrome.runtime.onMessage.addListener((m,sender,reply)=>{
    if(m?.tipo!=='ESTUDIO_TELEGRAM_DIRETO')return;
    serial(()=>tratar(m,sender)).then(r=>reply({ok:true,...r}),e=>reply({ok:false,erro:e.message}));return true;
  });
  chrome.tabs.onUpdated.addListener((id,change)=>{if(change.status==='loading'&&job?.tab===id){job.parar=true;job.reset=true;if(!ativo()&&job.fase!=='incerto')job=null;}});
})();

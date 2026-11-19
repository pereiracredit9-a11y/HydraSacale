/* Envio próprio pela sessão do Telegram Web K. Sem importador ou outro login. */
(() => {
    const view=document.createElement('div');view.id='modoMidias';view.className='corpo mm';view.hidden=true;
  view.innerHTML=`<button type="button" class="trk-voltar" id="mm-voltar">← Tracker</button><div class="mm-topo"><span class="eyebrow">TELEGRAM IMPORT</span><h2>Transferir mídias</h2><button type="button" id="mm-conectar">Conectar aba</button></div><p class="mm-nota">Abra o grupo, canal ou bot de origem no Telegram e selecione abaixo. Os originais são mantidos; o destino recebe mensagens novas.</p>
  <button type="button" id="mm-aberto">Selecionar origem aberta no Telegram</button>
  <div class="mm-grupos">${['origem','destino'].map(c=>`<div class="mm-campo"><span>${c==='origem'?'Origem':'Meu grupo de destino'}</span><details class="mm-menu" id="mm-${c}-menu"><summary><span id="mm-${c}">Escolher grupo</span><i>⌄</i></summary><div class="mm-opcoes"><input data-busca="${c}" placeholder="Buscar grupo…" aria-label="Buscar grupo de ${c}"><div id="mm-${c}-lista"></div></div></details></div>`).join('')}</div>
  <div class="mm-grupos-nota"><span id="mm-grupos-total">Conecte o Telegram para identificar os grupos.</span><button type="button" id="mm-grupos">Atualizar lista</button></div>
  <fieldset class="mm-filtros"><legend>O que enviar</legend><div role="group" aria-label="Tipos de mídia"><button type="button" data-filtro="video" aria-pressed="true">Vídeos</button><button type="button" data-filtro="imagem" aria-pressed="false">Imagens</button><button type="button" data-filtro="ambos" aria-pressed="false">Tudo</button></div></fieldset>
  <label class="mm-quantidade">Quantidade<input id="mm-quantidade" type="number" min="1" step="1" inputmode="numeric" placeholder="Todas as carregadas"><small>Sem teto total definido pelo Estúdio. Álbuns (fotos e vídeos juntos) vão inteiros, como álbum; por isso a quantidade pode passar um pouco para não cortar um álbum no meio.</small></label>
  <fieldset class="mm-filtros"><legend>Legenda das mídias</legend><div role="group" aria-label="Como tratar a legenda"><button type="button" data-lmodo="fixa" aria-pressed="true">Texto fixo</button><button type="button" data-lmodo="original" aria-pressed="false">Copiar a original</button></div></fieldset>
  <div id="mm-limpeza" class="mm-limpeza" hidden><p class="mm-nota"><b>Cada mídia vai com a legenda que tinha na origem.</b> Marque abaixo o que você quer <b>REMOVER</b> da legenda. O que ficar <b>desmarcado continua na legenda</b> (ex.: “valores” desmarcado = o valor vai junto):</p>
    <div class="mm-chks">${[["mencoes","Remover menções (@usuario)"],["links","Remover links e sites"],["telefones","Remover telefones e WhatsApp"],["emails","Remover e-mails"],["valores","Remover valores (R$, reais, Pix)"],["soTitulo","Ficar só com o título (apagar o resto)"]].map(([k,t])=>`<label class="mm-chk"><input type="checkbox" data-limpar="${k}"><span>${t}</span></label>`).join("")}</div>
    <label class="mm-quantidade" id="mm-minha-box" hidden>Trocar as menções pela sua (opcional)<input id="mm-minha" maxlength="33" placeholder="@seuusuario" autocomplete="off" spellcheck="false"><small>Preenchido, cada menção da legenda original vira a sua. Em branco, as menções são removidas.</small></label>
    <p class="mm-nota" id="mm-resumo-limpeza" role="status"></p>
    <details class="tracker-tools" open><summary>Prévia: como a legenda vai ficar</summary><button type="button" id="mm-amostra">Usar a legenda de uma mídia real da origem</button><small id="mm-amostra-info">Carregue as mídias e clique aqui para ver o resultado com uma legenda de verdade. Clique de novo para ver outra.</small><textarea id="mm-teste" rows="4" placeholder="Ou cole aqui uma legenda para testar"></textarea><pre id="mm-teste-res" class="mm-teste-res"></pre></details></div>
  <label class="mm-quantidade"><span id="mm-legenda-rot">Legenda opcional</span><textarea id="mm-legenda" rows="2" maxlength="1024" placeholder="Em branco, envia sem legenda"></textarea><small id="mm-legenda-dica">Se preenchida, vai automaticamente em cada mídia.</small></label>
  <fieldset class="mm-filtros"><legend>Velocidade do envio</legend><div role="group" aria-label="Velocidade do envio"><button type="button" data-vel="seguro" aria-pressed="false">Segura</button><button type="button" data-vel="normal" aria-pressed="true">Normal</button><button type="button" data-vel="rapido" aria-pressed="false">Rápida</button></div><small class="mm-nota">Segura ≈ 3 s entre mídias · Normal ≈ 1,5 s · Rápida ≈ 0,5 s. O limite real é do Telegram: se ele pedir pausa, a extensão espera sozinha e desacelera um pouco. Pode trocar com o envio rodando.</small></fieldset>
  <div class="mm-stats"><div><small>CARREGADAS</small><b id="mm-carregadas">0</b></div><div><small>ESCOLHIDAS</small><b id="mm-escolhidas">0</b></div><div><small>ENVIADAS</small><b id="mm-enviadas">0</b></div></div><progress id="mm-progresso" max="1" value="0"></progress>
  <div class="actions"><button type="button" data-acao="carregar">Carregar mídias</button><button type="button" data-acao="parar" hidden>Pausar envio</button><button type="button" data-acao="iniciar" class="primary">Iniciar envio</button></div>
  <p id="mm-ultima" class="mm-nota" role="status" hidden></p><p id="mm-status" role="status" aria-live="polite">Conecte a aba do Telegram para começar.</p>
  <div id="mm-incerto" class="mm-revisao" hidden><p>O envio parou sem confirmar uma mídia. Olhe o grupo de destino e diga se a última mídia chegou. O lote continua de onde parou, sem refazer a lista.</p><label><input id="mm-conferido" type="checkbox">Conferi o grupo de destino.</label><div class="actions"><button type="button" id="mm-cont-chegou" class="primary">Chegou: continuar do próximo</button><button type="button" id="mm-cont-nao">Não chegou: tentar de novo</button></div><button type="button" id="mm-liberar">Recomeçar tudo (nova transferência)</button></div>
  <details class="tracker-tools"><summary>Como funciona</summary><p>Usa a conta já conectada ao Telegram Web K, sem Python ou API ID. Cada arquivo vira uma mensagem nova no destino, sem indicação de encaminhamento. A mídia é reutilizada nos servidores do Telegram; não é um link para o grupo de origem. Álbuns são enviados juntos, como um álbum novo, com uma legenda só. A legenda pode ser um texto fixo (substitui a original, ou fica vazia se o campo estiver vazio) ou a original de cada mídia, limpa do que você marcar (menções, links, telefones, e-mails, valores, ou só o título). O contador só avança após conferir a resposta do Telegram, a mídia e o destino. Se o resultado ficar incerto, a operação para sem repetir. Conteúdo protegido e limitações do Telegram são respeitados. Mantenha esta janela e a aba do Telegram abertas.</p></details><div class="mm-rodape"><button type="button" id="mm-telegram">Abrir Telegram ↗</button><button type="button" data-acao="novo">Nova transferência</button></div>`;
  document.querySelector('body > footer').before(view);
  const $=id=>document.getElementById('mm-'+id);
  let aba=null,grupos=[],origem='',destino='',filtro='video',velocidade='normal',legendaModo='fixa',limpar={mencoes:true,links:true,telefones:true,emails:true,valores:true,soTitulo:false},ultimo=null,ocupado=false,consultando=false,contexto=null;
  const status=(t,e=false)=>{$('status').textContent=t;$('status').dataset.error=String(e);};
  let amostras=[],amostraIdx=-1;
  function testar(){
    const r=$('teste-res');if(!r)return;const t=$('teste').value,am=amostras[amostraIdx],ent=am&&am.texto===t?am.entidades:[];
    r.textContent=t.trim()?(globalThis.EstudioLegenda?.limpar(t,ent,limpar)||'(a legenda ficaria vazia)'):'';
    const nomes={mencoes:'menções',links:'links',telefones:'telefones',emails:'e-mails',valores:'valores',soTitulo:'tudo menos o título'},sai=Object.keys(nomes).filter(k=>limpar[k]),fica=Object.keys(nomes).filter(k=>k!=='soTitulo'&&!limpar[k]);
    const minha=/^@?[A-Za-z0-9_]{3,32}$/.test(String(limpar.minhaMencao||'').trim());
    const trava=(ultimo?.ativo||ultimo?.params)?' ⚠ Opções travadas neste lote (valem as de quando ele começou). Para mudar, clique em Nova transferência.':'';
    $('resumo-limpeza').textContent=(legendaModo==='original'?'':'Modo: texto fixo (a legenda original NÃO é copiada). ')+trava+' '+(sai.length?('Será REMOVIDO: '+sai.map(k=>k==='mencoes'&&minha?'menções (trocadas pela sua)':nomes[k]).join(', ')+'. '+(fica.length?'Será MANTIDO na legenda: '+fica.map(k=>nomes[k]).join(', ')+'.':'')):'Nada marcado para remover: a legenda original vai INTEIRA (com valores, menções, links e tudo).');
  }
  $('amostra').onclick=async()=>{
    try{
      if(!amostras.length){const r=await pedir('legendas');amostras=r.itens||[];if(!amostras.length)throw Error('Nenhuma das mídias carregadas tem legenda.');amostraIdx=-1;}
      amostraIdx=(amostraIdx+1)%amostras.length;$('teste').value=amostras[amostraIdx].texto;$('amostra-info').textContent='Legenda real '+(amostraIdx+1)+' de '+amostras.length+' (id '+amostras[amostraIdx].id+'). O resultado abaixo é exatamente o que será enviado.';testar();
    }catch(e){$('amostra-info').textContent=e.message;}
  };
  async function conectarAba(){
    const win=await EstudioPopupBrowserWindowId();const certa=t=>{try{const u=new URL(t.url);return t.windowId===win&&u.origin==='https://web.telegram.org'&&u.pathname.startsWith('/k/');}catch{return false;}};
    if(aba){try{const t=await chrome.tabs.get(aba);if(certa(t))return t;}catch{}aba=null;}
    const ativa=await EstudioPopupAba(),todas=await chrome.tabs.query({url:'https://web.telegram.org/k/*',windowId:win});
    const t=certa(ativa)?ativa:todas.length===1?todas[0]:null;if(!t)throw Error('Abra e ative o Telegram Web K neste Chrome.');aba=t.id;return t;
  }
  async function pedir(acao,extra={}){const t=await conectarAba();let r;try{r=await chrome.runtime.sendMessage({tipo:'ESTUDIO_TELEGRAM_DIRETO',acao,tabId:t.id,...extra});}catch{}if(!r?.ok)throw Error(r?.erro||'Atualize a extensão em chrome://extensions e recarregue o Telegram.');return r;}
  function listas(){for(const c of ['origem','destino']){const box=$(c+'-lista');box.replaceChildren();for(const g of grupos.filter(g=>c==='origem'||Number(g.id)<0)){const b=document.createElement('button');b.type='button';b.textContent=(g.tipo==='bot'?'Bot ? ':'')+g.nome;b.onclick=()=>{if(ultimo?.ativo||ultimo?.params)return;if(c==='origem')origem=g.id;else destino=g.id;$(c+'-menu').open=false;pintar();};box.append(b);}}$('grupos-total').textContent=`${grupos.length} grupos/canais/bots identificados nesta conta.`;}
  function pintar(e=ultimo){
    ultimo=e;
    if(e?.params){({origem,destino,filtro}=e.params);legendaModo=e.params.legendaModo||'fixa';limpar={...limpar,...(e.params.limpar||{})};$('quantidade').value=e.params.quantidade;$('legenda').value=e.params.legenda;}
    for(const c of ['origem','destino'])$(c).textContent=grupos.find(g=>g.id===(c==='origem'?origem:destino))?.nome||'Escolher grupo';
    const combina=e&&e.origem===origem&&e.filtro===filtro,n=combina?e.carregadas:0,escolhidas=e?.params?e.escolhidas:Math.min(n,Number($('quantidade').value)||n),travado=ocupado||e?.ativo||!!e?.params;
    for(const [c,v]of Object.entries({carregadas:n,escolhidas,enviadas:e?.enviadas||0}))$(c).textContent=Number(v).toLocaleString('pt-BR');
    $('progresso').max=Math.max(1,escolhidas);$('progresso').value=e?.enviadas||0;
    if(e?.velocidade&&(e.ativo||e.params))velocidade=e.velocidade;
    view.querySelectorAll('[data-vel]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.vel===velocidade)));
    for(const c of ['quantidade','legenda'])$(c).disabled=!!travado;
    view.querySelectorAll('[data-lmodo]').forEach(b=>{b.disabled=!!travado;b.setAttribute('aria-pressed',String(b.dataset.lmodo===legendaModo));});
    $('limpeza').hidden=legendaModo!=='original';view.querySelectorAll('[data-limpar]').forEach(c=>{c.checked=!!limpar[c.dataset.limpar];c.disabled=!!travado;});
    $('legenda-rot').textContent=legendaModo==='original'?'Texto extra no fim (opcional)':'Legenda opcional';
    $('legenda-dica').textContent=legendaModo==='original'?'Cada mídia leva a legenda original, limpa como marcado acima, e este texto no final.':'Se preenchida, vai automaticamente em cada mídia.';
    $('minha-box').hidden=!limpar.mencoes;if(document.activeElement!==$('minha'))$('minha').value=limpar.minhaMencao||'';$('minha').disabled=!!travado;$('minha').setAttribute('aria-invalid',String(!!limpar.minhaMencao&&!/^@?[A-Za-z0-9_]{3,32}$/.test(limpar.minhaMencao.trim())));
    testar();
    $('aberto').disabled=!!travado;
    view.querySelectorAll('[data-filtro]').forEach(b=>{b.disabled=!!travado;b.setAttribute('aria-pressed',String(b.dataset.filtro===filtro));});view.querySelectorAll('.mm-opcoes button').forEach(b=>b.disabled=!!travado);
    view.querySelectorAll('[data-acao]').forEach(b=>{const a=b.dataset.acao;b.disabled=ocupado||!!e?.ativo;if(a==='carregar')b.disabled||=!origem||!!e?.params;if(a==='iniciar')b.disabled||=!origem||!destino||origem===destino||!n||!['pronto','lista-parcial','parado','erro'].includes(e?.fase)||!$('quantidade').checkValidity();if(a==='parar'){b.hidden=!e?.ativo;b.disabled=ocupado||!e?.ativo;}if(a==='novo')b.disabled||=e?.fase==='incerto';});
    view.querySelector('[data-acao=iniciar]').textContent=e?.fase==='parado'?'Continuar envio':'Iniciar envio';
    $('incerto').hidden=e?.fase!=='incerto';$('liberar').disabled=!$('conferido').checked||ocupado;
    for(const id of ['cont-chegou','cont-nao'])$(id).disabled=!$('conferido').checked||ocupado||!e?.incerto;
    { const u=$('ultima'),leg=e?.ultimaLegenda; u.hidden=leg===undefined; if(leg!==undefined)u.textContent='Última legenda enviada: '+(leg?'“'+leg.replace(/\n+/g,' ⏎ ').slice(0,200)+(leg.length>200?'…':'')+'”':'(sem legenda)'); }
    if(e?.texto)status(e.texto,['erro','incerto'].includes(e.fase));
  }
  async function executar(acao,extra={}){
    if(ocupado)return;ocupado=true;
    try{
      if(acao==='novo'&&ultimo?.enviadas&&!window.confirm('Um novo lote começa no início e pode repetir mídias já enviadas. Limpar esta transferência?'))return;
      if(['carregar','iniciar'].includes(acao)&&!$('quantidade').reportValidity())return;
      const r=await pedir(acao,{origem,destino,filtro,quantidade:$('quantidade').value,legenda:$('legenda').value,legendaModo,limpar,velocidade,pedido:crypto.randomUUID(),conferido:$('conferido').checked,...extra});
      if(acao==='novo'){origem=destino='';filtro='video';$('quantidade').value=$('legenda').value='';$('conferido').checked=false;}
      ultimo=r.estado;if(acao==='carregar'||acao==='novo'){amostras=[];amostraIdx=-1;}
    }catch(e){status(e.message,true);return;}finally{ocupado=false;}
    pintar();
  }
  async function conectar(){if(ocupado)return;ocupado=true;let erro=null;try{const r=await pedir('conectar');if(contexto&&contexto!==r.contexto){origem=destino='';$('legenda').value=$('quantidade').value='';ultimo=null;}contexto=r.contexto;grupos=r.grupos;listas();ultimo=(await pedir('estado')).estado;}catch(e){erro=e.message;}finally{ocupado=false;pintar();if(erro)status(erro,true);}}
  $('conectar').onclick=()=>{aba=null;conectar();};$('grupos').onclick=conectar;
  $('aberto').onclick=async()=>{try{if(!contexto)await conectar();const r=await pedir('aberto');origem=r.grupo.id;if(!grupos.some(g=>g.id===origem)){grupos.push(r.grupo);listas();}pintar();status('Origem selecionada: '+r.grupo.nome+'. Clique em Carregar mídias.');}catch(e){status(e.message,true);}};
  view.querySelectorAll('[data-acao]').forEach(b=>b.onclick=()=>executar(b.dataset.acao));
  view.querySelectorAll('[data-filtro]').forEach(b=>b.onclick=()=>{filtro=b.dataset.filtro;pintar();});$('quantidade').oninput=()=>pintar();
  $('conferido').onchange=()=>pintar();
  view.querySelectorAll('[data-vel]').forEach(b=>b.onclick=async()=>{velocidade=b.dataset.vel;try{chrome.storage.local.set({mmVel:velocidade});}catch{}pintar();if(ultimo&&ultimo.fase&&ultimo.fase!=='novo'){try{await pedir('velocidade',{velocidade});}catch(err){status(err.message,true);}}});
  try{chrome.storage.local.get('mmVel').then(r=>{if(['seguro','normal','rapido'].includes(r?.mmVel)){velocidade=r.mmVel;pintar();}}).catch(()=>{});}catch{}
  $('cont-chegou').onclick=()=>executar('continuar',{chegou:true});$('cont-nao').onclick=()=>executar('continuar',{chegou:false});
  view.querySelectorAll('[data-lmodo]').forEach(b=>b.onclick=()=>{if(ultimo?.ativo||ultimo?.params)return;legendaModo=b.dataset.lmodo;pintar();});
  view.querySelectorAll('[data-limpar]').forEach(c=>c.onchange=()=>{if(ultimo?.ativo||ultimo?.params){pintar();return;}limpar={...limpar,[c.dataset.limpar]:c.checked};pintar();});
  $('teste').oninput=testar;
  $('minha').oninput=()=>{if(ultimo?.ativo||ultimo?.params)return;limpar={...limpar,minhaMencao:$('minha').value};try{chrome.storage.local.set({mmMinha:$('minha').value});}catch{}pintar();};
  try{chrome.storage.local.get('mmMinha').then(r=>{if(r?.mmMinha&&!limpar.minhaMencao){limpar={...limpar,minhaMencao:String(r.mmMinha)};pintar();}}).catch(()=>{});}catch{}$('liberar').onclick=()=>executar('novo');
  $('telegram').onclick=()=>EstudioPopupAbrir('https://web.telegram.org/k/');
  view.querySelectorAll('[data-busca]').forEach(i=>i.oninput=()=>$(i.dataset.busca+'-lista').querySelectorAll('button').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(i.value.trim().toLowerCase())));
  view.addEventListener('keydown',e=>{if(e.key==='Escape')view.querySelectorAll('details.mm-menu[open]').forEach(d=>d.open=false);});
  async function atualizar(){if(ocupado||consultando||(view.hidden&&!ultimo?.ativo)||!aba)return;consultando=true;try{ultimo=(await pedir('estado')).estado;pintar();}catch(e){status(e.message,true);}finally{consultando=false;}}
  document.getElementById('mm-voltar').onclick=()=>trk('menu');window.addEventListener('estudio-modo-midias',()=>contexto?atualizar():conectar());setInterval(atualizar,1000);
  chrome.tabs.onUpdated.addListener((id,c)=>{if(id===aba&&c.status==='loading'&&!ultimo?.ativo){origem=destino='';filtro='video';$('quantidade').value=$('legenda').value='';ultimo=null;contexto=null;pintar();status('Telegram recarregado. Conecte a aba e selecione a origem novamente.');}});
  // Fechar esta janela NÃO para o envio: ele roda no serviço de fundo. Só o botão Parar pausa.
  pintar();
})();

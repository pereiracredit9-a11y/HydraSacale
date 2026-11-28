// Troca do nome de usuário pela Central de Contas da Meta (accountscenter.instagram.com), onde o Instagram guarda o @.
// Abre a tela, tenta o nome escolhido e, se estiver indisponível, troca a última letra / acrescenta número até aceitar.
(() => {
  const clean=s=>String(s||'').replace(/^@/,'').trim().toLowerCase();
  const espera=ms=>new Promise(r=>setTimeout(r,ms));
  // Nomes a tentar, em ordem: o escolhido; depois troca a última letra; depois acrescenta número; depois sufixos.
  function variantes(base,max=14){
    const limpo=String(base||'').toLowerCase().replace(/[^a-z0-9._]/g,'').slice(0,30),out=[];
    const add=v=>{v=v.replace(/\.{2,}/g,'.').slice(0,30);if(v.length>=3&&!v.startsWith('.')&&!v.endsWith('.')&&!out.includes(v))out.push(v);};
    add(limpo);const letras='abcdefghijklmnopqrstuvwxyz',corpo=limpo.slice(0,-1),i=letras.indexOf(limpo.slice(-1));
    for(const l of [...letras.slice(i+1),...letras.slice(0,Math.max(0,i))].slice(0,5))add(corpo+l);
    for(let n=1;n<=9;n++)add(limpo.slice(0,29)+n);
    for(const s of ['_01','.01','_x','_oficial'])add(limpo.slice(0,30-s.length)+s);
    return out.slice(0,max);
  }
  // Roda DENTRO da página da Central de Contas (por isso é autocontida): abre o perfil, abre a linha ("Nome de usuário" ou "Nome"), digita e salva.
  // Roteiro real da tela: Página inicial → cartão da conta ("N perfil") → janela do perfil com as linhas Nome / Nome de usuário / Foto do perfil / Avatar.
  async function passosNaPagina(cand,atual,linhaId,direto){
    const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase();
    const vis=e=>!!e&&e.getClientRects().length>0;
    const pausa=ms=>new Promise(r=>setTimeout(r,ms));
    const CLICK='a,button,[role="button"],[role="link"],[role="menuitem"],[tabindex="0"]';
    const ehNome=linhaId==='nome',LINHA=ehNome?/^(nome|name)$/:/^(nome de (usuario|utilizador)|username)$/;
    // Clique "real" (ponteiro e mouse completos): a Meta ignora o .click() simples em várias telas.
    const clicar=e=>{try{e.scrollIntoView?.({block:'center'});if(typeof e.dispatchEvent==='function'&&typeof MouseEvent==='function'){const r=e.getBoundingClientRect?.()||{left:0,top:0,width:0,height:0},o={bubbles:true,cancelable:true,view:window,clientX:r.left+r.width/2,clientY:r.top+r.height/2,button:0};for(const t of ['pointerdown','mousedown','pointerup','mouseup']){const E=t.startsWith('pointer')&&typeof PointerEvent==='function'?PointerEvent:MouseEvent;e.dispatchEvent(new E(t,o));}}}catch{}e.click();};
    const textos=()=>[...new Set([...document.querySelectorAll(CLICK+',h1,h2,h3,label,span')].filter(vis).map(e=>String(e.innerText||'').trim().split('\n')[0]).filter(s=>s&&s.length<40))].slice(0,16).join(' | ');
    // Em caso de empate no tamanho do texto vale o elemento MAIS INTERNO (o de fora é só um contêiner e o clique caía no lugar errado).
    const procura=re=>{const l=[...document.querySelectorAll(CLICK+',div,span')].filter(vis).filter(e=>{const t=norm(e.innerText||e.getAttribute('aria-label'));return t&&t.length<60&&re.test(t);});if(!l.length)return null;const tam=e=>String(e.innerText||'').length,menor=Math.min(...l.map(tam)),empate=l.filter(e=>tam(e)===menor),fundo=empate[empate.length-1];return {fundo,clicavel:fundo.closest(CLICK)||fundo};};
    // Lista de perfis: cada linha tem o nome e, embaixo, a rede ("Facebook", "Instagram", "Threads"). A do Instagram abre a janela com Nome / Nome de usuário.
    const perfisIg=()=>[...document.querySelectorAll(CLICK)].filter(vis).filter(e=>{const l=String(e.innerText||'').split('\n').map(norm).filter(Boolean);return l.length>=2&&l.length<=3&&l[l.length-1]==='instagram';});
    const campo=()=>[...document.querySelectorAll('input')].find(e=>vis(e)&&/^(text|)$/.test(e.type||'text')&&!e.disabled&&!/search|pesquis/i.test([e.getAttribute('placeholder'),e.getAttribute('aria-label')].join(' ')));
    const INDISP=/(nao esta disponivel|not available|isn.t available|ja esta em uso|already (taken|in use)|nao pode usar|can.t use|invalido|invalid)/;
    let input=campo();
    if(!input&&direto){for(let i=0;i<20&&!(input=campo());i++)await pausa(500);}   // página direta: o campo demora a aparecer
    if(!input&&!direto){
      // lista de perfis: se há um único perfil, o link dele tem o id e a extensão abre a página direta de nome / @
      const ids=new Set([...document.querySelectorAll('a[href*="/profiles/"]')].map(a=>(a.getAttribute('href')||'').match(/\/profiles\/(\d{10,})\//)?.[1]).filter(Boolean));
      if(ids.size===1)return {estado:'navegar',id:[...ids][0]};
    }
    if(!input){
      // 1) página inicial: abre o perfil pelo cartão da conta ("1 perfil") ou pela linha que mostra o @ atual
      let linha=null;
      for(let i=0;i<24&&!(linha=procura(LINHA));i++){
        const perfis=procura(/^\d+ (perfil|perfis|profiles?)$/),ig=(()=>{const l=perfisIg();return l.find(e=>atual&&String(e.innerText||'').split('\n').map(norm).includes(atual))||(l.length===1?l[0]:null);})(),porUsuario=atual?[...document.querySelectorAll(CLICK)].filter(vis).find(e=>String(e.innerText||'').split('\n').map(norm).includes(atual)):null;
        const alvos=[ig,perfis&&perfis.clicavel,perfis&&perfis.fundo,perfis&&perfis.clicavel.parentElement,porUsuario].filter(Boolean);
        if(alvos.length&&i%3===0)clicar(alvos[Math.floor(i/3)%alvos.length]);
        await pausa(500);
      }
      if(!linha)return {estado:'sem-linha',visto:textos()};
      // 2) abre a linha; se não abrir, tenta o elemento interno, o clicável e o pai
      for(let t=0;t<3&&!(input=campo());t++){
        clicar(t===0?linha.fundo:t===1?linha.clicavel:(linha.clicavel.parentElement||linha.clicavel));
        for(let i=0;i<8&&!(input=campo());i++)await pausa(400);
        if(!input&&t<2)linha=procura(LINHA)||linha;
      }
      if(!input)return {estado:'sem-campo',visto:textos()};
    }
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,cand);
    input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
    await pausa(1800);
    const corpo=()=>norm((input.closest('[role="dialog"],form,main')||document.body).innerText);
    if(!ehNome&&INDISP.test(corpo()))return {estado:'indisponivel'};
    const salvar=procura(/^(continuar|salvar|guardar|concluir|concluido|enviar|save|done|continue|next|confirmar|alterar)$/)?.clicavel;
    if(!salvar||salvar.disabled||salvar.getAttribute('aria-disabled')==='true')return (!ehNome&&INDISP.test(corpo()))?{estado:'indisponivel'}:{estado:'sem-salvar',visto:textos()};
    clicar(salvar);await pausa(3000);
    if(!ehNome&&INDISP.test(corpo()))return {estado:'indisponivel'};
    if([...document.querySelectorAll('input[type="password"]')].some(vis))return {estado:'senha'};
    return {estado:'enviado',visto:textos()};
  }
  // Páginas diretas da Central de Contas: /profiles/<id do perfil>/name/ e /username/
  const urlCentral=(id,linhaId)=>'https://accountscenter.instagram.com/profiles/'+id+'/'+(linhaId==='nome'?'name':'username')+'/?entrypoint=account_overview&theme=dark';
  // O id do perfil na Central de Contas é o "fbid" que a API web do Instagram devolve (lido na aba do Instagram, ANTES de sair dela).
  async function idDoPerfil(tabId,atual){
    try{const w=await globalThis.EstudioInstagramSession?.read('/api/v1/users/web_profile_info/?username='+encodeURIComponent(clean(atual)),{tabId}),u=w?.data?.user||w?.user,id=String(u?.fbid||u?.fbid_v2||'');if(/^\d{10,}$/.test(id))return id;}catch{}
    return '';
  }
  async function abrirCentral(tabId,atual,linhaId,relatar,conhecido=''){
    const id=conhecido||await idDoPerfil(tabId,atual),ctx={id,direto:!!id};
    relatar(id?'Abrindo direto a página de '+(linhaId==='nome'?'nome':'@')+' do perfil…':'Abrindo a Central de Contas…');
    await chrome.tabs.update(tabId,{url:id?urlCentral(id,linhaId):'https://accountscenter.instagram.com/'});
    await aguardarCarregar(tabId);await espera(2500);
    return ctx;
  }
  async function rodarPagina(tabId,cand,atual,linhaId,ctx){
    const exec=async()=>(await chrome.scripting.executeScript({target:{tabId},func:passosNaPagina,args:[cand,atual,linhaId,ctx.direto]}))?.[0]?.result;
    let result=await exec();
    if(ctx.direto&&['sem-linha','sem-campo'].includes(result?.estado)){ctx.direto=false;await chrome.tabs.update(tabId,{url:'https://accountscenter.instagram.com/?theme=dark'});await aguardarCarregar(tabId);await espera(2500);result=(await exec())||result;}
    if(result?.estado==='navegar'&&result.id&&!ctx.direto){ctx.id=result.id;ctx.direto=true;await chrome.tabs.update(tabId,{url:urlCentral(result.id,linhaId)});await aguardarCarregar(tabId);await espera(2500);result=await exec();}
    return result;
  }
  async function aguardarCarregar(tabId,ms=20000){const t0=Date.now();while(Date.now()-t0<ms){const t=await chrome.tabs.get(tabId);if(t.status==='complete')return t;await espera(400);}throw Error('A Central de Contas não terminou de carregar.');}
  const MOTIVO={
    'sem-linha':'não achei "Nome de usuário" na Central de Contas',
    'sem-campo':'a tela de Nome de usuário abriu, mas não achei o campo para digitar',
    'sem-salvar':'digitei o nome, mas não achei o botão de salvar',
    'senha':'o Instagram pediu a senha para confirmar a troca de nome',
  };
  async function trocarUsuario({tabId,atual,alvo,relatar=()=>{},identidade=()=>globalThis.EstudioStoryTransport.identity(),pausa=espera,voltar=true}){
    atual=clean(atual);alvo=clean(alvo);const lista=variantes(alvo);
    if(!lista.length)return {erro:true,nota:'O novo @ informado é inválido.'};
    try{
      const ctx=await abrirCentral(tabId,atual,'usuario',relatar);
      for(const [n,cand] of lista.entries()){
        relatar('Tentando @'+cand+(n?' (tentativa '+(n+1)+')':'')+'…');
        const result=await rodarPagina(tabId,cand,atual,'usuario',ctx);
        if(result?.estado==='indisponivel')continue;
        if(result?.estado==='enviado'){
          for(let k=0;k<5;k++){const id=await identidade().catch(()=>null);if(clean(id?.username)===cand)return {concluido:true,usuarioFinal:cand,perfilId:ctx.id,nota:n?'Nome indisponível; ficou @'+cand+' (tentativa '+(n+1)+').':'Nome de usuário alterado para @'+cand+'.'};await pausa(2000);}
          return {erro:true,nota:'Nome enviado (@'+cand+'), mas o Instagram não confirmou. Confira em Central de Contas > Nome de usuário antes de repetir.'};
        }
        return {erro:true,nota:'Não consegui trocar o @: '+(MOTIVO[result?.estado]||'a tela da Central de Contas não respondeu como esperado')+'. Na tela: '+String(result?.visto||'—').slice(0,220)};
      }
      return {erro:true,nota:'Nenhum dos '+lista.length+' nomes parecidos com @'+alvo+' foi aceito. Escolha outro nome base.'};
    }finally{if(voltar)await chrome.tabs.update(tabId,{url:'https://www.instagram.com/accounts/edit/'}).catch(()=>{});}
  }
  const MOTIVO_NOME={
    'sem-linha':'não achei "Nome" na Central de Contas',
    'sem-campo':'a tela de Nome abriu, mas não achei o campo para digitar',
    'sem-salvar':'digitei o nome, mas não achei o botão de salvar',
    'senha':'o Instagram pediu a senha para confirmar a troca de nome',
  };
  // Troca o NOME do perfil (o nome de exibição, não o @) pela mesma janela da Central de Contas.
  async function trocarNome({tabId,atual,nome,relatar=()=>{},pausa=espera,voltar=true,perfilId=''}){
    nome=String(nome||'').replace(/\s+/g,' ').trim().slice(0,80);
    if(!nome)return {erro:true,nota:'O nome informado é inválido.'};
    try{
      const ctx=await abrirCentral(tabId,atual,'nome',relatar,perfilId);
      relatar('Trocando o nome para “'+nome+'”…');
      const result=await rodarPagina(tabId,nome,clean(atual),'nome',ctx);
      if(result?.estado==='enviado')return {concluido:true,nota:'Nome alterado para “'+nome+'”.'};
      return {erro:true,nota:'Não consegui trocar o nome: '+(MOTIVO_NOME[result?.estado]||'a tela da Central de Contas não respondeu como esperado')+'. Na tela: '+String(result?.visto||'—').slice(0,220)};
    }finally{if(voltar)await chrome.tabs.update(tabId,{url:'https://www.instagram.com/accounts/edit/'}).catch(()=>{});}
  }
  globalThis.EstudioAccountCenter={variantes,trocarUsuario,trocarNome,passosNaPagina,urlCentral,idDoPerfil};
})();

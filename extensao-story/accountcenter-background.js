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
  // Roda DENTRO da página da Central de Contas (por isso é autocontida): abre o perfil, abre "Nome de usuário", digita e salva.
  async function passosNaPagina(cand,atual){
    const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase();
    const vis=e=>!!e&&e.getClientRects().length>0;
    const pausa=ms=>new Promise(r=>setTimeout(r,ms));
    const CLICK='a,button,[role="button"],[role="link"],[role="menuitem"],[tabindex="0"]';
    const textos=()=>[...new Set([...document.querySelectorAll(CLICK+',h1,h2,h3,label,span')].filter(vis).map(e=>String(e.innerText||'').trim().split('\n')[0]).filter(s=>s&&s.length<40))].slice(0,16).join(' | ');
    const acha=re=>{const l=[...document.querySelectorAll(CLICK+',div,span')].filter(vis).filter(e=>{const t=norm(e.innerText||e.getAttribute('aria-label'));return t&&t.length<60&&re.test(t);});l.sort((a,b)=>String(a.innerText).length-String(b.innerText).length);const e=l[0];return e?(e.closest(CLICK)||e):null;};
    const campo=()=>[...document.querySelectorAll('input')].find(e=>vis(e)&&/^(text|search|)$/.test(e.type||'text')&&!e.disabled);
    const INDISP=/(nao esta disponivel|not available|isn.t available|ja esta em uso|already (taken|in use)|nao pode usar|can.t use|invalido|invalid)/;
    let input=campo();
    if(!input){
      for(let i=0;i<20&&!acha(/^nome de usuario$/);i++){
        const card=[...document.querySelectorAll(CLICK)].filter(vis).find(e=>norm(e.innerText).includes(atual));
        if(card&&i%4===0)card.click();
        await pausa(500);
      }
      const linha=acha(/^nome de usuario$/);
      if(!linha)return {estado:'sem-linha',visto:textos()};
      linha.click();
      for(let i=0;i<20&&!(input=campo());i++)await pausa(400);
      if(!input)return {estado:'sem-campo',visto:textos()};
    }
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,cand);
    input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
    await pausa(1800);
    const corpo=()=>norm((input.closest('[role="dialog"],form,main')||document.body).innerText);
    if(INDISP.test(corpo()))return {estado:'indisponivel'};
    const salvar=acha(/^(continuar|salvar|concluir|enviar|save|done|continue|next|confirmar|alterar)$/);
    if(!salvar||salvar.disabled||salvar.getAttribute('aria-disabled')==='true')return INDISP.test(corpo())?{estado:'indisponivel'}:{estado:'sem-salvar',visto:textos()};
    salvar.click();await pausa(3000);
    if(INDISP.test(corpo()))return {estado:'indisponivel'};
    if([...document.querySelectorAll('input[type="password"]')].some(vis))return {estado:'senha'};
    return {estado:'enviado',visto:textos()};
  }
  async function aguardarCarregar(tabId,ms=20000){const t0=Date.now();while(Date.now()-t0<ms){const t=await chrome.tabs.get(tabId);if(t.status==='complete')return t;await espera(400);}throw Error('A Central de Contas não terminou de carregar.');}
  const MOTIVO={
    'sem-linha':'não achei "Nome de usuário" na Central de Contas',
    'sem-campo':'a tela de Nome de usuário abriu, mas não achei o campo para digitar',
    'sem-salvar':'digitei o nome, mas não achei o botão de salvar',
    'senha':'o Instagram pediu a senha para confirmar a troca de nome',
  };
  async function trocarUsuario({tabId,atual,alvo,relatar=()=>{},identidade=()=>globalThis.EstudioStoryTransport.identity(),pausa=espera}){
    atual=clean(atual);alvo=clean(alvo);const lista=variantes(alvo);
    if(!lista.length)return {erro:true,nota:'O novo @ informado é inválido.'};
    await chrome.tabs.update(tabId,{url:'https://accountscenter.instagram.com/profiles/'});
    try{
      await aguardarCarregar(tabId);await pausa(2500);
      for(const [n,cand] of lista.entries()){
        relatar('Tentando @'+cand+(n?' (tentativa '+(n+1)+')':'')+'…');
        const [{result}={}]=await chrome.scripting.executeScript({target:{tabId},func:passosNaPagina,args:[cand,atual]});
        if(result?.estado==='indisponivel')continue;
        if(result?.estado==='enviado'){
          for(let k=0;k<5;k++){const id=await identidade().catch(()=>null);if(clean(id?.username)===cand)return {concluido:true,usuarioFinal:cand,nota:n?'Nome indisponível; ficou @'+cand+' (tentativa '+(n+1)+').':'Nome de usuário alterado para @'+cand+'.'};await pausa(2000);}
          return {erro:true,nota:'Nome enviado (@'+cand+'), mas o Instagram não confirmou. Confira em Central de Contas > Nome de usuário antes de repetir.'};
        }
        return {erro:true,nota:'Não consegui trocar o @: '+(MOTIVO[result?.estado]||'a tela da Central de Contas não respondeu como esperado')+'. Na tela: '+String(result?.visto||'—').slice(0,220)};
      }
      return {erro:true,nota:'Nenhum dos '+lista.length+' nomes parecidos com @'+alvo+' foi aceito. Escolha outro nome base.'};
    }finally{await chrome.tabs.update(tabId,{url:'https://www.instagram.com/accounts/edit/'}).catch(()=>{});}
  }
  globalThis.EstudioAccountCenter={variantes,trocarUsuario,passosNaPagina};
})();

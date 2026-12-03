export function abrirPainelBio(get,tab){
  const state=get();if(!state)return;state.editorAba=tab;
  for(const panel of document.querySelectorAll('[data-bio-panel]'))panel.hidden=panel.dataset.bioPanel!==tab;
  for(const button of document.querySelectorAll('[data-bio-tab]'))button.setAttribute('aria-pressed',String(button.dataset.bioTab===tab));
}
export function instalarBioInline(get,onAlterado=()=>{}){
  document.addEventListener('click',ev=>{const b=ev.target.closest('[data-bio-tab]');if(b)abrirPainelBio(get,b.dataset.bioTab);});
  function montar(frame){
    const state=get(),doc=frame.contentDocument;if(!state?.rascunho||!doc?.body||doc.body.dataset.inlineEditor)return;
    const c=state.rascunho;doc.body.dataset.inlineEditor='true';
    const style=doc.createElement('style');style.textContent='[contenteditable=true]{cursor:text;border-radius:5px;outline:1px dashed transparent;outline-offset:5px;transition:outline-color .15s}[contenteditable=true]:hover{outline-color:#f68d3d88}[contenteditable=true]:focus{outline:2px solid #f68d3d;background:#f68d3d0c}.bio-avatar,.bio-capa{cursor:pointer}.bio-avatar:hover,.bio-capa:hover{outline:2px dashed #f68d3d;outline-offset:-3px}.bio-pagina{min-width:0!important}.bio-plano-link{cursor:pointer}';doc.head.append(style);
    const sincronizar=(key,value)=>{if(get()!==state)return;c[key]=value;const input=document.querySelector(`[data-bio-field="${key}"]`);if(input)input.value=value;onAlterado();};
    function editable(el,label,value,update,max=800){if(!el)return;el.textContent=value();el.contentEditable='true';el.setAttribute('role','textbox');el.setAttribute('aria-label','Editar '+label);el.setAttribute('spellcheck','true');el.addEventListener('input',()=>{if(get()!==state)return;const texto=el.textContent.slice(0,max);update(texto);});el.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&!ev.shiftKey){ev.preventDefault();el.blur();}if(ev.key==='Escape')el.blur();});el.addEventListener('blur',()=>{el.textContent=value();});el.addEventListener('paste',ev=>{ev.preventDefault();const text=(ev.clipboardData?.getData('text/plain')||'').slice(0,max),selection=doc.getSelection();if(!selection?.rangeCount)return;const range=selection.getRangeAt(0);range.deleteContents();const node=doc.createTextNode(text);range.insertNode(node);range.setStartAfter(node);range.collapse(true);selection.removeAllRanges();selection.addRange(range);el.dispatchEvent(new Event('input',{bubbles:true}));});}
    const firstText=el=>{if(!el)return null;const node=[...el.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(!node)return null;const span=doc.createElement('span');span.textContent=node.textContent;node.replaceWith(span);return span;};
    for(const [selector,key,label,max]of [['.bio-identidade h1,.bio-x-nome','nome','nome',80],['.bio-descricao','descricao','descrição',800],['.bio-ofertas-titulo h2','chamada','chamada dos planos',100],['.bio-destaque h2 em','destaqueEnfase','destaque',60]])editable(key==='nome'?firstText(doc.querySelector(selector)):doc.querySelector(selector),label,()=>c[key]||'',v=>sincronizar(key,v),max);
    editable(doc.querySelector('.bio-promocao [data-bio-traduzir=promocao]'),'mensagem',()=>c.promocao?.mensagem||'Gravo um vídeo exclusivo chamando seu nome',v=>{c.promocao||={};c.promocao.mensagem=v;const input=document.querySelector('[data-bio-field="promocao.mensagem"]');if(input)input.value=v;onAlterado();},180);
    editable(firstText(doc.querySelector('.bio-destaque h2')),'título',()=>c.destaqueTitulo||'',v=>sincronizar('destaqueTitulo',v),60);
    editable(doc.querySelector('.bio-usuario,.bio-x-usuario'),'usuário',()=>'@'+(c.usuario||''),v=>sincronizar('usuario',v.replace(/^@/,'').trim()),40);
    for(const el of doc.querySelectorAll('[data-bio-alvo]')){
      el.disabled=false;const b=c.botoes.find(b=>b.id===el.dataset.bioAlvo);if(!b)continue;
      const price=el.querySelector('strong'),title=el.querySelector('.bio-plano-nome');
      editable(price,'preço',()=>(b.centavos/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),v=>{const n=Number(v.replace(/[^\d,.]/g,'').replace(/\.(?=\d{3}(?:[,.]|$))/g,'').replace(',','.'));if(Number.isFinite(n)&&n>0&&n<=1000000){b.centavos=Math.round(n*100);onAlterado();const input=document.querySelector(`[data-bio-index="${c.botoes.indexOf(b)}"][data-bio-key="valor"]`);if(input)input.value=b.centavos/100;}},30);
      if(title)editable(firstText(title),'nome do plano',()=>b.titulo,v=>{b.titulo=v;onAlterado();},80);
    }
    doc.addEventListener('click',ev=>{
      if(ev.target.closest('[data-bio-x-unlock],[data-bio-x-seguir],[data-bio-x-close],[data-bio-x-aba],.bio-x-acesso>summary,[data-bio-x-enter],[data-bio-ler-mais],.bio-idiomas,[data-bio-conf],[data-bio-conf-fechar]'))return;
      ev.stopImmediatePropagation();const target=ev.target.closest('[data-bio-alvo]');
      if(target){abrirPainelBio(get,'ofertas');const index=c.botoes.findIndex(b=>b.id===target.dataset.bioAlvo);for(const [i,card]of [...document.querySelectorAll('.bio-oferta-card')].entries())card.open=i===index;}
      if(ev.target.closest('[contenteditable=true]'))return;
      if(ev.target.closest('a,button,summary'))ev.preventDefault();
      const image=ev.target.closest('.bio-avatar,.bio-capa,.bio-x-avatar,.bio-x-capa');if(image){abrirPainelBio(get,'pagina');document.querySelector(`[data-bio-image="${(image.classList.contains('bio-avatar')||image.classList.contains('bio-x-avatar'))?'avatar':'capa'}"]`)?.click();}
    },true);
    doc.addEventListener('submit',e=>e.preventDefault(),true);
  }
  const attach=()=>{const frame=document.getElementById('bioPreview');if(!frame||frame.dataset.inlineAttached)return;frame.dataset.inlineAttached='true';frame.addEventListener('load',()=>montar(frame));if(frame.contentDocument?.readyState==='complete')montar(frame);};
  new MutationObserver(attach).observe(document.body,{childList:true,subtree:true});attach();
}

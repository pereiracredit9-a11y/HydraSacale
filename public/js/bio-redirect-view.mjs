// Painel da Hydra Priv › Redirecionador: links curtos /r/<página>/<link> com contagem e confirmação.
const contexto=S=>S.integracaoId+"/"+S.contaId;
const ICONE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>';
const cliquesTxt=n=>n==null?"contagem indisponível":n===1?"1 clique":n.toLocaleString("pt-BR")+" cliques";

function formulario(f,slugPagina,esc){
  const campo=(rotulo,nome,extra="")=>`<label class="bio-campo">${rotulo}<input data-redir-campo="${nome}" value="${esc(f[nome]??"")}" ${extra}></label>`;
  return `<form class="cartao secao redir-form" data-redir-form novalidate><h2>${f.id?"Editar link":"Novo link"}</h2>
    <div class="redir-grade">${campo("Nome","nome",'maxlength="60" placeholder="Telegram"')}${campo("Endereço do link","slug",'maxlength="40" placeholder="telegram" autocapitalize="none" spellcheck="false"')}</div>
    <p class="ajuda">Fica em /r/${esc(slugPagina)}/endereço-do-link. Se o endereço ficar vazio, usamos o nome.</p>
    ${campo("Destino (https:// ou tg://)","destino",'type="url" inputmode="url" maxlength="2000" placeholder="https://t.me/seucanal" autocapitalize="none" spellcheck="false"')}
    <div class="redir-grade">${campo("Título (opcional)","titulo",'maxlength="80" placeholder="Usa o nome da página"')}${campo("Espera em segundos (3 a 15)","espera",'type="number" min="3" max="15" inputmode="numeric"')}</div>
    <div class="redir-foto">${f.foto?`<img src="${esc(f.foto)}" alt="Foto deste link">`:""}<label class="bio-campo">Foto (opcional, no lugar da foto da página)<input type="file" accept="image/png,image/jpeg,image/webp" data-redir-foto></label>${f.foto?'<button type="button" class="btn sm" data-redir-acao="semFoto">Usar a foto da página</button>':""}</div>
    ${f.erro?`<p class="redir-erro" role="alert">${esc(f.erro)}</p>`:""}
    <div class="redir-acoes"><button type="submit" class="btn prim" ${f.salvando?"disabled":""}>${f.salvando?"Salvando…":"Salvar link"}</button><button type="button" class="btn" data-redir-acao="cancelar">Cancelar</button></div></form>`;
}

export function vRedirecionador(S,esc){
  const r=S.redir,topo='<header class="redir-cab"><span class="rotulo">HYDRA PRIV</span><h1>Redirecionador</h1><p>Um link curto que mostra sua foto, faz uma contagem, pede uma confirmação de um toque e abre o seu destino.</p></header>';
  if(!r||r.contexto!==contexto(S)||r.carregando)return `<div class="redir">${topo}<section class="cartao secao" aria-busy="true"><p role="status">Carregando seus links…</p></section></div>`;
  if(r.erro)return `<div class="redir">${topo}<section class="cartao secao"><p class="redir-erro" role="alert">${esc(r.erro)}</p><button type="button" class="btn" data-redir-acao="recarregar">Tentar novamente</button></section></div>`;
  const d=r.dados,pg=d.paginas.find(p=>p.id===d.atual),slugPagina=d.publicada?.slug||pg?.slug||"sua-pagina";
  const seletor=d.paginas.length>1?`<label class="bio-campo redir-pagina">Página<select data-redir-pagina>${d.paginas.map(p=>`<option value="${esc(p.id)}" ${p.id===d.atual?"selected":""}>${esc(p.nome||p.slug)} · /${esc(p.slug)}</option>`).join("")}</select></label>`:"";
  const alerta=d.publicada?"":'<p class="redir-aviso" role="status">Publique sua página em <a href="#bio-priv">Minha página</a> para os links entrarem no ar. Você já pode criá-los.</p>';
  const lista=d.links.map(l=>{
    const caminho=`/r/${slugPagina}/${l.slug}`,online=!!d.publicada&&l.ativo;
    return `<li class="cartao redir-item" data-redir-id="${esc(l.id)}"><div class="redir-item-topo"><span class="redir-ico">${ICONE}</span><div class="redir-item-nome"><b>${esc(l.nome)}</b><small>${online?"No ar":l.ativo?"Aguardando publicação":"Desligado"} · ${Number(l.espera)}s de espera</small></div><label class="bio-switch"><input type="checkbox" role="switch" data-redir-ativo ${l.ativo?"checked":""} aria-label="Ligar o link ${esc(l.nome)}"><i></i></label></div>
      <code class="redir-url">${esc(caminho)}</code><p class="redir-destino" title="${esc(l.destino)}">Vai para ${esc(l.destino)}</p>
      <div class="redir-rodape"><span class="redir-cliques">${esc(cliquesTxt(l.cliques))}</span><div class="redir-acoes"><button type="button" class="btn sm prim" data-redir-acao="copiar" data-caminho="${esc(caminho)}" ${online?"":"disabled"}>Copiar link</button><button type="button" class="btn sm" data-redir-acao="editar">Editar</button><button type="button" class="btn sm fant perigo" data-redir-acao="excluir">Excluir</button></div></div></li>`;
  }).join("");
  const corpo=d.links.length?`<ul class="redir-lista">${lista}</ul>`:`<section class="cartao secao redir-vazio"><span class="redir-ico">${ICONE}</span><h2>Nenhum link ainda</h2><p>Crie o primeiro, por exemplo “telegram”, e divulgue o endereço curto.</p></section>`;
  return `<div class="redir">${topo}<div class="redir-barra">${seletor}<div class="redir-acoes"><button type="button" class="btn sm" data-redir-acao="recarregar">Atualizar cliques</button><button type="button" class="btn prim" data-redir-acao="novo">Novo link</button></div></div>${alerta}${r.form?formulario(r.form,slugPagina,esc):""}${corpo}<p class="ajuda">Cliques são contados quando a pessoa toca em “Sou humano”. Repetições do mesmo aparelho no mesmo minuto não somam.</p></div>`;
}

// Foto do link: quadrado pequeno, para não pesar no armazenamento nem na página pública.
async function reduzirFoto(arquivo){
  const img=await createImageBitmap(arquivo),lado=Math.min(img.width,img.height),tela=document.createElement("canvas");tela.width=tela.height=256;
  tela.getContext("2d").drawImage(img,(img.width-lado)/2,(img.height-lado)/2,lado,lado,0,0,256,256);img.close?.();
  return tela.toDataURL("image/jpeg",.8);
}

export function instalarRedirecionador({S,api,render,aviso}){
  const url=pagina=>"bio-priv/redirecionadores"+(pagina?"?pagina="+encodeURIComponent(pagina):"");
  async function carregar(pagina){
    const pedido={contexto:contexto(S),carregando:true,pagina};S.redir=pedido;render();
    try{const dados=await api(url(pagina));if(S.redir!==pedido)return;S.redir={contexto:pedido.contexto,pagina:dados.atual,dados};}
    catch(e){if(S.redir!==pedido)return;S.redir={contexto:pedido.contexto,pagina,erro:e.message};}
    render();
  }
  async function salvar(links){
    const r=S.redir;if(r.salvando)throw Error("Aguarde o salvamento anterior terminar.");r.salvando=true;
    try{r.dados=await api(url(r.dados.atual),{metodo:"PUT",corpo:{links:links.map(({cliques,erro,salvando,...l})=>l)}});}
    finally{r.salvando=false;}
  }
  const idDe=el=>el.closest("[data-redir-id]")?.dataset.redirId;
  const focarNome=()=>document.querySelector('[data-redir-campo="nome"]')?.focus();
  document.addEventListener("click",async ev=>{
    const el=ev.target.closest?.("[data-redir-acao]");if(!el||S.aba!=="redirecionador")return;
    const a=el.dataset.redirAcao,r=S.redir;
    if(a==="recarregar")return carregar(r?.pagina);
    if(!r?.dados)return;
    if(a==="novo"){r.form={nome:"",slug:"",destino:"",titulo:"",foto:"",espera:5,ativo:true};render();return focarNome();}
    if(a==="cancelar"){r.form=null;return render();}
    if(a==="semFoto"){r.form.foto="";return render();}
    if(a==="copiar"){const completo=location.origin+el.dataset.caminho;try{await navigator.clipboard.writeText(completo);aviso("Link copiado.");}catch{aviso("Não foi possível copiar. Endereço: "+completo,true);}return;}
    const link=r.dados.links.find(l=>l.id===idDe(el));if(!link)return;
    if(a==="editar"){const {cliques,...l}=link;r.form={...l};render();return focarNome();}
    if(a==="excluir"){
      if(!confirm(`Excluir o link “${link.nome}”? O endereço para de funcionar.`))return;
      try{await salvar(r.dados.links.filter(l=>l.id!==link.id));if(r.form?.id===link.id)r.form=null;aviso("Link excluído.");}catch(e){aviso(e.message,true);}
      render();
    }
  });
  document.addEventListener("input",ev=>{const c=ev.target.dataset?.redirCampo;if(c&&S.redir?.form)S.redir.form[c]=ev.target.value;});
  document.addEventListener("change",async ev=>{
    const t=ev.target,r=S.redir;if(!r?.dados)return;
    if(t.matches?.("[data-redir-pagina]"))return carregar(t.value);
    if(t.matches?.("[data-redir-foto]")&&r.form&&t.files?.[0]){try{r.form.foto=await reduzirFoto(t.files[0]);r.form.erro="";}catch{r.form.erro="Não foi possível ler essa imagem.";}return render();}
    if(t.matches?.("[data-redir-ativo]")){const id=idDe(t);try{await salvar(r.dados.links.map(l=>l.id===id?{...l,ativo:t.checked}:l));aviso(t.checked?"Link ligado.":"Link desligado.");}catch(e){aviso(e.message,true);}render();}
  });
  document.addEventListener("submit",async ev=>{
    if(!ev.target.matches?.("[data-redir-form]"))return;ev.preventDefault();
    const r=S.redir,f=r?.form;if(!f||f.salvando)return;f.salvando=true;f.erro="";render();
    try{await salvar(f.id?r.dados.links.map(l=>l.id===f.id?f:l):[...r.dados.links,f]);r.form=null;aviso("Link salvo.");}
    catch(e){f.erro=e.message;f.salvando=false;}
    render();
  });
  return {
    garantir(){if(!S.redir||S.redir.contexto!==contexto(S))carregar(S.bioPaginaId);},
    // Ao sair da tela, descarta a lista para voltar com cliques e publicação atualizados (sem perder um formulário aberto).
    sair(){if(S.redir&&!S.redir.form)S.redir=null;},
  };
}

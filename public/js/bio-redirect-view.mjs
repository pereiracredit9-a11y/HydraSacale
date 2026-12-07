// Painel da Hydra Priv › Redirecionador: lista de links e editor com prévia ao vivo da página /r/.
import {TEXTOS,NOMES} from "./redir-idiomas.mjs?v=2";
import {renderRedirect} from "./redir-pagina.mjs?v=2";
import {COR_PADRAO,CORES,corValida,slugificar,slugDeNome,slugFeio,pareceUrl,destinoTelegram} from "./redir-regras.mjs?v=1";
import {processarVideo} from "./redir-video.mjs?v=1";
const contexto=S=>S.integracaoId+"/"+S.contaId;
const baseLink=()=>typeof location!=="undefined"&&/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?location.origin:"https://www.hydrascale.com.br";
const svg=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONE=svg('<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>');
const ICONE_FOTO=svg('<rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="12" cy="12.5" r="3.5"/><path d="M8 5l1.5-2h5L16 5"/>');
const ICONE_VIDEO=svg('<rect x="3" y="6" width="12" height="12" rx="3"/><path d="m15 10 6-3v10l-6-3"/>');
const cliquesTxt=n=>n==null?"contagem indisponível":n===1?"1 clique":n.toLocaleString("pt-BR")+" cliques";
const novoLink=()=>({nome:"",slug:"",destino:"",titulo:"",frase:"",foto:"",espera:5,ativo:true,cor:COR_PADRAO,maior18:true,assinatura:"",ofuscar:true,video:"",poster:"",videoOfuscado:false});

const livre=(d,base,id)=>{const usados=new Set(d.links.filter(l=>l.id!==id).map(l=>l.slug));let s=base;for(let n=2;s&&usados.has(s);n++)s=base+"-"+n;return s;};
const slugDoForm=(d,f)=>(pareceUrl(f.slug)?"":slugificar(f.slug).slice(0,40))||livre(d,slugDeNome(f.nome),f.id);
const slugSugerido=(d,l)=>{const base=slugDeNome(l.nome);return livre(d,base.length<2||slugFeio(base)?"link":base,l.id);};
// O link mostra o código neutro da página, nunca o @ do dono (o endereço antigo continua abrindo).
const slugPaginaDe=d=>d.codigo||d.publicada?.slug||d.paginas.find(p=>p.id===d.atual)?.slug||"sua-pagina";
const caminhoDoForm=(d,f)=>`/r/${slugPaginaDe(d)}/${slugDoForm(d,f)||"nome-do-link"}`;

// A prévia usa o mesmo HTML da página pública.
export function htmlPrevia(d,f,ui={}){
  const espera=Math.min(15,Math.max(3,Math.round(Number(f.espera))||5));
  const link={titulo:f.titulo,frase:f.frase,foto:f.foto,espera,cor:corValida(f.cor),maior18:f.maior18!==false,assinatura:f.assinatura,ofuscar:f.ofuscar!==false,textos:semVazios(f.textos),poster:f.poster,destino:"#"};
  return renderRedirect({nome:d.nome,avatar:d.avatar,link},{previa:{idioma:ui.idioma||"pt",estado:ui.estado||"verificando",videoSrc:f.videoLocal||(f.tocar?f.video:"")}});
}
const semVazios=textos=>Object.fromEntries(Object.entries(textos||{}).map(([i,t])=>[i,Object.fromEntries(Object.entries(t).filter(([,v])=>String(v).trim()))]));

const chave=(nome,titulo,ajuda,ligado)=>`<label class="bio-chave"><span class="bio-chave-txt"><b>${titulo}</b><small>${ajuda}</small></span><span class="bio-switch"><input type="checkbox" role="switch" data-redir-chave="${nome}" ${ligado?"checked":""} aria-label="${titulo}"><i></i></span></label>`;
const solta=(tipo,miniatura,titulo,ajuda,aceita,ocupado)=>`<label class="redir-solta redir-solta-${tipo}" data-redir-solta="${tipo}" ${ocupado?'aria-busy="true"':""}><span class="redir-mini">${miniatura}</span><span class="redir-solta-txt"><b>${titulo}</b><small>${ajuda}</small></span><input type="file" accept="${aceita}" data-redir-arquivo="${tipo}" ${ocupado?"disabled":""}></label>`;
const ROTULOS={aguarde:"Texto de espera ({n} vira os segundos)",verificando:"Enquanto verifica",verificado:"Depois de verificado",botao:"Botão de redirecionar manualmente"};

function editor(d,f,ui,esc){
  const campo=(rotulo,nome,extra="")=>`<label class="bio-campo">${rotulo}<input data-redir-campo="${nome}" value="${esc(f[nome]??"")}" ${extra}></label>`;
  const completo=baseLink()+caminhoDoForm(d,f),fotoAtual=f.foto||d.avatar,cor=corValida(f.cor);
  const botoes=(atributo,atual,lista)=>lista.map(([v,t])=>`<button type="button" data-redir-acao="${atributo}" data-valor="${v}" aria-pressed="${v===atual}">${t}</button>`).join("");
  const textos=`<details class="cartao redir-bloco redir-textos" ${f.textos&&Object.keys(f.textos).length?"open":""}><summary>Textos por idioma</summary><p class="ajuda">A página escolhe o idioma pelo aparelho do visitante. Campo vazio usa o texto padrão.</p>${["pt","en","es"].map(i=>`<fieldset class="redir-idioma"><legend>${NOMES[i]}</legend>${Object.keys(ROTULOS).map(k=>`<label class="bio-campo">${ROTULOS[k]}<input data-redir-texto="${i}.${k}" value="${esc(f.textos?.[i]?.[k]||"")}" placeholder="${esc(TEXTOS[i][k])}" maxlength="160"></label>`).join("")}</fieldset>`).join("")}</details>`;
  const video=`<section class="cartao redir-bloco"><h3>Vídeo de fundo</h3>
    ${solta("video",f.poster?`<img src="${esc(f.poster)}" alt="">`:ICONE_VIDEO,f.enviando==="video"?"Convertendo e enviando…":f.video?"Trocar o vídeo":"Arraste um vídeo ou clique","Convertido no seu aparelho: 160 px, sem áudio, até 4,5 s, máximo 400 KB.","video/mp4,video/webm",f.enviando==="video")}
    ${chave("ofuscar","Ofuscar o vídeo","O desfoque é gravado no arquivo: ninguém vê o conteúdo nítido.",f.ofuscar!==false)}
    ${f.info?`<p class="ajuda" role="status">${esc(f.info)}</p>`:""}
    ${f.video?`<div class="redir-acoes">${f.videoLocal||f.tocar?"":'<button type="button" class="btn sm" data-redir-acao="tocarVideo">Tocar na prévia</button>'}<button type="button" class="btn sm fant perigo" data-redir-acao="removerVideo">Remover vídeo</button></div>`:""}</section>`;
  return `<form class="redir-form" data-redir-form novalidate>
    <header class="redir-form-cab"><h2>${f.id?"Editar link":"Novo link"}</h2><button type="button" class="btn sm redir-ver" data-redir-acao="verPrevia">Ver prévia</button></header>
    <div class="redir-editor"><div class="redir-blocos">
      <section class="cartao redir-bloco"><h3>Link</h3>
        ${campo("Nome","nome",'maxlength="60" placeholder="Telegram" autocomplete="off"')}
        ${campo("Destino","destino",'type="url" inputmode="url" maxlength="2000" placeholder="https://t.me/seucanal" autocapitalize="none" spellcheck="false"')}
        <p class="ajuda">Aceita https:// e tg://. Link do Telegram Web vira t.me para abrir no aplicativo.</p>
        ${campo("Final do link curto (opcional)","slug",`maxlength="40" placeholder="${esc(slugDoForm(d,{...f,slug:""})||"vem do nome")}" autocapitalize="none" spellcheck="false" autocomplete="off"`)}
        <p class="redir-completo"><span>Link completo</span><code id="redirLinkCompleto">${esc(completo)}</code><button type="button" class="btn sm" data-redir-acao="copiarCompleto">Copiar</button></p>
        <label class="bio-campo"><span>Tempo de espera: <output id="redirEsperaValor">${esc(f.espera)} s</output></span><input type="range" min="3" max="15" step="1" data-redir-campo="espera" value="${esc(f.espera)}"></label>
        ${chave("ativo","Link ligado","Desligado, o endereço mostra “link indisponível”.",f.ativo!==false)}
      </section>
      <section class="cartao redir-bloco"><h3>Aparência</h3>
        ${solta("foto",fotoAtual?`<img src="${esc(fotoAtual)}" alt="">`:ICONE_FOTO,f.enviando==="foto"?"Enviando a foto…":"Arraste uma foto ou clique",f.foto?"Foto própria deste link.":d.avatar?"Agora usa a foto da sua página.":"Sua página ainda não tem foto: envie uma.","image/png,image/jpeg,image/webp",f.enviando==="foto")}
        ${f.foto?'<div class="redir-acoes"><button type="button" class="btn sm" data-redir-acao="semFoto">Usar a foto da página</button></div>':""}
        ${campo("Título (opcional)","titulo",'maxlength="80" placeholder="Usa o nome da página"')}
        ${campo("Nome/@ abaixo do título (opcional)","assinatura",'maxlength="80" placeholder="Vazio não mostra nada" autocomplete="off"')}
        ${campo("Frase (opcional)","frase",'maxlength="140" placeholder="Meu conteúdo exclusivo está logo ali"')}
        <div class="bio-campo">Cor de destaque<div class="redir-cores" role="group" aria-label="Cor de destaque">${CORES.map(c=>`<button type="button" class="redir-cor" style="--c:${c}" data-redir-acao="cor" data-redir-cor="${c}" aria-label="Cor ${c}" aria-pressed="${c===cor}"></button>`).join("")}<label class="redir-cor-livre">Outra<input type="color" data-redir-campo="cor" value="${cor}"></label></div></div>
        ${chave("maior18","Selo 18+","Mostra o selo sobre a foto.",f.maior18!==false)}      </section>
      ${video}${textos}
    </div>
    <aside class="redir-lado${ui.aberta?" aberta":""}" aria-label="Prévia ao vivo">
      <div class="redir-previa-barra"><div class="redir-seg" role="group" aria-label="Idioma da prévia">${botoes("previaIdioma",ui.idioma,[["pt","PT"],["en","EN"],["es","ES"]])}</div><div class="redir-seg" role="group" aria-label="Momento da prévia">${botoes("previaEstado",ui.estado,[["verificando","Verificando"],["ok","Verificado"]])}</div><button type="button" class="btn sm redir-fechar" data-redir-acao="fecharPrevia">Fechar prévia</button></div>
      <div class="redir-celular"><iframe id="redirPrevia" title="Prévia da página pública" sandbox="allow-same-origin" tabindex="-1" srcdoc="${esc(htmlPrevia(d,f,ui))}"></iframe></div>
    </aside></div>
    ${f.erro?`<p class="redir-erro" role="alert">${esc(f.erro)}</p>`:""}
    <div class="redir-acoes redir-salvar"><button type="submit" class="btn prim" ${f.salvando||f.enviando?"disabled":""}>${f.salvando?"Salvando…":"Salvar link"}</button><button type="button" class="btn" data-redir-acao="cancelar">Cancelar</button></div></form>`;
}

export function vRedirecionador(S,esc){
  const r=S.redir,topo='<header class="redir-cab"><span class="rotulo">HYDRA PRIV</span><h1>Redirecionador</h1><p>Um link curto com sua foto, uma verificação automática e o salto para o seu destino.</p></header>';
  if(!r||r.contexto!==contexto(S)||r.carregando)return `<div class="redir">${topo}<section class="cartao secao" aria-busy="true"><p role="status">Carregando seus links…</p></section></div>`;
  if(r.erro)return `<div class="redir">${topo}<section class="cartao secao"><p class="redir-erro" role="alert">${esc(r.erro)}</p><button type="button" class="btn" data-redir-acao="recarregar">Tentar novamente</button></section></div>`;
  const d=r.dados,form=r.form||S.redir.form;
  if(form)return `<div class="redir redir-editando">${editor(d,form,{idioma:"pt",estado:"verificando",...r.previa},esc)}</div>`;
  const slugPagina=slugPaginaDe(d);
  const seletor=d.paginas.length>1?`<label class="bio-campo redir-pagina">Página<select data-redir-pagina>${d.paginas.map(p=>`<option value="${esc(p.id)}" ${p.id===d.atual?"selected":""}>${esc(p.nome||p.slug)} · /${esc(p.slug)}</option>`).join("")}</select></label>`:"";
  const alerta=d.publicada?"":'<p class="redir-aviso" role="status">Publique sua página em <a href="#bio-priv">Minha página</a> para os links entrarem no ar. Você já pode criá-los.</p>';
  const lista=d.links.map(l=>{
    const completo=baseLink()+`/r/${slugPagina}/${l.slug}`,online=!!d.publicada&&l.ativo,foto=l.foto||d.avatar;
    const feio=slugFeio(l.slug)?(novo=>`<p class="redir-aviso">Este endereço ficou comprido e estranho. <button type="button" class="btn sm" data-redir-acao="trocarSlug" data-novo="${esc(novo)}">Trocar para /${esc(novo)}</button></p>`)(slugSugerido(d,l)):"";
    return `<li class="cartao redir-item" data-redir-id="${esc(l.id)}" style="--c:${corValida(l.cor)}"><div class="redir-item-topo"><span class="redir-ico">${foto?`<img src="${esc(foto)}" alt="">`:ICONE}</span><div class="redir-item-nome"><b>${esc(l.nome)}</b><small>${online?"No ar":l.ativo?"Aguardando publicação":"Desligado"} · ${Number(l.espera)}s de espera${l.video?" · com vídeo":""}</small></div><label class="bio-switch"><input type="checkbox" role="switch" data-redir-ativo ${l.ativo?"checked":""} aria-label="Ligar o link ${esc(l.nome)}"><i></i></label></div>
      <code class="redir-url">${esc(completo)}</code><p class="redir-destino" title="${esc(l.destino)}">Vai para ${esc(destinoTelegram(l.destino))}</p>${feio}
      <div class="redir-rodape"><span class="redir-cliques">${esc(cliquesTxt(l.cliques))}</span><div class="redir-acoes"><button type="button" class="btn sm prim" data-redir-acao="copiar" data-caminho="${esc(completo)}" ${online?"":"disabled"}>Copiar link</button><button type="button" class="btn sm" data-redir-acao="editar">Editar</button><button type="button" class="btn sm fant perigo" data-redir-acao="excluir">Excluir</button></div></div></li>`;
  }).join("");
  const corpo=d.links.length?`<ul class="redir-lista">${lista}</ul>`:`<section class="cartao secao redir-vazio"><span class="redir-ico">${ICONE}</span><h2>Nenhum link ainda</h2><p>Crie o primeiro, por exemplo “Telegram”, e divulgue o endereço curto.</p></section>`;
  return `<div class="redir">${topo}<div class="redir-barra">${seletor}<div class="redir-acoes"><button type="button" class="btn sm" data-redir-acao="recarregar">Atualizar cliques</button><button type="button" class="btn prim" data-redir-acao="novo">Novo link</button></div></div>${alerta}${corpo}<p class="ajuda">O clique conta quando a verificação termina ou quando a pessoa usa o botão. Repetições do mesmo aparelho no mesmo minuto não somam.</p></div>`;
}

// Foto do link: quadrado de 384 px em JPEG.
async function reduzirFoto(arquivo){
  const img=await createImageBitmap(arquivo),lado=Math.min(img.width,img.height),tela=document.createElement("canvas");tela.width=tela.height=384;
  tela.getContext("2d").drawImage(img,(img.width-lado)/2,(img.height-lado)/2,lado,lado,0,0,384,384);img.close?.();
  return new Promise((ok,erro)=>tela.toBlob(b=>b?ok(b):erro(Error("Não foi possível ler essa imagem.")),"image/jpeg",.82));
}

export function instalarRedirecionador({S,api,render,aviso}){
  const url=(pagina,extra="")=>"bio-priv/redirecionadores"+extra+(pagina?"?pagina="+encodeURIComponent(pagina):"");
  async function carregar(pagina){
    const pedido={contexto:contexto(S),carregando:true,pagina};S.redir=pedido;render();
    try{const dados=await api(url(pagina));if(S.redir!==pedido)return;S.redir={contexto:pedido.contexto,pagina:dados.atual,dados};}
    catch(e){if(S.redir!==pedido)return;S.redir={contexto:pedido.contexto,pagina,erro:e.message};}
    render();
  }
  async function salvar(links){
    const r=S.redir;if(r.salvando)throw Error("Aguarde o salvamento anterior terminar.");r.salvando=true;
    try{r.dados=await api(url(r.dados.atual),{metodo:"PUT",corpo:{links:links.map(({cliques,erro,salvando,enviando,info,videoLocal,tocar,...l})=>({...l,textos:semVazios(l.textos)}))}});}
    finally{r.salvando=false;}
  }
  const enviar=async blob=>(await api(url("","/midia"),{metodo:"POST",bruto:await blob.arrayBuffer(),tipo:blob.type})).url;
  const soltarLocal=f=>{if(f?.videoLocal)URL.revokeObjectURL(f.videoLocal);};
  async function receber(tipo,arquivo){
    const r=S.redir,f=r?.form;if(!f||!arquivo||f.enviando)return;
    f.enviando=tipo;f.erro="";if(tipo==="video")f.info="";render();
    try{
      if(tipo==="foto"){f.foto=await enviar(await reduzirFoto(arquivo));}
      else{
        const v=await processarVideo(arquivo,{ofuscar:f.ofuscar!==false}),poster=await enviar(v.poster),video=await enviar(v.video);
        soltarLocal(f);Object.assign(f,{video,poster,videoOfuscado:v.ofuscado,videoLocal:URL.createObjectURL(v.video),info:`Pronto: ${Math.max(1,Math.round(v.bytes/1024))} KB · ${v.largura}×${v.altura} · ${String(v.segundos).slice(0,3).replace(".",",")} s. Salve o link para publicar.`});
      }
    }catch(e){f.erro=e.message;}
    f.enviando="";if(S.redir===r&&r.form===f)render();
  }
  let espera;
  function ajustarPrevia(){
    clearTimeout(espera);espera=setTimeout(()=>{
      const r=S.redir,f=r?.form,quadro=document.getElementById("redirPrevia");if(!f||!quadro)return;
      quadro.srcdoc=htmlPrevia(r.dados,f,r.previa);
      const codigo=document.getElementById("redirLinkCompleto");if(codigo)codigo.textContent=baseLink()+caminhoDoForm(r.dados,f);
      const campo=document.querySelector('[data-redir-campo="slug"]');if(campo)campo.placeholder=slugDoForm(r.dados,{...f,slug:""})||"vem do nome";
      const valor=document.getElementById("redirEsperaValor");if(valor)valor.textContent=f.espera+" s";
    },220);
  }
  const abrir=form=>{const r=S.redir;r.form=form;r.previa={idioma:"pt",estado:"verificando",aberta:false};render();document.querySelector('[data-redir-campo="nome"]')?.focus();};
  const fechar=()=>{soltarLocal(S.redir.form);S.redir.form=null;};
  const idDe=el=>el.closest("[data-redir-id]")?.dataset.redirId;
  const copiar=async texto=>{try{await navigator.clipboard.writeText(texto);aviso("Link copiado.");}catch{aviso("Não foi possível copiar. Endereço: "+texto,true);}};
  document.addEventListener("click",async ev=>{
    const el=ev.target.closest?.("[data-redir-acao]");if(!el||S.aba!=="redirecionador")return;
    const a=el.dataset.redirAcao,r=S.redir,f=r?.form;
    if(a==="recarregar")return carregar(r?.pagina);
    if(!r?.dados)return;
    if(a==="novo")return abrir(novoLink());
    if(a==="copiar")return copiar(el.dataset.caminho);
    if(f){
      if(a==="cancelar"){fechar();return render();}
      if(a==="copiarCompleto")return copiar(baseLink()+caminhoDoForm(r.dados,f));
      if(a==="semFoto")f.foto="";
      else if(a==="cor")f.cor=el.dataset.redirCor;
      else if(a==="tocarVideo")f.tocar=true;
      else if(a==="removerVideo"){soltarLocal(f);Object.assign(f,{video:"",poster:"",videoLocal:"",videoOfuscado:false,tocar:false,info:""});}
      else if(a==="previaIdioma")r.previa.idioma=el.dataset.valor;
      else if(a==="previaEstado")r.previa.estado=el.dataset.valor;
      else if(a==="verPrevia")r.previa.aberta=true;
      else if(a==="fecharPrevia")r.previa.aberta=false;
      else return;
      return render();
    }
    const link=r.dados.links.find(l=>l.id===idDe(el));if(!link)return;
    if(a==="editar"){const {cliques,...l}=link;return abrir({...novoLink(),...structuredClone(l),destino:destinoTelegram(l.destino)});}
    if(a==="trocarSlug"){
      if(!confirm(`Trocar o endereço para /${el.dataset.novo}? O endereço antigo para de funcionar.`))return;
      try{await salvar(r.dados.links.map(l=>l.id===link.id?{...l,slug:el.dataset.novo}:l));aviso("Endereço trocado.");}catch(e){aviso(e.message,true);}
      return render();
    }
    if(a==="excluir"){
      if(!confirm(`Excluir o link “${link.nome}”? O endereço para de funcionar.`))return;
      try{await salvar(r.dados.links.filter(l=>l.id!==link.id));aviso("Link excluído.");}catch(e){aviso(e.message,true);}
      render();
    }
  });
  document.addEventListener("input",ev=>{
    const f=S.redir?.form,d=ev.target.dataset;if(!f||!d)return;
    if(d.redirCampo)f[d.redirCampo]=ev.target.value;
    else if(d.redirTexto){const [i,k]=d.redirTexto.split(".");f.textos||={};(f.textos[i]||={})[k]=ev.target.value;}
    else return;
    ajustarPrevia();
  });
  document.addEventListener("change",async ev=>{
    const t=ev.target,r=S.redir;if(!r?.dados)return;
    if(t.matches?.("[data-redir-pagina]"))return carregar(t.value);
    if(t.matches?.("[data-redir-arquivo]"))return receber(t.dataset.redirArquivo,t.files?.[0]);
    const f=r.form,nome=t.dataset?.redirChave;
    if(f&&nome){
      f[nome]=t.checked;
      if(nome==="ofuscar"){
        if(t.checked&&f.video&&!f.videoOfuscado){soltarLocal(f);Object.assign(f,{video:"",poster:"",videoLocal:"",tocar:false,info:"Envie o vídeo de novo: o desfoque é gravado no próprio arquivo."});}
        else if(!t.checked&&f.videoOfuscado)f.info="O arquivo atual já está desfocado. Para um vídeo nítido, envie de novo.";
      }
      return render();
    }
    if(t.matches?.("[data-redir-ativo]")){const id=idDe(t);try{await salvar(r.dados.links.map(l=>l.id===id?{...l,ativo:t.checked}:l));aviso(t.checked?"Link ligado.":"Link desligado.");}catch(e){aviso(e.message,true);}render();}
  });
  // O sandbox sem scripts bloqueia o autoplay: o painel dá o play no vídeo da prévia.
  document.addEventListener("load",ev=>{if(ev.target.id==="redirPrevia")ev.target.contentDocument?.querySelector("video")?.play().catch(()=>{});},true);
  const alvoSolta=ev=>S.aba==="redirecionador"&&ev.target.closest?.("[data-redir-solta]");
  document.addEventListener("dragover",ev=>{const a=alvoSolta(ev);if(a){ev.preventDefault();a.classList.add("sobre");}});
  document.addEventListener("dragleave",ev=>alvoSolta(ev)?.classList?.remove("sobre"));
  document.addEventListener("drop",ev=>{const a=alvoSolta(ev);if(a){ev.preventDefault();ev.stopPropagation();receber(a.dataset.redirSolta,ev.dataTransfer?.files?.[0]);}},true);
  document.addEventListener("submit",async ev=>{
    if(!ev.target.matches?.("[data-redir-form]"))return;ev.preventDefault();
    const r=S.redir,f=r?.form;if(!f||f.salvando||f.enviando)return;f.salvando=true;f.erro="";render();
    try{
      // Endereço vazio (ou um link colado no campo errado) vira o nome.
      const pronto={...f,slug:slugDoForm(r.dados,f)};
      await salvar(f.id?r.dados.links.map(l=>l.id===f.id?pronto:l):[...r.dados.links,pronto]);fechar();aviso("Link salvo.");
    }catch(e){f.erro=e.message;f.salvando=false;}
    render();
  });
  return {
    garantir(){if(!S.redir||S.redir.contexto!==contexto(S))carregar(S.bioPaginaId);},
    // Ao sair da tela, descarta a lista para voltar com cliques e publicação atualizados (sem perder um formulário aberto).
    sair(){if(S.redir&&!S.redir.form)S.redir=null;},
  };
}

const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const url=s=>{try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password?u.href:"";}catch{return "";}};
const imagem=s=>/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(s||"")?s:url(s);
const icone=(nome)=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${{
  cadeado:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  seta:'<path d="M5 12h14m-5-5 5 5-5 5"/>',
  estrela:'<path d="m12 3 2.5 5.5L21 9l-5 4.3 1.5 6.2L12 16l-5.5 3.5 1.5-6.2L3 9l6.5-.5z"/>',
  instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
  chevron:'<path d="m6 14 6-6 6 6"/>',
}[nome]||""}</svg>`;
const preco=b=>Number.isInteger(b.centavos)&&b.centavos>0?(b.centavos/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}):"";
function acao(b,conteudo){
  const label=esc(`${b.rotulo||"Assinar"}: ${b.titulo}${preco(b)?", "+preco(b):""}`),attrs=`class="bio-plano-link" aria-label="${label}"`;
  if(b.tipo==="pix")return `<button type="button" ${attrs} data-bio-pix="${esc(b.id)}">${conteudo}</button>`;
  const link=url(b.url);return link?`<a ${attrs} href="${esc(link)}" target="_blank" rel="noopener noreferrer">${conteudo}</a>`:`<button ${attrs} disabled>${conteudo}</button>`;
}
export function vPerfilBio(c,{preview=false}={}){
  const nome=c.nome||"Seu nome",avatar=imagem(c.avatar),capa=imagem(c.capa),botoes=(c.botoes||[]).filter(b=>b.ativo!==false),[principal,...outros]=botoes;
  const foto=avatar?`<img class="bio-destaque-foto" src="${esc(avatar)}" alt="" referrerpolicy="no-referrer">`:`<span class="bio-destaque-foto" aria-hidden="true">${esc(nome.slice(0,1).toUpperCase())}</span>`;
  return `<main class="bio-pagina bio-modelo-priv"><header class="bio-topbar"><a class="bio-marca" href="#perfil">bio<span>priv</span><i aria-hidden="true">.</i></a><span>${preview?"PRÉVIA DA SUA PÁGINA":"CONTEÚDO EXCLUSIVO"}</span></header>
    <div class="bio-card-perfil"><div class="bio-capa">${capa?`<img src="${esc(capa)}" alt="Capa de ${esc(nome)}" referrerpolicy="no-referrer">`:'<div class="bio-capa-decor" aria-hidden="true"></div>'}</div>
    <section class="bio-perfil" id="perfil"><div class="bio-identidade"><div class="bio-avatar">${avatar?`<img src="${esc(avatar)}" alt="Foto de ${esc(nome)}" referrerpolicy="no-referrer">`:`<span>${esc(nome.slice(0,1).toUpperCase())}</span>`}</div><h1>${esc(nome)}</h1>${c.usuario?`<a class="bio-usuario" href="https://www.instagram.com/${encodeURIComponent(c.usuario)}/" target="_blank" rel="noopener noreferrer">@${esc(c.usuario)}</a>`:""}<p class="bio-descricao">${esc(c.descricao||"Seus conteúdos exclusivos e seus links em um só lugar.")}</p>${c.usuario?`<a class="bio-social" href="https://www.instagram.com/${encodeURIComponent(c.usuario)}/" aria-label="Abrir Instagram de ${esc(nome)}" target="_blank" rel="noopener noreferrer">${icone("instagram")}</a>`:""}</div>
      <div class="bio-ofertas"><div class="bio-ctas">${principal?`<article class="bio-cta bio-destaque"><span class="bio-destaque-tag">${icone("estrela")} ACESSO EXCLUSIVO</span><h2>${esc(c.destaqueTitulo||"Seu acesso")}<br><em>${esc(c.destaqueEnfase||"exclusivo.")}</em></h2><div class="bio-destaque-mensagem">${foto}<p>${esc(c.destaqueTexto||"Vem acompanhar meus conteúdos de perto. Te espero por aqui!")}</p></div>${acao(principal,`<span>${esc(principal.rotulo||(principal.tipo==="pix"?"Pagar com Pix":"Assinar agora"))}</span>${preco(principal)?`<strong>${esc(preco(principal))}</strong>`:""}${icone("seta")}`)}<p class="bio-destaque-legenda">${icone("cadeado")} ${esc(principal.titulo)}${principal.subtitulo?` · ${esc(principal.subtitulo)}`:""}</p></article>`:'<div class="bio-vazia">Adicione seus planos e botões no editor.</div>'}
      ${outros.length?`<details class="bio-planos" open><summary class="bio-ofertas-titulo"><h2>${esc(c.chamada||"Assinaturas")}</h2>${icone("chevron")}</summary><div class="bio-planos-lista">${outros.map(b=>`<article class="bio-cta">${acao(b,`<span class="bio-plano-nome">${esc(b.titulo)}${b.subtitulo?`<small>${esc(b.subtitulo)}</small>`:""}</span><span class="bio-plano-preco">${preco(b)?`<strong>${esc(preco(b))}</strong>`:""}${icone("seta")}</span>`)}</article>`).join("")}</div></details>`:""}</div><p class="bio-ofertas-ajuda">${icone("cadeado")} ${principal?.tipo==="pix"?"Confira os dados no seu banco antes de pagar.":"Continue no checkout para concluir sua assinatura."}</p></div></section></div><footer class="bio-pe">${esc(nome)}<span>Bio Priv · Seu Estúdio</span></footer></main>`;
}

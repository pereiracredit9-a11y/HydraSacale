import {conteudoCompartilhadoX} from './bio-x-content.mjs';
import {segundosPreviaX} from './bio-x-config.mjs';
// Modelo X da Hydra Priv: depois do aviso de conteúdo sensível, o perfil aparece no formato de um perfil do X
// (capa, foto, nome, @, bio, link, data de entrada, seguindo/seguidores, abas e feed). Tudo vem do que a pessoa
// configurou no editor: os planos ficam no post fixado e tocar numa prévia ou em "Seguir" abre o plano principal.
// Os auxiliares (escape, imagens, botões de plano) chegam de bio-layout.mjs para não duplicar regras de segurança.
const ic=(d,extra='')=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const IC={
  cadeado:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  avancar:'<path d="m9 5 7 7-7 7"/>',
  voltar:'<path d="M20 12H5m6-6-6 6 6 6"/>',
  busca:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  mais:'<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',
  msg:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  calendario:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4"/>',
  local:'<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  fixado:'<path d="M9 3h6l-1 6 4 4H6l4-4zM12 13v8"/>',
  resposta:'<path d="M4 5h16v11H9l-5 4z"/>',
  repost:'<path d="M7 7h11l-3-3m3 3-3 3M17 17H6l3 3m-3-3 3-3"/>',
  curtida:'<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>',
  views:'<path d="M5 20V10m5 10V4m5 16v-7m5 7v-4"/>',
  salvar:'<path d="M6 3h12v18l-6-4-6 4z"/>',
  compartilhar:'<path d="M12 3v12m-5-7 5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>',
};
const SELO_X='<svg class="bio-x-selo" viewBox="0 0 22 22" role="img" aria-label="Perfil verificado"><title>Perfil verificado</title><path fill="#1d9bf0" d="M20.4 11c0-1.3-.8-2.5-2-3 .4-1.2.1-2.6-.8-3.5-.9-.9-2.3-1.2-3.5-.8-.5-1.2-1.7-2-3.1-2s-2.5.8-3 2c-1.3-.4-2.600-.1-3.500.8S3.3 6.8 3.7 8C2.5 8.5 1.7 9.7 1.7 11s.8 2.5 2 3c-.4 1.2-.1 2.6.8 3.5.9.9 2.3 1.2 3.5.8.5 1.2 1.7 2 3 2s2.6-.8 3.1-2c1.2.4 2.6.1 3.5-.8.9-.9 1.2-2.3.8-3.5 1.2-.5 2-1.7 2-3z"/><path fill="#fff" d="m9.6 14.9-3.3-3.3 1.3-1.3 2 2 4.9-5 1.3 1.4z"/></svg>';
const NIVEL={sensitive:'Conteúdo sensível. Esta mídia pode não ser adequada para todos.',adult:'Conteúdo adulto com restrição de idade. Esta mídia pode não ser adequada para todos. O vídeo completo está disponível no acesso exclusivo.',explicit:'Conteúdo explícito. Esta mídia é só para maiores de 18 anos. Para ver, confirme sua idade no perfil.'};
// "privacy.com.br/profile/Fulano" a partir do link do plano principal (sem protocolo, como o X mostra).
export function linkVisivel(link,max=30){try{const u=new URL(link);const t=(u.host.replace(/^www\./,'')+u.pathname.replace(/\/$/,''));return t.length>max?t.slice(0,max-1)+'…':t;}catch{return '';}}

export function vPerfilX(c,{preview=false}={},h){
  const {esc,imagem,url,acao,preco,enquadro,vXWarning,vIdiomasBio,vSeloConfianca,vAvaliacoes,vBrinde,vMimoCard,compacto}=h;
  const x=c.x||{},tempo=segundosPreviaX(c.x?.previaSegundos),nome=c.nome||'Seu nome',avatar=imagem(c.avatar),capa=imagem(c.capa);
  const selo=c.verificado?.ativo===true&&c.verificado?.confirmo===true?SELO_X:'';
  const botoes=(c.botoes||[]).filter(b=>b.ativo!==false),extras=botoes.filter(b=>b.grupo==='extra'),planos=botoes.filter(b=>b.grupo!=='extra'),principal=planos[0];
  const destino=principal?url(principal.url):'',linkTexto=String(x.link||'').trim()||linkVisivel(destino);
  const n=v=>/^\d+$/.test(String(v??''))?compacto(Number(v)):String(v??'').trim();
  const conteudo=conteudoCompartilhadoX(c),totalPosts=String(x.posts||'').trim()?n(x.posts):compacto(conteudo.postagens);
  const resumo=conteudo.ativo?`<ul class="bio-x-conteudo-numeros" aria-label="Conteúdo do perfil">${[['fotos','Fotos'],['videos','Vídeos'],['bloqueados','Exclusivos'],['curtidas','Curtidas']].filter(([k])=>conteudo[k]!==''&&conteudo[k]!=null).map(([k,t])=>`<li><b>${esc(n(conteudo[k]))}</b><span>${t}</span></li>`).join('')}</ul>`:'';
  const foto=(cls)=>avatar?`<img class="${cls}" src="${esc(avatar)}" style="${enquadro(c,'avatar')}" alt="" referrerpolicy="no-referrer">`:`<span class="${cls} bio-x-inicial" aria-hidden="true">${esc(nome.slice(0,1).toUpperCase())}</span>`;
  const autor=`<div class="bio-x-autor"><b>${esc(nome)}</b>${selo}${c.usuario?`<span>@${esc(c.usuario)}</span>`:''}</div>`;
  const acoes=(curtidas)=>`<footer class="bio-x-acoes" aria-hidden="true"><span>${ic(IC.resposta)}</span><span>${ic(IC.repost)}</span><span>${ic(IC.curtida)}${curtidas?`<i>${esc(curtidas)}</i>`:''}</span><span>${ic(IC.views)}</span><span class="bio-x-acoes-fim">${ic(IC.salvar)}${ic(IC.compartilhar)}</span></footer>`;
  const linhaLink=linkTexto?`<span class="bio-x-link-texto">${esc(linkTexto)}</span>`:'';
  const cartaoPlano=(b,i)=>`<article class="bio-x-opcao-plano" data-plano-grupo="${b.grupo==='extra'?'extra':'plano'}">${acao(b,`<span class="bio-x-plano-topo"><span class="bio-x-plano-categoria">${b.grupo==='extra'?'EXTRA EXCLUSIVO':'ASSINATURA'}</span><span class="bio-plano-nome" data-bio-traduzir="plano:${esc(b.id)}">${esc(b.titulo)}</span><span class="bio-plano-preco">${preco(b)?`<strong>${esc(preco(b))}</strong>`:''}</span></span>${b.subtitulo?`<span class="bio-x-beneficios">${esc(b.subtitulo)}</span>`:''}<span class="bio-x-plano-cta">${ic(IC.cadeado)}${esc(b.rotulo||'Liberar meu acesso')}<span class="bio-x-cta-icone" aria-hidden="true">${ic(IC.avancar)}</span></span>`)}</article>`;
  const liberar=`<dialog id="bioXUnlock" class="bio-x-unlock" aria-labelledby="bioXUnlockTitulo"><button type="button" class="bio-x-unlock-fechar" data-bio-x-close aria-label="Fechar planos">×</button><div class="bio-x-unlock-hero">${capa?`<img class="bio-x-unlock-capa" src="${esc(capa)}" style="${enquadro(c,'capa')}" alt="">`:''}<span class="bio-x-unlock-hero-tag">CONTEÚDO EXCLUSIVO</span></div><div class="bio-x-unlock-body"><header class="bio-x-unlock-perfil">${foto('bio-x-unlock-avatar')}<div><b>${esc(nome)}${selo}</b>${c.usuario?`<span>@${esc(c.usuario)}</span>`:''}</div></header><span class="bio-x-unlock-kicker">SEU PRÓXIMO PLAY COMEÇA AQUI</span><h2 id="bioXUnlockTitulo">Para liberar este vídeo</h2><p class="bio-x-unlock-descricao">Escolha seu acesso e venha ver o conteúdo completo.</p>${resumo}<section class="bio-planos bio-x-planos" id="bio-x-planos" aria-label="Planos de acesso"><div class="bio-planos-lista">${botoes.map(cartaoPlano).join('')||'<p>Nenhum plano disponível no momento.</p>'}</div></section></div></dialog>`;
  const aviso=NIVEL[x.nivel]||NIVEL.adult,bloquear=true;
  // Sem prévia enviada, o post ainda mostra o cartão protegido; a capa é só o fundo estático.
  const fixado=`<article class="bio-x-post bio-x-fixado"><div class="bio-x-fixado-rotulo">${ic(IC.fixado)}<span>Fixado</span></div><div class="bio-x-post-corpo">${foto('bio-x-post-foto')}<div class="bio-x-post-conteudo">${autor}<p class="bio-x-texto" data-bio-traduzir="x-fixado">${esc(String(x.fixado||'').trim()||'Meu conteúdo completo está aqui. Escolha seu acesso 👇')}</p>${linhaLink?`<p class="bio-x-texto bio-x-post-link">${linhaLink}</p>`:''}<div data-bio-x-unlock role="button" tabindex="0" aria-label="Ver planos de ${esc(nome)}" class="bio-x-midia bio-post-midia bio-x-midia-bloqueada bio-x-sem-previa">${capa||avatar?`<img src="${esc(capa||avatar)}" alt="" aria-hidden="true">`:''}<div class="bio-x-midia-aviso"><strong class="bio-x-lock-titulo">Vídeo trancado</strong><p>${esc(aviso)} Toque em Liberar para escolher seu acesso.</p><button type="button" class="bio-x-mostrar" data-bio-x-unlock aria-label="Liberar conteúdo de ${esc(nome)}">Liberar</button></div></div>${preview?'<p class="bio-x-configurar-previa">Envie uma prévia de vídeo em Página → Post do X para reproduzir pelo tempo escolhido acima.</p>':''}${acoes('')}</div></div></article>`;
  const posts=(c.previas||[]).filter(p=>p.processada===true).slice(0,8).map((p,i)=>{const fonte=/^\/bio-midia\/[0-9a-f-]{36}\.(jpg|png|webm|mp4)$/.test(p.url||'')?p.url:url(p.url);if(!fonte)return '';
    const midia=p.tipo==='video'?`<video src="${esc(fonte)}#t=0.1" autoplay muted playsinline webkit-playsinline disablepictureinpicture preload="auto" aria-label="Vídeo de prévia"></video>`:`<img src="${esc(fonte)}" alt="Imagem de prévia">`;
    return `<article class="bio-x-post bio-post-previa ${i===0?'bio-x-post-fixado':''}" data-bio-previa="${esc(p.id)}" data-tipo="${p.tipo==='video'?'video':'imagem'}">${i===0?`<div class="bio-x-fixado-rotulo">${ic(IC.fixado)}<span>Fixado</span></div>`:''}<div class="bio-x-post-corpo">${foto('bio-x-post-foto')}<div class="bio-x-post-conteudo">${autor}<p class="bio-x-texto" data-bio-traduzir="x-legenda">${esc(String((i===0?x.fixado:'')||x.legenda||'').trim()||'Versão completa aqui 👇')}</p>${linhaLink?`<p class="bio-x-texto bio-x-post-link">${linhaLink}</p>`:''}<div data-bio-x-segundos="${tempo}" data-bio-x-unlock role="button" tabindex="0" aria-label="Ver prévia e planos de ${esc(nome)}" class="bio-x-midia bio-post-midia ${bloquear?'bio-x-midia-bloqueada':''}">${midia}<span class="bio-x-preview-badge">Prévia · ${tempo} s</span>${bloquear?`<div class="bio-x-midia-aviso"><strong class="bio-x-lock-titulo">${p.tipo==='video'?'Vídeo trancado':'Conteúdo trancado'}</strong><p>${esc(aviso)} Toque em Liberar para escolher seu acesso.</p><button type="button" class="bio-x-mostrar" data-bio-x-unlock aria-label="Liberar conteúdo de ${esc(nome)}">Liberar</button></div>`:''}</div>${acoes(String(p.curtidas||'').trim())}</div></div></article>`;}).join('');
  const abas=[['posts','Posts'],['respostas','Respostas'],['reposts','Reposts'],['midias','Mídias']].filter(([k])=>x.abas?.[k]!==false);
  const inicial=abas[0]?.[0]||'posts';
  const seguindo=n(x.seguindo),seguidores=n(x.seguidores);
  return `<main class="bio-pagina bio-modelo-x bio-x ${x.ativo!==false?'bio-x-pending':''}">${vXWarning(c)}
  <header class="bio-x-topo"><a class="bio-x-topo-btn" href="#perfil" aria-label="Voltar ao topo">${ic(IC.voltar)}</a><div class="bio-x-topo-nome"><b>${esc(nome)}${selo}</b><small>${esc(totalPosts)} ${totalPosts==='1'?'post':'posts'}</small></div>${vIdiomasBio()}<span class="bio-x-topo-btn" aria-hidden="true">${ic(IC.busca)}</span></header>${vSeloConfianca(c)}
  <section class="bio-x-perfil" id="perfil"><div class="bio-x-capa">${capa?`<img src="${esc(capa)}" style="${enquadro(c,'capa')}" alt="Capa de ${esc(nome)}" referrerpolicy="no-referrer">`:''}</div>
    <div class="bio-x-perfil-topo">${foto('bio-x-avatar')}<div class="bio-x-perfil-acoes"><button type="button" class="bio-x-circulo" data-bio-conf aria-haspopup="dialog" aria-label="Ver selo de confiança">${ic(IC.mais)}</button><button type="button" class="bio-x-circulo" data-bio-x-seguir aria-label="Enviar mensagem">${ic(IC.msg)}</button><button type="button" class="bio-x-seguir" data-bio-x-seguir>${esc(String(x.botaoSeguir||'').trim()||'Seguir')}</button></div></div>
    <h1 class="bio-x-nome">${esc(nome)}${selo}</h1>${c.usuario?`<p class="bio-x-usuario">@${esc(c.usuario)}</p>`:''}
    <p class="bio-x-bio bio-descricao" id="bioDescricao" data-bio-traduzir="descricao">${esc(c.descricao||'Seus conteúdos exclusivos e seus links em um só lugar.')}</p>
    <ul class="bio-x-meta">${String(x.local||'').trim()?`<li>${ic(IC.local)}<span>${esc(x.local)}</span></li>`:''}${linkTexto&&destino?`<li>${ic(IC.link)}<a href="${esc(destino)}" target="_blank" rel="noopener noreferrer" data-bio-x-seguir>${esc(linkTexto)}</a></li>`:''}${String(x.entrou||'').trim()?`<li>${ic(IC.calendario)}<span><span>Entrou em</span> ${esc(x.entrou)}</span></li>`:''}</ul>
    ${seguindo||seguidores?`<p class="bio-x-numeros">${seguindo?`<span><b>${esc(seguindo)}</b> Seguindo</span>`:''}${seguidores?`<span><b>${esc(seguidores)}</b> Seguidores</span>`:''}</p>`:''}
  ${resumo}</section>
  ${abas.length?`<nav class="bio-abas bio-x-abas" role="tablist" aria-label="Filtrar conteúdo">${abas.map(([k,t],i)=>`<button type="button" role="tab" class="${i===0?'on':''}" aria-selected="${i===0}" data-bio-x-aba="${k}"><span>${t}</span>${k==='posts'?`<small>${esc(n(conteudo.postagens))}</small>`:k==='midias'?`<small>${esc(n(conteudo.midias))}</small>`:''}</button>`).join('')}</nav>`:''}
  <section class="bio-feed-previas bio-x-feed" data-filtro="${inicial}" aria-label="Postagens">${posts||fixado}<p class="bio-x-vazio bio-x-vazio-respostas" role="status" ${inicial==='respostas'?'':'hidden'}>Ainda não há respostas.</p><p class="bio-x-vazio bio-x-vazio-reposts" role="status" ${inicial==='reposts'?'':'hidden'}>Ainda não há reposts.</p>${!posts?`<p class="bio-x-vazio bio-x-vazio-midias" role="status" ${inicial==='midias'?'':'hidden'}>Ainda não há mídias.</p>`:''}</section>${vAvaliacoes(c,{preview})}${vBrinde(c)}${liberar}
  <footer class="bio-pe">${esc(nome)}<span>${c.marca==="privacy"?"Conteúdo privado":"Hydra Priv · Hydra Scale"}</span></footer></main>`;
}

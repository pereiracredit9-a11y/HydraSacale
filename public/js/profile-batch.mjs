import {vAvatarConta} from './profile-account-view.mjs';
import {variarLegenda,vVariacoesLegenda} from './caption-variations.mjs';
import {vProgressoClonagem} from './profile-clone-progress.mjs';
import {opcoesMetadados,vMetadadosVideo} from './video-metadata-options.mjs';
import {uploadDireto,tipoArquivo,adequarFotoFeed,prepararArquivoEnvio,enviarParaEndereco,descreverEnvio} from './media-upload.mjs';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TEXTO_REPETIDO=/mesmo texto já foi agendado/i;
// Só reescreve com sinônimos (variação de legenda legítima). Sem marcas invisíveis: se o texto continuar igual, o post falha com o aviso do Zernio.
export function legendaDiferente(texto,n,seed){return variarLegenda(texto,{sinonimos:true,seed:seed+'/'+n});}
const urlDe=a=>{try{return URL.createObjectURL(a);}catch{return '';}};
export const chaveDestino=c=>c.integracao+'/'+c.conta;
// ---- Separação entre contas: aparelho e comentário próprios de cada perfil ----
// Cada conta declara um modelo de celular diferente; nenhuma repete enquanto houver modelo
// livre na mesma família. O mesmo serve para o comentário automático, que nunca sai igual
// em duas contas (texto idêntico de comentário é um dos sinais que liga perfis).
const FAMILIA_APARELHOS={iphone:['iphone13','iphone14','iphone15','iphone16','iphone17'],samsung:['s21','s22','s23','s24','s24ultra','s25','s25ultra'],motorola:['motog34','motog54','motog84','motog85'],pixel:['pixel']};
const ENFEITES_COMENTARIO=['🔥','🎁','✨','👀','💥','🚀','💫','📲'];
const hashConta=s=>{let h=2166136261;for(const ch of String(s||''))h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;return h>>>0;};
export function aparelhosPorConta(aparelho,chaves){
  const lista=[...new Set((chaves||[]).filter(Boolean))];
  if(!FAMILIA_APARELHOS[aparelho])return new Map(lista.map(k=>[k,aparelho||'nenhum']));
  const modelos=[...FAMILIA_APARELHOS[aparelho]],ordenadas=[...lista].sort((a,b)=>hashConta(a)-hashConta(b)||(a<b?-1:a>b?1:0)),mapa=new Map();
  ordenadas.forEach((k,i)=>mapa.set(k,modelos[i%modelos.length]));
  return mapa;
}
const ENFEITES_LEGENDA=['✨','🔥','💥','🎯','🚀','💫','👀','📌','🎁','⚡'];
// Legendas iguais em contas diferentes são um dos sinais mais diretos de que os perfis são da
// mesma pessoa. Aqui a legenda só muda quando o mesmo texto apareceria em outra conta: ganha um
// enfeite próprio daquela conta/post, estável a cada envio. Contas com spintax já saem diferentes.
function desduplicarLegendas(itens,chaveDe){
  const vistos=new Map();
  for(const x of itens){
    const t=String(x?.p?.legenda||'').trim();
    if(!t)continue;
    const key=chaveDe(x),dono=vistos.get(t);
    if(!dono){vistos.set(t,key);continue;}
    if(dono===key)continue; // a mesma conta pode repetir o texto; entre contas, não
    const enfeite=ENFEITES_LEGENDA[(hashConta(key)+hashConta(x.p.id||x.p.fonteId||t))%ENFEITES_LEGENDA.length];
    const base=t.replace(/(?:\p{Extended_Pictographic}|\uFE0F|\u200D)+$/gu,'').trimEnd()||t;
    x.p.legenda=base.slice(0,2200-enfeite.length-1)+' '+enfeite;
    vistos.set(x.p.legenda,key);
  }
  return itens;
}
export function separarLegendas(mapa,destinos){
  const saida=new Map(),pares=[];
  for(const key of destinos){
    const lista=(mapa?.get?.(key)||[]).map(p=>({...p}));
    saida.set(key,lista);
    for(const p of lista)pares.push({key,p});
  }
  desduplicarLegendas(pares,x=>x.key);
  return saida;
}
export function comentarioDaConta(texto,chave){
  const t=String(texto||'').trim().slice(0,2200);if(!t)return '';
  const enfeite=ENFEITES_COMENTARIO[hashConta('comentario/'+chave)%ENFEITES_COMENTARIO.length];
  const semEnfeite=t.replace(/(?:\p{Extended_Pictographic}|\uFE0F|\u200D)+$/gu,'').trimEnd();
  const final=(semEnfeite||t).slice(0,2200-enfeite.length-1)+' '+enfeite;
  return final.length<=2200?final:final.slice(0,2200);
}

// ---- O que copiar: perfil (foto, bio e @), fotos e Reels são chaves independentes; depois dá para marcar post a post ----
const VIDEO=/\.(mp4|mov)$/i;
export function classificarPost(p){const midias=Array.isArray(p?.midias)?p.midias:[];return p?.tipo==='destaque'?'destaque':midias.some(n=>VIDEO.test(n))?'reel':'foto';}
const elegivel=p=>!p?.incompleto&&(p?.midias?.length||0)<=20;
// Liga ou desliga todos os posts de um tipo ("foto" ou "reel"), sem mexer nos outros tipos.
export function aplicarEscopoPosts(perfis,tipo,ligado){
  for(const d of perfis||[])for(const p of d.posts||[]){
    if(!elegivel(p)){p.selecionado=false;continue;}
    if(classificarPost(p)===tipo)p.selecionado=!!ligado;
  }
}
export function contarEscopo(perfis){const c={fotos:0,reels:0,destaques:0,tudo:0,selFotos:0,selReels:0,selTotal:0};for(const d of perfis||[])for(const p of d.posts||[]){if(!elegivel(p))continue;const t=classificarPost(p);c.tudo++;if(t==='foto')c.fotos++;else if(t==='reel')c.reels++;else c.destaques++;if(p.selecionado){c.selTotal++;if(t==='foto')c.selFotos++;else if(t==='reel')c.selReels++;}}return c;}
// Põe primeiro, sem mudar a ordem dos outros, o destino cujo @ é o da conta já logada no Chrome (nenhuma troca de conta é preciso para ele).
export function ativaPrimeiro(itens,ativa,usuarioDe=x=>x.conta?.usuario){
  const u=String(ativa||'').replace(/^@/,'').toLowerCase();if(!u)return itens;
  return [...itens].sort((a,b)=>(String(usuarioDe(a)||'').toLowerCase()===u?0:1)-(String(usuarioDe(b)||'').toLowerCase()===u?0:1));
}
export function identidadesPlano(plano){
  const destinos=new Map();for(const x of plano){const key=chaveDestino(x.conta),old=destinos.get(key);if(old&&old.d.perfil.usuario.toLowerCase()!==x.d.perfil.usuario.toLowerCase())throw Error('Mais de uma origem para a foto e bio de @'+x.conta.usuario+'. Escolha uma origem ou desmarque o preparo da identidade.');destinos.set(key,x);}return [...destinos.values()];
}
export const INTERVALO_PADRAO=240;
export const COMENTARIO_PADRAO='PRESENTINHO NOS STORYS';
export const UNIDADES_RITMO={minutos:1,horas:60,dias:1440};
export const novoLotePerfil=()=>({contas:[],mapa:{},modo:'agora',inicio:'',intervalo:INTERVALO_PADRAO,ritmoCustom:null,comentarioAtivo:true,comentario:COMENTARIO_PADRAO,identidades:true,autorizado:false,finalUsuario:'01',baseUsuario:'',manuais:{},maes:[],aparelho:'iphone',legendas:{spintax:true,sinonimos:false}});
const somarMinutos=(local,minutos)=>new Date(Date.parse(local.slice(0,16)+'Z')+minutos*60000).toISOString().slice(0,16);
const agoraLocal=(fuso='America/Sao_Paulo')=>{const p=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:fuso,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;};
// Horários explícitos, sem cliques ou atividades simuladas. O servidor guarda os próximos posts na agenda.
export function ajustarHorarioConta(x){if(x.deslocamento>0&&!x.horarioSalvo)x.quando=somarMinutos(x.config?.agora||agoraLocal(x.config?.fuso||x.conta.fuso),x.deslocamento);return x;}
export function montarPlano(perfis,contas,mapa,{modo='rascunho',inicio='',intervalo=INTERVALO_PADRAO,limpar=true,aparelho='nenhum',aparelhos=null,legendas={},repetir=false,comentarioAtivo=false,comentario='',variarComentario=true,variacao='nenhuma'}={}){
  if(!['rascunho','agora','agendar'].includes(modo))throw Error('Escolha publicar agora ou agendar.');
  const mapaAparelhos=aparelhos instanceof Map?aparelhos:aparelhosPorConta(aparelho,Object.values(mapa||{}).flat());
  const forca=['leve','media','forte'].includes(variacao)?variacao:'nenhuma';
  const agenda=modo==='agendar';
  if(modo!=='rascunho'&&(!Number.isInteger(Number(intervalo))||Number(intervalo)<1||Number(intervalo)>43200))throw Error('Escolha um intervalo entre 1 minuto e 30 dias.');
  if(agenda&&!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(inicio))throw Error('Escolha uma data e hora válidas.');
  const base=Date.parse(inicio+'Z');if(agenda&&!Number.isFinite(base))throw Error('Data inválida.');
  const plano=[],contadores=new Map(),vistos=new Set();
  for(const [index,d]of perfis.entries())for(const key of mapa[index]||[]){
    const conta=contas.find(c=>chaveDestino(c)===key&&c.rede==='instagram');if(!conta)throw Error('Destino indisponível. Atualize a lista de contas.');
    for(const p of d.posts.filter(p=>p.selecionado&&!p.incompleto)){
      const unique=key+'/'+d.perfil.usuario.toLowerCase()+'/'+p.tipo+'/'+p.id;if(vistos.has(unique))continue;vistos.add(unique);
      const n=contadores.get(key)||0;contadores.set(key,n+1);
      plano.push(ajustarHorarioConta({d,p:{...p,legenda:variarLegenda(p.legenda,{...legendas,seed:key+'/'+d.perfil.usuario+'/'+p.id})},conta,metadados:opcoesMetadados({limpar,aparelho:mapaAparelhos.get(key)||aparelho}),repetir:repetir===true,primeiroComentario:comentarioAtivo===true?(variarComentario===false?String(comentario||'').trim().slice(0,2200):comentarioDaConta(comentario,key+'/'+d.perfil.usuario)):'',...(forca!=='nenhuma'?{variacao:forca,variacaoSemente:key+'/'+d.perfil.usuario+'/'+p.tipo+'/'+p.id}:{}),...(modo==='agora'?{agora:n===0,deslocamento:n*Number(intervalo)}:{}),quando:agenda?new Date(base+n*Number(intervalo)*60000).toISOString().slice(0,16):null}));
    }
  }
  if(!plano.length)throw Error('Selecione publicações e pelo menos um destino para cada origem desejada.');
  desduplicarLegendas(plano,(x)=>chaveDestino(x.conta));
  return plano;
}
const usuarioValido=v=>!v||(/^[a-z0-9._]{3,30}$/.test(v)&&!/^\.|\.$|\.\./.test(v));
export const validarNovoUsuario=usuarioValido;
// O @ não fica em Editar perfil: o Companion troca pela Central de Contas da Meta (accountscenter.instagram.com).
export const NOVO_USUARIO_ATIVO=true;
// ---- @ novo de cada conta: base do perfil importado + final que cresce por conta (01, 02… ou pj, pk…) ----
const limparBase=v=>String(v||'').toLowerCase().replace(/[^a-z0-9._]/g,'').replace(/^\.+|\.+$/g,'');
function somarLetras(s,n){const a=[...s].map(c=>c.charCodeAt(0)-97);for(let k=0;k<n;k++){let i=a.length-1;while(i>=0){if(a[i]<25){a[i]++;break;}a[i]=0;i--;}if(i<0)a.unshift(0);}return a.map(x=>String.fromCharCode(97+x)).join('');}
// "01" → 01, 02, 03… · "pj" → pj, pk, pl… · com prefixo fixo: "x01" → x01, x02…
export function proximoFinal(final,n=0){
  const f=String(final||'').toLowerCase().replace(/[^a-z0-9._]/g,'');
  if(!f)return String(n+1).padStart(2,'0');
  const num=f.match(/^(.*?)(\d+)$/);if(num)return num[1]+String(Number(num[2])+n).padStart(num[2].length,'0');
  const letras=f.match(/^(.*?)([a-z]+)$/);if(letras)return letras[1]+somarLetras(letras[2],n);
  return f+String(n+1);
}
export function usuarioComFinal(base,final,n=0){const f=proximoFinal(final,n),b=limparBase(base).slice(0,Math.max(1,30-f.length)).replace(/\.+$/,'');return b+f;}
export const baseDoGerador=(b,perfis,i=0)=>limparBase(b.baseUsuario||perfis[i]?.perfil?.usuario||'');
// Preenche o @ de cada conta marcada (na ordem dos cartões). Linhas editadas à mão (manuais) nunca são sobrescritas.
export function aplicarGeradorUsuarios(b,perfis){
  if(!b.autorizado)return;
  const chaves=[...new Set(perfis.flatMap((d,i)=>b.mapa[i]||[]))],manuais=b.manuais||={},nomes=b.usernames||={};
  chaves.forEach((k,n)=>{if(manuais[k])return;const origem=Math.max(0,perfis.findIndex((d,i)=>(b.mapa[i]||[]).includes(k)));nomes[k]=usuarioComFinal(baseDoGerador(b,perfis,origem),b.finalUsuario||'01',n);});
}
// Conta mãe do Clonador de uma conta filha (ou null: conta sem mãe fica sem etiqueta).
export function maeDaConta(maes,conta){const k=chaveDestino(conta);return (maes||[]).find(m=>(m.destinos||[]).some(d=>d.integracao+'/'+d.conta===k))||null;}
const tagMae=(b,c)=>{const m=maeDaConta(b.maes,c);return m?`<span class="perfil-mae-tag" title="Filha de @${esc(m.usuario)}">${esc(m.rotulo)} · @${esc(m.usuario)}</span>`:'';};
function vNovosUsuarios(b,perfis,disabled){
  if(!NOVO_USUARIO_ATIVO||!b.identidades)return '';
  const chaves=[...new Set(perfis.flatMap((d,i)=>b.mapa[i]||[]))],linhas=chaves.map(k=>b.contas.find(c=>chaveDestino(c)===k)).filter(Boolean);
  if(!linhas.length)return '';
  aplicarGeradorUsuarios(b,perfis);
  const base=baseDoGerador(b,perfis);
  const confirma=`<label class="perfil-lote-identidade"><input type="checkbox" data-perfil-lote="autorizado" ${b.autorizado?'checked':''} ${disabled}><span><b>Este perfil é meu, ou tenho autorização de quem aparece</b><small>Necessário para gerar os novos @ a partir do @ do perfil importado.</small></span></label>`;
  const gerador=b.autorizado?`<div class="perfil-usuario-gerador"><label>Base do @<input data-perfil-base value="${esc(base)}" maxlength="26" placeholder="usuario_base" autocomplete="off" spellcheck="false" ${disabled}></label><label>Primeiro final<input data-perfil-final value="${esc(b.finalUsuario||'01')}" maxlength="4" placeholder="01 ou pj" autocomplete="off" spellcheck="false" ${disabled}></label><small>O final cresce de conta em conta com a quantidade marcada: 01, 02, 03… ou pj, pk, pl…</small></div>`:'';
  return `<div class="perfil-novo-usuario"><h3>Novo @ de cada conta</h3><p>${b.autorizado?'O @ vem do perfil importado, com um final diferente por conta. Edite qualquer linha se quiser. Se o nome escolhido não estiver disponível, o Companion tenta trocar a última letra, acrescentar número e outros sufixos até o Instagram aceitar.':'Deixe vazio para manter o @ atual, ou confirme abaixo para gerar os novos @ a partir do perfil importado.'}</p>${confirma}${gerador}${linhas.map(c=>{const v=(b.usernames||{})[chaveDestino(c)]||'';return `<label>@${esc(c.usuario)} passa a ser<input data-perfil-usuario="${esc(chaveDestino(c))}" value="${esc(v)}" maxlength="30" placeholder="novo_usuario" autocomplete="off" spellcheck="false" aria-invalid="${!usuarioValido(v)}" ${disabled}></label>`;}).join('')}</div>`;
}
export function vLotePerfil(s){
  const b=s.lote||(s.lote=novoLotePerfil());
  const perfis=s.perfis||[s.dados],disabled=s.busy?'disabled':'',semPosts=perfis.every(d=>!(d.posts||[]).some(p=>p.selecionado&&!p.incompleto));
  return `<section class="cartao secao perfil-lote ${semPosts?'escopo-perfil':''}"><span class="rotulo">CONTAS DE DESTINO</span><h2>Escolha as contas para clonar</h2><p>Marque os destinos de cada origem. Um mesmo acervo pode ir para vários perfis. A prévia usa a foto e a bio do acervo. A identidade é aplicada ao iniciar, conforme sua escolha abaixo.</p><p class="perfil-aviso-clone">Os posts enviados por aqui vão direto para as contas marcadas e <b>não</b> são repetidos pelo Clonador, mesmo que uma conta mãe esteja marcada.</p><button class="btn sm" data-perfil-acao="destinos" ${disabled}>Atualizar meus perfis</button>
  ${vProgressoClonagem(b.progresso)}
  ${b.erro?`<p role="alert">${esc(b.erro)}</p>`:''}
  ${perfis.map((d,i)=>`<fieldset ${disabled}><legend>@${esc(d.perfil.usuario)} · ${d.posts.filter(p=>p.selecionado).length} post(s)</legend><div class="perfil-lote-destinos">${b.contas.map(c=>`<label class="perfil-destino-card"><input type="checkbox" data-perfil-destino="${i}" value="${esc(chaveDestino(c))}" ${(b.mapa[i]||[]).includes(chaveDestino(c))?'checked':''}>${vAvatarConta(c)}<span class="perfil-destino-texto"><b>@${esc(c.usuario)}</b><small>${esc(c.integracaoNome)} · Instagram</small>${tagMae(b,c)}</span><span class="perfil-destino-check" aria-hidden="true">✓</span></label>`).join('')||'<p>Atualize a lista para escolher as suas contas conectadas.</p>'}</div></fieldset>`).join('')}
  ${(()=>{const n=contarEscopo(perfis),chave=(attr,ligado,tit,desc)=>`<label class="perfil-lote-identidade"><input type="checkbox" ${attr} ${ligado?'checked':''} ${disabled}><span><b>${tit}</b><small>${desc}</small></span></label>`;return `<section class="perfil-escopo" aria-label="O que copiar"><span class="rotulo">O QUE COPIAR</span><div class="perfil-escopo-chaves">${chave('data-perfil-lote="identidades"',b.identidades,'Perfil · foto, bio, nome e @','Foto, bio, nome e @ aplicados em cada conta marcada. Os @ novos aparecem logo abaixo.')}${chave('data-perfil-lote="copiarFotos"',n.selFotos>0,'Fotos · '+n.selFotos+' de '+n.fotos,'Posts de imagem e carrosséis de fotos.')}${chave('data-perfil-lote="copiarReels"',n.selReels>0,'Reels · '+n.selReels+' de '+n.reels,'Vídeos e Reels.')}</div><small class="perfil-escopo-dica">Ligue o que quiser, em qualquer combinação. Para escolher quantos e quais posts, marque ou desmarque um a um na lista "Revise seus posts" abaixo. ${n.selTotal} post(s) selecionado(s) no total.</small></section>`;})()}
  <div class="perfil-publicacao-opcoes"><div><span class="rotulo">QUANDO COMEÇAR</span><div class="perfil-modo-opcoes" role="group" aria-label="Quando publicar">${[['agora','↗','Publicar agora','O primeiro post sai ao iniciar'],['agendar','◷','Agendar início','Escolha a data da sequência']].map(([v,ico,t,desc])=>`<label class="perfil-modo-card"><input type="radio" name="perfil-modo" data-perfil-lote="modo" value="${v}" ${b.modo===v?'checked':''} ${disabled}><span class="perfil-modo-icone" aria-hidden="true">${ico}</span><span><b>${t}</b><small>${desc}</small></span><span class="perfil-modo-check" aria-hidden="true"></span></label>`).join('')}</div>${b.modo==='agendar'?`<label class="perfil-data-inicio">Data e hora da publicação<input type="datetime-local" data-perfil-lote="inicio" value="${esc(b.inicio)}" ${disabled}></label>`:''}</div>
  <div><span class="rotulo">RITMO POR CONTA</span><div class="perfil-ritmo-opcoes" role="group" aria-label="Ritmo das publicações por conta">${(()=>{const atual=Number(b.intervalo||INTERVALO_PADRAO),pre=[[60,'1 hora'],[120,'2 horas'],[240,'4 horas'],[720,'12 horas'],[1440,'1 dia']],custom=!!b.ritmoCustom||!pre.some(([n])=>n===atual),rc=b.ritmoCustom||{valor:atual%1440===0?atual/1440:atual%60===0?atual/60:atual,unidade:atual%1440===0?'dias':atual%60===0?'horas':'minutos'};return pre.map(([n,t])=>`<label><input type="radio" name="perfil-intervalo" data-perfil-lote="intervalo" value="${n}" ${!custom&&atual===n?'checked':''} ${disabled}><span>${t}</span></label>`).join('')+`<label><input type="radio" name="perfil-intervalo" data-perfil-ritmo="ativar" value="custom" ${custom?'checked':''} ${disabled}><span>Personalizado</span></label></div>${custom?`<div class="perfil-ritmo-custom"><label>A cada<input type="number" min="1" max="999" inputmode="numeric" data-perfil-ritmo="valor" value="${esc(rc.valor)}" ${disabled}></label><label>Unidade<select data-perfil-ritmo="unidade" ${disabled}>${['minutos','horas','dias'].map(u=>`<option value="${u}" ${rc.unidade===u?'selected':''}>${u}</option>`).join('')}</select></label></div>`:''}`;})()}<p class="ajuda">${b.modo==='agendar'?'A data escolhida inicia a sequência.':'O primeiro post sai agora; os demais entram na agenda.'} A cada ${(()=>{const n=Number(b.intervalo||INTERVALO_PADRAO);return n%1440===0?n/1440+' dia(s)':n%60===0?n/60+' hora(s)':n+' minuto(s)';})()} por conta. Os horários aparecem no resumo.</p></div></div>
  <section class="perfil-comentario" aria-label="Comentário automático"><label class="perfil-lote-identidade"><input type="checkbox" data-perfil-lote="comentarioAtivo" ${b.comentarioAtivo!==false?'checked':''} ${disabled}> Comentar automaticamente quando o post for publicado</label>${b.comentarioAtivo!==false?`<label class="perfil-comentario-campo">Mensagem do comentário<input type="text" maxlength="2200" data-perfil-lote="comentario" value="${esc(b.comentario??COMENTARIO_PADRAO)}" placeholder="${COMENTARIO_PADRAO}" ${disabled}></label><small class="ajuda">Vai como primeiro comentário em cada post publicado ou agendado. O Instagram não permite fixar o comentário automaticamente: fixe pelo app se quiser.</small>`:''}</section>
  ${vVariacoesLegenda(b.legendas||{spintax:true,sinonimos:false},'perfil',disabled)}
  ${vMetadadosVideo({metadados:{limpar:b.limpar!==false,aparelho:b.aparelho||'nenhum'}},'Lote',s.busy).replace('data-np-meta-limpar="Lote"','data-perfil-lote="limpar"').replace('data-np-meta-aparelho="Lote"','data-perfil-lote="aparelho"')}
  <label class="perfil-lote-identidade"><input type="checkbox" data-perfil-lote="repetir" ${b.repetir===true?'checked':''} ${disabled}> Postar mesmo os que já foram importados ou publicados nesta conta (cria uma nova cópia)</label>
  ${vNovosUsuarios(b,perfis,disabled)}<p>Ao confirmar, o Companion troca para cada conta disponível no Instagram e aplica a foto e a bio antes de enviar os posts. Mantenha o Chrome e o Estúdio abertos. O calendário usa o fuso de cada conta. Posts existentes são preservados.</p><button class="btn sm" data-perfil-acao="revisarLote" ${disabled}>Ver resumo da clonagem</button>
  ${b.plano?`<div class="perfil-lote-revisao"><h3>Confira antes de confirmar · ${b.plano.length} publicação(ões)</h3><div class="perfil-lote-tabela"><table><thead><tr><th>Origem</th><th>Destino</th><th>Publicação</th><th>Horário / fuso</th></tr></thead><tbody>${b.plano.map(x=>`<tr><td>@${esc(x.d.perfil.usuario)}</td><td>@${esc(x.conta.usuario)}</td><td>${esc(x.p.legenda.slice(0,70)||x.p.id)}</td><td>${esc(x.quando?x.quando.replace('T',' ')+' · '+x.config.fuso:x.agora?'Publicar agora':'Rascunho')}</td></tr>`).join('')}</tbody></table></div><button class="btn prim" data-perfil-acao="confirmarLote" ${disabled}>Confirmar ${b.modo==='agora'?'sequência de publicação':b.modo==='agendar'?'programação':'rascunhos'}</button></div>`:''}
  ${b.confirmandoIdentidade&&!s.busy?`<div class="perfil-confirmar" role="alertdialog" aria-label="Confirmar a aplicação"><p>${esc(b.confirmandoIdentidade)}</p><div class="perfil-confirmar-acoes"><button type="button" class="btn prim" data-perfil-acao="identidadeSim">Confirmar e aplicar</button><button type="button" class="btn" data-perfil-acao="identidadeNao">Cancelar</button></div></div>`:''}
  <div class="perfil-clonar-inicio"><div class="perfil-etapas-previas"><button type="button" class="btn" data-perfil-acao="validarContas" ${disabled}>1. Validar contas</button>${semPosts?'':`<button type="button" class="btn" data-perfil-acao="aplicarIdentidadeLote" ${disabled}>2. Só aplicar @, foto e bio (sem postar)</button>`}</div>${semPosts?`<button class="btn prim" data-perfil-acao="aplicarIdentidadeLote" ${disabled||(!b.identidades?'disabled':'')}>${s.busy?'Aplicando…':b.identidades?'Aplicar @, foto e bio nas contas (sem postar)':'Escolha o que copiar'}</button>`:`<button class="btn prim" data-perfil-acao="iniciarLote" ${disabled}>${s.busy?'Clonagem em andamento…':b.modo==='agendar'?'Iniciar clonagem e agendar':'Iniciar sequência de publicação'}</button>`}<small>Prepara os posts e respeita o ritmo escolhido; enviar os arquivos não significa publicar todos agora.</small></div>
  ${b.resultados?.length?`<ul role="status">${b.resultados.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>`:''}</section>`;
}
// Cada conta de destino é uma fila em ordem (os posts e as mídias dela saem na sequência); contas diferentes andam em
// paralelo (até `paralelo`), com a conta mãe na frente.
// Com `lote` > 0 (campanhas agendadas com envio direto), cada conta envia blocos de até `lote` posts numa chamada só:
// a conta é aberta e gravada uma vez por bloco. O que o bloco não confirmar refaz pelo caminho de um post por vez.
const RESTRICAO=/feedback_required|checkpoint|challenge_required|spam|action.?blocked|temporariamente bloquead|atividade suspeita|too many requests|preparar o armazenamento de mídia|consultar o armazenamento de mídia/i;
export async function executarPlano(plano,api,{confere=()=>true,progresso=()=>{},andamento=()=>{},pular=()=>false,concluido=async()=>{},paralelo=3,apenasPreparar=false,preparado=async()=>{},lote=0,midiasPorLote=24}={}){
  const resultados=new Array(plano.length);let parar=false,feitos=0;
  const grupos=new Map();plano.forEach((x,n)=>{const k=chaveDestino(x.conta);if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push([x,n]);});
  const umItem=async(x,n,contado=false)=>{
      if(!confere())throw Error('A conta mudou. Operação interrompida.');
      const cabecalhos={'x-estudio-integracao':x.conta.integracao,'x-estudio-conta':x.conta.conta};
      const send=async(path,o={})=>{
        // Duas gravações juntas na mesma conta fazem o servidor recusar a segunda (atualizada em outra janela): espera e repete, sem duplicar nada.
        for(let tentativa=0;;tentativa++){if(!confere())throw Error('A conta mudou.');try{return await api(path,{...o,cabecalhos:{...o.cabecalhos,...cabecalhos}});}catch(e){if(tentativa>=4||!/atualizada em outra janela/i.test(e?.message||''))throw e;await new Promise(r=>setTimeout(r,400*(tentativa+1)+Math.random()*300));}}
      };
      const prefix=`@${x.d.perfil.usuario} → @${x.conta.usuario} · ${x.p.id}`;
      if(!contado)progresso(`${++feitos}/${plano.length}: ${prefix}`);
      const emitir=(etapa,extra={})=>andamento({etapa,indice:n+1,total:plano.length,conta:x.conta.usuario,destino:chaveDestino(x.conta),chave:chaveDestino(x.conta)+'/'+x.d.perfil.usuario+'/'+x.p.tipo,postId:x.p.id,...extra});
      if(pular(x)){emitir('Já enviado antes de recarregar',{resultado:'enviado',mensagem:'Post '+x.p.id+' já tinha sido enviado; não repetido.'});resultados[n]=prefix+': já enviado antes do recarregamento.';return;}
      emitir('Preparando postagem');let agendando=false;
      try{
        const p=x.p,r=await send('importacao-perfil/rascunho',{metodo:'POST',corpo:{fonte:x.d.perfil.usuario,origemId:p.id,tipo:p.tipo,grupo:p.destaque,data:p.data,titulo:p.legenda.split('\n')[0]||p.id,legenda:p.legenda,quantidade:p.midias.length,...(x.repetir?{repetir:true}:{}),...(x.variacao?{variacao:x.variacao,variacaoSemente:x.variacaoSemente}:{}),...(x.primeiroComentario?{primeiroComentario:x.primeiroComentario}:{}),...(x.trial?{instagram:{trial:true,graduationStrategy:x.graduacao||'MANUAL'}}:{})}});
        if(r.duplicado&&(apenasPreparar||!(x.quando||x.agora)||r.agendado!==false)){if(apenasPreparar)await preparado(x,{id:r.id,duplicado:true});resultados[n]=prefix+': já existente; preservado.';emitir('Já existente',{resultado:'existente',mensagem:'Post '+p.id+' já existe; não foi reenviado.'});await concluido(x);return;}
        if(!r.duplicado){const remotas=new Array(p.midias.length);
        for(const [i,nome] of p.midias.entries()){ // uma mídia por vez: a mesma conta não aceita gravações simultâneas
          if(!x.config.uploadDireto&&i<r.midias)continue;
          emitir('Enviando mídia',{midia:i+1,midias:p.midias.length});const arquivo=await x.d.abrir(nome);if(arquivo.size>400*1024**2)throw Error('Mídia acima de 400 MB.');
          const item={nome:arquivo.name,arquivo,urlLocal:urlDe(arquivo),metadados:x.metadados};
          try{if(!['story','destaque'].includes(p.tipo))await adequarFotoFeed(item).catch(()=>{}); // foto fora de 4:5 a 1,91:1 ganha margens, sem cortar, para o Instagram aceitar
            if(x.config.uploadDireto)remotas[i]=await uploadDireto(item,send,pct=>emitir('Enviando mídia',{midia:i+1,midias:p.midias.length,percentual:pct}));
            else await send(`importacao-perfil/${r.id}/midia?indice=${i}`,{metodo:'POST',bruto:await item.arquivo.arrayBuffer(),tipo:tipoArquivo(item.arquivo),cabecalhos:{'x-perfil-metadados':encodeURIComponent(JSON.stringify(x.metadados||{}))}});
          }finally{try{URL.revokeObjectURL(item.urlLocal);}catch{}}
        }
        await send(`importacao-perfil/${r.id}/finalizar`,{metodo:'POST',corpo:x.config.uploadDireto?{midias:Array.from(remotas)}:{}});}
        if(apenasPreparar){await preparado(x,{id:r.id,duplicado:false});emitir('Mídia pronta para a rodada',{resultado:'preparado'});await concluido(x);resultados[n]=prefix+': mídia preparada.';return;}
        if(x.quando||x.agora){emitir(x.agora?'Solicitando publicação':'Agendando postagem');agendando=true;
          const corpoAgendar=x.agora?{agora:true,clonar:false}:{quando:x.quando,agora:false,clonar:false};
          // Só tenta uma variação textual real; não acrescenta marcas invisíveis.
          for(let tentativa=0;;tentativa++){
            try{await send(`itens/${r.id}/agendar`,{metodo:'POST',corpo:corpoAgendar});break;}
            catch(e){if(!TEXTO_REPETIDO.test(e?.message||'')||tentativa>=3)throw e;
              emitir('Texto repetido: ajustando a legenda',{mensagem:'Post '+p.id+': o texto já tinha sido agendado nesta conta; legenda ajustada (tentativa '+(tentativa+1)+').'});
              const nova=legendaDiferente(p.legenda,tentativa+1,x.conta.conta+'/'+p.id);if(nova===p.legenda)throw e; // sem variação possível: não força o envio
              await send(`itens/${r.id}`,{metodo:'PATCH',corpo:{legenda:nova}});}
          }
        }
        emitir('Postagem processada',{resultado:'enviado',mensagem:'Post '+p.id+(x.agora?' enviado para publicação.':x.quando?' agendado para '+x.quando+'.':' salvo como rascunho.')});
        await concluido(x);
        resultados[n]=prefix+(x.agora?': envio imediato solicitado; acompanhe em Posts.':x.quando?': programado para '+x.quando.replace('T',' ')+'.':': rascunho criado.');
      }catch(e){
        // Recusa clara do servidor (4xx) não deixa dúvida sobre o envio: o post conta como falha e a fila segue. Só a falta de resposta é incerta e interrompe.
        const restricao=/feedback_required|checkpoint|challenge_required|spam|action.?blocked|temporariamente bloquead|atividade suspeita|too many requests|preparar o armazenamento de mídia|consultar o armazenamento de mídia/i.test(e?.message||'')||e?.status===429||e?.code==='media_storage_unavailable';
        const duvida=agendando&&!(e?.status>=400&&e?.status<500);
        emitir(restricao?'Fila interrompida por restrição':'Falha na postagem',{resultado:duvida?'incerto':'erro',mensagem:e.message+(restricao?' A fila foi interrompida. Confira a conta antes de retomar.':'')});resultados[n]=prefix+': '+e.message+(duvida?' Confira o status em Posts antes de tentar programar novamente.':'');if(restricao||duvida||!confere()){parar=true;return;}}
  };
  const emLote=x=>lote>0&&!apenasPreparar&&!!x.config?.uploadDireto&&!!x.quando&&!x.agora;
  const rotulo=x=>`@${x.d.perfil.usuario} → @${x.conta.usuario} · ${x.p.id}`;
  // Cada mídia sobe UMA vez por linha de publicação e é reaproveitada por todas as contas da campanha
  // (antes cada conta baixava, preparava e subia a mesma foto de novo). Se a primeira subida falhar, a conta sobe a sua.
  const compartilhadas=new Map();
  const chaveMidia=(x,nome)=>typeof nome==='string'?(x.config?.linha||'')+'|'+(['story','destaque'].includes(x.p.tipo)?'s':'f')+'|'+nome:null;
  const rodarBloco=async bloco=>{
    const x0=bloco[0][0],cabecalhos={'x-estudio-integracao':x0.conta.integracao,'x-estudio-conta':x0.conta.conta};
    const send=(path,o={})=>api(path,{...o,cabecalhos:{...o.cabecalhos,...cabecalhos}});
    const emitir=(x,n,etapa,extra={})=>andamento({etapa,indice:n+1,total:plano.length,conta:x.conta.usuario,destino:chaveDestino(x.conta),chave:chaveDestino(x.conta)+'/'+x.d.perfil.usuario+'/'+x.p.tipo,postId:x.p.id,...extra});
    const ativos=[];
    for(const [x,n]of bloco){
      progresso(`${++feitos}/${plano.length}: ${rotulo(x)}`);
      if(pular(x)){emitir(x,n,'Já enviado antes de recarregar',{resultado:'enviado',mensagem:'Post '+x.p.id+' já tinha sido enviado; não repetido.'});resultados[n]=rotulo(x)+': já enviado antes do recarregamento.';continue;}
      ativos.push([x,n]);
    }
    if(!ativos.length)return;
    let respostas=null,minhasDoBloco=[];const midias=new Map(ativos.map(([x])=>[x,[]]));
    try{
      // 1. prepara as mídias do bloco no navegador
      const arquivos=[],minhas=minhasDoBloco,esperas=[];
      for(const [x,n]of ativos)for(const [i,nome]of x.p.midias.entries()){
        if(!confere())throw Error('A conta mudou.');
        const k=chaveMidia(x,nome),ja=k&&compartilhadas.get(k);
        if(ja){esperas.push({x,n,i,ja});continue;}
        let pronta=null;if(k){let ok,erro;const pr=new Promise((a,b)=>{ok=a;erro=b;});pr.catch(()=>{});compartilhadas.set(k,pr);pronta={ok,erro,k};minhas.push(pronta);}
        emitir(x,n,'Preparando mídia',{midia:i+1,midias:x.p.midias.length});
        const arquivo=await x.d.abrir(nome);if(arquivo.size>400*1024**2)throw Error('Mídia acima de 400 MB.');
        const item={nome:arquivo.name,arquivo,urlLocal:urlDe(arquivo),metadados:x.metadados};
        try{if(!['story','destaque'].includes(x.p.tipo))await adequarFotoFeed(item).catch(()=>{});
          arquivos.push({x,n,i,item,pronta,pronto:await prepararArquivoEnvio(item,x.config.linha)});}
        finally{try{URL.revokeObjectURL(item.urlLocal);}catch{}}
      }
      // 2. um pedido de endereços para o bloco todo; envio direto ao armazenamento, 4 arquivos por vez
      const r=arquivos.length?await send('publicacao-upload-lote',{metodo:'POST',corpo:{arquivos:arquivos.map(a=>({nome:a.item.nome,tipo:a.pronto.tipo,bytes:a.pronto.f.size}))}}):{slots:[]};
      if(!Array.isArray(r?.slots)||r.slots.length!==arquivos.length)throw Error('O servidor não devolveu os endereços de envio.');
      let k=0;await Promise.all(Array.from({length:Math.min(4,arquivos.length)},async()=>{while(k<arquivos.length){const j=k++,a=arquivos[j],slot=r.slots[j];
        emitir(a.x,a.n,'Enviando mídia',{midia:a.i+1,midias:a.x.p.midias.length});
        await enviarParaEndereco(slot.uploadUrl,a.pronto.f,a.pronto.tipo);
        const v={...descreverEnvio(a.item,a.pronto),...(slot.provider==='instagram'&&slot.mediaPath?{mediaPath:slot.mediaPath}:{url:slot.publicUrl})};
        midias.get(a.x)[a.i]=v;a.pronta?.ok(v);}}));
      // só depois de entregar as suas, a conta espera as que outra conta está subindo (assim ninguém espera ninguém em círculo)
      for(const w of esperas){const v=await w.ja.catch(()=>null);if(!v)throw Error('A mídia compartilhada não subiu; esta conta envia a sua.');midias.get(w.x)[w.i]=v;emitir(w.x,w.n,'Mídia reaproveitada de outra conta',{midia:w.i+1,midias:w.x.p.midias.length});}
      // 3. agenda o bloco inteiro numa chamada
      for(const [x,n]of ativos)emitir(x,n,'Agendando postagem');
      const posts=ativos.map(([x])=>{const p=x.p;return {fonte:x.d.perfil.usuario,origemId:p.id,tipo:p.tipo,grupo:p.destaque,data:p.data,titulo:p.legenda.split('\n')[0]||p.id,legenda:p.legenda,quantidade:p.midias.length,quando:x.quando,midias:midias.get(x),...(x.repetir?{repetir:true}:{}),...(x.variacao?{variacao:x.variacao,variacaoSemente:x.variacaoSemente}:{}),...(x.primeiroComentario?{primeiroComentario:x.primeiroComentario}:{}),...(x.trial?{instagram:{trial:true,graduationStrategy:x.graduacao||'MANUAL'}}:{})};});
      respostas=(await send('importacao-perfil/lote',{metodo:'POST',corpo:{posts}})).resultados;
    }catch(e){
      for(const m of minhasDoBloco)if(compartilhadas.get(m.k)){compartilhadas.delete(m.k);m.erro(e);}
      if(RESTRICAO.test(e?.message||'')||e?.status===429||e?.code==='media_storage_unavailable'){for(const [x,n]of ativos){emitir(x,n,'Fila interrompida por restrição',{resultado:'erro',mensagem:e.message+' A fila foi interrompida. Confira a conta antes de retomar.'});resultados[n]=rotulo(x)+': '+e.message;}parar=true;return;}
      if(!confere())throw e;
      respostas=null; // o bloco volta para o caminho de um post por vez (idempotente pela chave do rascunho)
    }
    for(const [i,[x,n]]of ativos.entries()){
      if(parar)return;
      const r=respostas?.[i];
      if(r&&r.origemId===x.p.id&&r.resultado==='enviado'){emitir(x,n,'Postagem processada',{resultado:'enviado',mensagem:'Post '+x.p.id+' agendado para '+x.quando+'.'});await concluido(x);resultados[n]=rotulo(x)+': programado para '+x.quando.replace('T',' ')+'.';continue;}
      if(r&&r.origemId===x.p.id&&r.resultado==='existente'){emitir(x,n,'Já existente',{resultado:'existente',mensagem:'Post '+x.p.id+' já existe; não foi reenviado.'});await concluido(x);resultados[n]=rotulo(x)+': já existente; preservado.';continue;}
      if(r?.resultado==='erro'&&(RESTRICAO.test(r.erro||'')||r.status===429||r.code==='media_storage_unavailable')){emitir(x,n,'Fila interrompida por restrição',{resultado:'erro',mensagem:r.erro+' A fila foi interrompida. Confira a conta antes de retomar.'});resultados[n]=rotulo(x)+': '+r.erro;parar=true;return;}
      await umItem(x,n,true);
    }
  };
  const rodarGrupo=async itens=>{
    let bloco=[],qtd=0;
    const descarregar=async()=>{if(bloco.length){const b=bloco;bloco=[];qtd=0;await rodarBloco(b);}};
    for(const [x,n]of itens){
      if(parar)return;
      if(!confere())throw Error('A conta mudou. Operação interrompida.');
      if(emLote(x)){
        if(bloco.length&&(bloco.length>=lote||qtd+x.p.midias.length>midiasPorLote))await descarregar();
        if(parar)return;
        bloco.push([x,n]);qtd+=x.p.midias.length;continue;
      }
      await descarregar();if(parar)return;
      await umItem(x,n);
    }
    if(!parar)await descarregar();
  };
  const fila=[...grupos.values()];
  await Promise.all(Array.from({length:Math.max(1,Math.min(paralelo,fila.length))},async()=>{while(fila.length&&!parar)await rodarGrupo(fila.shift());}));
  return resultados.filter(Boolean);
}

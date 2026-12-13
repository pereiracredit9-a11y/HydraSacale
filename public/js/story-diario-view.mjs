// "Story com link" na Biblioteca: rascunhos salvos neste navegador e campanhas que repetem todo dia.
// A mídia fica no IndexedDB do rascunho: nada sobe para o armazenamento nem é baixado dele.
import {criarRepositorioRascunhos,contextoRascunhosStory} from './story-drafts.mjs';
import {pilhaContas} from './contas-pilha.mjs?v=1';
import {mascote} from './mascote.mjs?v=4.191.1';
import {pedirCompanion,estiloSticker,estiloMencao} from './story-editor.mjs';
import {criarCampanhaDiaria,criarStoreDiario,processarDiario,confirmarEnvio,pausarDiaria,retomarDiaria,pararDiaria,TOLERANCIA} from './story-diario.mjs?v=3';

const chaveConta=c=>c.integracao+'/'+c.conta;
const chaveRascunho=r=>r.owner+'|'+r.id;

// Rascunhos são guardados por conta; a Biblioteca junta os de todas as contas deste login.
export async function carregarRascunhosStoryLink({login,contas=[],atual={},repo=criarRepositorioRascunhos()}){
 const dono=(integracaoId,contaId)=>contextoRascunhosStory({loginUsuario:{id:login},integracaoId,contaId});
 const donos=[...new Set([dono(atual.integracaoId,atual.contaId),dono(),...contas.map(c=>dono(c.integracao,c.conta))])];
 const listas=await Promise.all(donos.map(async owner=>(await repo.listar(owner)).map(r=>({...r,owner}))));
 return listas.flat().sort((a,b)=>b.atualizadoEm-a.atualizadoEm);
}

const quando=(ms,fuso)=>{const o={day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'};try{return new Date(ms).toLocaleString('pt-BR',{...o,timeZone:fuso});}catch{return new Date(ms).toLocaleString('pt-BR',o);}};
const STATUS={ativa:['ok','Todo dia'],pausada:['pausa','Pausada'],parada:['parada','Parada']};
const RESULTADO={feito:'Publicado',erro:'Falhou',incerto:'Confira o perfil',perdido:'Dia pulado'};
const botao=(texto,acao,extra='',classe='')=>'<button type="button" class="lb-btn '+classe+'" data-sd="'+acao+'" '+extra+'>'+texto+'</button>';

function cartaoRascunho(r,{contas,campanhas=[],ui},esc){
 const k=chaveRascunho(r),aberto=ui.aberto===k;
 const daCampanha=campanhas.find(c=>c.id===ui.campanha);
 const rodando=campanhas.filter(c=>c.rascunho&&c.rascunho.id===r.id);
 const chaves=[...new Set(rodando.flatMap(c=>(c.contas||[]).map(x=>x.integracao+'/'+x.conta)))];
 const atualizado=new Date(r.atualizadoEm).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 const limpo=String(r.link||'').replace(/^https?:\/\//,'');
 return '<article class="lb-story" data-cor="rosa">'
  +'<div class="lb-story-midia" data-sd-midia="'+esc(k)+'" data-sd-tipo="'+(r.tipoMidia==='video'?'video':'foto')+'">'+(r.miniatura?'<img src="'+esc(r.miniatura)+'" alt="Prévia de '+esc(r.titulo)+'" loading="lazy">':'<span class="lb-story-sem">'+mascote('story',44)+'</span>')
  +'<span class="lb-story-tipo">'+(r.tipoMidia==='video'?'Vídeo':'Foto')+'</span>'
  +(rodando.length?'<span class="lb-story-selo">'+mascote('story',18)+' todo dia</span>':'')+'</div>'
  +'<div class="lb-story-corpo"><span class="lb-eyebrow">STORY COM LINK</span><h3>'+esc(r.titulo)+'</h3>'
  +'<p class="lb-story-link">'+(limpo?'<a href="'+esc(r.link)+'" target="_blank" rel="noopener noreferrer">'+esc(limpo.length>44?limpo.slice(0,44)+'…':limpo)+'</a>':'<em>Sem link ainda</em>')+'</p>'
  +'<small class="lb-story-data">Atualizado em '+atualizado+'</small>'
  +(chaves.length?'<div class="lb-story-contas">'+pilhaContas(chaves,contas,esc)+'<span>'+chaves.length+' conta'+(chaves.length===1?'':'s')+' publicando</span></div>':'')
  +'</div>'
  +'<div class="lb-story-acoes"><button type="button" class="lb-btn" data-sd="editar" data-k="'+esc(k)+'">✎ Editar link e mídia</button>'
  +(!r.link?'<button type="button" class="lb-btn lb-primary" data-sd="editar" data-k="'+esc(k)+'">Completar no Criador</button>'
   :'<button type="button" class="lb-btn lb-primary" data-sd="abrir" data-k="'+esc(k)+'">'+(aberto?'Escolhendo contas…':'Postar todo dia')+'</button>')+'</div>'
  +(aberto?'<div class="lb-story-painel"><fieldset class="lb-field"><span>Campanha da Biblioteca</span><select data-sd-campanha><option value="">Escolher as contas abaixo</option>'+campanhas.filter(c=>(c.destinos||[]).length).map(c=>'<option value="'+esc(c.id)+'"'+(ui.campanha===c.id?' selected':'')+'>'+esc(c.nome||'Campanha')+' · '+(c.destinos||[]).length+' conta(s)</option>').join('')+'</select><small>Escolher uma campanha marca as contas dela. O Story sai nelas todo dia no horário abaixo.</small></fieldset>'
    +'<fieldset class="lb-field"><span>Em quais contas'+(daCampanha?' · '+esc(daCampanha.nome||'campanha'):'')+'</span>'+(contas.length?botao('Todas as contas','todas')+contas.map(c=>'<label class="lb-forcar"><input type="checkbox" data-sd-conta="'+esc(chaveConta(c))+'" '+(ui.contas.has(chaveConta(c))?'checked':'')+'> @'+esc(c.usuario||c.conta)+' <small>'+esc(c.fuso||'America/Sao_Paulo')+'</small></label>').join(''):'<p class="lb-muted">Conecte uma conta do Instagram.</p>')
    +'</fieldset><label class="lb-field"><span>Horário do Story, todo dia</span><input type="time" data-sd-hora value="'+esc(ui.hora)+'"></label><div class="lb-camp-acoes">'+botao('Cancelar','fechar')+botao('Criar campanha diária','criar','data-k="'+esc(k)+'"','lb-primary')+'</div></div>':'')+'</article>';
}
function cartaoDiaria(c,{contas,rascunhos=[]},esc){
 const [tom,rotulo]=STATUS[c.status]||STATUS.parada,id='data-id="'+esc(c.id)+'"';
 const r=rascunhos.find(x=>x.id===c.rascunho?.id),chaves=(c.contas||[]).map(x=>x.integracao+'/'+x.conta);
 const linha=x=>{const e=x.envio;return '<li><b>@'+esc(x.usuario)+'</b> · '+(c.status!=='ativa'?'sem envio agendado':e?.estado==='conferir'?esc(e.nota||'Confira o rascunho no Instagram')+' '+botao('Já conferi, publicar','conferido',id+' data-conta="'+esc(x.id)+'"','lb-primary'):e?.estado==='sem-conta'?'esperando a conta: '+esc(e.nota||''):e?'publicando…':'Próximo envio '+esc(quando(x.proximo,x.fuso))+' ('+esc(x.fuso)+')')+'</li>';};
 return '<article class="lb-camp lb-story-camp lb-camp-'+tom+'"><header>'
  +'<div class="lb-story-midia"'+(c.rascunho?' data-sd-midia="'+esc(c.rascunho.owner+'|'+c.rascunho.id)+'"':'')+'>'+(r?.miniatura?'<img src="'+esc(r.miniatura)+'" alt="" loading="lazy">':'<span class="lb-story-sem">'+mascote('story',40)+'</span>')+'<span class="lb-story-tipo">Todo dia</span></div>'
  +'<div class="lb-camp-tit"><h3>'+esc(c.titulo)+'</h3><p><span class="lb-camp-pill '+tom+'">'+rotulo+'</span> Story com link · às '+esc(c.hora)+' · '+c.contas.length+' conta(s)</p>'
  +pilhaContas(chaves,contas,esc)
  +(r?.link?'<p class="lb-story-link"><a href="'+esc(r.link)+'" target="_blank" rel="noopener noreferrer">'+esc(String(r.link).replace(/^https?:\/\//,'').slice(0,44))+'</a></p>':'')+'</div></header>'
  +'<ul class="lb-story-envios">'+c.contas.map(linha).join('')+'</ul>'
  +'<details><summary>Histórico ('+c.historico.length+')</summary>'+(c.historico.length?'<ul>'+c.historico.slice(0,30).map(h=>'<li>'+esc(h.dia.split('-').reverse().join('/'))+' · @'+esc(h.usuario)+' · <b>'+(RESULTADO[h.estado]||esc(h.estado))+'</b>'+(h.estado==='feito'?'':' · '+esc(h.nota))+'</li>').join('')+'</ul>':'<p class="lb-muted">Nenhum envio ainda.</p>')+'</details>'
  +'<div class="lb-camp-acoes">'+(c.status==='ativa'?botao('Pausar','pausar',id)+botao('Parar','parar',id,'lb-camp-perigo'):c.status==='pausada'?botao('Retomar','retomar',id,'lb-primary')+botao('Parar','parar',id,'lb-camp-perigo'):botao('Excluir','excluir',id,'lb-camp-perigo'))+'</div></article>';
}
export function vStoryDiario({rascunhos=[],campanhas=[],campanhasBiblioteca=[],contas=[],ui,erro=''},esc){
 return '<section data-sd-secao aria-label="Story com link"><div class="lb-section-title"><h2>Story com link <span>'+rascunhos.length+'</span></h2><a class="lb-link" href="#storylink">Criar ou editar →</a></div>'
  +'<p class="lb-note">Quem publica é o Companion: deixe o computador ligado, o Chrome aberto com o Companion e uma aba do Estúdio aberta. Conta no cofre do Companion publica sem aba do Instagram e sem login no Chrome; as outras saem quando o Instagram delas estiver logado neste Chrome e, se não aparecerem em '+(TOLERANCIA/3600e3)+' h, o dia delas é pulado. Os rascunhos e estas campanhas ficam só neste navegador.</p>'
  +(erro?'<p class="lb-error" role="alert">'+esc(erro)+'</p>':'')
  +(rascunhos.length?'<div class="lb-stories">'+rascunhos.map(r=>cartaoRascunho(r,{contas,campanhas:campanhasBiblioteca,ui},esc)).join('')+'</div>'
   :'<div class="lb-story-vazio"><span>'+mascote('story',56)+'</span><div><b>Nenhum Story com link ainda</b><p>Monte no Criador (vídeo ou foto + link). Ele aparece aqui pronto para rodar todo dia.</p></div><a class="lb-btn lb-primary" href="#storylink">Criar no Criador</a></div>')
  +(campanhas.length?'<h3 class="lb-story-sub">Rodando todo dia</h3><div class="lb-stories">'+campanhas.map(c=>cartaoDiaria(c,{contas,rascunhos},esc)).join('')+'</div>':'')+'</section>';
}

// ---------- ligação com o painel ----------
const CHAVE_EDITAR='hydra-story-editar';
const ui={aberto:'',contas:new Set(),hora:'20:00',campanha:''};
let cache={login:null,lista:[],em:0,carregando:false,erro:''},contexto={contas:[],campanhas:[]},ambiente=null,pintar=()=>{},erroAcao='',rodando=false;
const storeDe=login=>criarStoreDiario(globalThis.localStorage||{getItem:()=>null,setItem(){throw Error('Este navegador não permitiu guardar a campanha.');}},login);
const naTela=()=>!!globalThis.document?.querySelector?.('[data-sd-secao]');

// A prévia mostra o arquivo real do rascunho (foto ou vídeo), não só a miniatura.
const midiasVivas=new Map();
async function hidratarMidias(){
 if(!naTela())return;
 const repo=criarRepositorioRascunhos();
 for(const alvo of document.querySelectorAll('[data-sd-midia]')){
  if(alvo.dataset.sdHidratado)continue;
  alvo.dataset.sdHidratado='1';
  const k=alvo.dataset.sdMidia||'',corte=k.lastIndexOf('|');
  if(corte<1){alvo.removeAttribute('data-sd-hidratado');continue;}
  const owner=k.slice(0,corte),id=k.slice(corte+1);
  try{
   const r=await repo.abrir(owner,id),antiga=midiasVivas.get(k);
   if(antiga)URL.revokeObjectURL(antiga);
   const url=URL.createObjectURL(r.arquivo);midiasVivas.set(k,url);
   const video=/^video\//.test(r.arquivo.type||'');
   alvo.insertAdjacentHTML('afterbegin',video
    ? '<video class="lb-story-video" src="'+url+'" muted loop playsinline autoplay preload="metadata" aria-label="Prévia do Story"></video>'
    : '<img class="lb-story-foto" src="'+url+'" alt="Prévia do Story">');
   alvo.classList.add('tem-midia');
  }catch{alvo.removeAttribute('data-sd-hidratado');}
 }
}

export function secaoStoryDiario({login,contas,atual,campanhas=[]},esc){
 contexto={contas,campanhas};
 if(cache.login!==login)cache={login,lista:[],em:0,carregando:false,erro:''};
 if(!cache.carregando&&Date.now()-cache.em>15000){const meu=cache;meu.carregando=true;carregarRascunhosStoryLink({login,contas,atual}).then(l=>{meu.lista=l;meu.erro='';},e=>{meu.erro=e.message;}).finally(()=>{meu.carregando=false;meu.em=Date.now();if(meu===cache&&naTela())pintar();});}
 setTimeout(hidratarMidias,60);
 return vStoryDiario({rascunhos:cache.lista,campanhas:storeDe(login).listar(),campanhasBiblioteca:contexto.campanhas,contas,ui,erro:erroAcao||cache.erro},esc);
}
async function abrirMidia(ref){
 const r=await criarRepositorioRascunhos().abrir(ref.owner,ref.id),d=r.dados;
 return {arquivo:new File([r.arquivo],r.nomeArquivo,{type:r.arquivo.type}),link:d.link,textoBotao:String(d.textoBotao||'').trim()||'Ver mais',estilo:estiloSticker(d),estiloMencao:estiloMencao(d),mencao:d.mencao||''};
}
// Uma aba por vez: duas abas abertas não podem publicar o mesmo Story.
const exclusivo=fn=>globalThis.navigator?.locks?navigator.locks.request('hydra-story-diario',{ifAvailable:true},trava=>trava?fn():false):fn();
async function rodar(){
 const login=ambiente().owner,store=storeDe(login);if(rodando||!store.listar().some(c=>c.status==='ativa'))return;
 rodando=true;const antes=JSON.stringify(store.listar());
 try{await exclusivo(async()=>{for(let i=0;i<5&&ambiente().owner===login;i++)if(!await processarDiario(store,{pedir:pedirCompanion,abrirMidia}))break;});}
 catch(e){erroAcao=e.message;}
 finally{rodando=false;if(JSON.stringify(store.listar())!==antes&&naTela())pintar();}
}
export function instalarStoryDiario({getEnv,render}){
 ambiente=getEnv;pintar=render;
 let pediuAtualizar=false;
 // "Editar link e mídia" no Acervo: leva ao Criador e abre o rascunho pedido assim que ele aparecer.
 const espera=setInterval(()=>{
  let alvo=null;try{alvo=JSON.parse(sessionStorage.getItem(CHAVE_EDITAR)||'null');}catch{}
  if(!alvo?.id){pediuAtualizar=false;return;}
  if(Date.now()-alvo.em>45000){try{sessionStorage.removeItem(CHAVE_EDITAR);}catch{}pediuAtualizar=false;return;}
  const b=document.querySelector('[data-story-draft-action="abrir"][data-draft-id="'+CSS.escape(alvo.id)+'"]');
  if(b&&!b.disabled){try{sessionStorage.removeItem(CHAVE_EDITAR);}catch{}pediuAtualizar=false;b.click();return;}
  if(!b&&!pediuAtualizar&&Date.now()-alvo.em>2200){const u=document.querySelector('[data-story-draft-action="atualizar"]');if(u&&!u.disabled){pediuAtualizar=true;u.click();}}
 },600);espera?.unref?.();
 const relogio=setInterval(()=>{rodar().catch(()=>{});},20000);relogio?.unref?.();
 document.addEventListener('change',e=>{const n=e.target;if(n.dataset?.sdConta!==undefined){n.checked?ui.contas.add(n.dataset.sdConta):ui.contas.delete(n.dataset.sdConta);}else if(n.dataset?.sdHora!==undefined)ui.hora=n.value;else if(n.dataset?.sdCampanha!==undefined){ui.campanha=n.value;const camp=contexto.campanhas.find(c=>c.id===n.value);const destinos=new Set(camp?.destinos||[]);ui.contas=new Set(contexto.contas.map(chaveConta).filter(k=>destinos.has(k)));}});
 document.addEventListener('click',async e=>{
  const b=e.target.closest?.('[data-sd]');if(!b?.dataset.sd)return;e.preventDefault();const a=b.dataset.sd,id=b.dataset.id,store=storeDe(ambiente().owner);erroAcao='';
  try{
   if(a==='abrir'){ui.aberto=b.dataset.k;ui.campanha='';ui.contas=new Set(contexto.contas.map(chaveConta));}
   else if(a==='editar'){const r=cache.lista.find(r=>chaveRascunho(r)===b.dataset.k);if(!r)throw Error('Rascunho não encontrado. Atualize a página.');try{sessionStorage.setItem(CHAVE_EDITAR,JSON.stringify({id:r.id,em:Date.now()}));}catch{}location.hash='#storylink';return;}
   else if(a==='fechar')ui.aberto='';
   else if(a==='todas')ui.contas=new Set(contexto.contas.map(chaveConta));
   else if(a==='criar'){const r=cache.lista.find(r=>chaveRascunho(r)===b.dataset.k);if(!r)throw Error('Rascunho não encontrado. Atualize a página.');store.salvar(criarCampanhaDiaria({titulo:r.titulo,rascunho:r,contas:contexto.contas.filter(c=>ui.contas.has(chaveConta(c))),hora:ui.hora}));ui.aberto='';}
   else if(a==='pausar')store.alterar(id,pausarDiaria);
   else if(a==='retomar')store.alterar(id,c=>retomarDiaria(c));
   else if(a==='parar'){if(!confirm('Parar esta campanha? Os próximos envios são cancelados.'))return;store.alterar(id,pararDiaria);}
   else if(a==='excluir'){if(!confirm('Excluir a campanha e o histórico dela?'))return;store.excluir(id);}
   else if(a==='conferido'){b.disabled=true;if(rodando)throw Error('Há um envio em andamento. Tente em instantes.');rodando=true;try{if(await exclusivo(async()=>{await confirmarEnvio(store,id,b.dataset.conta,{pedir:pedirCompanion});return true;})===false)throw Error('Há um envio em andamento em outra aba.');}finally{rodando=false;}}
  }catch(x){erroAcao=x.message;}
  pintar();
 });
}

import {ZipPerfil,usuarioPerfil,urlMidiaInstagram,planejarPerfil,selecionarCaptura} from './profile-zip.mjs';
import {baixarMidiaPerfil} from './profile-media-download.mjs';
import {criarCacheCaptura} from './profile-capture-cache.mjs';
const el=id=>document.getElementById(id),fontes=[],params=new URLSearchParams(location.search);
let ocupado=false,parar=false,actor=null,fase='',downloadAbort=null,listagemPausada=false,exportando=false,tentou=false;
const status=(t,erro)=>{const alvo=exportando?el('status'):el('statusBusca');alvo.textContent=t;alvo.classList.toggle('erro',!!erro);};
const comTempo=(p,ms,msg)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(Error(msg)),ms))]);
async function pedir(dados){const r=await chrome.runtime.sendMessage({tipo:'ESTUDIO_PERFIL_CAPTURA',dados});if(!r?.ok)throw Error(r?.erro||'Atualize a extensão e entre no Instagram neste Chrome.');if(actor&&r.actor!==actor)throw Error('A conta conectada mudou. A captura foi interrompida.');actor=r.actor;return r;}
const fotos=new Map();
const capas=new Map();
function fotoPerfil(f){const wrap=document.createElement('div');wrap.className='avatar';const ini=document.createElement('span');ini.textContent=(f.usuario||'?')[0].toUpperCase();wrap.append(ini);if(!f.fotoUrl)return wrap;
  const mostrar=src=>{const img=document.createElement('img');img.alt='Foto de @'+f.usuario;img.referrerPolicy='no-referrer';img.onload=()=>{ini.remove();wrap.classList.add('ok');};img.onerror=()=>img.remove();img.src=src;wrap.append(img);};
  // O CDN recusa <img> direto com referência externa; baixar como blob carrega sempre.
  if(!fotos.has(f.usuario))fotos.set(f.usuario,fetch(urlMidiaInstagram(f.fotoUrl),{credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>r.ok?r.blob():Promise.reject()).then(b=>URL.createObjectURL(b)).catch(()=>null));
  fotos.get(f.usuario).then(u=>{try{mostrar(u||urlMidiaInstagram(f.fotoUrl));}catch{}});return wrap;}
for(const b of document.querySelectorAll('.tipo'))b.onclick=()=>{if(ocupado)return;el('tipo').value=b.dataset.tipo;for(const o of document.querySelectorAll('.tipo')){const s=o===b;o.classList.toggle('sel',s);o.setAttribute('aria-checked',s);}desenhar();};
function desenhar(){
  for(const b of document.querySelectorAll('.tipo,.seg-b'))b.disabled=ocupado;
  el('fontes').replaceChildren();
  for(const f of fontes){const card=document.createElement('article');card.className='captura-perfil';card.append(fotoPerfil(f));
    const text=document.createElement('div'),ok=document.createElement('span'),nome=document.createElement('b'),user=document.createElement('span'),bio=document.createElement('p'),total=document.createElement('span');
    ok.className='perfil-ok';ok.textContent='Perfil encontrado';nome.className='perfil-nome';nome.textContent=f.nome||f.usuario;user.className='perfil-user';user.textContent='@'+f.usuario;bio.className='perfil-bio';bio.textContent=f.bio||'Sem biografia.';
    text.append(ok,nome,user,bio);if(Number.isFinite(f.total)&&f.total>=0){total.className='perfil-total';total.textContent=f.total.toLocaleString('pt-BR')+' publicações';text.append(total);}
    card.append(text);const rm=document.createElement('button');rm.textContent='Trocar';rm.disabled=ocupado;rm.onclick=()=>{fontes.length=0;el('resultado').replaceChildren();tentou=false;status('Digite o @ de um perfil público ou o link dele.');desenhar();el('origem').focus();};card.append(rm);el('fontes').append(card);}
  el('passoOpcoes').hidden=!fontes.length;el('passoBusca').classList.toggle('feito',!!fontes.length);
  const videos=['video','reels'].includes(el('tipo').value),todos=el('limiteModo').value==='todos';
  el('exportar').disabled=ocupado||!fontes.length;el('exportar').hidden=ocupado;
  el('adicionar').disabled=el('lerPerfil').disabled=ocupado;el('cancelar').hidden=!ocupado;el('andamento').hidden=!tentou;
  el('cancelar').textContent=fase==='contagem'?'Parar e guardar a lista encontrada':'Parar e guardar o que já foi baixado';
  el('exportar').textContent=todos?'Capturar todos os '+(videos?'vídeos':'posts')+' e baixar ZIP':'Capturar '+(Number(el('limiteReels').value)||0)+' '+(videos?'vídeos':'publicações')+' e baixar ZIP';
  for(const id of ['origem','tipo','incluirFoto','incluirBio','limiteReels'])el(id).disabled=ocupado;el('qtdBox').hidden=todos;
}
async function adicionar(raw){if(ocupado)return;ocupado=true;parar=false;fase='contagem';desenhar();try{const username=usuarioPerfil(raw);status('Buscando @'+username+'…');const r=await comTempo(pedir({section:'profile',username,actor}),45000,'O Instagram não respondeu. Confirme que você está logado no Instagram neste Chrome e tente de novo.');if(!/^\d+$/.test(String(r.perfil?.id||'')))throw Error('O Instagram não confirmou a identificação do perfil.');fontes.length=0;fontes.push(r.perfil);el('origem').value='';r.perfil.captura=null;r.perfil.selecionadas=null;el('resultado').replaceChildren();status('Perfil confirmado. Escolha o que capturar abaixo.');}finally{ocupado=false;desenhar();}}
el('adicionar').onclick=()=>adicionar(el('origem').value.trim()||el('origem').dataset.perfilAberto||'').catch(e=>status(e.message));
el('lerPerfil').onclick=async()=>{try{const windowId=Number(params.get('origem'))||undefined,tabs=await chrome.tabs.query({url:['https://www.instagram.com/*','https://instagram.com/*'],...(windowId?{windowId}:{})});const anterior=tabs.find(t=>t.id===Number(params.get('tab'))&&(()=>{try{usuarioPerfil(t.url);return true;}catch{return false;}})()),perfis=tabs.filter(t=>{try{usuarioPerfil(t.url);return true;}catch{return false;}}),tab=perfis.find(t=>t.active)||anterior||(perfis.length===1?perfis[0]:null);if(!tab)throw Error('Abra o perfil desejado no Instagram. Se houver várias abas, deixe esse perfil ativo na janela original.');await adicionar(tab.url);}catch(e){status(e.message);}};
for(const b of document.querySelectorAll('.seg-b'))b.onclick=()=>{if(ocupado)return;el('limiteModo').value=b.dataset.modo;for(const o of document.querySelectorAll('.seg-b')){const s=o===b;o.classList.toggle('sel',s);o.setAttribute('aria-checked',s);}desenhar();if(b.dataset.modo==='quantidade')el('limiteReels').focus();};
el('limiteReels').oninput=()=>{el('limiteModo').value='quantidade';desenhar();};

async function carregarCompleto(f){
  const r=await listar(f,{reutilizar:true,tipo:el('tipo').value,limite:null});f.captura=r;listagemPausada=fontes.some(f=>f.captura?.parcial);
  const total=selecionarCaptura(r.posts,{tipo:el('tipo').value}).length;
  status('@'+f.usuario+': '+total+' publicações carregadas para o filtro escolhido. '+(r.parcial?'Carregamento incompleto. '+r.avisos.join(' ')+' Clique em Continuar carregando o perfil para retomar.':'Perfil carregado até o fim. Clique em Baixar para salvar os arquivos em ZIP.'));
  return r;
}

el('cancelar').onclick=()=>{parar=true;downloadAbort?.abort();status(fase==='contagem'?'Parando o carregamento; a lista encontrada será preservada…':'Parando após salvar o ZIP parcial…');};
const cacheCaptura=criarCacheCaptura({pedir,ator:()=>actor,parou:()=>parar,progresso:status,guardar:async(k,v)=>{await chrome.storage?.session?.set({['perfil-captura-'+k]:v});},carregar:async k=>(await chrome.storage?.session?.get('perfil-captura-'+k))?.['perfil-captura-'+k]});
async function listar(f,opcoes){return cacheCaptura.listar(f,opcoes);}
// A busca respeita o tipo e a quantidade escolhidos na tela; nada é buscado antes de você pedir.
const opcoesBusca=()=>({reutilizar:true,tipo:el('tipo').value,limite:el('limiteModo').value==='todos'?null:(Number(el('limiteReels').value)||null)});

async function baixar(url,tipo){downloadAbort=new AbortController();return baixarMidiaPerfil(url,{tipo,signal:downloadAbort.signal});}
async function exportarPerfil(dir,f,job){
  fase='contagem';desenhar();const limite=el('limiteModo').value==='todos'?null:Number(el('limiteReels').value),tipo=el('tipo').value;
  if(limite===null||!f.captura){status('Carregando as publicações de @'+f.usuario+'…');f.captura=await listar(f,opcoesBusca());}const captura=f.captura;if(!captura)throw Error('Carregue as publicações antes de baixar.');
  if(parar)throw Error('Carregamento parado; a seleção foi preservada.');fase='exportacao';desenhar();status('Baixando as publicações selecionadas de @'+f.usuario+'...');
  const base=f.selecionadas?captura.posts.filter(p=>f.selecionadas.has(p.id)):captura.posts,escolhidos=selecionarCaptura(base,{tipo,limite}),plano=planejarPerfil(f,escolhidos,{tipo,foto:el('incluirFoto').checked});if(!el('incluirBio').checked)plano.perfil.bio='';if(limite===null||escolhidos.length<limite)plano.avisos.push(...captura.avisos);

  let videos=0,consecutivas=0;const renovadas=new Map(),concluidos=new Set(),salvasPorPost=new Map(),freshPostCache=new Map();
  async function renovar(p,m){if(!renovadas.has(p.id)){const fresh=await pedir({section:'media',username:f.usuario,userId:f.id,mediaId:p.id,...(p.reel?{codigo:p.codigo}:{}),actor});freshPostCache.set(p.id,fresh.posts[0]);renovadas.set(p.id,planejarPerfil(f,fresh.posts,{tipo:el('tipo').value,foto:false}).posts[0]);}const nova=renovadas.get(p.id)?.midias.find(x=>x.nome.split('/').pop()===m.nome.split('/').pop());if(!nova?.url)throw Error('O Instagram não forneceu o arquivo de vídeo completo.');if(!p.legenda&&renovadas.get(p.id)?.legenda)p.legenda=renovadas.get(p.id).legenda;const original=f.captura?.posts.find(x=>x.id===p.id),recebido=freshPostCache.get(p.id);if(original&&recebido){original.legenda=recebido.legenda||original.legenda;original.capa=recebido.capa||original.capa;original.midias=recebido.midias;}return nova.url;}

  let zip=null,parte=0,partPosts=new Map(),arquivos=0,falhas=0;const saidas=[];
  async function abrir(){const nome=f.usuario+'-'+job+'-parte-'+String(++parte).padStart(3,'0')+'.zip',handle=await dir.getFileHandle(nome,{create:true});zip=new ZipPerfil(await handle.createWritable());partPosts=new Map();saidas.push(nome);}
  async function fechar(){if(!zip)return;const manifest={formato:'seu-estudio-perfil',versao:1,perfil:plano.perfil,parte,posts:[...partPosts.values()],avisos:plano.avisos};await zip.adicionar(f.usuario+'/perfil-estudio.json',new Blob([JSON.stringify(manifest)],{type:'application/json'}),{maxBytes:16*1024**2});await zip.fechar();zip=null;status('ZIP salvo: '+saidas.at(-1)+' · '+arquivos+' arquivo(s) baixado(s).');}
  await abrir();
  if(plano.fotoUrl&&!parar){try{const r=await baixar(plano.fotoUrl);await zip.adicionar(f.usuario+'/profile_pic.jpg',r.body,{cancelado:()=>parar});arquivos++;}catch(e){plano.perfil.foto='';plano.avisos.push('Foto: '+e.message);falhas++;}}
  const total=plano.posts.reduce((n,p)=>n+p.midias.length,0);let feitas=0;
  try{for(const p of plano.posts){for(const m of p.midias){if(parar)break;status('@'+f.usuario+': baixando mídia '+(feitas+1)+' de '+total+'…');try{
    if(m.pendente||!m.url){status('@'+f.usuario+': abrindo o Reel '+p.id+' para obter o vídeo completo...');m.url=await renovar(p,m);}let r;try{r=await baixar(m.url,m.nome.endsWith('.mp4')?'video':'image');}catch(e){if(parar||!e.renovar)throw e;status('@'+f.usuario+': renovando o endereço da mídia '+p.id+'…');renovadas.delete(p.id);r=await baixar(await renovar(p,m),m.nome.endsWith('.mp4')?'video':'image');}const size=Number(r.headers.get('content-length'))||400*1024**2;
    if(zip.pos+size>1.3*1024**3||partPosts.size>=100&&!partPosts.has(p.id)){await fechar();await abrir();}
    if(p.legenda&&!partPosts.has(p.id))await zip.adicionar(f.usuario+'/legendas/'+String(p.id).replace(/[^\w-]/g,'_')+'.txt',new Blob([p.legenda]));
    await zip.adicionar(f.usuario+'/'+m.nome,r.body,{cancelado:()=>parar});if(!partPosts.has(p.id))partPosts.set(p.id,{id:p.id,legenda:p.legenda,data:p.data,tipo:p.tipo,midias:[],midiasEsperadas:p.midias.length});partPosts.get(p.id).midias.push(m.nome);arquivos++;salvasPorPost.set(p.id,(salvasPorPost.get(p.id)||0)+1);if(salvasPorPost.get(p.id)===p.midias.length)concluidos.add(p.id);if(m.nome.endsWith('.mp4'))videos++;consecutivas=0;
  }catch(e){falhas++;consecutivas++;plano.avisos.push(p.id+': '+e.message);if(consecutivas>=3){plano.avisos.push('Três falhas consecutivas de download: exportação interrompida para preservar o ZIP parcial.');parar=true;}}feitas++;el('progresso').max=Math.max(1,total);el('progresso').value=feitas;}if(parar)break;}}finally{if(parar)plano.avisos.push('Exportação interrompida; o ZIP parcial foi preservado.');await fechar();}
  return{usuario:f.usuario,arquivos,videos,selecionados:plano.posts.length,concluidos:concluidos.size,solicitados:plano.posts.filter(p=>p.midias.some(m=>m.nome.endsWith('.mp4'))).length,encontrados:captura.posts.filter(p=>p.midias.some(m=>m.tipo==='video')).length,falhas,partes:saidas.length,avisos:plano.avisos};
}
el('exportar').onclick=async()=>{
  if(ocupado||!fontes.length)return;const quantidade=Number(el('limiteReels').value);if(el('limiteModo').value!=='todos')for(const f of fontes){const disponiveis=f.captura?selecionarCaptura(f.captura.posts,{tipo:el('tipo').value}).filter(p=>!f.selecionadas||f.selecionadas.has(p.id)).length:0;if(disponiveis&&quantidade>disponiveis){status('Há '+disponiveis+' publicações selecionadas de @'+f.usuario+'. Carregue e selecione mais antes de baixar '+quantidade+'.');return;}}if(el('limiteModo').value!=='todos'&&(!Number.isInteger(Number(el('limiteReels').value))||Number(el('limiteReels').value)<1)){status('Escolha uma quantidade inteira maior que zero.');return;}ocupado=true;parar=false;desenhar();let dir;
  try{if(!window.showDirectoryPicker)throw Error('Abra esta página no Chrome atualizado para escolher a pasta dos ZIPs.');dir=await showDirectoryPicker({mode:'readwrite'});}catch(e){if(e.name!=='AbortError')status(e.message);ocupado=false;desenhar();return;}
  exportando=tentou=true;ocupado=true;parar=false;desenhar();el('resultado').replaceChildren();el('progresso').removeAttribute('value');if(el('limiteModo').value!=='todos'&&(!Number.isInteger(Number(el('limiteReels').value))||Number(el('limiteReels').value)<1)){status('Escolha uma quantidade inteira de Reels maior que zero.');ocupado=false;desenhar();return;}
  let pendencias=false;const job=Date.now().toString(36);
  try{for(const f of fontes){if(parar)break;const r=await exportarPerfil(dir,f,job),p=document.createElement('p');p.textContent='@'+r.usuario+': '+r.concluidos+' de '+r.selecionados+' publicações baixadas; '+r.videos+' vídeos salvos ('+r.solicitados+' publicações com vídeo selecionadas), '+r.arquivos+' arquivos no total, '+r.partes+' ZIP(s), '+r.falhas+' falha(s).'+(r.avisos.length?' Pendências: '+r.avisos.slice(0,5).join(' · ')+(r.avisos.length>5?' · Mais detalhes no perfil-estudio.json do ZIP.':''):'');el('resultado').append(p);if(r.falhas||r.avisos.length)pendencias=true;}status(parar?'Exportação interrompida. Confira as partes já concluídas.':pendencias?'Acervo salvo com pendências. Confira o resultado por perfil; a captura não está completa.':'Exportação finalizada. Importe juntas todas as partes de cada perfil no Estúdio.');}
  catch(e){status('Exportação interrompida: '+e.message);}finally{exportando=false;for(const f of fontes)await pedir({section:'finish',username:f.usuario,userId:f.id,actor}).catch(()=>{});ocupado=false;desenhar();}
};
desenhar();
// Identifica sozinho o perfil aberto no Instagram e oferece usá-lo com um clique.
(async()=>{try{const windowId=Number(params.get('origem'))||undefined,tabs=await chrome.tabs.query({url:['https://www.instagram.com/*','https://instagram.com/*'],...(windowId?{windowId}:{})}),achados=[];
  for(const t of tabs){try{achados.push({t,u:usuarioPerfil(t.url)});}catch{}}
  const alvo=achados.find(a=>a.t.id===Number(params.get('tab')))||achados.find(a=>a.t.active)||achados[0];
  if(alvo){el('origem').dataset.perfilAberto=alvo.u;el('lerPerfil').textContent='Usar @'+alvo.u+' (aberto no Instagram)';if(!el('origem').value)el('origem').placeholder='@'+alvo.u;}
}catch{}})();

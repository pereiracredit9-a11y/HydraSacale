import {horariosRotina,janelaRotina,postsPorDia} from './library-model.mjs?v=ultimo2';
import {variarLegenda} from './caption-variations.mjs';
export const planoPadrao=()=>({duracao:7,preencher:false,deslocamento:0,spintax:true,sinonimos:false,dicionarioTexto:'',unicas:false,grupos:[]});
export function normalizarPlano(raw={}){const d=Number(raw.duracao??0),deslocamento=Number(raw.deslocamento??0);if(!Number.isInteger(d)||d<0||d>365)throw Error('Escolha uma duração de 1 a 365 dias.');if(!Number.isInteger(deslocamento)||deslocamento<0||deslocamento>1440)throw Error('Escolha um deslocamento entre contas de 0 a 1.440 minutos.');const grupos=(raw.grupos||[]);if(!Array.isArray(grupos)||grupos.length>20)throw Error('Use até 20 grupos de legenda.');return {duracao:d,deslocamento,preencher:raw.preencher===true,spintax:raw.spintax===true,sinonimos:raw.sinonimos===true,unicas:raw.unicas===true,dicionarioTexto:String(raw.dicionarioTexto||'').slice(0,5000),grupos:grupos.map((g,i)=>{const textos=String(g.textos||'').split(/\n---+\n/).map(t=>t.trim()).filter(Boolean);if(textos.length>100||textos.some(t=>t.length>22000))throw Error('Grupo de legenda grande demais.');return {id:String(g.id||'grupo-'+i).slice(0,80),nome:String(g.nome||'Grupo '+(i+1)).slice(0,80),textos:textos.join('\n---\n')};})};}
export function formatoPublicacao(p){if(['story','reel','post'].includes(p.formato))return p.formato;if(['story','destaque'].includes(p.tipo))return 'story';return p.midias.length===1&&/^(video\/)|\.(mp4|mov)$/i.test(p.midias[0]?.tipo||String(p.midias[0]))?'reel':'post';}
export function conteudosPlano(posts){return posts.flatMap(p=>{const eVideo=m=>/^video\//.test(m?.tipo)||/\.(mp4|mov)$/i.test(String(m));let f=formatoPublicacao(p),q=p,ajuste='';if(f==='reel'&&!(p.midias.length===1&&eVideo(p.midias[0]))){const v=p.midias.filter(eVideo);if(v.length===1){q={...p,midias:v};ajuste=p.id+': o Reel tinha mais de uma mídia, usamos só o vídeo.';}else{f='post';ajuste=p.id+': sem um vídeo único, vai para o Feed.';}}else if(f==='post'&&p.midias.length===1&&eVideo(p.midias[0])){f='reel';ajuste=p.id+': vídeo único, vai como Reel.';}return f==='story'?q.midias.map((m,j)=>({...q,fonteId:q.id,id:q.id+'-story-'+j,formato:f,tipo:'story',midias:[m],legenda:''})):[{...q,fonteId:q.id,formato:f,tipo:f==='reel'?'reel':'post',...(ajuste?{ajuste}:{})}];});}
export function gerarPublicacoesPlano(posts,rotina,raw={},indiceConta=0,agora=new Date(),agenda=null){
 const plano=normalizarPlano(raw),base=conteudosPlano(posts);if(!base.length)throw Error('Escolha o conteúdo desta conta.');
 horariosRotina(1,rotina,agora);const sobra=janelaRotina(rotina).duracao-(Number(rotina.quantidade)-1)*Number(rotina.intervalo),offset=(indiceConta*plano.deslocamento)%Math.max(1,Math.min(Number(rotina.intervalo),sobra+1));
 const max=plano.duracao?Number(rotina.quantidade)*plano.duracao:base.length;if(max>20000)throw Error('Divida este plano em partes de até 20.000 publicações por conta.');
 let times=agenda||horariosRotina(max,rotina,agora,plano.duracao);if(!times.length)throw Error('Nenhum horário disponível na duração deste plano. Ajuste o início ou os dias da semana.');if(!agenda&&!plano.preencher)times=times.slice(0,base.length);
 return times.map((t,i)=>({...base[i%base.length],id:base[i%base.length].id+'-ocorrencia-'+i,ocorrencia:i,quando:agenda?t:new Date(Date.parse(t+'Z')+offset*60000).toISOString().slice(0,16)}));
}
export function legendaDoPlano(p,raw,{seed='',indiceConta=0,tentativa=0}={}){const c=normalizarPlano(raw);if(p.formato==='story')return '';const grupos=c.grupos.filter(g=>g.textos.trim()),grupo=grupos.find(g=>g.id===p.grupo)||grupos[(p.ocorrencia+indiceConta)%Math.max(1,grupos.length)],textos=p.variacoes?.length?[p.legenda,...p.variacoes]:grupo?.textos.split(/\n---+\n/).filter(Boolean)||[],texto=textos.length?textos[(p.ocorrencia+indiceConta+tentativa)%textos.length]:p.legenda;const out=variarLegenda(texto,{spintax:c.spintax,sinonimos:c.sinonimos,dicionarioTexto:c.dicionarioTexto,seed:seed+'/'+p.ocorrencia+'/'+tentativa});if(out.length>2200)throw Error('Uma legenda gerada ultrapassou 2.200 caracteres.');return out;}
// Embaralhado por conta: cada conta posta numa ordem própria, sempre a mesma para a mesma semente
// (prévia, envio e "continuar" batem). Assim o mesmo conteúdo não sai em todas as contas ao mesmo tempo.
export function embaralharPorConta(posts,semente){
 let h=2166136261;for(const ch of String(semente))h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;
 const sorte=()=>{h=h+0x6D2B79F5>>>0;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
 const l=[...posts];for(let i=l.length-1;i>0;i--){const j=Math.floor(sorte()*(i+1));[l[i],l[j]]=[l[j],l[i]];}return l;
}
export function prepararPlanoContas(posts,rotina,raw,destinos,preferencias={},inicios={},agora=new Date(),agendas={}){const vistos=new Map(),out=new Map();destinos.forEach((key,indice)=>{const pref=preferencias[key]||{},rawConta=pref.usarModelo&&pref.plano?pref.plano:raw,r={...rotina,...(pref.personalizar||pref.usarModelo?pref.rotina||{}:{}),data:inicios[key]||rotina.data,inicioEm:inicios[key]||'',fuso:pref.fuso||rotina.fuso},plan=gerarPublicacoesPlano((rotina.embaralharPorConta?embaralharPorConta(posts,key+'|'+(rotina.semente||'')):posts).filter(p=>!Array.isArray(pref.formatos)||pref.formatos.includes(formatoPublicacao(p))),r,rawConta,indice,agora,agendas?.[key]);for(const p of plan){const used=vistos.get(p.fonteId+'/'+p.ocorrencia)||new Set();let legenda='';for(let n=0;n<64;n++){legenda=legendaDoPlano(p,rawConta,{seed:key,indiceConta:indice,tentativa:n});if(!rawConta.unicas||p.formato==='story'||!used.has(legenda))break;if(n===63)throw Error('As legendas disponíveis se repetem entre contas. Acrescente opções aos grupos ou desative a exigência de textos únicos.');}used.add(legenda);vistos.set(p.fonteId+'/'+p.ocorrencia,used);p.legenda=legenda;p.selecionado=true;}if([...out.values()].reduce((n,p)=>n+p.length,0)+plan.length>20000)throw Error('Divida o envio em campanhas de até 20.000 agendamentos.');out.set(key,plan);});return out;}

// ---------- o que postar e em que ordem ----------
export function categoriaDe(p){const f=formatoPublicacao(p);return f==='post'?(p.midias.length>1?'carrossel':'foto'):f;}
export const selecionarCategoria=(posts,qual)=>posts.map(p=>({...p,selecionado:qual==='tudo'||categoriaDe(p)===qual}));
// Posições (na lista completa) das publicações que o filtro mostra.
export const indicesVisiveis=(posts,qual)=>posts.map((p,i)=>i).filter(i=>!qual||qual==='tudo'||categoriaDe(posts[i])===qual);
// Reels sempre na frente quando os tipos se alternam; depois foto, carrossel e Story.
const PRIORIDADE_TIPO=['reel','foto','carrossel','story'];
const ordemTipo=k=>{const i=PRIORIDADE_TIPO.indexOf(k);return i<0?PRIORIDADE_TIPO.length:i;};
export function organizarPosts(posts,modo,sorte=Math.random){
 if(modo==='inverter')return [...posts].reverse();
 if(modo==='embaralhar'){const l=[...posts];for(let i=l.length-1;i>0;i--){const j=Math.floor(sorte()*(i+1));[l[i],l[j]]=[l[j],l[i]];}return l;}
 if(modo!=='alternado'&&modo!=='misturar')return [...posts];
 const filas=new Map();for(const p of posts.filter(p=>p.selecionado!==false)){const k=categoriaDe(p);if(!filas.has(k))filas.set(k,[]);filas.get(k).push(p);}
 const tipos=[...filas.keys()].sort((a,b)=>ordemTipo(a)-ordemTipo(b)),resto=posts.filter(p=>p.selecionado===false);
 if(modo==='misturar'){
  // alternar automático: cada tipo se espalha pela campanha inteira (o tipo que tem pouco não acaba no começo
  // deixando o fim só com um formato). Empate de posição: Reels primeiro.
  const marcados=tipos.flatMap((k,t)=>filas.get(k).map((p,i)=>({p,pos:i/filas.get(k).length,t})));
  marcados.sort((a,b)=>a.pos-b.pos||a.t-b.t);
  return [...marcados.map(x=>x.p),...resto];
 }
 // um de cada tipo: Reels, foto, carrossel… em rodadas até cada tipo acabar; quem não está selecionado vai para o fim
 const out=[],listas=tipos.map(k=>filas.get(k));for(let i=0;listas.some(l=>i<l.length);i++)for(const l of listas)if(i<l.length)out.push(l[i]);
 return [...out,...resto];
}
// Um intervalo escolhido em um toque: quantas publicações cabem por dia dentro da janela.
export function ritmo(rotina,intervalo){return {intervalo,quantidade:rotina.ultimoFixo?postsPorDia({...rotina,intervalo}):Math.max(1,Math.ceil(janelaRotina(rotina).duracao/intervalo))};}

// Quantas publicações saem: por dia, por conta e nos 7 primeiros dias do plano.
export function resumoPlano(mapa){
 const todas=[...mapa.values()].flat(),inicio=todas.map(p=>p.quando.slice(0,10)).sort()[0];
 const mais=(dia,n)=>new Date(Date.parse(dia+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
 const semana=inicio?Array.from({length:7},(_,n)=>{const dia=mais(inicio,n);return {dia,total:todas.filter(p=>p.quando.startsWith(dia)).length};}):[];
 const naSemana=lista=>lista.filter(p=>p.quando.slice(0,10)<=semana[6]?.dia).length;
 // "por dia" é o ritmo cheio: o maior número de publicações em um mesmo dia
 const ritmoDia=lista=>{const m=new Map();for(const p of lista){const d=p.quando.slice(0,10);m.set(d,(m.get(d)||0)+1);}return Math.max(0,...m.values());};
 return {total:todas.length,dias:new Set(todas.map(p=>p.quando.slice(0,10))).size,seteDias:naSemana(todas),porDia:ritmoDia(todas),semana,contas:[...mapa].map(([key,lista])=>({key,total:lista.length,seteDias:naSemana(lista),porDia:ritmoDia(lista)}))};
}

// Andamento de uma campanha pelo horário marcado de cada publicação (relógio de quem está vendo).
// Contas removidas da campanha: os horários que já tinham passado quando saíram continuam como postados.
export function postadasSaidas(c){let n=0;for(const x of Object.values(c?.saidas||{})){const ate=Date.parse(x?.em||'');if(Number.isFinite(ate))n+=(x.lista||[]).filter(t=>Date.parse(t)<=ate).length;}return n;}
export function progressoCampanha(c,agora=new Date()){
 const horarios=Object.values(c?.agenda||{}).flat().sort();if(!horarios.length||c.status==='rascunho')return null;
 const depois=horarios.filter(t=>Date.parse(t)>+agora),fim=horarios.at(-1),saiu=postadasSaidas(c);
 return {total:horarios.length+saiu,postadas:horarios.length-depois.length+saiu,restantes:depois.length,proximo:depois[0]||'',fim,faltaMs:Math.max(0,Date.parse(fim)-agora),saidas:saiu};
}
export function tempoRestante(ms){const s=Math.floor(Math.max(0,ms)/1000),d=n=>String(n).padStart(2,'0');return d(Math.floor(s/3600))+':'+d(Math.floor(s/60)%60)+':'+d(s%60);}

// Depois de uma pausa: o que ainda não foi agendado vai para os próximos horários fixos da grade, a partir de agora.
export function replanejar(previstos,feitos,rotina,plano,agora=new Date(),preferencias={}){
 const m=t=>Number(String(t).slice(0,2))*60+Number(String(t).slice(3)),hoje=agora.toLocaleDateString('sv-SE'),out=new Map();
 [...previstos].forEach(([key,lista],idx)=>{const resta=lista.filter(p=>!feitos.has(key+'|'+p.id));if(!resta.length)return;
  const pref=preferencias[key]||{},r={...rotina,...(pref.personalizar||pref.usarModelo?pref.rotina||{}:{}),fuso:pref.fuso||rotina.fuso,data:hoje,inicioEm:'',proximo:true},horarios=horariosRotina(resta.length,r,agora),sobra=janelaRotina(r).duracao-(Number(r.quantidade)-1)*Number(r.intervalo),
  deslocamento=(idx*Number((pref.usarModelo?pref.plano:plano)?.deslocamento||0))%Math.max(1,Math.min(Number(r.intervalo),sobra+1));
  out.set(key,resta.map((p,i)=>({...p,quando:new Date(Date.parse(horarios[i]+'Z')+deslocamento*60000).toISOString().slice(0,16)})));});
 return out;
}

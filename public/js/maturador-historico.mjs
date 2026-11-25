// Run history and accounts panel for the Maturador. Stored only in this browser (IndexedDB),
// keyed by owner. Records are built from the extension's safe summary: never passwords, photos or Story images.
const DB='seu-estudio-maturador-historico',DIA=86400000;
const txt=(s,n)=>String(s??'').slice(0,n);
const FINAIS=['concluido','concluido-com-erros','cancelado'];
export const finalizado=status=>FINAIS.includes(status);
const limpar=(r,base)=>({
  chave:base.chave,jobId:base.jobId,username:txt(r.username,40),email:txt(r.email,254),status:txt(r.status,30),atualizadoEm:Number(base.atualizadoEm)||Date.now(),
  etapas:(Array.isArray(r.etapas)?r.etapas:[]).slice(0,12).map(e=>({id:txt(e.id,20),nome:txt(e.nome,60),status:txt(e.status,20),resultado:txt(e.resultado,240)})),
  eventos:(Array.isArray(r.eventos)?r.eventos:[]).slice(-60).map(e=>({em:Number(e.em)||0,nivel:txt(e.nivel,10),mensagem:txt(e.mensagem,240)})),
  curtidas:Number(r.curtidas)||0,salvos:Number(r.salvos)||0,comentarios:Number(r.comentarios)||0,seguidos:Number(r.seguidos)||0,solicitacoes:Number(r.solicitacoes)||0,seguimentos:(Array.isArray(r.seguimentos)?r.seguimentos:[]).slice(0,10).map(i=>({username:txt(i.username,30),estado:txt(i.estado,20)})),
  posts:(Array.isArray(r.posts)?r.posts:[]).slice(-30).map(p=>({acao:txt(p.acao,10),estado:txt(p.estado,12),postKey:txt(p.postKey,90),url:txt(p.url,120),autor:txt(p.autor,30),legenda:txt(p.legenda,160),comentario:txt(p.comentario,440)})),
  tempoSegundos:Number(r.tempoSegundos)||0,minutos:Number(r.minutos)||0,roladas:Number(r.roladas)||0});
// One record per account (list jobs) or per run (single account). Pending list accounts have nothing to store yet.
export function registrosDoJob(j){
  if(!j||!j.id)return [];
  if(!j.lote)return [limpar({...j,email:j.email||''},{chave:j.id,jobId:j.id,atualizadoEm:j.atualizadoEm})];
  return j.lote.contas.flatMap((c,i)=>{
    if(c.status==='pendente'&&i>j.lote.indice)return [];
    const vivo=i===j.lote.indice&&!c.etapas;
    const dados=vivo?{...j,username:c.username,email:c.email,status:j.status}:{...c,minutos:j.minutos,status:c.status,tempoSegundos:c.tempoSegundos,roladas:c.roladas};
    return [limpar(dados,{chave:j.id+':'+i,jobId:j.id,atualizadoEm:j.atualizadoEm})];
  });
}
function abrir(){
  if(!globalThis.indexedDB)return Promise.reject(Error('Histórico indisponível neste navegador.'));
  return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);
    r.onupgradeneeded=()=>{r.result.createObjectStore('runs',{keyPath:'chave'}).createIndex('owner','owner');};
    r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result);};r.onerror=()=>reject(Error('Não foi possível abrir o histórico.'));});
}
const pedido=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
export async function salvarRegistros(owner,regs){
  if(!regs.length)return;const db=await abrir();
  try{
    const tx=db.transaction('runs','readwrite'),s=tx.objectStore('runs');
    for(const reg of regs){const chave=owner+'|'+reg.chave,antigo=await pedido(s.get(chave));s.put({...reg,chave,owner,inicio:antigo?.inicio||Date.now()});}
    await new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=tx.onabort=()=>rej(Error('Não foi possível salvar o histórico.'));});
  }finally{db.close();}
}
export async function listarRegistros(owner){
  const db=await abrir();
  try{const todos=await pedido(db.transaction('runs').objectStore('runs').index('owner').getAll(owner));return todos.map(r=>({...r,chave:r.chave.slice(owner.length+1)})).sort((a,b)=>b.atualizadoEm-a.atualizadoEm);}
  finally{db.close();}
}
export async function limparHistorico(owner){
  const db=await abrir();
  try{const tx=db.transaction('runs','readwrite'),s=tx.objectStore('runs');for(const k of await pedido(s.index('owner').getAllKeys(owner)))s.delete(k);await new Promise(res=>{tx.oncomplete=res;});}finally{db.close();}
}
// One row per @username: how many days it has been maturing, totals and the runs behind it.
export function agruparContas(regs,agora=Date.now()){
  const mapa=new Map();
  for(const r of regs){if(!r.username)continue;const g=mapa.get(r.username)||{username:r.username,email:'',execucoes:[],curtidas:0,salvos:0,comentarios:0,seguidos:0,inicio:Infinity};
    g.execucoes.push(r);g.curtidas+=r.curtidas;g.salvos+=r.salvos;g.comentarios+=r.comentarios||0;g.seguidos+=r.seguidos||0;g.inicio=Math.min(g.inicio,r.inicio||r.atualizadoEm);if(r.email)g.email=r.email;mapa.set(r.username,g);}
  return [...mapa.values()].map(g=>{g.execucoes.sort((a,b)=>b.atualizadoEm-a.atualizadoEm);return {...g,ultima:g.execucoes[0],dia:Math.max(1,Math.floor((agora-g.inicio)/DIA)+1)};}).sort((a,b)=>b.ultima.atualizadoEm-a.ultima.atualizadoEm);
}
const naoOk=e=>e.status!=='concluido';
export const temFalha=r=>finalizado(r.status)&&r.etapas.some(naoOk);
// What to prefill to redo only what failed. A signup that never completed is redone as a new account;
// an account that exists is redone as "existing account" with only the failed steps switched on.
export function planoRefazer(regs){
  const falhas=regs.filter(temFalha);if(!falhas.length)return null;
  const novas=falhas.filter(r=>r.etapas.some(e=>e.id==='cadastro'&&naoOk(e)));
  if(novas.length)return {modo:'nova',contas:novas.map(r=>({email:r.email,username:r.username})),ids:new Set(novas[0].etapas.map(e=>e.id)),restantes:falhas.length-novas.length};
  const r=falhas[0],falhou=new Set(r.etapas.filter(naoOk).map(e=>e.id));
  return {modo:'existente',username:r.username,flags:{profissional:falhou.has('profissional'),navegar:falhou.has('navegacao'),dm:falhou.has('dm'),publicarStory:falhou.has('story'),seguir:falhou.has('seguir'),refazBio:falhou.has('bio'),refazFoto:falhou.has('foto')},restantes:falhas.length-1};
}
export function aplicarPlano(config,plano,foto=''){
  if(!plano)return {config,foto};
  if(plano.modo==='nova'){return {config:{...config,modo:'nova',contas:plano.contas.map(c=>({email:c.email,username:c.username})),username:plano.contas[0].username,email:plano.contas[0].email},foto};}
  const f=plano.flags;
  return {config:{...config,modo:'existente',username:plano.username,profissional:f.profissional,navegar:f.navegar,dm:f.dm,publicarStory:f.publicarStory,seguir:!!f.seguir,comentar:f.navegar?!!config.comentar:false,curtir:f.navegar?config.curtir:false,salvarPosts:f.navegar?config.salvarPosts:false,bio:f.refazBio?config.bio:''},foto:f.refazFoto?foto:''};
}

// Contas cujo cadastro foi confirmado no Instagram: são as que vão para o Cofre (mesmo com a rotina ainda em andamento).
export function contasCriadasDoJob(j){
  if(!j?.lote)return [];
  return j.lote.contas.filter((c,i)=>{
    const vivo=i===j.lote.indice&&!c.etapas;
    return vivo?(j.etapas||[]).some(e=>e.id==='cadastro'&&e.status==='concluido'):(c.status==='concluido'||(c.etapas||[]).some(e=>e.id==='cadastro'&&e.status==='concluido'));
  });
}
export const registroCriado=r=>(r.etapas||[]).some(e=>e.id==='cadastro'&&e.status==='concluido')||r.status==='concluido'||(r.eventos||[]).some(e=>/cadastro confirmado|j[áa] confirmou esta conta/i.test(e.mensagem||''));

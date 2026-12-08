// Story com link recorrente: o mesmo Story em todas as contas escolhidas, todo dia no horário padrão.
// O envio é o mesmo das contas filhas (story-replicas): o Companion diagnostica, prepara e publica.
// Sem dependência do navegador: armazenamento, mídia e Companion entram por parâmetro.
import {publicarReplica,publicarPreparado} from './story-replicas.mjs?v=cofre1';
export const TOLERANCIA=6*3600e3; // quanto um envio espera a conta aparecer antes de o dia ser pulado
const FUSO='America/Sao_Paulo';

function local(ms,fuso){const o={year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'};let f;try{f=new Intl.DateTimeFormat('sv-SE',{...o,timeZone:fuso||FUSO});}catch{f=new Intl.DateTimeFormat('sv-SE',{...o,timeZone:FUSO});}return f.format(ms).replace(' ','T');}
export const diaLocal=(ms,fuso)=>local(ms,fuso).slice(0,10);
// primeiroAgora: o primeiro envio sai já; depois o dia fica resolvido e o próximo cai no horário do dia seguinte.
// Primeiro instante depois de `depois` em que o relógio da conta marca `hora`.
export function proximoHorario(hora,fuso,depois){
 const base=Date.parse(diaLocal(depois,fuso)+'T'+hora+':00Z'),desvio=t=>Date.parse(local(t,fuso)+':00Z')-Math.floor(t/60000)*60000;
 for(let n=0;n<4;n++){const alvo=base+n*864e5,t=alvo-desvio(alvo-desvio(alvo));if(t>depois)return t;}
 throw Error('Não foi possível calcular o próximo envio.');
}
// Próximo envio que não caia num dia já resolvido nesta conta.
function agendar(c,conta,depois){let t=proximoHorario(c.hora,conta.fuso,depois);if(conta.ultimoDia&&diaLocal(t,conta.fuso)<=conta.ultimoDia)t=proximoHorario(c.hora,conta.fuso,t);conta.proximo=t;}

export function criarCampanhaDiaria({id=crypto.randomUUID(),titulo,rascunho,contas,hora='20:00',agora=Date.now(),primeiroAgora=false,confirmar=false}){
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora))throw Error('Escolha um horário válido.');
 let u;try{u=new URL(rascunho?.link);}catch{}if(!u||u.protocol!=='https:')throw Error('Complete o link HTTPS do rascunho antes de criar a campanha.');
 const unicas=[...new Map((contas||[]).map(c=>[c.integracao+'/'+c.conta,c])).values()];
 if(!unicas.length)throw Error('Escolha pelo menos uma conta.');
 const c={id,titulo:String(titulo||'Story com link').slice(0,80),rascunho:{owner:rascunho.owner,id:rascunho.id,tipoMidia:rascunho.tipoMidia,link:rascunho.link},hora,status:'ativa',criadaEm:agora,historico:[],...(confirmar?{confirmar:true}:{})};
 c.contas=unicas.map(x=>{const conta={id:x.integracao+'/'+x.conta,integracao:x.integracao,conta:x.conta,usuario:String(x.usuario||x.conta).replace(/^@/,''),fuso:x.fuso||FUSO,ultimoDia:'',envio:null};agendar(c,conta,agora);if(primeiroAgora)conta.proximo=agora;return conta;});
 return c;
}

export function criarStoreDiario(storage,login){
 const chave='hydra-story-diario/'+(login||'local');
 const listar=()=>{try{const v=JSON.parse(storage.getItem(chave)||'[]');return Array.isArray(v)?v:[];}catch{return [];}};
 const gravar=v=>storage.setItem(chave,JSON.stringify(v));
 return {listar,
  salvar(c){gravar([c,...listar().filter(x=>x.id!==c.id)]);},
  alterar(id,fn){const v=listar(),c=v.find(x=>x.id===id);if(!c)return null;fn(c);gravar(v);return c;},
  excluir(id){gravar(listar().filter(x=>x.id!==id));}
 };
}

const soltos=c=>{for(const x of c.contas)if(x.envio?.estado!=='procurando')x.envio=null;};
export function pausarDiaria(c){if(c.status==='ativa'){c.status='pausada';soltos(c);}}
export function retomarDiaria(c,agora=Date.now()){if(c.status!=='pausada')return;c.status='ativa';soltos(c);for(const x of c.contas)if(!x.envio)agendar(c,x,agora);}
export function pararDiaria(c){c.status='parada';soltos(c);}

// Fecha o dia da conta: entra no histórico e o próximo envio vai para o dia seguinte.
function concluir(c,conta,dia,estado,nota,agora){
 c.historico.unshift({dia,conta:conta.id,usuario:conta.usuario,estado,nota:String(nota||'').slice(0,240),em:agora});c.historico.length=Math.min(c.historico.length,200);
 conta.ultimoDia=dia;conta.envio=null;agendar(c,conta,Math.max(agora,conta.proximo));
}
const naConta=(store,id,contaId,fn)=>store.alterar(id,c=>{const x=c.contas.find(x=>x.id===contaId);if(x)fn(c,x);});

// Guarda no disco antes de pedir a publicação: depois disso, nunca repetir sozinho.
const vigiado=(store,id,contaId,pedir,sinal)=>async(tipo,...resto)=>{
 if(tipo==='ESTUDIO_STORY_PUBLICAR'){
  let ok=false;naConta(store,id,contaId,(c,x)=>{if(c.status==='ativa'&&x.envio){x.envio.publicando=true;ok=true;}});
  if(!ok){sinal.cancelado=true;return {published:false};}
 }
 return pedir(tipo,...resto);
};
function registrar(store,id,contaId,dia,job,sinal,agora){
 naConta(store,id,contaId,(c,x)=>{
  if(sinal.cancelado){x.envio=null;return;}
  if(['feito','incerto','erro'].includes(job.estado))return concluir(c,x,dia,job.estado,job.nota,agora);
  if(c.status!=='ativa'){x.envio=null;return;}
  x.envio={dia,estado:job.estado,nota:job.nota,...(job.estado==='conferir'?{draftId:job.draftId}:{proximaChecagem:job.proximaChecagem})};
 });
}

// Faz no máximo um passo (uma conta). Devolve true se mexeu em algo.
export async function processarDiario(store,{pedir,abrirMidia,agora=Date.now()}){
 const lista=store.listar();
 // recarregou no meio: se a publicação já tinha sido pedida, o resultado é incerto
 for(const c of lista)for(const x of c.contas)if(x.envio?.estado==='procurando'){naConta(store,c.id,x.id,(c,x)=>{if(x.envio.publicando)concluir(c,x,x.envio.dia,'incerto','O envio foi interrompido. Confira o perfil de @'+x.usuario+'.',agora);else x.envio=null;});return true;}
 const ativas=lista.filter(c=>c.status==='ativa');
 for(const c of ativas)for(const x of c.contas)if(agora-x.proximo>TOLERANCIA){
  naConta(store,c.id,x.id,(c,x)=>{concluir(c,x,diaLocal(x.proximo,x.fuso),'perdido',x.envio?.nota||'O Chrome, o Estúdio ou a conta não estavam disponíveis no horário.',agora);});return true;
 }
 // o Companion guarda um só Story preparado por aba: enquanto um espera conferência, a fila segura
 if(ativas.some(c=>c.contas.some(x=>x.envio?.estado==='conferir')))return false;
 const devidas=ativas.flatMap(c=>c.contas.filter(x=>x.proximo<=agora&&(x.envio?.proximaChecagem||0)<=agora).map(x=>({c,x}))).sort((a,b)=>(a.x.envio?.proximaChecagem||0)-(b.x.envio?.proximaChecagem||0)||a.x.proximo-b.x.proximo);
 if(!devidas.length)return false;
 const {c,x}=devidas[0],dia=diaLocal(x.proximo,x.fuso),sinal={};
 let midia;try{midia=await abrirMidia(c.rascunho);}catch(e){naConta(store,c.id,x.id,(c,x)=>concluir(c,x,dia,'erro',e.message,agora));return true;}
 let segue=false;naConta(store,c.id,x.id,(c,x)=>{if(c.status==='ativa'){x.envio={dia,estado:'procurando'};segue=true;}});if(!segue)return true;
 const {mencao='',...base}=midia,job={filha:{integracao:x.integracao,conta:x.conta,usuario:x.usuario},mencao,estado:'aguardando',...(c.confirmar?{confirmar:true}:{})};
 try{await publicarReplica({base},job,{pedir:vigiado(store,c.id,x.id,pedir,sinal),agora});}catch(e){job.estado='erro';job.nota=e.message;}
 registrar(store,c.id,x.id,dia,job,sinal,agora);return true;
}

// "Já conferi, publicar": o rascunho está preparado no Instagram e a pessoa confirmou.
export async function confirmarEnvio(store,id,contaId,{pedir,agora=Date.now()}){
 let envio=null,usuario='';naConta(store,id,contaId,(c,x)=>{if(c.status==='ativa'&&x.envio?.estado==='conferir'){envio={...x.envio};usuario=x.usuario;x.envio.estado='procurando';}});
 if(!envio)throw Error('Este envio não está mais aguardando conferência.');
 const job={filha:{usuario},draftId:envio.draftId},sinal={};
 await publicarPreparado({},job,{pedir:vigiado(store,id,contaId,pedir,sinal),agora});
 registrar(store,id,contaId,envio.dia,job,sinal,agora);
}

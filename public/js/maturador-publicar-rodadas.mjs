import {executarPlano,chaveDestino} from './profile-batch.mjs';
export const chavePostRodada=x=>[chaveDestino(x.conta),x.d.perfil.usuario,x.p.tipo,x.p.id].join('/');
export function organizarRodadas(plano){const contadores=new Map(),rodadas=[];for(const x of plano){const key=chaveDestino(x.conta),n=contadores.get(key)||0;contadores.set(key,n+1);(rodadas[n]||=[]).push(x);}return rodadas;}
const somar=(local,min)=>new Date(Date.parse(local.slice(0,16)+'Z')+min*60000).toISOString().slice(0,16);
const restricao=e=>e?.status===429||/checkpoint|challenge|feedback_required|captcha|bloquead|too many requests/i.test(e?.message||'');
// Primeiro prepara todas as mídias. Só então fixa o relógio e confirma as rodadas no agendador.
export async function publicarPorRodadas(plano,api,{confere=()=>true,progresso=()=>{},andamento=()=>{},feitos={},preparar=executarPlano,intervalo=3,modo='agora',inicio=''}={}){
  if(!['agora','agendar','rascunho'].includes(modo)||!Number.isInteger(Number(intervalo))||Number(intervalo)<1||Number(intervalo)>43200)throw Error('Escolha um modo e um intervalo válido para as rodadas.');
  const preparados=new Map(),resultados=[],send=(x,path,o={})=>{if(!confere())throw Error('Execução pausada ou conta alterada.');return api(path,{...o,cabecalhos:{...o.cabecalhos,'x-estudio-integracao':x.conta.integracao,'x-estudio-conta':x.conta.conta}});};
  progresso('Preparando os arquivos de todas as contas antes de iniciar a publicação…');
  const rel=await preparar(plano,api,{confere,progresso,andamento,apenasPreparar:true,preparado:async(x,r)=>{const key=chavePostRodada(x);if(r.duplicado){const v=await send(x,'itens/'+r.id),it=v?.item;if(!it)throw Error('Não foi possível conferir a importação anterior.');if(it.quando||it.zernio?.postId||['agendado','publicado','publicando','parcial'].includes(it.status)){feitos[key]=true;return;}if(!['pronto','rascunho'].includes(it.status))throw Error('Confira o estado do post já importado antes de repetir.');}preparados.set(key,{id:r.id,x});}});
  if(!confere())return [...rel,'Execução pausada antes de publicar. Os arquivos preparados foram preservados.'];
  const faltam=plano.filter(x=>!feitos[chavePostRodada(x)]&&!preparados.has(chavePostRodada(x)));
  if(faltam.length)throw Error('Não iniciei as rodadas: '+faltam.length+' post(s) não terminaram de preparar. Confira os erros e tente novamente. '+rel.filter(t=>!/mídia preparada|já existente/.test(t)).join(' '));
  if(modo==='rascunho')return rel;
  const configs=new Map();for(const {x}of preparados.values()){const key=chaveDestino(x.conta);if(!configs.has(key))configs.set(key,await send(x,'estado'));}
  if(modo==='agora')for(const cfg of configs.values())if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(cfg.agora||''))throw Error('Não foi possível conferir o horário das contas antes de publicar.');
  if(modo==='agendar')for(const cfg of configs.values())if(!inicio||!cfg.agora||inicio<=cfg.agora.slice(0,16))throw Error('A data de início passou durante a preparação. Escolha um novo horário; os arquivos já enviados foram preservados.');
  const rodadas=organizarRodadas(plano);
  for(const [n,rodada]of rodadas.entries()){
    if(!confere())return [...resultados,'Execução pausada. Confira em Posts o que já foi confirmado.'];
    progresso('Rodada '+(n+1)+' de '+rodadas.length+' · enviando o mesmo post às '+rodada.length+' contas…');
    // Uma confirmação por destino de cada vez; a próxima rodada só começa quando esta termina.
    for(const x of rodada){const key=chavePostRodada(x);if(feitos[key]){resultados.push('@'+x.conta.usuario+' · '+x.p.id+': já confirmado; preservado.');continue;}if(!confere())return [...resultados,'Execução pausada.'];
      const cfg=configs.get(chaveDestino(x.conta)),agora=modo==='agora'&&n===0,quando=agora?null:somar(modo==='agendar'?inicio:cfg.agora,n*Number(intervalo));
      try{await send(x,'itens/'+preparados.get(key).id+'/agendar',{metodo:'POST',corpo:agora?{agora:true,clonar:false}:{quando,agora:false,clonar:false}});feitos[key]=true;resultados.push('@'+x.conta.usuario+' · rodada '+(n+1)+': '+(agora?'envio solicitado.':'agendado para '+quando.replace('T',' ')+'.'));andamento({conta:x.conta.usuario,rodada:n+1,resultado:'enviado'});}
      catch(e){if(restricao(e)||!(e?.status>=400&&e?.status<500))throw Error('A rodada foi interrompida em @'+x.conta.usuario+': '+e.message+' Confira em Posts antes de retomar.');resultados.push('@'+x.conta.usuario+' · '+x.p.id+': '+e.message);}
    }
  }
  return resultados;
}

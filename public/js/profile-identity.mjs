import {registrarFotoMaturador,acompanharFotoMaturador} from './account-photo-sync.mjs';
import {pedirCompanion} from './story-editor.mjs';
// Checagem rápida antes de mexer em qualquer conta: a extensão responde? Há aba do Instagram? Falha igual para as contas seguintes por 25 s
// (em vez de cada uma esperar 60 s) e a aba encontrada ganha o selo "● Estúdio".
let conferencia=null;
async function conferirExtensao(pedir,progresso){
  const agora=Date.now();
  if(conferencia&&agora-conferencia.em<25000){if(conferencia.erro)throw Error(conferencia.erro);return;}
  progresso('Procurando a extensão e a aba do Instagram…');
  try{
    let d;try{d=await pedir('ESTUDIO_STORY_DIAGNOSTICAR','ESTUDIO_STORY_DIAGNOSTICO_RESULT',{marcar:true},10000);}
    catch{throw Error('A extensão não respondeu em 10 segundos. Abra chrome://extensions, recarregue a extensão do Estúdio e depois recarregue esta página e as abas do Instagram. Nenhuma conta foi alterada.');}
    const abas=d?.abas||[];
    if(!abas.length)throw Error('Não encontrei nenhuma aba do Instagram neste Chrome. Abra instagram.com, entre em uma das contas e tente de novo.');
    progresso('Extensão '+(d.versao?'v'+d.versao+' ':'')+'respondeu · aba(s) do Instagram: '+abas.map(t=>'#'+t.id+(t.username?' @'+t.username:' (conta não lida)')+(t.ativa?' (ativa)':'')).join(' · '));
    conferencia={em:agora,erro:''};
  }catch(e){conferencia={em:agora,erro:e.message};throw e;}
}
// Conta do Instagram logada agora na aba do Chrome ('' se não der para saber). O lote começa por ela: nenhuma troca de conta é preciso.
export async function contaAtivaNoChrome({pedir=pedirCompanion}={}){
  try{const d=await pedir('ESTUDIO_STORY_DIAGNOSTICAR','ESTUDIO_STORY_DIAGNOSTICO_RESULT',{},10000),abas=(d?.abas||[]).filter(a=>a.username);const a=abas.find(x=>x.ativa&&x.sessionLooksActive)||abas.find(x=>x.sessionLooksActive)||abas[0];return String(a?.username||'').replace(/^@/,'').toLowerCase();}
  catch{return '';}
}
export async function aplicarIdentidadePerfil({username,bio,foto,novoUsuario='',nome='',ownerKey},{pedir=pedirCompanion,esperar=ms=>new Promise(r=>setTimeout(r,ms)),progresso=()=>{},limite=180,conferir=pedir===pedirCompanion}={}){
  if(!bio&&!foto&&!novoUsuario&&!nome)return;
  if(conferir)await conferirExtensao(pedir,progresso);
  progresso('Selecionando @'+username+' no Instagram…');
  const diag=await pedir('ESTUDIO_STORY_DIAGNOSTICAR','ESTUDIO_STORY_DIAGNOSTICO_RESULT',{expectedUsername:username,marcar:true},60000);
  if(!diag?.ok||!diag.selecionada)throw Error(diag?.note||'Não foi possível selecionar @'+username+'.');
  const call=(tipo,payload={})=>pedir(tipo,'ESTUDIO_MAT_RESULT',{ownerKey,...payload},60000);
  const start=await call('ESTUDIO_MAT_START',{tabId:diag.selecionada,config:{modo:'existente',username,bio,foto,novoUsuario,nomePerfil:nome,profissional:false,navegar:false,seguir:false,dm:false,publicarStory:false}});
  if(!start?.ok||!start.job?.id)throw Error(start?.nota||'Não foi possível iniciar foto e bio de @'+username+'.');
  registrarFotoMaturador(ownerKey,start.job.id,foto,{username});
  let statusFinal='';
  try{
  for(let i=0;i<limite;i++){
    await esperar(1000);const r=await call('ESTUDIO_MAT_STATUS'),j=r?.job;if(j?.status)statusFinal=j.status;
    if(!r?.ok||j?.id!==start.job.id)throw Error('O preparo de @'+username+' mudou. Confira no Maturador.');
    await acompanharFotoMaturador(ownerKey,j);
    progresso('@'+username+': '+(j.nota||'Aplicando foto e bio…'));
    if(j.status==='concluido')return {...j,usuarioFinal:j.usuarioFinal||''};
    if(['aguardando','concluido-com-erros'].includes(j.status)){const resto=(j.etapas||[]).filter(e=>e.status!=='concluido');if(resto.length&&resto.every(e=>['usuario','nome'].includes(e.id)))return {...j,usuarioFinal:resto.some(e=>e.id==='usuario')?'':(j.usuarioFinal||''),avisoUsuario:resto.map(e=>(e.nome||e.id)+': '+(e.resultado||j.nota||'não alterado')).join(' · ')};}
    if(['concluido-com-erros','aguardando','pausado','cancelado'].includes(j.status))throw Error('@'+username+': '+(j.nota||'Confira o preparo no Maturador.'));
  }
  throw Error('O preparo de @'+username+' continua no Maturador. Confira antes de repetir.');
  }finally{
    // Só um preparo por vez no Chrome: se este não terminou (erro, tempo esgotado ou só nome/@ pendentes), cancela para as próximas contas não ficarem bloqueadas.
    if(statusFinal&&!['concluido','concluido-com-erros','cancelado'].includes(statusFinal))await call('ESTUDIO_MAT_CANCEL').catch(()=>{});
  }
}

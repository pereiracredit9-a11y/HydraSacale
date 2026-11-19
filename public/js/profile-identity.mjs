import {pedirCompanion} from './story-editor.mjs';
export async function aplicarIdentidadePerfil({username,bio,foto,novoUsuario='',ownerKey},{pedir=pedirCompanion,esperar=ms=>new Promise(r=>setTimeout(r,ms)),progresso=()=>{},limite=180}={}){
  if(!bio&&!foto&&!novoUsuario)return;
  progresso('Selecionando @'+username+' no Instagram…');
  const diag=await pedir('ESTUDIO_STORY_DIAGNOSTICAR','ESTUDIO_STORY_DIAGNOSTICO_RESULT',{expectedUsername:username},60000);
  if(!diag?.ok||!diag.selecionada)throw Error(diag?.note||'Não foi possível selecionar @'+username+'.');
  const call=(tipo,payload={})=>pedir(tipo,'ESTUDIO_MAT_RESULT',{ownerKey,...payload},60000);
  const start=await call('ESTUDIO_MAT_START',{tabId:diag.selecionada,config:{modo:'existente',username,bio,foto,novoUsuario,profissional:false,navegar:false,seguir:false,dm:false,publicarStory:false}});
  if(!start?.ok||!start.job?.id)throw Error(start?.nota||'Não foi possível iniciar foto e bio de @'+username+'.');
  for(let i=0;i<limite;i++){
    await esperar(1000);const r=await call('ESTUDIO_MAT_STATUS'),j=r?.job;
    if(!r?.ok||j?.id!==start.job.id)throw Error('O preparo de @'+username+' mudou. Confira no Maturador.');
    progresso('@'+username+': '+(j.nota||'Aplicando foto e bio…'));
    if(j.status==='concluido')return {...j,usuarioFinal:j.usuarioFinal||''};
    if(['aguardando','concluido-com-erros'].includes(j.status)){const resto=(j.etapas||[]).filter(e=>e.status!=='concluido');if(resto.length===1&&resto[0].id==='usuario')return {...j,usuarioFinal:'',avisoUsuario:resto[0].resultado||j.nota||'O @ não foi alterado.'};}
    if(['concluido-com-erros','aguardando','pausado','cancelado'].includes(j.status))throw Error('@'+username+': '+(j.nota||'Confira o preparo no Maturador.'));
  }
  throw Error('O preparo de @'+username+' continua no Maturador. Confira antes de repetir.');
}

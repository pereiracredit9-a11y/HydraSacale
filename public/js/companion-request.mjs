import {VERSAO_COMPANION} from './story-editor.mjs';
export function erroConexaoCompanion(versao,esperada=VERSAO_COMPANION){
  if(versao&&versao!==esperada)return 'Companion v'+versao+' detectado; o painel precisa da versão '+(esperada==='1.1.1'?'1.1.1 OFICIAL':'v'+esperada)+'. Atualize a extensão.';
  return (versao?'Companion v'+versao+' detectado, mas sem resposta nesta aba. ':'O Companion não respondeu nesta aba. ')+'Abra o ícone da extensão e clique em Testar conexão para reconectar o Estúdio. Seus dados continuam preenchidos.';
}
export function pedirMaturador(tipo,payload={},timeout=tipo==='ESTUDIO_MAT_STATUS'?10000:60000,{win=globalThis.window,doc=globalThis.document}={}){
  const requestId='mat-'+crypto.randomUUID();
  return new Promise((resolve,reject)=>{
    const limpar=()=>{clearTimeout(timer);win.removeEventListener('message',receber);win.removeEventListener('estudio-companion-ready',reconectou);};
    const enviar=()=>win.postMessage({tipo,requestId,...payload},win.location.origin);
    function receber(e){if(e.source!==win||e.origin!==win.location.origin||e.data?.tipo!=='ESTUDIO_MAT_RESULT'||e.data.requestId!==requestId)return;limpar();const r=e.data.resultado;if(r?.ok)resolve(r);else reject(Error(r?.nota||r?.note||r?.erro||'Não foi possível executar esta etapa.'));}
    function reconectou(){if(tipo==='ESTUDIO_MAT_STATUS')enviar();}
    const timer=setTimeout(()=>{limpar();reject(Object.assign(Error(erroConexaoCompanion(doc?.documentElement?.dataset?.estudioCompanion)),{codigo:'COMPANION_TIMEOUT'}));},timeout);
    win.addEventListener('message',receber);win.addEventListener('estudio-companion-ready',reconectou);enviar();
  });
}

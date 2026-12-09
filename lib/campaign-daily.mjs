import {fonteCampanha} from '../public/js/campaign-control.mjs';
import {limiteDeAquecimento, DIA} from './ritmo-conta.mjs';
import {randomUUID} from 'node:crypto';
const fail=(texto,status=409)=>Object.assign(Error(texto),{status});
const instanteLocal=(ms,fuso)=>new Intl.DateTimeFormat('sv-SE',{timeZone:fuso,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ms)).replace(' ','T');
const localMs=t=>Date.parse(t+':00Z');
const mover=(t,delta)=>new Date(localMs(t)+delta).toISOString().slice(0,16);
export function rotinaDiaria(c,key){const pref=c.preferencias?.[key]||{};return {...c.rotina,...(pref.personalizar||pref.usarModelo?pref.rotina||{}:{}),fuso:pref.fuso||c.rotina?.fuso||'America/Sao_Paulo'};}
export function resumoLimiteDiario(c,key,itens,{agora=Date.now(),fuso,idadeMs}={}){
 const rotina=rotinaDiaria(c,key),zona=fuso||rotina.fuso,dia=instanteLocal(agora,zona).slice(0,10),fonte=fonteCampanha(c),lista=itens.filter(i=>i.importacao?.fonte===fonte);
 const op=c.limitesDiarios?.[key],configurado=Math.max(1,Math.min(1440,Number(rotina.quantidade)||12));
 // Conta nova não pode postar no ritmo cheio da rotina: a rampa de aquecimento manda no limite efetivo.
 const rampa=Number.isFinite(idadeMs)?limiteDeAquecimento(Math.max(0,idadeMs)/DIA):null,limite=rampa==null?configurado:Math.min(configurado,rampa);
 const publicadas=lista.filter(i=>i.status==='publicado'&&i.quando?.slice(0,10)===dia).length;
 const base=op?.dia===dia&&op.estado==='concluido'?op.marco:0;
 const restantes=lista.filter(i=>i.status==='agendado'&&i.zernio?.postId).length;
 const pendente=op?.estado==='ajustando';
 return {destino:key,dia,limite,limiteConfigurado:configurado,...(rampa==null?{}:{aquecimento:rampa}),publicadas,noCiclo:Math.max(0,publicadas-base),restantes,marco:publicadas,atingido:publicadas-base>=limite&&restantes>0,pendente,decisao:op?{dia:op.dia,marco:op.marco}:null,modo:op?.modo,retomaEm:op?.para||'',erro:op?.erro||'',fuso:zona};
}
// A decisão é guardada antes de mudar horários. Cada item guarda seu horário original
// e o alvo: repetir uma requisição nunca soma o deslocamento uma segunda vez.
export async function ajustarLimiteDiario(e,c,key,b,{salvar=async()=>{},checkpoint=async()=>{},agora=()=>Date.now(),maxItens=12,prazoMs=22000,idadeMs}={}){
 if(!['agora','24h'].includes(b.modo))throw fail('Escolha continuar agora ou em 24 horas.',400);
 if(c.reagendamentos?.[key]?.estado==='ajustando')throw fail('Conclua primeiro o ajuste do próximo horário desta conta.');
 const cfg=await e.config(),itens=await e.itens.listar(),resumo=resumoLimiteDiario(c,key,itens,{agora:agora(),fuso:cfg.fuso,idadeMs});
 let op=c.limitesDiarios?.[key];
 if(op?.estado==='concluido'&&op.dia===b.dia&&op.marco===b.marco){if(op.modo!==b.modo)throw fail('Este ciclo já foi ajustado. Atualize o painel.');return {pendentes:0,alterados:0,resumo};}
 if(op?.estado==='ajustando'){
  if(op.dia!==b.dia||op.marco!==b.marco||op.modo!==b.modo)throw fail('Conclua o ajuste em andamento antes de escolher outro horário.');
 }else{
  if(!resumo.atingido||b.dia!==resumo.dia||b.marco!==resumo.marco)throw fail('O limite diário desta conta ainda não foi confirmado ou o ciclo mudou. Atualize o painel.');
  const fonte=fonteCampanha(c),lista=itens.filter(i=>i.importacao?.fonte===fonte),local=instanteLocal(agora(),cfg.fuso);
  if(lista.some(i=>i.status==='publicando'||i.status==='agendado'&&i.quando<=local))throw fail('Há uma publicação em andamento ou aguardando confirmação. Aguarde a atualização antes de continuar.');
  const de=lista.filter(i=>i.status==='agendado'&&i.zernio?.postId).map(i=>i.quando).sort()[0];
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(de||''))throw fail('Nenhum próximo horário disponível.');
  const para=instanteLocal(agora()+(b.modo==='24h'?24*3600000:6*60000),cfg.fuso);
  op={id:randomUUID(),estado:'ajustando',modo:b.modo,dia:b.dia,marco:b.marco,de,para,delta:localMs(para)-localMs(de),criadoEm:new Date(agora()).toISOString()};
  op.agendaOriginal=[...(c.agenda?.[key]||[])];
  c.limitesDiarios={...c.limitesDiarios,[key]:op};await salvar();
 }
 const fonte=fonteCampanha(c),todos=await e.itens.listar();
 const candidatos=todos.filter(i=>i.importacao?.fonte===fonte&&i.zernio?.postId&&['agendado','erro'].includes(i.status)&&
  (i.importacao.limiteDiario?.id===op.id?!i.importacao.limiteDiario.concluido:i.status==='agendado'&&i.quando>=op.de));
 candidatos.sort((a,b)=>(a.importacao.limiteDiario?.id===op.id?a.importacao.limiteDiario.antes:a.quando).localeCompare(b.importacao.limiteDiario?.id===op.id?b.importacao.limiteDiario.antes:b.quando));
 // Uma retomada depois de fechar a janela mantém os IDs e os intervalos, mas
 // recoloca os horários ainda não aceitos à frente do relógio e dos já ajustados.
 if(candidatos.length){
  const origem=i=>i.importacao.limiteDiario?.id===op.id?i.importacao.limiteDiario.antes:i.quando;
  const primeiro=localMs(mover(origem(candidatos[0]),op.delta+(op.extra||0)));
  const minimo=localMs(instanteLocal(agora()+6*60000,cfg.fuso));
  if(primeiro<minimo){const aceitos=todos.filter(i=>i.importacao?.fonte===fonte&&i.importacao.limiteDiario?.id===op.id&&i.importacao.limiteDiario.concluido).map(i=>localMs(i.importacao.limiteDiario.quando));const ultimo=Math.max(0,...aceitos),intervalo=Math.max(1,Number(rotinaDiaria(c,key).intervalo)||60)*60000;
   op.extra=(op.extra||0)+Math.max(minimo,ultimo+intervalo)-primeiro;await salvar();}
 }
 const gravarContexto=async()=>{try{await checkpoint();}catch(x){x.checkpointDiario=true;throw x;}};
 let alterados=0,erro='',inicio=agora();
 for(const candidato of candidatos){
  if(alterados>=maxItens||agora()-inicio>=prazoMs)break;
  try{
   const item=await e.itens.ler(candidato.id);
   if(!item||item.importacao?.fonte!==fonte||!item.zernio?.postId||!['agendado','erro'].includes(item.status))continue;
   let marca=item.importacao.limiteDiario;
   const antes=marca?.id===op.id?marca.antes:item.quando,alvo=mover(antes,op.delta+(op.extra||0));
   if(marca?.id!==op.id||!marca.concluido&&marca.quando!==alvo){marca={id:op.id,antes,quando:alvo,concluido:false};item.importacao.limiteDiario=marca;await e.itens.salvar(item);await gravarContexto();}
   if(marca.concluido)continue;
   // Este modo proíbe criar outro post caso o provedor não encontre o ID antigo.
   await e.agendar(item.id,{quando:marca.quando,agora:false,somenteAtualizar:true});
   const atualizado=await e.itens.ler(item.id);atualizado.importacao.limiteDiario={...marca,concluido:true};await e.itens.salvar(atualizado);await gravarContexto();
   alterados++;
  }catch(x){if(x.checkpointDiario)throw x;erro=String(x.message||x).slice(0,500);break;}
 }
 // Reconcilia também um checkpoint aceito antes de uma queda na resposta HTTP.
 const finais=await e.itens.listar();
 // Sempre parte da agenda original da operação para horários que podem se cruzar.
 if(!op.agendaOriginal)op.agendaOriginal=[...(c.agenda?.[key]||[])];
 const porHorario=new Map(finais.filter(i=>i.importacao?.fonte===fonte&&i.importacao.limiteDiario?.id===op.id&&i.importacao.limiteDiario.concluido).map(i=>[i.importacao.limiteDiario.antes,i.importacao.limiteDiario.quando]));
 c.agenda={...c.agenda,[key]:op.agendaOriginal.map(t=>porHorario.get(t)||t).sort()};
 const pendentes=finais.filter(i=>i.importacao?.fonte===fonte&&i.zernio?.postId&&['agendado','erro'].includes(i.status)&&(i.importacao.limiteDiario?.id===op.id?!i.importacao.limiteDiario.concluido:i.status==='agendado'&&i.quando>=op.de)).length;
 op.erro=erro;op.estado=pendentes?'ajustando':'concluido';if(!pendentes)delete op.agendaOriginal;
 c.atualizadoEm=new Date(agora()).toISOString();await salvar();
 return {pendentes,alterados,erro,resumo:resumoLimiteDiario(c,key,finais,{agora:agora(),fuso:cfg.fuso,idadeMs})};
}

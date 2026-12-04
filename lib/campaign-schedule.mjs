import {randomUUID} from 'node:crypto';
import {fonteCampanha} from '../public/js/campaign-control.mjs';

const fail=(message,status=409)=>Object.assign(Error(message),{status});
const local=(time,zone)=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(time)).replace(' ','T');
const minutes=value=>Date.parse(value+':00Z');
const shift=(value,delta)=>new Date(minutes(value)+delta).toISOString().slice(0,16);
const valid=value=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value||'')&&Number.isFinite(minutes(value))&&shift(value,0)===value;

// Reagenda os mesmos posts no provedor em pequenos lotes. O marcador em cada item
// permite retomar sem aplicar o deslocamento duas vezes após falha ou recarga.
export async function reagendarProximos(estudio,c,destino,body,{salvar=async()=>{},checkpoint=async()=>{},agora=()=>Date.now(),maxItens=5,prazoMs=20000}={}){
 if(!valid(body?.alvo))throw fail('Escolha uma data e hora válidas.',400);
 if(c.limitesDiarios?.[destino]?.estado==='ajustando')throw fail('Conclua primeiro o ajuste do limite diário desta conta.');
 const cfg=await estudio.config(),zone=cfg.fuso||'America/Sao_Paulo',fonte=fonteCampanha(c),agoraLocal=local(agora(),zone);
 let itens=await estudio.itens.listar(),lista=itens.filter(item=>item.importacao?.fonte===fonte),op=c.reagendamentos?.[destino];
 if(op?.estado==='ajustando'){
  if(op.alvo!==body.alvo)throw fail('Conclua o ajuste de horário em andamento antes de escolher outro.');
 }else{
  if(minutes(body.alvo)<=minutes(local(agora()+6*60000,zone)))throw fail('Escolha um próximo horário com mais de 6 minutos de antecedência.');
  if(lista.some(item=>item.status==='publicando'||item.status==='agendado'&&item.quando<=agoraLocal))throw fail('Há uma publicação em andamento ou aguardando confirmação. Atualize o painel antes de reagendar.');
  const pendentes=lista.filter(item=>item.status==='agendado'&&item.zernio?.postId).sort((a,b)=>a.quando.localeCompare(b.quando));
  if(!pendentes.length)throw fail('Nenhum post futuro da campanha está disponível nesta conta.');
  const de=pendentes[0].quando;
  if(body.de!==de)throw fail('O próximo post mudou. Atualize o painel e escolha novamente.');
  op={id:randomUUID(),estado:'ajustando',de,alvo:body.alvo,delta:minutes(body.alvo)-minutes(de),agendaOriginal:[...(c.agenda?.[destino]||[])],criadoEm:new Date(agora()).toISOString()};
  c.reagendamentos={...c.reagendamentos,[destino]:op};await salvar();
 }
 const candidatos=()=>itens.filter(item=>item.importacao?.fonte===fonte&&item.zernio?.postId&&['agendado','erro'].includes(item.status)&&(item.importacao.reagendamento?.id===op.id?!item.importacao.reagendamento.concluido:item.status==='agendado'&&item.quando>=op.de)).sort((a,b)=>(a.importacao.reagendamento?.id===op.id?a.importacao.reagendamento.antes:a.quando).localeCompare(b.importacao.reagendamento?.id===op.id?b.importacao.reagendamento.antes:b.quando));
 let pendentes=candidatos(),alterados=0,erro='',inicio=agora();const ignorados=[];
 if(pendentes.length){const primeira=pendentes[0],antes=primeira.importacao.reagendamento?.id===op.id?primeira.importacao.reagendamento.antes:primeira.quando,previsto=minutes(shift(antes,op.delta+(op.extra||0))),minimo=minutes(local(agora()+6*60000,zone));if(previsto<minimo){const aceitos=itens.filter(item=>item.importacao?.fonte===fonte&&item.importacao.reagendamento?.id===op.id&&item.importacao.reagendamento.concluido).map(item=>minutes(item.importacao.reagendamento.quando)),intervalo=Math.max(1,Number(c.preferencias?.[destino]?.rotina?.intervalo||c.rotina?.intervalo)||60)*60000;op.extra=(op.extra||0)+Math.max(minimo,Math.max(0,...aceitos)+intervalo)-previsto;await salvar();}}
 for(const candidato of pendentes){
  if(alterados>=maxItens||agora()-inicio>=prazoMs)break;
  try{
   const item=await estudio.itens.ler(candidato.id);if(!item||item.importacao?.fonte!==fonte||!item.zernio?.postId||!['agendado','erro'].includes(item.status)){ignorados.push(!item?'não encontrado':!item.zernio?.postId?'sem post no agendador':item.importacao?.fonte!==fonte?'de outra campanha':'estado '+item.status);continue;}
   let marca=item.importacao.reagendamento,antes=marca?.id===op.id?marca.antes:item.quando,alvo=shift(antes,op.delta+(op.extra||0));
   if(minutes(alvo)<=minutes(local(agora()+5*60000,zone)))throw fail('Um dos próximos horários ficou perto demais. Escolha um horário mais tarde.');
   if(marca?.id!==op.id||marca.quando!==alvo){marca={id:op.id,antes,quando:alvo,concluido:false};item.importacao.reagendamento=marca;await estudio.itens.salvar(item);try{await checkpoint();}catch(x){x.checkpointHorario=true;throw x;}}
   if(marca.concluido){ignorados.push('já ajustado');continue;}
   await estudio.agendar(item.id,{quando:alvo,agora:false,somenteAtualizar:true});
   const atualizado=await estudio.itens.ler(item.id);atualizado.importacao.reagendamento={...marca,concluido:true};await estudio.itens.salvar(atualizado);try{await checkpoint();}catch(x){x.checkpointHorario=true;throw x;}alterados++;
  }catch(error){if(error.checkpointHorario)throw error;erro=String(error.message||error).slice(0,500);break;}
 }
 itens=await estudio.itens.listar();pendentes=candidatos();
 const porHorario=new Map(itens.filter(item=>item.importacao?.fonte===fonte&&item.importacao.reagendamento?.id===op.id&&item.importacao.reagendamento.concluido).map(item=>[item.importacao.reagendamento.antes,item.importacao.reagendamento.quando]));
 c.agenda={...c.agenda,[destino]:op.agendaOriginal.map(time=>porHorario.get(time)||time).sort()};
 op.estado=pendentes.length?'ajustando':'concluido';op.erro=erro;if(!pendentes.length)delete op.agendaOriginal;
 c.atualizadoEm=new Date(agora()).toISOString();await salvar();
 // Sem avanço e sem erro: o cliente para e mostra o motivo em vez de repetir para sempre.
 const motivo=!alterados&&!erro&&pendentes.length?'Nenhum post pôde ser movido ('+(ignorados.length?[...new Set(ignorados)].join(', '):'tempo esgotado antes do primeiro')+'). Toque em Cancelar e tente de novo.':'';
 return {pendentes:pendentes.length,alterados,erro,motivo,campanha:c};
}

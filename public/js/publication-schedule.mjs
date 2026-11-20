import {quandoValido,somaMinutos,fusoValido,agoraNoFuso,quandoLegivel} from "./agenda.mjs";
import {normalizarFila,filaPersonalizada,horariosFila,avisosFila} from "./fila-plano.mjs";
const erro=m=>Object.assign(Error(m),{status:400});
function dataValida(q){return quandoValido(q) && new Date(q+":00Z").toISOString().slice(0,16)===q;}
export function intervaloMinutos(espacamento){
  const {valor,unidade}=espacamento || {};
  if(!["minutos","horas"].includes(unidade))throw erro("Escolha a unidade do intervalo: minutos ou horas.");
  if(!Number.isInteger(Number(valor)) || Number(valor)<1 || Number(valor)>720 || String(valor).trim()==="")throw erro("O intervalo deve ser um número inteiro entre 1 e 720.");
  return Number(valor)*(unidade==="horas"?60:1);
}
export function planoPublicacao(np){
  if(!["agora","agendar"].includes(np.modo))throw erro("Escolha Agendar ou Publicar agora.");
  const fuso=np.fuso || "America/Sao_Paulo";if(!fusoValido(fuso))throw erro("Confira o fuso horário da conta em Ajustes.");
  const imediato=np.modo==="agora",passo=imediato?0:intervaloMinutos(np.espacamento);
  if(!imediato && !dataValida(np.comecarEm))throw erro("Escolha uma data e hora válidas para a primeira publicação.");
  // Fila personalizada (cadência em lotes, tempo aleatório ou aquecimento): os horários vêm do planejador; sem isso, a grade fixa de sempre.
  const fila=normalizarFila(np.fila),personalizado=!imediato && filaPersonalizada(fila);
  let horarios;
  if(personalizado){const todos=horariosFila({n:np.itens.length,inicio:np.comecarEm,passoMin:passo,fila});horarios=np.itens.flatMap((it,indice)=>it.enviado?[]:[{indice,nome:it.nome,quando:todos[indice]}]);}
  else horarios=np.itens.flatMap((it,indice)=>it.enviado?[]:[{indice,nome:it.nome,quando:imediato?null:somaMinutos(np.comecarEm,indice*passo)}]);
  const plano={modo:np.modo,fuso,inicio:imediato?null:np.comecarEm,intervalo:imediato?null:{valor:Number(np.espacamento.valor),unidade:np.espacamento.unidade},passo,horarios,...(personalizado?{personalizado:true,fila,avisos:avisosFila(horarios.map(h=>h.quando))}:{})};
  return {...plano,assinatura:JSON.stringify({...plano,redes:np.redes,metadados:np.itens.map(it=>it.metadados || null)})};
}
export function resolverAgendamento(b,fuso,agora=new Date()){
  if(b.agora!==undefined && typeof b.agora!=="boolean")throw erro("O modo de publicação precisa ser explícito. Reabra a publicação e revise os horários.");
  if(b.agora===true){if(b.agendamento || b.quandoLocal)throw erro("Um agendamento não pode ser enviado como publicação imediata.");return{agora:true,quando:null};}
  if(!fusoValido(fuso))throw erro("Fuso horário inválido.");
  let quando=b.quandoLocal;
  if(quando!==undefined && !dataValida(quando))throw erro("Horário local de agendamento inválido.");
  if(!quando){if(typeof b.quando!=="string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/.test(b.quando) || !Number.isFinite(Date.parse(b.quando)))throw erro("Informe um horário de agendamento válido; não será publicado agora.");quando=agoraNoFuso(fuso,new Date(b.quando));}
  if(b.agendamento){
    const a=b.agendamento;
    if(a.personalizado===true){
      // Fila personalizada: cada horário já foi mostrado e confirmado na revisão; aqui só conferimos que o plano é coerente e que o horário é válido.
      if(!dataValida(a.inicio)||!Number.isInteger(a.indice)||a.indice<0||a.indice>10000||a.fuso!==fuso||quando<a.inicio)throw erro("O plano de agendamento mudou. Revise o lote antes de enviar.");
    }else{
      const passo=intervaloMinutos(a.intervalo);
      if(!dataValida(a.inicio)||!Number.isInteger(a.indice)||a.indice<0||a.indice>10000||a.fuso!==fuso)throw erro("O plano de agendamento mudou. Revise o lote antes de enviar.");
      if(somaMinutos(a.inicio,a.indice*passo)!==quando)throw erro("O horário do arquivo não respeita o intervalo confirmado. O envio foi bloqueado.");
    }
  }
  if(quando<=somaMinutos(agoraNoFuso(fuso,agora),5))throw erro("O horário passou ou está a menos de 5 minutos. Revise a agenda; não será publicado agora.");
  return{agora:false,quando};
}
export function vResumoAgenda(np,esc){
  try{const p=planoPublicacao(np);const alertas=(p.avisos||[]).map(a=>`<p class="np-agenda-alerta" role="alert">${esc(a)}</p>`).join("");return `<div class="np-agenda-resumo"><b>${p.modo==="agora"?"Publicação imediata de todos os arquivos":p.personalizado?`Fila personalizada${p.fila.cadencia.modo==="lote"?` · ${p.fila.cadencia.quantidade} a cada ${p.fila.cadencia.cadaHoras} h`:""}${p.fila.aleatorio.ativo?" · tempo aleatório":""}${p.fila.aquecimento.ativo?` · aquecimento de ${p.fila.aquecimento.videos}`:""}`:`Intervalo entre posts: ${p.intervalo.valor} ${p.intervalo.valor===1?p.intervalo.unidade.slice(0,-1):p.intervalo.unidade} (${p.passo} min)`}</b>${alertas}<p>${p.modo==="agora"?"Os arquivos sairão em sequência, sem intervalo de espera. Para espaçar os posts, escolha Agendar.":`Fuso da conta: ${esc(p.fuso)}. O upload pode ser rápido; cada post tem seu horário abaixo.`}</p><ol>${p.horarios.map(h=>`<li><span>${esc(h.nome)}</span><time>${h.quando?esc(quandoLegivel(h.quando)):"Assim que enviado"}</time></li>`).join("")||"<li>Adicione seus arquivos.</li>"}</ol></div>`;}catch(e){return `<p class="ajuda">${esc(e.message)}</p>`;}
}

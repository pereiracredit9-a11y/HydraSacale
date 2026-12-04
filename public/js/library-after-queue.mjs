import {horariosRotina} from './library-model.mjs?v=ultimo1';

// Horários do Estúdio são datas locais sem sufixo UTC, no fuso de cada conta.
export function aposAgendamentos(lista, itens, rotina, agora = new Date()) {
  if (!lista.length) return lista;
  const ultimos = itens.filter(i => ['agendado','agendando','publicando','parcial'].includes(i.status) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(i.quando || '')).map(i => i.quando.slice(0,16)).sort();
  const atual = new Intl.DateTimeFormat('sv-SE', {timeZone:rotina.fuso || 'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(agora).replace(' ','T');
  const corte = new Date(Math.max(Date.parse(atual+'Z')+6*60000, ultimos.length ? Date.parse(ultimos.at(-1)+'Z')+Number(rotina.intervalo)*60000 : 0)).toISOString().slice(0,16);
  // Inclui o dia anterior para janelas que atravessam a meia-noite.
  const inicio = new Date(Date.parse(corte.slice(0,10)+'T12:00:00Z')-86400000).toISOString().slice(0,10);
  const grade = horariosRotina(Math.min(20000,lista.length+Number(rotina.quantidade)*3), {...rotina,data:inicio,proximo:false}, agora).filter(t=>t>=corte);
  if (grade.length < lista.length) throw Error('Não há horários suficientes após os agendamentos existentes. Divida a campanha.');
  return lista.map((p,i)=>({...p,quando:grade[i]}));
}

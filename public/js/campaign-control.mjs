// Parar / retomar / reprocessar uma campanha da Biblioteca em todas as contas.
// A campanha marca cada post com a fonte "campanha_<id>" (rodadas novas: "campanha_<id>_r<n>").
export const fonteCampanha = c => 'campanha_' + c.id + (Number(c.rodada) > 1 ? '_r' + Number(c.rodada) : '');

// Cancela os posts ainda não publicados em cada conta (todas juntas) e marca a campanha como parada.
export async function pararCampanha(c, api, { progresso = () => {}, maxRodadas = 20 } = {}) {
  const fonte = fonteCampanha(c), destinos = [...new Set(c.destinos || Object.keys(c.agenda || {}))];
  const total = { cancelados: 0, publicados: 0, publicando: 0, erros: [] };
  let prontas = 0;
  await Promise.all(destinos.map(async key => {
    const [integracao, conta] = key.split('/');
    const cabecalhos = { 'x-estudio-integracao': integracao, 'x-estudio-conta': conta };
    let ultimo = null;
    for (let i = 0; i < maxRodadas; i++) {
      try { ultimo = await api('importacao-perfil/cancelar-fonte', { metodo: 'POST', corpo: { fonte }, cabecalhos }); }
      catch (e) { total.erros.push(key + ': ' + (e.message || e)); ultimo = null; break; }
      total.cancelados += ultimo.cancelados || 0;
      total.erros.push(...(ultimo.erros || []).map(x => key + ': ' + x.erro));
      if (!ultimo.pendentes) break;
    }
    // publicados e publicando são contados na última passada (as anteriores contam o mesmo de novo)
    total.publicados += ultimo?.publicados || 0; total.publicando += ultimo?.publicando || 0;
    progresso(++prontas, destinos.length);
  }));
  // Mesmo com erro em alguma conta a campanha sai do relógio: o resto já foi cancelado e o aviso mostra o que conferir.
  const r = await api('biblioteca/campanhas/' + encodeURIComponent(c.id) + '/parar', { metodo: 'POST', corpo: { cancelados: total.cancelados, publicados: total.publicados } });
  return { ...total, campanha: r?.campanha };
}

export const textoRemoverConta=(usuario,nome)=>'Remover @'+usuario+' da campanha '+nome+'? Os próximos horários dessa conta são cancelados; o que já foi postado fica.';
// Cancela o que a campanha ainda não publicou nesta conta e só então a tira da campanha.
export async function removerContaCampanha(c,destino,api,{maxRodadas=20}={}){
  const [integracao,conta]=destino.split('/'),cabecalhos={'x-estudio-integracao':integracao,'x-estudio-conta':conta},fonte=fonteCampanha(c);let cancelados=0,r;
  for(let i=0;i<maxRodadas;i++){
    r=await api('importacao-perfil/cancelar-fonte',{metodo:'POST',corpo:{fonte},cabecalhos});cancelados+=r.cancelados||0;
    // o que já foi enviado ao Instagram não dá para cancelar; qualquer outro erro mantém a conta na campanha
    const ruim=(r.erros||[]).find(x=>!/já foi (enviada|publicad)/i.test(x.erro));if(ruim)throw Error('A conta não foi removida: '+ruim.erro);
    if(!r.pendentes)break;
  }
  if(r.pendentes)throw Error('A conta não foi removida: ainda faltam agendamentos para cancelar. Tente de novo.');
  const salvo=await api('biblioteca/campanhas/'+encodeURIComponent(c.id)+'/remover-conta',{metodo:'POST',corpo:{destino}});
  return {cancelados,campanha:salvo?.campanha};
}

export async function reabrirCampanha(c, api, { doInicio = false } = {}) {
  return (await api('biblioteca/campanhas/' + encodeURIComponent(c.id) + '/reabrir', { metodo: 'POST', corpo: { doInicio } })).campanha;
}

// Os erros chegam como "integração/conta: motivo". Na tela entra o @ da conta; motivos iguais ficam juntos.
export function errosPorConta(erros, nome) {
  const grupos = new Map();
  for (const texto of erros) {
    const m = /^[^\/:\s]+\/([^:\s]+): ([\s\S]*)$/.exec(texto), motivo = (m ? m[2] : texto).trim().replace(/[.\s]+$/, '');
    const quem = m ? nome?.(texto.slice(0, texto.indexOf(': '))) || 'conta final ' + m[1].slice(-4) : '';
    grupos.set(motivo, (grupos.get(motivo) || new Set()).add(quem));
  }
  return [...grupos].map(([motivo, quem]) => [...quem].filter(Boolean).join(', ') + (quem.has('') ? motivo : ' (' + motivo + ')')).join('; ');
}

export function resumoParada(r, nome) {
  const partes = [r.cancelados + ' post(s) cancelados'];
  if (r.publicados) partes.push(r.publicados + ' já tinham saído e continuam no ar');
  if (r.publicando) partes.push(r.publicando + ' estavam saindo agora (confira em Posts)');
  if (r.erros.length) partes.push(r.erros.length + ' com erro: ' + errosPorConta(r.erros, nome));
  return partes.join(' · ') + '.';
}

// Forçar postagem nos perfis que falharam. ligar (true/false) grava a chave em cada conta e na campanha:
// com ela ligada, a conta tenta publicar de novo sozinha o que falhou antes do envio final (+10 min, até 3 vezes).
// agora=true publica de novo, já, os posts da campanha que estão com erro em cada conta.
const SEM_REPOR = {
  coberto: 'o último horário já tem post; horários antigos não saem em rajada', semConferencia: 'não deu para conferir o perfil', aguardar: 'esperando o post que está saindo',
  parado: 'a última reposição também falhou', semFila: 'não há mais posts na fila', limite: 'já foram 8 reposições hoje',
};
// Agenda da conta nas últimas 24 h, como o servidor recebe.
const horariosPassados = (lista) => [...(lista || [])].filter((t) => { const d = Date.now() - Date.parse(t); return d >= 0 && d <= 86400000; }).sort().slice(-30);

// Painel aberto: conta com horário sem post pede a reposição sozinha (o servidor confere o perfil e publica no máximo um).
export async function reporAutomatico(campanhas, linhasDe, api, { guarda, agora = Date.now() } = {}) {
  const feitos = [];
  for (const c of campanhas || []) {
    if (!c.compensarPerdidos || !['agendada', 'parcial'].includes(c.status)) continue;
    for (const l of linhasDe(c)) {
      if (!(l.reais != null && l.reais < l.horasPassadas)) continue;
      const marca = 'repor-auto:' + c.id + ':' + l.key;
      if (agora - Number(guarda.getItem(marca) || 0) < 30 * 60000) continue;
      guarda.setItem(marca, String(agora));
      const r = await forcarCampanha({ ...c, destinos: [l.key] }, api, { agora: true, auto: true });
      if (r.repostos) feitos.push({ campanha: c.id, key: l.key, resultado: r });
    }
  }
  return feitos;
}

export async function forcarCampanha(c, api, { ligar, compensar, agora = false, auto = false, maxRodadas = 10 } = {}) {
  const fonte = fonteCampanha(c), destinos = [...new Set(c.destinos || Object.keys(c.agenda || {}))];
  const total = { forcados: 0, erros: [], comErro: 0, atrasados: 0, publicando: 0, perdidos: 0, jaSaiu: 0, repostos: 0, semRepor: [], segurados: 0 };
  await Promise.all(destinos.map(async key => {
    const [integracao, conta] = key.split('/'), cabecalhos = { 'x-estudio-integracao': integracao, 'x-estudio-conta': conta };
    for (let i = 0; i < maxRodadas; i++) {
      let r;
      try { r = await api('importacao-perfil/forcar-fonte', { metodo: 'POST', corpo: { fonte, agora, ...(agora ? { horarios: horariosPassados(c.agenda?.[key]), repor: !!c.compensarPerdidos, ...(auto ? { auto } : {}) } : {}), ...(typeof ligar === 'boolean' && i === 0 ? { ligar } : {}), ...(typeof compensar === 'boolean' && i === 0 ? { compensar } : {}) }, cabecalhos }); }
      catch (e) { total.erros.push(key + ': ' + (e.message || e)); break; }
      total.forcados += r.forcados || 0; total.jaSaiu += r.jaSaiu || 0; total.repostos += r.repostos || 0; total.segurados += r.segurados || 0;
      if (r.semRepor) total.semRepor.push(key + ': ' + (SEM_REPOR[r.semRepor] || r.semRepor));
      if (i === 0) { total.comErro += r.comErro || 0; total.atrasados += r.atrasados || 0; total.publicando += r.publicando || 0; total.perdidos += r.perdidos || 0; }
      total.erros.push(...(r.erros || []).map(x => key + ': ' + x.erro));
      if (!agora || !r.pendentes) break;
    }
  }));
  const chaves = { ...(typeof ligar === 'boolean' ? { ligar } : {}), ...(typeof compensar === 'boolean' ? { compensar } : {}) };
  const campanha = Object.keys(chaves).length ? (await api('biblioteca/campanhas/' + encodeURIComponent(c.id) + '/forcar-falhas', { metodo: 'POST', corpo: chaves }))?.campanha : null;
  return { ...total, campanha };
}

export function resumoForcar(r, nome) {
  const partes = [];
  if (r.forcados) partes.push(r.forcados + ' post(s) enviados agora');
  if (r.segurados) partes.push(r.segurados + ' atrasado(s) antigo(s) guardados como prontos em Posts, para não sair tudo junto');
  if (r.perdidos) partes.push(r.perdidos + ' tinham sumido da fila do Instagram e foram recuperados');
  if (r.jaSaiu) partes.push(r.jaSaiu + ' já estavam no perfil (marcados como postados, sem repetir)');
  if (r.publicando) partes.push(r.publicando + ' ainda sendo processado(s) pelo Instagram: vídeo leva alguns minutos, não foi repetido para não duplicar');
  if (r.repostos) partes.push(r.repostos + ' horário(s) reposto(s) com outro post da fila (sai em poucos minutos)');
  if (r.semRepor?.length) partes.push('sem reposição: ' + errosPorConta(r.semRepor, nome));
  if (!partes.length) partes.push('Nenhum post parado ou com erro nas contas desta campanha. Se o painel ainda mostra atrasado, abra Posts da conta: o post pode ter sido cancelado ou apagado à mão');
  if (r.erros.length) partes.push(r.erros.length + ' não deu: ' + errosPorConta(r.erros, nome));
  return partes.join(' · ') + '.';
}

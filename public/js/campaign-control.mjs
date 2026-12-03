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

export async function reabrirCampanha(c, api, { doInicio = false } = {}) {
  return (await api('biblioteca/campanhas/' + encodeURIComponent(c.id) + '/reabrir', { metodo: 'POST', corpo: { doInicio } })).campanha;
}

export function resumoParada(r) {
  const partes = [r.cancelados + ' post(s) cancelados'];
  if (r.publicados) partes.push(r.publicados + ' já tinham saído e continuam no ar');
  if (r.publicando) partes.push(r.publicando + ' estavam saindo agora (confira em Posts)');
  if (r.erros.length) partes.push(r.erros.length + ' com erro: ' + r.erros.slice(0, 2).join(' · '));
  return partes.join(' · ') + '.';
}

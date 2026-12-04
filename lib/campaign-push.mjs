import { relogio } from './alertas.mjs';

// Resumo consolidado a partir dos resultados confirmados em cada conta.
// O horário agendado só escolhe o dia; nunca é contado como publicação.
export function resumoCampanhas(relatorios, agora = Date.now(), fuso = 'America/Sao_Paulo') {
  const { dia, minuto } = relogio(agora, fuso);
  const ontem = new Date(Date.parse(dia + 'T12:00:00Z') - 86400_000).toISOString().slice(0, 10);
  const diaResumo = minuto >= 22 * 60 ? dia : minuto >= 9 * 60 && minuto < 10 * 60 ? ontem : null;
  if (!diaResumo) return null;
  const atual = `${dia}T${String(Math.floor(minuto / 60)).padStart(2, '0')}:${String(minuto % 60).padStart(2, '0')}`;
  const contas = new Set(), posts = new Set();
  let proximo = '';
  for (const r of relatorios) for (const i of r.itens || []) {
    if (i.status === 'agendado' && !i.pausado && i.quando > atual && (!proximo || i.quando < proximo)) proximo = i.quando;
    if (i.status !== 'publicado' || !String(i.fonte || '').startsWith('campanha_') || i.quando?.slice(0, 10) !== diaResumo) continue;
    const chave = r.conta + '/' + i.id;
    if (posts.has(chave)) continue;
    posts.add(chave); contas.add(r.conta);
  }
  return { dia: diaResumo, publicacoes: posts.size, contas: contas.size, proximo };
}

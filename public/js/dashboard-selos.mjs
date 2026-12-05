// Selos informativos dos cartões de conta do Dashboard. Funções puras: usam só os dados já carregados
// (posts da conta e agenda das campanhas), então o relógio pode recalcular sem chamar a API.
export const TOLERANCIA_MIN = 10;            // mesmo prazo de "postando…" do bloco de campanhas
const GRACA_ATRASO_MIN = 180;                // campanha que acabou há pouco ainda mostra o atraso do último horário
const dois = n => String(n).padStart(2, '0');
const hora = d => dois(d.getHours()) + ':' + dois(d.getMinutes());
const mesmoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// "agora", "há 12 min", "há 3 h" (mesmo dia), "ontem 15:00" ou "02/12 15:00".
export function tempoRelativo(t, agora = Date.now()) {
  const min = Math.floor((agora - t) / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return 'há ' + min + ' min';
  const a = new Date(agora), p = new Date(t), ontem = new Date(a.getFullYear(), a.getMonth(), a.getDate() - 1);
  if (mesmoDia(a, p)) return 'há ' + Math.floor(min / 60) + ' h';
  if (mesmoDia(ontem, p)) return 'ontem ' + hora(p);
  return dois(p.getDate()) + '/' + dois(p.getMonth() + 1) + ' ' + hora(p);
}
// "45 min", "1 h 10 min", "3 h", "2 d".
export function duracao(min) {
  min = Math.max(0, Math.floor(min));
  if (min < 60) return min + ' min';
  if (min < 1440) { const h = Math.floor(min / 60), m = min % 60; return h + ' h' + (m ? ' ' + m + ' min' : ''); }
  return Math.floor(min / 1440) + ' d';
}
// Menor intervalo entre dois horários seguidos da agenda da conta, em minutos (1/h → 60).
export function intervaloEsperado(lista = []) {
  const ts = lista.map(t => Date.parse(t)).filter(Number.isFinite).sort((a, b) => a - b);
  let menor = Infinity;
  for (let i = 1; i < ts.length; i++) { const d = (ts[i] - ts[i - 1]) / 60000; if (d > 0 && d < menor) menor = d; }
  return Number.isFinite(menor) ? menor : null;
}
export function ultimoPost(d) {
  const ts = (d?.posts || []).map(p => Date.parse(p.publicadoEm)).filter(Number.isFinite);
  return ts.length ? Math.max(...ts) : null;
}
// Campanha ainda vale para a conta: tem horário que já passou e (horário futuro ou o último passou há pouco).
function emAndamento(ts, agora, graca) {
  return ts.some(t => t <= agora) && (ts.some(t => t > agora) || agora - ts.at(-1) <= graca * 60000);
}

// d: dados da conta no período; campanhas: [{lista:[horários desta conta], semPost:[horários atrasados sem post]}].
// Devolve até dois selos: o do último post e, se houver, um alerta (vermelho tem prioridade sobre âmbar).
export function selosConta(d, { agora = Date.now(), campanhas = [] } = {}) {
  if (!d || d.erro) return [];                                   // ainda consultando ou com erro: o selo existente já explica
  const selos = [], ultimo = ultimoPost(d);
  if (ultimo != null) selos.push({ tipo: 'neutro', texto: 'Último post ' + tempoRelativo(ultimo, agora), titulo: 'Publicação mais recente: ' + new Date(ultimo).toLocaleString('pt-BR') });
  const ativas = campanhas.map(c => {
    const ts = (c.lista || []).map(t => Date.parse(t)).filter(Number.isFinite).sort((a, b) => a - b);
    return { ...c, ts, intervalo: intervaloEsperado(c.lista) };
  }).filter(c => c.ts.length);

  const atrasos = ativas.filter(c => emAndamento(c.ts, agora, GRACA_ATRASO_MIN)).flatMap(c => c.semPost || []).filter(t => Number.isFinite(Date.parse(t))).sort();
  if (atrasos.length) {
    const h = t => t.slice(11, 16);
    selos.push({ tipo: 'atraso', texto: 'Não postou às ' + h(atrasos.at(-1)) + (atrasos.length > 1 ? ' (+' + (atrasos.length - 1) + ')' : ''), titulo: 'Horário da campanha passou sem post no Instagram: ' + atrasos.map(h).join(', ') });
    return selos;
  }
  let pior = null;
  for (const c of ativas) {
    if (!c.intervalo || !emAndamento(c.ts, agora, c.intervalo + TOLERANCIA_MIN)) continue;
    const primeiro = c.ts.find(t => t <= agora), desde = Math.max(ultimo ?? -Infinity, primeiro), parado = (agora - desde) / 60000;
    if (parado > c.intervalo + TOLERANCIA_MIN && (!pior || c.intervalo < pior.intervalo)) pior = { intervalo: c.intervalo, desde: ultimo ?? primeiro };
  }
  if (pior) selos.push({ tipo: 'atencao', texto: 'Sem post há ' + duracao((agora - pior.desde) / 60000), titulo: 'A campanha espera um post a cada ' + duracao(pior.intervalo) + (ultimo == null ? '. Nenhum post no período.' : '.') });
  return selos;
}

export function vSelos(selos, esc) {
  return selos.map(s => '<span class="dash-selo ' + s.tipo + '" title="' + esc(s.titulo || '') + '">' + esc(s.texto) + '</span>').join('');
}

// ---- "Ver onde e quando foi postado": resumo compacto por conta da campanha ----
// Horário da agenda ("2026-12-05T17:00", hora local) em linguagem do dia: "hoje 17:00", "amanhã 09:00", "ontem 23:00", "03/12 09:05".
export function quandoAgenda(t, agora = Date.now()) {
  const ms = Date.parse(t); if (!Number.isFinite(ms)) return String(t || '');
  const p = new Date(ms), a = new Date(agora), dia = n => new Date(a.getFullYear(), a.getMonth(), a.getDate() + n);
  if (mesmoDia(p, a)) return 'hoje ' + hora(p);
  if (mesmoDia(p, dia(1))) return 'amanhã ' + hora(p);
  if (mesmoDia(p, dia(-1))) return 'ontem ' + hora(p);
  return dois(p.getDate()) + '/' + dois(p.getMonth() + 1) + ' ' + hora(p);
}
// Chip de horário que faltou: só a hora quando é hoje; com o dia quando não é.
export function horaChip(t, agora = Date.now()) {
  const q = quandoAgenda(t, agora); return q.startsWith('hoje ') ? q.slice(5) : q;
}
const lista30 = (hs, agora) => hs.slice(0, 30).map(t => quandoAgenda(t, agora)).join(', ') + (hs.length > 30 ? ' e mais ' + (hs.length - 30) : '');
// l: linha de porContaCampanha (horasPassadas, reais, passadas, erro); r: linha de rodadaAtual da conta (situacao, semPost, ultimo).
export function resumoContaCampanha(l, r, agora = Date.now()) {
  const n = l.horasPassadas || 0, passadas = [...(l.passadas || [])].reverse();
  if (l.erro) return { estado: 'erro', tipo: 'atencao', texto: 'Leitura do Instagram pendente', titulo: 'Não deu para conferir as publicações desta conta agora.' };
  if (!n) return { estado: 'espera', tipo: 'neutro', texto: 'Nenhum horário passou ainda', titulo: '' };
  if (l.reais == null) return { estado: 'conferindo', tipo: 'neutro', texto: 'Conferindo no Instagram…', titulo: 'Horários que já passaram: ' + lista30(passadas, agora) };
  if (l.reais >= n) return { estado: 'ok', tipo: 'ok', texto: n === 1 ? '✓ 1 horário em dia' : '✓ Todos os ' + n + ' horários em dia', titulo: 'Horários que já passaram: ' + lista30(passadas, agora) };
  const faltaram = [...(r?.semPost || [])].sort(), qtd = faltaram.length || n - l.reais;
  // Todos os horários sem post foram limpos pelo usuário (só some o aviso; a contagem não muda).
  if (r?.situacao === 'atrasado' && !faltaram.length && r.limpos) return { estado: 'ok', tipo: 'ok', texto: '✓ Limpo', titulo: r.limpos + (r.limpos === 1 ? ' horário sem post limpo' : ' horários sem post limpos') + ' neste aparelho. Só volta a avisar se faltar um horário novo.' };
  if (r?.situacao === 'atrasado') return { estado: 'atraso', tipo: 'atraso', texto: qtd + (qtd === 1 ? ' horário sem post' : ' horários sem post'), titulo: 'Sem post no Instagram: ' + (faltaram.length ? lista30(faltaram, agora) : qtd + ' horário(s)'), faltaram };
  return { estado: 'andamento', tipo: 'neutro', texto: 'Postando ' + (r?.ultimo ? 'o horário das ' + r.ultimo.slice(11, 16) : 'agora') + '…', titulo: 'O Instagram leva alguns minutos para mostrar o post.' };
}
// Selo + (só no atraso) chips com os horários que faltaram, em ordem; os 6 mais recentes visíveis, o resto vira "+N".
export function vResumoContaCampanha(s, esc, agora = Date.now()) {
  const f = s.faltaram || [], antes = Math.max(0, f.length - 6);
  const chips = s.estado === 'atraso' && f.length ? '<span class="dash-camp-faltaram" aria-label="Horários sem post">' + (antes ? '<span class="dash-camp-hora mais" title="' + esc(lista30(f.slice(0, antes), agora)) + '">+' + antes + '</span>' : '') + f.slice(-6).map(t => '<span class="dash-camp-hora">' + esc(horaChip(t, agora)) + '</span>').join('') + '</span>' : '';
  return '<div class="dash-camp-status"><span class="dash-selo ' + s.tipo + '" title="' + esc(s.titulo || '') + '">' + esc(s.texto) + '</span>' + chips + '</div>';
}

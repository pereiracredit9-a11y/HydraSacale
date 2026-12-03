// Reciclar fluxo: o funcionamento (blocos, pausas, botões, ligações) vem do modelo; mídias, nome, foto, suporte, entrega e
// recebimento vêm do "meu fluxo". Devolve uma configuração nova e não altera nenhuma das duas.
const FAMILIA = { foto: 'foto', video: 'video', audio: 'audio', voz: 'audio', documento: 'documento' };
const ROTULO = { foto: 'foto', video: 'vídeo', audio: 'áudio', documento: 'arquivo' };
const copia = (v) => JSON.parse(JSON.stringify(v));
const temArquivo = (m) => !!(m && (m.fileId || m.url || m.origem));
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Blocos na ordem em que a pessoa os encontra; os soltos vão para o fim.
function emOrdem(g) {
  const vistos = new Set(), fila = [g.inicio], ordem = [];
  while (fila.length) { const id = fila.shift(), n = g.nos.find((x) => x.id === id); if (!n || vistos.has(id)) continue; vistos.add(id); ordem.push(n); for (const a of g.arestas) if (a.de === id) fila.push(a.para); }
  return [...ordem, ...g.nos.filter((n) => !vistos.has(n.id))];
}
// Todas as mídias de um fluxo (canvas ou por etapas), sem repetir o mesmo arquivo.
export function midiasDoFluxo(config) {
  const lista = { foto: [], video: [], audio: [], documento: [] }, vistas = new Set();
  const visitar = (v) => {
    if (Array.isArray(v)) return v.forEach(visitar);
    if (!v || typeof v !== 'object') return;
    if (FAMILIA[v.tipo] && temArquivo(v)) { const chave = v.fileId || v.url || v.origem; if (!vistas.has(chave)) { vistas.add(chave); lista[FAMILIA[v.tipo]].push(v); } }
    Object.values(v).forEach(visitar);
  };
  const g = config?.grafo;
  if (g?.nos) visitar(emOrdem(g)); else { const { entregavel, identidade, ...resto } = config || {}; visitar(resto); }
  return lista;
}

// Sugere um @ parecido (o original já tem dono): mesma base + um complemento, terminando em "bot" como o Telegram exige.
// O complemento sai sempre igual para o mesmo @, então a sugestão não muda a cada clique.
const COMPLEMENTOS = ['vip', 'oficial', 'real', 'on', 'top', 'hot'];
export function arrobaSemelhante(usuario) {
  let base = String(usuario || '').replace(/^@/, '').toLowerCase().replace(/[^a-z0-9_]/g, '').replace(/_?bot$/, '').replace(/^[^a-z]+|_+$/g, '');
  if (!base) return '';
  let h = 0; for (const ch of base) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const extra = COMPLEMENTOS[h % COMPLEMENTOS.length];
  base = base.slice(0, 32 - extra.length - 4).replace(/_+$/, '');
  return `${base}_${extra}bot`;
}

export function reciclarFluxo(modelo, meu, { nomeModelo = '', meuNome = '', manterAudio = true, meusPrecos = false, soMidias = false, repetir = {} } = {}) {
  if (modelo?.versao !== 3 || !modelo.grafo?.nos) throw new Error('O modelo precisa ser um fluxo em canvas (n8n).');
  const minhas = midiasDoFluxo(meu);
  if (!Object.values(minhas).some((l) => l.length)) throw new Error('O seu fluxo não tem nenhuma mídia para reaproveitar.');
  const c = copia(modelo), avisos = [], resumo = {}, usadas = {};
  const de = nomeModelo.trim(), para = meuNome.trim();
  const troca = !soMidias && de && para ? new RegExp(`(?<![\\p{L}\\p{N}_@/.+])${escapar(de)}(?![\\p{L}\\p{N}_])`, 'giu') : null;
  const renomear = (t) => (troca && typeof t === 'string' ? t.replace(troca, para) : t);
  const meusPix = meu?.grafo?.nos ? emOrdem(meu.grafo).filter((n) => n.tipo === 'pix') : [];
  const meusLinks = meu?.grafo?.nos ? emOrdem(meu.grafo).flatMap((n) => n.botoes || []).map((b) => b.url).filter(Boolean) : [];
  const gateway = meu?.pagamento?.integracaoId || meusPix.find((p) => p.integracaoId)?.integracaoId;
  let pix = 0, link = 0, semLink = 0, comLinkNoTexto = 0;
  const vazias = {};

  for (const n of emOrdem(c.grafo)) {
    for (const k of ['texto', 'nome', 'textoAntes', 'botao']) if (k in n) n[k] = renomear(n[k]);
    if ([n.texto, n.textoAntes].some((t) => /https?:\/\/|t\.me\//i.test(t || ''))) comLinkNoTexto++;
    if (n.tipo === 'midia') {
      const familia = FAMILIA[n.midia?.tipo] || 'foto', fonte = minhas[familia];
      resumo[familia] ||= { espacos: 0, minhas: fonte.length }; resumo[familia].espacos++;
      const i = usadas[familia] || 0, repete = repetir[familia] !== false; // repetir[tipo] === false: quando acabam, os espaços extras ficam vazios
      if (fonte.length && (repete || i < fonte.length)) { usadas[familia] = i + 1; n.midia = copia(fonte[i % fonte.length]); }
      else if (fonte.length) { n.midia = { tipo: n.midia.tipo, nome: '', url: '', fileId: '', origem: '' }; resumo[familia].semRepetir = (resumo[familia].semRepetir || 0) + 1; }
      else if (familia === 'audio' && manterAudio && (n.midia.url || n.midia.origem)) n.midia = { tipo: n.midia.tipo, nome: n.midia.nome || '', url: n.midia.url || n.midia.origem, fileId: '', origem: '' };
      else { n.midia = { tipo: n.midia.tipo, nome: '', url: '', fileId: '', origem: '' }; vazias[familia] = (vazias[familia] || 0) + 1; }
    }
    if (n.tipo === 'botoes') for (const b of n.botoes) { b.texto = renomear(b.texto); if (b.url && !soMidias) { b.url = meusLinks[link++] || ''; if (!b.url) semLink++; } }
    if (n.tipo === 'pix') {
      if (!soMidias) { delete n.integracaoId; if (gateway) n.integracaoId = gateway; }
      const meuPix = meusPrecos && !soMidias ? meusPix[Math.min(pix++, meusPix.length - 1)] : null;
      if (meuPix) { n.centavos = meuPix.centavos; n.dias = meuPix.dias; }
    }
  }
  c.mensagemExpirou = renomear(c.mensagemExpirou);
  if (!soMidias) for (const k of ['identidade', 'entregavel', 'pagamento', 'suporte']) { delete c[k]; if (meu?.[k]) c[k] = copia(meu[k]); }
  if (!soMidias && c.identidade && para) c.identidade.nome = para;

  for (const [f, q] of Object.entries(vazias)) avisos.push(`${q} espaço(s) de ${ROTULO[f]} ficaram vazios: o seu fluxo não tem ${ROTULO[f]}. Envie no editor.`);
  for (const [f, r] of Object.entries(resumo)) if (r.minhas && r.minhas < r.espacos) avisos.push(r.semRepetir ? `O modelo usa ${r.espacos} ${ROTULO[f]}(s) e você tem ${r.minhas}: ${r.semRepetir} espaço(s) ficaram vazios (repetir desligado). Envie no editor.` : `O modelo usa ${r.espacos} ${ROTULO[f]}(s) e você tem ${r.minhas}: as suas se repetem na ordem.`);
  if (resumo.audio && !resumo.audio.minhas && manterAudio && !vazias.audio) avisos.push('Sem áudio no seu fluxo: o áudio padrão do modelo foi mantido.');
  if (!soMidias && semLink) avisos.push(`${semLink} botão(ões) com link do modelo ficaram sem link. Coloque o seu antes de ativar.`);
  if (!soMidias && comLinkNoTexto) avisos.push(`${comLinkNoTexto} texto(s) têm link escrito: confira se é o seu.`);
  if (!soMidias && !c.entregavel) avisos.push('Configure o Entregável: o destino do modelo não foi copiado.');
  return { config: c, avisos, resumo };
}

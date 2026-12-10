// Spintax determinístico por conta.
//
// Cada conta precisa de uma legenda parecida, mas não igual: mesma frase-base,
// variações diferentes por conta e por variante. Com semente, a saída é sempre a
// mesma para a mesma entrada — nada de legenda mudando entre prévia e publicação.

export const LEGENDA_MAX = 2200;
export const HASHTAGS_MAX = 30;

const MAX_ITERACOES = 15;
// Só resolve grupos com pelo menos um "|": "{link}" é placeholder e fica intacto.
const SPINTAX_RE = /\{([^{}]*\|[^{}]*)\}/u;
// Hashtag "de verdade": "#" não colado em letra/número/underscore nem em outro "#".
const HASHTAG_RE = /(?<![\p{L}\p{N}_#])#[\p{L}\p{N}_]+/gu;

const EMOJIS = ['✨', '🔥', '🚀', '💫', '⚡', '🌿', '💎', '🎯'];

function mulberry32(semente) {
  let a = semente >>> 0;
  return function proximo() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function embaralhar(lista, rng) {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

function usarSemente(opcoes) {
  const bruta = opcoes?.seed;
  if (bruta === undefined || bruta === null || bruta === '') return null;
  const n = Number(bruta);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

// Remove apenas chaves sem par. "{link}" continua inteiro; "{a|b" perde a chave.
function removerChavesOrfas(texto) {
  if (!texto.includes('{') && !texto.includes('}')) return texto;
  const manter = new Uint8Array(texto.length);
  const pilha = [];
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (c === '{') pilha.push(i);
    else if (c === '}' && pilha.length) {
      const abre = pilha.pop();
      manter[abre] = 1;
      manter[i] = 1;
    }
  }
  let saida = '';
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if ((c === '{' || c === '}') && !manter[i]) continue;
    saida += c;
  }
  return saida;
}

export function resolverSpintax(texto, opcoes = {}) {
  const cfg = opcoes || {};
  const semente = usarSemente(cfg);
  const rng = semente === null ? Math.random : mulberry32(semente);
  let saida = String(texto ?? '');

  for (let volta = 0; volta < MAX_ITERACOES; volta++) {
    const achado = SPINTAX_RE.exec(saida);
    if (!achado) break;
    const alternativas = achado[1].split('|');
    const escolhida = alternativas[Math.floor(rng() * alternativas.length)] ?? '';
    saida = saida.slice(0, achado.index) + escolhida + saida.slice(achado.index + achado[0].length);
  }

  return removerChavesOrfas(saida);
}

export function sementeDaConta(accountId, variant = 0) {
  const conta = Number(accountId);
  const variante = Number(variant);
  const base = Number.isFinite(conta) ? conta : 0;
  const extra = Number.isFinite(variante) ? variante : 0;
  return Math.trunc(base * 131 + extra * 37);
}

export function normalizarLegenda(texto) {
  let s = String(texto ?? '').replace(/\r\n?/g, '\n');
  s = s.replace(/[ \t\f\v\u00a0]+/g, ' ');
  s = s.replace(/ *\n */g, '\n');
  s = s.replace(/\n{3,}/g, '\n\n');
  s = s.trim();

  if (s.length > LEGENDA_MAX) {
    let corte = s.slice(0, LEGENDA_MAX);
    const ultimoEspaco = Math.max(corte.lastIndexOf(' '), corte.lastIndexOf('\n'));
    // Só volta até o espaço se ele estiver perto do limite; token gigante corta reto.
    if (ultimoEspaco > 0 && ultimoEspaco > LEGENDA_MAX - 80) corte = corte.slice(0, ultimoEspaco);
    s = corte.trim();
  }

  return s;
}

export function corrigirHashtags(texto) {
  let s = String(texto ?? '');
  s = s.replace(/#{2,}/gu, '#');
  s = s.replace(/(#[\p{L}\p{N}_]+)(?=#)/gu, '$1 ');
  s = s.replace(/#[ \t]+(?=[\p{L}\p{N}_])/gu, '#');

  const achados = [...s.matchAll(HASHTAG_RE)];
  if (achados.length <= HASHTAGS_MAX) return s;

  const remover = achados.slice(HASHTAGS_MAX).map((m) => [m.index, m.index + m[0].length]);
  for (let i = remover.length - 1; i >= 0; i--) {
    let [inicio, fim] = remover[i];
    const espacos = /[ \t]+$/.exec(s.slice(0, inicio));
    if (espacos) inicio -= espacos[0].length;
    s = s.slice(0, inicio) + s.slice(fim);
  }

  return s.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+$/g, '');
}

export function diversificarLegenda(texto, opcoes = {}) {
  const cfg = opcoes || {};
  const semente = usarSemente(cfg) ?? sementeDaConta(cfg.accountId ?? 0, cfg.variant ?? 0);
  const rng = mulberry32(semente);

  let s = corrigirHashtags(resolverSpintax(String(texto ?? ''), { seed: semente }));

  const ocorrencias = [...s.matchAll(HASHTAG_RE)];
  if (ocorrencias.length >= 3) {
    const quantas = ocorrencias.length >= 4 ? (rng() < 0.5 ? 3 : 4) : ocorrencias.length;
    const valores = embaralhar(ocorrencias.slice(0, quantas).map((m) => m[0]), rng);
    for (let i = quantas - 1; i >= 0; i--) {
      const { index } = ocorrencias[i];
      s = s.slice(0, index) + valores[i] + s.slice(index + ocorrencias[i][0].length);
    }
  }

  if (cfg.emoji !== false && !EMOJIS.some((e) => s.trimEnd().endsWith(e))) {
    const emoji = EMOJIS[Math.floor(rng() * EMOJIS.length)];
    s = s ? `${s} ${emoji}` : emoji;
  }

  const final = normalizarLegenda(s);
  return {
    texto: final,
    hashtags: [...final.matchAll(HASHTAG_RE)].map((m) => m[0]),
    semente,
  };
}

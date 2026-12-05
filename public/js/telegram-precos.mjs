// Preço e moeda escritos no texto de um botão ("$6.90 / 30 DAYS", "6,90 € / VIP", "R$ 19,90", "£4.99").
// Usado para transformar os botões com valor de um fluxo capturado em cobranças do painel, na moeda certa.
export const MOEDAS_PRECO = ['BRL', 'USD', 'EUR', 'GBP'];

// "1.234,50" / "1,234.50" / "6,90" / "6.90" / "75" -> número. Separador seguido de 3 dígitos no fim é milhar.
export function numeroDoPreco(s) {
  const t = String(s || '').replace(/[\s ]/g, '');
  if (!/^\d[\d.,]*$/.test(t)) return NaN;
  const ultimo = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
  if (ultimo < 0) return Number(t);
  if (t.length - ultimo - 1 === 3) return Number(t.replace(/[.,]/g, ''));
  return Number(t.slice(0, ultimo).replace(/[.,]/g, '') + '.' + t.slice(ultimo + 1));
}

const NUM = String.raw`\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
const SIMBOLO_ANTES = String.raw`R\$|US\$|U\$|(?<![A-Za-z])\$|€|£|\b(?:BRL|USD|EUR|GBP)\b`;
const SIMBOLO_DEPOIS = String.raw`€|£|\$|\b(?:BRL|USD|EUR|GBP|reais)\b`;
const ANTES = new RegExp(String.raw`(${SIMBOLO_ANTES})\s*(${NUM})`, 'i');
const DEPOIS = new RegExp(String.raw`(?<![\d.,])(${NUM})\s*(${SIMBOLO_DEPOIS})`, 'i');
const moedaDe = (s) => { const x = String(s).toUpperCase(); return x === 'R$' || x === 'BRL' || x === 'REAIS' ? 'BRL' : x === '€' || x === 'EUR' ? 'EUR' : x === '£' || x === 'GBP' ? 'GBP' : 'USD'; };

// {centavos, moeda} do primeiro preço do texto, ou null quando não há preço.
export function precoDe(texto) {
  const s = String(texto || ''), a = ANTES.exec(s), d = DEPOIS.exec(s);
  const m = a && (!d || a.index <= d.index) ? { moeda: moedaDe(a[1]), valor: a[2] } : d ? { moeda: moedaDe(d[2]), valor: d[1] } : null;
  if (!m) return null;
  const n = numeroDoPreco(m.valor);
  return Number.isFinite(n) && n > 0 ? { centavos: Math.round(n * 100), moeda: m.moeda } : null;
}

// Tira o preço e os emojis do texto do botão para virar o nome do plano.
export function nomeSemPreco(texto) {
  return String(texto || '')
    .replace(new RegExp(String.raw`(?:${SIMBOLO_ANTES})\s*(?:${NUM})`, 'gi'), '')
    .replace(new RegExp(String.raw`(?:${NUM})\s*(?:${SIMBOLO_DEPOIS})`, 'gi'), '')
    .replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}]/gu, '')
    .replace(/^[\s\/|—–-]+|[\s\/|—–-]+$/g, '').replace(/\s{2,}/g, ' ').trim();
}

// Idioma provável de um texto (para as frases que o próprio bot envia na cobrança). '' quando não dá para saber.
const PALAVRAS = {
  en: ['the', 'your', 'you', 'choose', 'below', 'payment', 'plans', 'plan', 'days', 'month', 'access', 'here', 'finish', 'make', 'through', 'link', 'and', 'with', 'of', 'one'],
  es: ['el', 'los', 'las', 'del', 'elige', 'abajo', 'pago', 'planes', 'aquí', 'días', 'mes', 'acceso', 'hacer', 'finaliza', 'enlace', 'quien', 'uno', 'con', 'que', 'través', 'de'],
  pt: ['você', 'os', 'das', 'escolha', 'abaixo', 'pagamento', 'planos', 'aqui', 'dias', 'mês', 'acesso', 'finalize', 'pelo', 'não', 'com', 'que', 'um', 'de'],
  fr: ['le', 'les', 'des', 'choisissez', 'paiement', 'ci-dessous', 'accès', 'jours', 'votre', 'vous', 'avec'],
  it: ['il', 'gli', 'scegli', 'sotto', 'accesso', 'giorni', 'tuo', 'di'],
  de: ['der', 'die', 'das', 'wählen', 'zahlung', 'unten', 'zugang', 'tage', 'und', 'mit'],
};
export function idiomaDoTexto(texto) {
  const palavras = String(texto || '').toLowerCase().match(/[\p{L}-]+/gu) || [];
  let melhor = '', pontos = 1;
  for (const [idioma, lista] of Object.entries(PALAVRAS)) {
    const n = palavras.filter((p) => lista.includes(p)).length;
    if (n > pontos) { melhor = idioma; pontos = n; }
  }
  return melhor;
}

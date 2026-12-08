// Auditoria de separação entre contas: antes de enviar, mostra o que ainda sai igual em duas
// contas — legenda, primeiro comentário, horário, aparelho declarado e arquivo de mídia.
// É só leitura: não altera o plano, serve para o painel avisar e para conferir depois.
import {aparelhosPorConta} from './profile-batch.mjs';

const sem = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const contaDe = (x) => `${x?.conta?.integracao || ''}/${x?.conta?.conta || ''}`;

function contarPor(lista) {
  const mapa = new Map();
  for (const [chave, valor] of lista) {
    if (!valor) continue;
    const atual = mapa.get(valor) || [];
    if (!atual.includes(chave)) atual.push(chave);
    mapa.set(valor, atual);
  }
  return mapa;
}

function repetidos(mapa) {
  return [...mapa.entries()].filter(([, contas]) => contas.length > 1);
}

// Plano do importador/maturador: cada item já carrega a conta e o texto final do comentário.
export function auditarPlano(plano, { aparelho = 'iphone' } = {}) {
  const itens = (Array.isArray(plano) ? plano : []).filter(Boolean);
  const destinos = [...new Set(itens.map(contaDe).filter(Boolean))];
  return montarAuditoria(itens, destinos, {
    legendas: itens.map((x) => [contaDe(x), sem(x?.p?.legenda)]),
    comentarios: itens.map((x) => [contaDe(x), sem(x?.primeiroComentario)]),
    horarios: itens.map((x) => [contaDe(x), String(x?.quando || '')]),
    aparelhos: aparelhosPorConta(aparelho, destinos),
    variacao: itens.every((x) => ['leve', 'media', 'forte'].includes(x?.variacao)),
  });
}

// Campanha da biblioteca: o mapa vem de prepararPlanoEspalhado (destino → publicações).
export function auditarCampanha(mapa, destinos = [], { aparelho = 'iphone', variacao = 'nenhuma' } = {}) {
  const itens = [];
  for (const [key, lista] of mapa instanceof Map ? mapa : []) {
    for (const p of lista || []) itens.push({ conta: { integracao: key.split('/')[0] || '', conta: key.split('/')[1] || '' }, p, quando: p.quando, variacao });
  }
  return montarAuditoria(itens, [...destinos], {
    legendas: itens.map((x) => [contaDe(x), x?.p?.tipo === 'story' ? '' : sem(x?.p?.legenda)]),
    comentarios: [],
    horarios: itens.map((x) => [contaDe(x), String(x?.p?.quando || x?.quando || '')]),
    aparelhos: aparelhosPorConta(aparelho, destinos),
    variacao: ['leve', 'media', 'forte'].includes(variacao),
  });
}

function montarAuditoria(itens, destinos, { legendas, comentarios, horarios, aparelhos, variacao }) {
  const contas = [...new Set(destinos.filter(Boolean))];
  const problemas = [];
  const add = (tipo, nivel, texto, contasEnvolvidas = []) => problemas.push({ tipo, nivel, texto, contas: contasEnvolvidas });

  if (contas.length < 2) return { ok: true, contas, problemas, resumo: resumo(contas, legendas, comentarios, horarios, aparelhos, variacao) };

  const legendasRepetidas = repetidos(contarPor(legendas));
  if (legendasRepetidas.length) add('legenda', 'erro', `${legendasRepetidas.length} texto(s) de legenda saem iguais em mais de uma conta.`, legendasRepetidas.flatMap(([, c]) => c));

  const comentariosRepetidos = repetidos(contarPor(comentarios));
  if (comentariosRepetidos.length) add('comentario', 'erro', 'O primeiro comentário é o mesmo em mais de uma conta.', comentariosRepetidos.flatMap(([, c]) => c));

  const horariosRepetidos = repetidos(contarPor(horarios));
  if (horariosRepetidos.length) add('horario', 'aviso', `${horariosRepetidos.length} horário(s) coincidem entre contas.`, horariosRepetidos.flatMap(([, c]) => c));

  const porModelo = new Map();
  for (const [k, v] of aparelhos) {
    if (!v || v === 'nenhum') continue;
    const lista = porModelo.get(v) || [];
    if (!lista.includes(k)) lista.push(k);
    porModelo.set(v, lista);
  }
  const aparelhosIguais = [...porModelo.entries()].filter(([, c]) => c.length > 1);
  if (aparelhosIguais.length) add('aparelho', 'aviso', 'Duas contas declaram o mesmo modelo de celular.', aparelhosIguais.flatMap(([, c]) => c));

  if (!variacao) add('midia', 'erro', 'Sem variação: o mesmo arquivo de mídia vai para todas as contas.');

  return { ok: !problemas.some((p) => p.nivel === 'erro'), contas, problemas, resumo: resumo(contas, legendas, comentarios, horarios, aparelhos, variacao) };
}

function resumo(contas, legendas, comentarios, horarios, aparelhos, variacao) {
  // Quantas contas estão livres de repetição: uma conta entra na conta quando algum texto/horário
  // dela também aparece em outra conta.
  const livres = (lista) => {
    const comColisao = new Set(repetidos(contarPor(lista)).flatMap(([, cs]) => cs));
    return contas.filter((k) => !comColisao.has(k)).length;
  };
  return {
    contas: contas.length,
    legendas: livres(legendas),
    comentarios: livres(comentarios),
    horarios: livres(horarios),
    aparelhos: new Set([...aparelhos.values()].filter((v) => v && v !== 'nenhum')).size,
    variacao: variacao ? 'ligada' : 'desligada',
  };
}

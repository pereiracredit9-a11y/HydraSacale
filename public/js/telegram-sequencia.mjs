// Remarketing automático e funil de abandono de um fluxo em canvas (versão 3). Só monta blocos que o motor já executa:
// "não pagou" do Pix leva à próxima oferta no horário combinado; o upsell começa depois da entrega.
import { organizar } from './grafo-layout.mjs';

export const PADRAO = {
  recuperacao: [
    { horas: 1, desconto: 0, texto: 'Oi, {nome}! Seu acesso ainda está esperando. Gerei um Pix novo para você.' },
    { horas: 5, desconto: 10, texto: '{nome}, liberei 10% de desconto para você entrar hoje.' },
    { horas: 10, desconto: 15, texto: 'Consegui 15% de desconto. Quer aproveitar, {nome}?' },
    { horas: 24, desconto: 25, texto: 'Última chamada, {nome}: 25% de desconto no seu acesso.' },
  ],
  upsell: [
    { horas: 1, centavos: 1490, texto: '{nome}, tenho um extra para você que acabou de entrar.' },
    { horas: 5, centavos: 1990, texto: 'Separei um conteúdo extra, {nome}. Quer ver?' },
    { horas: 10, centavos: 2490, texto: 'Hoje tem um pacote especial para quem já é de casa.' },
    { horas: 24, centavos: 990, texto: 'Última oferta extra com preço menor, {nome}.' },
  ],
};
const OBRIGADO = 'Pagamento confirmado! Em instantes você recebe o seu extra. Qualquer dúvida, fale com {suporte}.';
const MARCA = { recuperacao: 'rec_', upsell: 'up_' };

// Blocos na ordem em que a pessoa os encontra, com o caminho (do início) que leva a cada um.
function percurso(g) {
  const caminho = new Map([[g.inicio, [g.inicio]]]), fila = [g.inicio];
  while (fila.length) {
    const id = fila.shift();
    for (const a of g.arestas) if (a.de === id && !caminho.has(a.para) && g.nos.some((n) => n.id === a.para)) { caminho.set(a.para, [...caminho.get(id), a.para]); fila.push(a.para); }
  }
  return caminho;
}

export function montarSequencia(config, { tipo, passos }) {
  if (config?.versao !== 3) throw new Error('O remarketing automático funciona nos fluxos em canvas (n8n).');
  const c = JSON.parse(JSON.stringify(config)), g = c.grafo, marca = MARCA[tipo];
  if (!marca) throw new Error('Tipo de sequência desconhecido.');
  if (g.nos.some((n) => n.id.startsWith(marca))) throw new Error('Este fluxo já tem essa sequência. Apague os blocos dela para criar outra.');
  const lista = (passos || []).map((p) => ({ ...p, horas: Number(p.horas), texto: String(p.texto || '').trim() }));
  if (!lista.length || lista.length > 12) throw new Error('Use de 1 a 12 ofertas.');
  if (lista.some((p, i) => !(p.horas > 0 && p.horas <= 720) || (i && p.horas <= lista[i - 1].horas))) throw new Error('Os horários precisam estar em ordem crescente, entre 1 e 720 horas.');
  if (lista.some((p) => !p.texto)) throw new Error('Escreva a mensagem de cada oferta.');
  const ordem = [...percurso(g).keys()].map((id) => g.nos.find((n) => n.id === id));
  const principal = ordem.find((n) => n.tipo === 'pix');
  if (!principal) throw new Error('Adicione um bloco de Pix no fluxo antes de criar a sequência.');
  const midias = ordem.filter((n) => n.tipo === 'midia' && (n.midia?.fileId || n.midia?.url || n.midia?.origem));
  const destino = (de, porta) => g.arestas.find((a) => a.de === de && a.porta === porta)?.para;
  const ligar = (de, para, porta = '') => { g.arestas = g.arestas.filter((a) => !(a.de === de && a.porta === porta)); g.arestas.push({ de, para, porta }); };
  const criar = (id, tipoNo, extra) => { g.nos.push({ id: marca + id, tipo: tipoNo, x: 0, y: 0, ...extra }); return marca + id; };
  const anuncio = (i, texto) => midias.length ? criar('m' + i, 'midia', { texto, midia: { ...midias[i % midias.length].midia } }) : criar('m' + i, 'mensagem', { texto });
  const espera = (i) => i + 1 < lista.length ? Math.round((lista[i + 1].horas - lista[i].horas) * 3600) : 0;
  const ofertas = lista.map((p, i) => {
    const centavos = tipo === 'recuperacao' ? Math.max(100, Math.round(principal.centavos * (1 - Math.min(90, Math.max(0, Number(p.desconto) || 0)) / 100))) : Math.max(100, Math.round(Number(p.centavos) || 0));
    const inicio = anuncio(i, p.texto);
    const pix = criar('p' + i, 'pix', {
      nome: tipo === 'recuperacao' ? principal.nome : 'Oferta extra ' + (i + 1), centavos, dias: principal.dias, textoAntes: '', naoPagoSeg: espera(i),
      ...(principal.integracaoId ? { integracaoId: principal.integracaoId } : {}), ...(tipo === 'upsell' ? { preservarPlano: true } : {}),
    });
    ligar(inicio, pix);
    return { inicio, pix };
  });
  if (tipo === 'recuperacao') {
    const pago = destino(principal.id, 'pago'), antigo = destino(principal.id, 'naopago');
    principal.naoPagoSeg = Math.round(lista[0].horas * 3600);
    ligar(principal.id, ofertas[0].inicio, 'naopago');
    if (antigo) { const ultima = ofertas.at(-1).pix; g.nos.find((n) => n.id === ultima).naoPagoSeg = 86400; ligar(ultima, antigo, 'naopago'); } // nada do que já existia fica solto
    ofertas.forEach((o, i) => { if (pago) ligar(o.pix, pago, 'pago'); if (ofertas[i + 1]) ligar(o.pix, ofertas[i + 1].inicio, 'naopago'); });
  } else {
    const entrega = ordem.find((n) => n.tipo === 'entrega');
    if (!entrega) throw new Error('Adicione o bloco de entrega depois do pagamento antes de criar o upsell.');
    if (destino(entrega.id, '')) throw new Error('A entrega já tem blocos depois dela. Remova essa ligação para criar o upsell.');
    ligar(entrega.id, criar('w0', 'pausa', { segundos: Math.round(lista[0].horas * 3600) }));
    ligar(marca + 'w0', ofertas[0].inicio);
    ofertas.forEach((o, i) => {
      const obrigado = criar('ok' + i, 'mensagem', { texto: OBRIGADO });
      ligar(o.pix, obrigado, 'pago');
      if (!ofertas[i + 1]) return;
      const pausa = criar('w' + (i + 1), 'pausa', { segundos: espera(i) });
      ligar(obrigado, pausa); ligar(pausa, ofertas[i + 1].inicio); ligar(o.pix, ofertas[i + 1].inicio, 'naopago');
    });
  }
  if (g.nos.length > 600) throw new Error('O fluxo passaria de 600 blocos.');
  organizar(g);
  return c;
}

// Quantas pessoas chegaram a cada bloco e quantas estão paradas nele (pelo caminho mais curto a partir do início).
export function funilDoFluxo(config, leads = []) {
  const g = config?.grafo; if (!g) return [];
  const caminho = percurso(g), chegaram = new Map(), parados = new Map();
  let total = 0;
  for (const l of leads) {
    const id = l.etapaDetalhe?.id, rota = caminho.get(id); if (!rota) continue;
    total++;
    for (const passo of rota) chegaram.set(passo, (chegaram.get(passo) || 0) + 1);
    if (!l.comprou) parados.set(id, (parados.get(id) || 0) + 1);
  }
  return [...caminho.keys()].map((id) => {
    const n = g.nos.find((x) => x.id === id), n_ = chegaram.get(id) || 0;
    return { id, tipo: n.tipo, nome: String((n.tipo === 'midia' ? n.midia?.nome : n.nome || n.texto || n.textoAntes) || '').slice(0, 70), chegaram: n_, parados: parados.get(id) || 0, percentual: total ? Math.round(n_ / total * 100) : 0 };
  });
}

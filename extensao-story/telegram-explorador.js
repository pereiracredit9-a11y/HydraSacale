// Planejamento puro da exploração. O conteúdo da conversa fica na aba do Telegram.
(() => {
  const texto = v => String(v || '').replace(/\s+/g, ' ').trim();
  const bot = ({ nome, usuario, descricao = '' }) => {
    const u = texto(usuario).replace(/^@/, '');
    const n = texto(nome);
    const confirmado = /bot$/i.test(u) || /(^|\s)bot(\s|$)/i.test(descricao);
    return { nome: n, usuario: u, confirmado: !!n && confirmado };
  };
  const chave = caminho => JSON.stringify(caminho.map(p => [p.mensagem, p.indice, p.texto]));
  const acoes = (mensagens, caminho = []) => mensagens.flatMap(m => (m.botoes || []).map((b, indice) => ({
    caminho: [...caminho, { mensagem: texto(m.texto).slice(0, 240), indice, texto: texto(b.texto) }],
    texto: texto(b.texto), url: String(b.url || ''), mensagemId: m.id,
  }))).filter(a => a.texto);
  const caminhoIgual = (a, b) => chave(a) === chave(b);
  globalThis.EstudioTelegramExplorador = { bot, chave, acoes, caminhoIgual };
})();

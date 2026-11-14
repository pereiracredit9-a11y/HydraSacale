// Guarda apenas a leitura desta sessão; a persistência entre dispositivos é do provedor.
const leituras = new Map();
const chave = (S, c) => JSON.stringify([S.loginUsuario?.id || 'local', S.integracaoId || 'local', c.accountId, c.id]);
const assinatura = c => JSON.stringify([c.quando || '', c.ultima || '', !!c.ultimaMinha]);
export function marcarConversaLida(S, c) {
  if (!c) return;
  leituras.set(chave(S, c), assinatura(c));
  c.naoLida = false;
  c.nNaoLidas = 0;
}
export function aplicarLeiturasDm(S, conversas) {
  for (const c of conversas || []) {
    if (c.ultimaMinha || leituras.get(chave(S, c)) === assinatura(c)) {
      c.naoLida = false;
      c.nNaoLidas = 0;
    }
  }
}

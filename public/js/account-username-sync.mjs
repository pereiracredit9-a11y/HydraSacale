// Relê @ e foto das contas da API oficial sozinho (quem troca o @ no Instagram não precisa tocar em "Atualizar").
// No máximo uma vez a cada 6 h por login, em segundo plano: se o Instagram não responder, tenta de novo na próxima janela.
export const INTERVALO_RELEITURA = 6 * 60 * 60 * 1000;

export async function relerContasSozinho({ api, owner = "local", integracoes = [], guarda = globalThis.localStorage, agora = Date.now(), aoMudar = async () => {} } = {}) {
  if (!integracoes.some((i) => (i.contas || []).some((c) => c.provider === "instagram" && c.ativa))) return null;
  const chave = "hydra-releitura-contas-" + owner;
  let ultima = 0;
  try { ultima = Number(guarda?.getItem(chave)) || 0; } catch {}
  if (agora - ultima < INTERVALO_RELEITURA) return null;
  try { guarda?.setItem(chave, String(agora)); } catch {}
  try {
    const r = await api("instagram/sync", { metodo: "POST" });
    if (r?.atualizadas > 0) await aoMudar(r);
    return r;
  } catch { return null; }
}

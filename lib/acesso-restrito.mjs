// Contas de acesso restrito: só Hydra Priv (bio-priv) e integrações de gateway (pagamentos).
// Quem decide é o servidor: nada disso depende do navegador.
// A conta é restrita se app_metadata.acesso === "restrito" (Supabase) ou se o e-mail estiver em ESTUDIO_USUARIOS_RESTRITOS.
const PERMITIDAS = new Set(["bio-priv", "pagamentos"]);
export function ehRestrito(user, env = process.env) {
  if (!user) return false;
  if (user.app_metadata?.acesso === "restrito") return true;
  const lista = String(env.ESTUDIO_USUARIOS_RESTRITOS || "").toLowerCase().split(/[\s,;]+/).filter(Boolean);
  return !!user.email && lista.includes(String(user.email).toLowerCase());
}
// seg = segmentos depois de /api. A lista de integrações (somente leitura) é o que a tela usa para abrir o contexto.
export function rotaPermitida(seg, metodo) {
  const raiz = seg[0];
  if (PERMITIDAS.has(raiz)) return true;
  if(raiz==="notificacoes"&&seg[1]==="vendas")return true;
  if (raiz === "integracoes" && ["GET", "HEAD"].includes(metodo) && !seg[1]) return true;
  return false;
}
export const MENSAGEM_RESTRITO = "Esta conta tem acesso ao Hydra Priv, às integrações de pagamento e aos ajustes de notificações e aparência.";

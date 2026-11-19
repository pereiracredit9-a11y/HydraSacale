// Entrar com Meta (Facebook Login) usando o provedor "facebook" do Supabase Auth.
// Fluxo: o botão chama /api/auth/meta -> o navegador vai ao Supabase -> Meta -> Supabase -> /entrar-meta.html#access_token=...
// A página devolve os tokens a /api/auth/meta/sessao, que confere o usuário, aplica a aprovação/termos e grava o cookie.
export const ESCOPOS_META = "email,public_profile";

export function urlLoginMeta({ supabaseUrl, redirectTo, escopos = ESCOPOS_META }) {
  const base = new URL(String(supabaseUrl || ""));
  if (base.protocol !== "https:" && !/^(localhost|127\.0\.0\.1)$/.test(base.hostname)) throw Object.assign(new Error("A URL do Supabase precisa ser HTTPS."), { status: 503 });
  const destino = new URL(String(redirectTo || ""));
  const u = new URL("/auth/v1/authorize", base.origin);
  u.searchParams.set("provider", "facebook");
  u.searchParams.set("redirect_to", destino.href);
  u.searchParams.set("scopes", escopos);
  return u.href;
}

// O token precisa ter sido emitido pelo login com Meta (não aceita tokens de outros provedores nesta rota).
export function usuarioEhMeta(u) {
  const provedores = [u?.app_metadata?.provider, ...(u?.app_metadata?.providers || [])].filter(Boolean);
  return provedores.includes("facebook");
}

// Decide o que fazer com o usuário que voltou do Meta: conta já existente entra direto; conta nova passa pelos mesmos
// portões do cadastro (termos aceitos e aprovação do administrador).
export function planoSessaoMeta({ usuario, controle, termos }) {
  if (!usuario || !usuarioEhMeta(usuario)) return { acao: "recusar", erro: "Não consegui confirmar o login com o Meta. Tente de novo." };
  if (!usuario.email) return { acao: "recusar", sair: true, erro: "O Meta não compartilhou o seu email. Autorize o email no login do Meta ou entre com email e senha." };
  if (controle) return { acao: "entrar", nova: false };
  if (termos !== true) return { acao: "pedir-termos" };
  return { acao: "entrar", nova: true };
}

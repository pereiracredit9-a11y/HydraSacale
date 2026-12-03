// Autenticação de usuários do estúdio via Supabase.
// Cadastro, entrada, sair, sessão por token em cookie HttpOnly e registro de eventos.
// Sem Supabase configurado, tudo devolve erro claro: o modo local (JSON) continua funcionando sem login.
// Nos testes (ESTUDIO_SEM_SUPABASE=1), o cliente não é criado mesmo com .env.local presente.
import { randomBytes } from "node:crypto";
import { criarSupabase } from "./supabase.mjs";
import { carregarEnv } from "./env.mjs";

carregarEnv();
let cliente = process.env.ESTUDIO_SEM_SUPABASE === "1" ? null : criarSupabase();

export function supabaseDisponivel() { return !!cliente; }

// ---------- eventos (o diário de tudo que acontece no estúdio) ----------
export async function registrarEvento(usuarioId, tipo, detalhes = {}) {
  if (!cliente || !usuarioId) return;
  try {
    await cliente.from("eventos").insert({ usuario_id: usuarioId, tipo, detalhes });
  } catch (e) {
    console.error("[evento] falhou:", e?.message || e);
  }
}

export async function listarEventos(usuarioId, { limite = 100, tipo = null } = {}) {
  if (!cliente) return [];
  let q = cliente.from("eventos").select("*").eq("usuario_id", usuarioId).order("criado_em", { ascending: false }).limit(Math.min(limite, 500));
  if (tipo) q = q.eq("tipo", tipo);
  const { data, error } = await q;
  if (error) throw Object.assign(new Error(`Não consegui ler os eventos: ${error.message}`), { status: 500 });
  return data || [];
}

// ---------- espelho da conexão Zernio (guarda o último estado conhecido por usuário) ----------
export async function salvarConexaoZernio(usuarioId, { chave, profileId, contas }) {
  if (!cliente || !usuarioId) return;
  try {
    const linha = {
      usuario_id: usuarioId,
      chave_mascarada: chave ? `${chave.slice(0, 6)}…${chave.slice(-4)}` : null,
      profile_id: profileId || null,
      contas: contas || [],
      atualizado_em: new Date().toISOString(),
    };
    await cliente.from("conexao_zernio").upsert(linha, { onConflict: "usuario_id" });
    await registrarEvento(usuarioId, "zernio.conexao_atualizada", { contas: (contas || []).length, profileId });
  } catch (e) {
    console.error("[conexao-zernio] falhou:", e?.message || e);
  }
}

export async function lerConexaoZernio(usuarioId) {
  if (!cliente) return null;
  const { data, error } = await cliente.from("conexao_zernio").select("*").eq("usuario_id", usuarioId).maybeSingle();
  if (error) return null;
  return data;
}

// ---------- usuários ----------
export async function cadastrarUsuario(email, senha, nome) {
  if (!cliente) throw new Error("O estúdio não está conectado ao Supabase: cadastro indisponível.");
  email = String(email || "").trim().toLowerCase();
  senha = String(senha || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Esse email não parece válido.");
  if (senha.length < 6) throw new Error("A senha precisa ter pelo menos 6 caracteres.");
  const { data, error } = await criarSupabase().auth.signUp({ email, password: senha, options: { data: { nome: String(nome || "").trim() } } });
  if (error) throw traduzErroAuth(error);
  const usuario = data.user;
  if (usuario) {
    await registrarEvento(usuario.id, "usuario.cadastrado", { email });
    // o trigger do banco já cria usuarios/configuracoes/marcas; isso aqui é por segurança extra
    await cliente.from("usuarios").upsert({ id: usuario.id, email, nome: String(nome || "").trim() }, { onConflict: "id" });
  }
  return { id: usuario?.id || null, email, precisaConfirmar: !data.session };
}

export async function entrarUsuario(email, senha) {
  if (!cliente) throw new Error("O estúdio não está conectado ao Supabase: entrada indisponível.");
  const { data, error } = await criarSupabase().auth.signInWithPassword({ email: String(email || "").trim().toLowerCase(), password: String(senha || "") });
  if (error) throw traduzErroAuth(error);
  const u = data.user;
  if (u) await registrarEvento(u.id, "usuario.entrou", { email: u.email });
  return { id: u?.id, email: u?.email, token: data.session?.access_token, refresh: data.session?.refresh_token, expiraEm: data.session?.expires_at };
}

// Confirma um convite branded e define a senha na mesma etapa.
// O token_hash é de uso único e nunca é devolvido ao navegador depois da confirmação.
export async function finalizarConvite({ tokenHash, tipo = "invite", senha, nome } = {}) {
  if (!cliente) throw new Error("O estúdio não está conectado ao Supabase.");
  const hash = String(tokenHash || "").trim();
  const password = String(senha || "");
  if (!hash || !/^[a-z0-9_-]{20,}$/i.test(hash)) throw new Error("Esse convite está incompleto ou inválido.");
  if (password.length < 8) throw new Error("A senha precisa ter pelo menos 8 caracteres.");
  const auth = criarSupabase();
  const verificationType = ["invite", "magiclink", "recovery"].includes(tipo) ? tipo : "invite";
  const verified = await auth.auth.verifyOtp({ token_hash: hash, type: verificationType });
  if (verified.error || !verified.data?.session) throw traduzErroAuth(verified.error || new Error("Convite expirado ou já utilizado."));
  const metadata = String(nome || "").trim().slice(0, 80);
  const update = await auth.auth.updateUser({ password, ...(metadata ? { data: { nome: metadata } } : {}) });
  if (update.error || !update.data?.user) throw traduzErroAuth(update.error || new Error("Não consegui salvar a senha."));
  const u = update.data.user;
  await registrarEvento(u.id, "usuario.convite_finalizado", { email: u.email });
  return { id: u.id, email: u.email, token: verified.data.session.access_token, refresh: verified.data.session.refresh_token };
}

export async function sairUsuario(token) {
  if (!cliente || !token) return { ok: true };
  try { await cliente.auth.admin.signOut(token, "local"); } catch {}
  return { ok: true };
}

// Confere o token vindo do cookie e devolve o usuário (ou null).
export async function usuarioDoToken(token) {
  if (!cliente || !token) return null;
  const { data, error } = await cliente.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

function traduzErroAuth(error) {
  const codigo = error?.message || "";
  if (/already registered|already exists/i.test(codigo)) throw new Error("Esse email já tem conta. Tente entrar, ou recupere a senha.");
  if (/invalid login credentials/i.test(codigo)) throw new Error("Email ou senha errados.");
  if (/email not confirmed/i.test(codigo)) throw new Error("Confirme o email primeiro: te mandamos um link de confirmação.");
  if (/rate limit/i.test(codigo)) throw new Error("Muitas tentativas seguidas. Espera um pouco e tenta de novo.");
  throw new Error(codigo || "Não consegui falar com o Supabase agora.");
}

// ---------- middleware de sessão (cookie HttpOnly com o token) ----------
const NOME_COOKIE = "estudio_sessao";
const SESSAO_SEGUNDOS = 60 * 60 * 24 * 30; // 30 dias

function cookieSessao(req, nome = NOME_COOKIE) {
  for (const parte of String(req.headers.cookie || "").split(";")) {
    const [k, ...v] = parte.trim().split("=");
    if (k === nome) { try { return decodeURIComponent(v.join("=")); } catch { return null; } }
  }
  return null;
}

export function cookieSessaoAoEntrar(req, token, manter = true) {
  const https = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https" || process.env.VERCEL === "1";
  return `${NOME_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${manter ? `; Max-Age=${SESSAO_SEGUNDOS}` : ""}${https ? "; Secure" : ""}`;
}

export function cookieSessaoAoSair(req) {
  const https = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https" || process.env.VERCEL === "1";
  return `${NOME_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${https ? "; Secure" : ""}`;
}

export function tokenDaRequisicao(req) { return cookieSessao(req); }

// Usuário da requisição, ou null (sem login). Em modo local sem Supabase, devolve "local".
export async function usuarioDaRequisicao(req, res) {
  const token = cookieSessao(req);
  const usuario = token ? await usuarioDoToken(token) : null;
  if (usuario || !cliente || !res) return usuario;
  const refresh = cookieSessao(req, "estudio_refresh");
  if (!refresh) return null;
  const manter = refresh.startsWith("1:");
  const { data, error } = await criarSupabase().auth.refreshSession({ refresh_token: refresh.slice(2) });
  if (error || !data?.session) return null;
  res.setHeader("Set-Cookie", cookiesAoEntrar(req, data.session.access_token, data.session.refresh_token, manter));
  req.headers.cookie = `${NOME_COOKIE}=${encodeURIComponent(data.session.access_token)}; estudio_refresh=${encodeURIComponent((manter ? "1:" : "0:") + data.session.refresh_token)}`;
  return data.user;

}

export function cookiesAoEntrar(req, token, refresh, manter = false) {
  return [cookieSessaoAoEntrar(req, token, manter), cookieSessaoAoEntrar(req, (manter ? "1:" : "0:") + refresh, manter).replace("estudio_sessao=", "estudio_refresh=")];
}
export function cookiesAoSair(req) {
  const cookie = cookieSessaoAoSair(req);
  return [cookie, cookie.replace("estudio_sessao=", "estudio_refresh=")];
}

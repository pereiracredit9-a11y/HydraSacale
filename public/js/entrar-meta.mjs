// Página de retorno do login com Meta: lê os tokens do endereço (#...), apaga-os da barra e confirma a sessão no servidor.
const $ = (id) => document.getElementById(id);
const msg = (t, erro = false) => { $("msg").textContent = t; $("msg").className = erro ? "erro" : ""; };

export function lerRetorno(hash) {
  const p = new URLSearchParams(String(hash || "").replace(/^#/, ""));
  if (p.get("error") || p.get("error_description")) return { erro: p.get("error_description") || p.get("error") };
  const access = p.get("access_token"), refresh = p.get("refresh_token") || "";
  return access ? { access, refresh } : { erro: "O Meta não devolveu o acesso. Volte e tente de novo." };
}

async function confirmar(tokens, termos) {
  const r = await fetch("/api/auth/meta/sessao", { method: "POST", headers: { "x-estudio": "1", "Content-Type": "application/json" }, body: JSON.stringify({ access_token: tokens.access, refresh_token: tokens.refresh, termos }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Não consegui entrar com o Meta.");
  return d;
}

async function iniciar() {
  const tokens = lerRetorno(location.hash);
  history.replaceState(null, "", location.pathname); // os tokens não ficam na barra nem no histórico
  if (tokens.erro) { $("titulo").textContent = "Não deu para entrar"; return msg(tokens.erro, true); }
  try {
    let d = await confirmar(tokens, false);
    if (d.precisaTermos) {
      $("titulo").textContent = "Falta só um passo"; msg("Para criar sua conta, aceite os termos.");
      $("termos").hidden = false;
      $("aceito").onchange = () => { $("continuar").disabled = !$("aceito").checked; };
      $("termos").onsubmit = async (e) => {
        e.preventDefault(); $("continuar").disabled = true;
        try { d = await confirmar(tokens, true); fim(d); } catch (err) { msg(err.message, true); $("continuar").disabled = false; }
      };
      return;
    }
    fim(d);
  } catch (e) { $("titulo").textContent = "Não deu para entrar"; msg(e.message, true); }
}
function fim(d) {
  msg(d.aprovacao === "pendente" ? "Conta criada! Ela aguarda a aprovação do administrador." : "Tudo certo. Abrindo o estúdio…");
  setTimeout(() => location.replace("/"), d.aprovacao === "pendente" ? 1800 : 400);
}
if (typeof document !== "undefined" && $("msg")) iniciar();

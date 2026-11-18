// Página de privacidade: a própria pessoa baixa os seus dados e exclui a conta (LGPD).
const $ = (s) => document.querySelector(s);
async function api(caminho, { metodo = "GET", corpo } = {}) {
  const r = await fetch("/api/" + caminho, { method: metodo, headers: { "x-estudio": "1", ...(corpo ? { "Content-Type": "application/json" } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Erro " + r.status);
  return d;
}
const dizer = (t, erro = false) => { const m = $("#msg"); m.textContent = t; m.className = "msg " + (erro ? "erro" : "ok"); };
let email = "";
(async () => {
  try {
    const e = await api("auth/estado");
    if (!e.logado) { $("#semlogin").hidden = false; return; }
    email = e.usuario?.email || ""; $("#quem").textContent = "Conta: " + email; $("#conta").hidden = false;
  } catch { $("#semlogin").hidden = false; }
})();
$("#baixar")?.addEventListener("click", async (ev) => {
  const b = ev.currentTarget; b.disabled = true;
  try {
    const dados = await api("minha-conta/exportar"), url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" })), a = document.createElement("a");
    a.href = url; a.download = "meus-dados-seu-estudio.json"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); dizer("Arquivo gerado.");
  } catch (e) { dizer(e.message, true); } finally { b.disabled = false; }
});
$("#excluir")?.addEventListener("click", async (ev) => {
  const b = ev.currentTarget, conf = $("#confirmacao").value.trim();
  if (!conf) return dizer("Digite o seu e-mail para confirmar.", true);
  b.disabled = true;
  try { await api("minha-conta/excluir", { metodo: "POST", corpo: { confirmacao: conf } }); dizer("Conta excluída. Até mais!"); setTimeout(() => { location.href = "/"; }, 1800); }
  catch (e) { dizer(e.message, true); b.disabled = false; }
});

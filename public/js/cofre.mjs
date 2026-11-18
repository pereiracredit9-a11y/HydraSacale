// Cofre: contas criadas ficam guardadas só neste navegador, cifradas. Para abrir, PIN de 4 dígitos.
// Cifragem híbrida: o cofre tem um par de chaves ECDH. A chave pública fica à vista e permite GUARDAR contas
// novas mesmo com o cofre trancado; a chave privada só existe cifrada pelo PIN (PBKDF2 + AES-GCM) e é a única
// que consegue LER as contas. Sem o PIN não há recuperação.
const enc = new TextEncoder(), dec = new TextDecoder(), ITER = 600000, CURVA = { name: "ECDH", namedCurve: "P-256" }, AES = { name: "AES-GCM", length: 256 };
const b64 = u => { let s = ""; for (const x of new Uint8Array(u)) s += String.fromCharCode(x); return btoa(s); };
const ub = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const chave = uid => "estudio-cofre-v1:" + uid;
const ler = uid => { try { return JSON.parse(localStorage.getItem(chave(uid)) || "null"); } catch { return null; } };
const gravar = (uid, v) => localStorage.setItem(chave(uid), JSON.stringify(v));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function chavePin(pin, salt, iter) {
  const base = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, AES, false, ["encrypt", "decrypt"]);
}
async function criarCofre(uid, pin) {
  if (!/^\d{4}$/.test(pin)) throw Error("O PIN tem 4 números.");
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const par = await crypto.subtle.generateKey(CURVA, true, ["deriveKey"]);
  const pub = await crypto.subtle.exportKey("jwk", par.publicKey), priv = await crypto.subtle.exportKey("pkcs8", par.privateKey);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await chavePin(pin, salt, ITER), priv);
  gravar(uid, { v: 1, iter: ITER, salt: b64(salt), pub, priv: { iv: b64(iv), ct: b64(ct) }, entries: [], falhas: 0, ate: 0 });
}
// Guarda contas sem precisar do PIN. Devolve false se o cofre ainda não foi criado.
export async function adicionarAoCofre(uid, itens) {
  const v0 = ler(uid); if (!v0 || !itens?.length) return false;
  const pub = await crypto.subtle.importKey("jwk", v0.pub, CURVA, false, []), novos = [];
  for (const it of itens) {
    const eph = await crypto.subtle.generateKey(CURVA, true, ["deriveKey"]);
    const k = await crypto.subtle.deriveKey({ name: "ECDH", public: pub }, eph.privateKey, AES, false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    novos.push({ id: it.id, ep: await crypto.subtle.exportKey("jwk", eph.publicKey), iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, enc.encode(JSON.stringify(it.dados)))) });
  }
  const v = ler(uid); for (const n of novos) if (!v.entries.some(e => e.id === n.id)) v.entries.push(n);
  gravar(uid, v); return true;
}
export const cofreExiste = uid => !!ler(uid);
async function destrancar(uid, pin) {
  const v = ler(uid), agora = Date.now();
  if (v.ate > agora) throw Error("Muitas tentativas. Aguarde " + Math.ceil((v.ate - agora) / 1000) + "s.");
  try {
    const raw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub(v.priv.iv) }, await chavePin(pin, ub(v.salt), v.iter), ub(v.priv.ct));
    const priv = await crypto.subtle.importKey("pkcs8", raw, CURVA, false, ["deriveKey"]);
    v.falhas = 0; v.ate = 0; gravar(uid, v); return priv;
  } catch {
    v.falhas = (v.falhas || 0) + 1; if (v.falhas >= 3) v.ate = agora + Math.min(3600e3, 15e3 * 2 ** (v.falhas - 3)); gravar(uid, v);
    throw Error("PIN incorreto." + (v.falhas >= 3 ? " Espere um pouco antes de tentar de novo." : ""));
  }
}
async function lerEntradas(uid, priv) {
  const out = [];
  for (const e of ler(uid).entries) {
    try {
      const ep = await crypto.subtle.importKey("jwk", e.ep, CURVA, false, []);
      const k = await crypto.subtle.deriveKey({ name: "ECDH", public: ep }, priv, AES, false, ["decrypt"]);
      out.push({ id: e.id, ...JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub(e.iv) }, k, ub(e.ct)))) });
    } catch { /* entrada ilegível: ignorada */ }
  }
  return out.sort((a, b) => (b.criadaEm || 0) - (a.criadaEm || 0));
}

// ---------- tela ----------
const E = { uid: "local", priv: null, itens: [], ver: new Set(), erro: "", msg: "", confirma: "", form: false, esqueci: false, timer: null, busy: false };
const raiz = () => document.getElementById("cofre");
const ICO = {
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
};
const pinHtml = (nome, rotulo) => `<div class="cofre-pin-grupo"><span>${rotulo}</span><div class="cofre-pin" data-pin="${nome}">${[0, 1, 2, 3].map(i => `<input type="password" inputmode="numeric" maxlength="1" autocomplete="off" aria-label="${rotulo}, dígito ${i + 1}" data-i="${i}">`).join("")}</div></div>`;
const lerPin = nome => [...raiz().querySelectorAll(`[data-pin="${nome}"] input`)].map(i => i.value).join("");

function quando(t) { return t ? new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : ""; }
function corpo() {
  const v = ler(E.uid), aviso = (E.erro ? `<p class="cofre-erro" role="alert">${esc(E.erro)}</p>` : "") + (E.msg ? `<p class="cofre-ok" role="status">${esc(E.msg)}</p>` : "");
  if (!v) return `<div class="cofre-cartao cofre-centro"><span class="cofre-selo">${ICO.lock}</span><h2>Crie o PIN do seu Cofre</h2><p>Toda conta criada pelo Maturador será guardada aqui, com a senha. Para abrir, só com um PIN de 4 números.</p>${pinHtml("novo", "Escolha o PIN")}${pinHtml("repetir", "Repita o PIN")}${aviso}<button class="cofre-btn prim" data-cofre="criar" ${E.busy ? "disabled" : ""}>${E.busy ? "Criando…" : "Criar cofre"}</button><p class="cofre-aviso"><b>Anote o PIN.</b> Ele não pode ser recuperado: sem ele, as senhas guardadas ficam ilegíveis. Os dados ficam só neste navegador, cifrados.</p></div>`;
  if (!E.priv) return `<div class="cofre-cartao cofre-centro"><span class="cofre-selo">${ICO.lock}</span><h2>Cofre trancado</h2><p>${v.entries.length ? v.entries.length + (v.entries.length === 1 ? " conta guardada" : " contas guardadas") : "Nenhuma conta guardada ainda"}. Digite o PIN para ver.</p>${pinHtml("abrir", "PIN")}${aviso}<button class="cofre-btn prim" data-cofre="abrir" ${E.busy ? "disabled" : ""}>${E.busy ? "Abrindo…" : "Abrir cofre"}</button>${E.esqueci ? `<div class="cofre-perigo"><p>Sem o PIN não dá para recuperar as senhas. Você pode apagar o cofre e começar de novo. Digite <b>APAGAR</b> para confirmar.</p><input id="cofreApagar" autocomplete="off" placeholder="APAGAR"><button class="cofre-btn risco" data-cofre="apagar">Apagar cofre</button></div>` : `<button class="cofre-link" data-cofre="esqueci">Esqueci meu PIN</button>`}</div>`;
  const cards = E.itens.map(c => {
    const mostra = E.ver.has(c.id);
    return `<article class="cofre-conta"><span class="cofre-avatar">${esc((c.usuario || "?")[0].toUpperCase())}</span><div class="cofre-dados"><b>@${esc(c.usuario)}</b><small>${esc(c.email || "sem e-mail")}</small><div class="cofre-senha"><span>SENHA</span><code>${mostra ? esc(c.senha || "—") : "••••••••••"}</code></div><small class="cofre-meta">${esc(c.rede || "Instagram")}${c.status ? " · " + esc(c.status) : ""}${c.criadaEm ? " · " + quando(c.criadaEm) : ""}</small></div><div class="cofre-acoes"><button class="cofre-ic" data-cofre="ver" data-id="${esc(c.id)}" title="${mostra ? "Ocultar" : "Ver"} senha" aria-label="${mostra ? "Ocultar" : "Ver"} senha">${ICO.eye}</button><button class="cofre-ic" data-cofre="copiar" data-id="${esc(c.id)}" title="Copiar senha" aria-label="Copiar senha">${ICO.copy}</button><button class="cofre-ic" data-cofre="usuario" data-id="${esc(c.id)}" title="Copiar @usuário" aria-label="Copiar usuário">@</button><button class="cofre-ic ${E.confirma === c.id ? "risco" : ""}" data-cofre="excluir" data-id="${esc(c.id)}" title="${E.confirma === c.id ? "Clique de novo para excluir" : "Excluir"}" aria-label="Excluir conta">${ICO.trash}</button></div></article>`;
  }).join("");
  const form = E.form ? `<form class="cofre-cartao cofre-form" data-cofre-form><h3>Adicionar conta manualmente</h3><div><input name="usuario" placeholder="@usuário" required maxlength="40"><input name="email" placeholder="E-mail" maxlength="254"><input name="senha" placeholder="Senha" required maxlength="200"></div><button class="cofre-btn prim" type="submit">Guardar no cofre</button></form>` : "";
  return `<div class="cofre-topo"><div><span class="cofre-kicker">COFRE · DESTRANCADO</span><h2>${E.itens.length} ${E.itens.length === 1 ? "conta" : "contas"} guardadas</h2></div><div class="cofre-barra"><button class="cofre-btn" data-cofre="form">Adicionar conta</button><button class="cofre-btn" data-cofre="baixar" ${E.itens.length ? "" : "disabled"}>Baixar .txt</button><button class="cofre-btn prim" data-cofre="trancar">Trancar</button></div></div>${aviso}${form}<div class="cofre-lista">${cards || '<p class="cofre-vazio">Nenhuma conta ainda. As contas criadas pelo Maturador aparecem aqui sozinhas.</p>'}</div><p class="cofre-aviso">Tranca sozinho depois de 5 minutos parado. As senhas ficam cifradas neste navegador.</p>`;
}
function pintar() {
  const r = raiz(); if (!r) return; r.innerHTML = corpo();
  const foco = r.querySelector(".cofre-pin input"); if (foco && !E.busy) foco.focus();
}
function trancar(msg = "") { E.priv = null; E.itens = []; E.ver.clear(); E.confirma = ""; E.form = false; E.erro = ""; E.msg = msg; clearTimeout(E.timer); pintar(); }
function vigiar() { clearTimeout(E.timer); if (E.priv) E.timer = setTimeout(() => trancar("Cofre trancado por inatividade."), 5 * 60 * 1000); }
async function copiar(texto, ok) { try { await navigator.clipboard.writeText(texto); E.msg = ok; E.erro = ""; } catch { E.erro = "Não consegui copiar. Use o olho e copie na mão."; } pintar(); }

export function vCofre() { return `<section id="cofre" class="cofre" aria-label="Cofre de contas"></section>`; }
export function montarCofre(S, aviso) {
  const r = raiz(); if (!r) return; E.uid = S?.loginUsuario?.id || "local";
  if (!r.dataset.pronto) {
    r.dataset.pronto = "1";
    r.addEventListener("input", e => {
      const i = e.target.closest(".cofre-pin input"); if (!i) return;
      i.value = i.value.replace(/\D/g, "").slice(-1); if (i.value && i.nextElementSibling) i.nextElementSibling.focus();
      else if (i.value && i.closest(".cofre-pin").dataset.pin !== "novo") r.querySelector('[data-cofre="abrir"],[data-cofre="criar"]')?.focus();
    });
    r.addEventListener("keydown", e => {
      const i = e.target.closest(".cofre-pin input"); if (!i) return;
      if (e.key === "Backspace" && !i.value && i.previousElementSibling) i.previousElementSibling.focus();
      if (e.key === "Enter") r.querySelector('[data-cofre="abrir"],[data-cofre="criar"]')?.click();
    });
    r.addEventListener("paste", e => {
      const g = e.target.closest(".cofre-pin"); if (!g) return; const d = (e.clipboardData?.getData("text") || "").replace(/\D/g, "").slice(0, 4); if (!d) return;
      e.preventDefault(); [...g.querySelectorAll("input")].forEach((x, k) => x.value = d[k] || "");
    });
    r.addEventListener("submit", async e => {
      if (!e.target.matches("[data-cofre-form]")) return; e.preventDefault(); const f = new FormData(e.target), usuario = String(f.get("usuario") || "").trim().replace(/^@/, "").toLowerCase();
      if (!usuario || !f.get("senha")) return;
      const id = "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), dados = { usuario, email: String(f.get("email") || "").trim(), senha: String(f.get("senha")), rede: "Instagram", status: "Adicionada à mão", criadaEm: Date.now() };
      await adicionarAoCofre(E.uid, [{ id, dados }]); E.itens = await lerEntradas(E.uid, E.priv); E.form = false; E.msg = "Conta guardada."; E.erro = ""; vigiar(); pintar();
    });
    r.addEventListener("click", async e => {
      const b = e.target.closest("[data-cofre]"); if (!b || E.busy) return; const a = b.dataset.cofre, id = b.dataset.id, c = E.itens.find(x => x.id === id); vigiar(); E.erro = ""; E.msg = "";
      try {
        if (a === "criar") {
          const p = lerPin("novo"), q = lerPin("repetir"); if (!/^\d{4}$/.test(p)) { E.erro = "Digite os 4 números do PIN."; return pintar(); }
          if (p !== q) { E.erro = "Os dois PINs não são iguais."; return pintar(); }
          E.busy = true; pintar(); await criarCofre(E.uid, p); E.priv = await destrancar(E.uid, p); E.itens = []; E.busy = false; E.msg = "Cofre criado. As próximas contas serão guardadas aqui sozinhas."; vigiar(); return pintar();
        }
        if (a === "abrir") {
          const p = lerPin("abrir"); if (!/^\d{4}$/.test(p)) { E.erro = "Digite os 4 números do PIN."; return pintar(); }
          E.busy = true; pintar(); try { E.priv = await destrancar(E.uid, p); E.itens = await lerEntradas(E.uid, E.priv); } finally { E.busy = false; } vigiar(); return pintar();
        }
        if (a === "esqueci") { E.esqueci = true; return pintar(); }
        if (a === "apagar") { if (r.querySelector("#cofreApagar")?.value.trim() !== "APAGAR") { E.erro = "Digite APAGAR para confirmar."; return pintar(); } localStorage.removeItem(chave(E.uid)); E.esqueci = false; E.msg = "Cofre apagado. Crie um novo PIN."; return pintar(); }
        if (a === "trancar") return trancar("Cofre trancado.");
        if (a === "form") { E.form = !E.form; return pintar(); }
        if (a === "ver") { E.ver.has(id) ? E.ver.delete(id) : E.ver.add(id); return pintar(); }
        if (a === "copiar" && c) return copiar(c.senha || "", "Senha copiada. Limpe a área de transferência depois.");
        if (a === "usuario" && c) return copiar("@" + c.usuario, "Usuário copiado.");
        if (a === "excluir" && c) {
          if (E.confirma !== id) { E.confirma = id; return pintar(); }
          const v = ler(E.uid); v.entries = v.entries.filter(x => x.id !== id); gravar(E.uid, v); E.itens = E.itens.filter(x => x.id !== id); E.confirma = ""; E.msg = "Conta excluída do cofre."; return pintar();
        }
        if (a === "baixar") {
          const txt = "Cofre de contas · " + new Date().toLocaleString("pt-BR") + "\n(guarde em local seguro e apague depois)\n\n" + E.itens.map(c => `Usuário: @${c.usuario}\nSenha: ${c.senha || ""}\nE-mail: ${c.email || ""}`).join("\n\n") + "\n";
          const u = URL.createObjectURL(new Blob([txt], { type: "text/plain;charset=utf-8" })), l = document.createElement("a"); l.href = u; l.download = "cofre-contas.txt"; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); E.msg = "Arquivo baixado. Apague-o depois de usar."; return pintar();
        }
      } catch (err) { E.busy = false; E.erro = err.message || "Não foi possível concluir."; pintar(); }
    });
  }
  if (E.priv) vigiar(); pintar();
}

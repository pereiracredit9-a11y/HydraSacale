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
    novos.push({ id: it.id, ...(it.dados.senha ? {} : { sp: true }), ep: await crypto.subtle.exportKey("jwk", eph.publicKey), iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, enc.encode(JSON.stringify(it.dados)))) });
  }
  // Mesmo @ de novo: ignora, exceto se a entrada guardada estava sem senha (sp) e agora veio com a senha.
  const v = ler(uid); for (const n of novos) { const i = v.entries.findIndex(e => e.id === n.id); if (i < 0) v.entries.push(n); else if (v.entries[i].sp && !n.sp) v.entries[i] = n; }
  gravar(uid, v); return true;
}
// Edita uma conta do Cofre (ex.: completar a senha pendente): recifra com a chave pública e troca a entrada de mesmo id.
export async function atualizarNoCofre(uid, id, dados) {
  const v0 = ler(uid); if (!v0 || !v0.entries.some(e => e.id === id)) return false;
  const pub = await crypto.subtle.importKey("jwk", v0.pub, CURVA, false, []);
  const eph = await crypto.subtle.generateKey(CURVA, true, ["deriveKey"]);
  const k = await crypto.subtle.deriveKey({ name: "ECDH", public: pub }, eph.privateKey, AES, false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const nova = { id, ...(dados.senha ? {} : { sp: true }), ep: await crypto.subtle.exportKey("jwk", eph.publicKey), iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, enc.encode(JSON.stringify(dados)))) };
  const v = ler(uid), i = v.entries.findIndex(e => e.id === id); if (i < 0) return false;
  v.entries[i] = nova; gravar(uid, v); return true;
}
// ---------- exportar / importar em texto ----------
// O texto exportado tem as senhas em claro: guarde em local seguro e apague depois de importar no outro Cofre.
export const textoExportacao = itens => "Cofre de contas · " + new Date().toLocaleString("pt-BR") + "\n(guarde em local seguro e apague depois)\n\n" + itens.map(c => `Usuário: @${c.usuario}\nSenha: ${c.senha || ""}\nE-mail: ${c.email || ""}`).join("\n\n") + "\n";
// Lê o texto do "Exportar .txt" (blocos Usuário/Senha/E-mail) ou uma conta por linha: usuário | e-mail | senha (também com ; ou tab).
export function lerContasDeTexto(texto) {
  const lim = s => String(s ?? "").trim(), usuario = s => lim(s).replace(/^@/, "").toLowerCase(), saida = new Map();
  const add = (u, e, s) => { u = usuario(u); if (!/^[a-z0-9._]{1,30}$/.test(u)) return; saida.set(u, { usuario: u, email: lim(e).toLowerCase(), senha: lim(s).slice(0, 200) }); };
  let atual = null;
  for (const linha of String(texto || "").split(/\r?\n/)) {
    const m = linha.match(/^\s*(usu[aá]rio|senha|e-?mail)\s*:\s*(.*)$/i);
    if (m) {
      const k = m[1].toLowerCase();
      if (/^usu/.test(k)) { if (atual) add(atual.u, atual.e, atual.s); atual = { u: m[2], e: "", s: "" }; }
      else if (atual) { if (/^senha/.test(k)) atual.s = m[2]; else atual.e = m[2]; }
      continue;
    }
    if (!linha.trim()) { if (atual) { add(atual.u, atual.e, atual.s); atual = null; } continue; }
    if (atual) continue;
    const campos = linha.split(/\s*[|;\t]\s*/);
    if (campos.length >= 3) add(campos[0], campos[1], campos.slice(2).join("|"));
  }
  if (atual) add(atual.u, atual.e, atual.s);
  return [...saida.values()];
}
export const cofreExiste = uid => !!ler(uid);

// ---------- enviar contas para o Cofre de outra pessoa (sem servidor) ----------
// O destinatário copia a "chave" (pública) do Cofre dele; quem envia cola a chave, e as contas são cifradas só para ela.
// O código gerado pode viajar por qualquer canal: só o Cofre dono daquela chave consegue abri-lo (com o PIN).
async function pubDeTexto(txt) {
  const m = String(txt || "").trim().match(/^COFRE-CHAVE:([A-Za-z0-9+/=]+)$/);
  let j; try { j = JSON.parse(atob(m?.[1] || "")); } catch { j = null; }
  if (!j || j.kty !== "EC" || j.crv !== "P-256" || typeof j.x !== "string" || typeof j.y !== "string") throw Error('Chave do Cofre inválida. Peça ao destinatário para copiar de novo em "Minha chave".');
  return { kty: "EC", crv: "P-256", x: j.x, y: j.y, ext: true };
}
const kidDe = async p => b64(await crypto.subtle.digest("SHA-256", enc.encode(p.x + "." + p.y))).slice(0, 16);
export async function chavePublicaDoCofre(uid) {
  const v = ler(uid); if (!v?.pub) return "";
  return "COFRE-CHAVE:" + btoa(JSON.stringify({ kty: v.pub.kty, crv: v.pub.crv, x: v.pub.x, y: v.pub.y }));
}
export async function gerarEnvio(chaveTxt, itens) {
  if (!Array.isArray(itens) || !itens.length || itens.length > 500) throw Error("Escolha de 1 a 500 contas para enviar.");
  const jwk = await pubDeTexto(chaveTxt), pub = await crypto.subtle.importKey("jwk", jwk, CURVA, false, []), entries = [];
  for (const { id, ...dados } of itens) {
    const eph = await crypto.subtle.generateKey(CURVA, true, ["deriveKey"]);
    const k = await crypto.subtle.deriveKey({ name: "ECDH", public: pub }, eph.privateKey, AES, false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    entries.push({ id, ...(dados.senha ? {} : { sp: true }), ep: await crypto.subtle.exportKey("jwk", eph.publicKey), iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, enc.encode(JSON.stringify(dados)))) });
  }
  return "COFRE-ENVIO:" + btoa(JSON.stringify({ v: 1, kid: await kidDe(jwk), entries }));
}
export async function receberEnvio(uid, texto) {
  const v = ler(uid); if (!v) throw Error("Crie o PIN do seu Cofre antes de receber contas.");
  const m = String(texto || "").trim().match(/^COFRE-ENVIO:([A-Za-z0-9+/=]+)$/);
  let j; try { j = JSON.parse(atob(m?.[1] || "")); } catch { j = null; }
  if (!j || j.v !== 1 || !Array.isArray(j.entries) || !j.entries.length || j.entries.length > 500) throw Error("Código inválido. Cole o código completo, começando em COFRE-ENVIO:.");
  if (j.kid !== await kidDe(v.pub)) throw Error('Este código foi gerado para outro Cofre. Copie sua chave em "Minha chave" e peça um código novo.');
  let novas = 0, completadas = 0;
  for (const n of j.entries) {
    const ok = n && typeof n.id === "string" && n.id.length <= 120 && n.ep && n.ep.kty === "EC" && typeof n.ep.x === "string" && typeof n.ep.y === "string" && typeof n.iv === "string" && typeof n.ct === "string";
    if (!ok) throw Error("O código está corrompido. Peça um novo.");
    const nova = { id: n.id, ...(n.sp ? { sp: true } : {}), ep: { kty: "EC", crv: "P-256", x: n.ep.x, y: n.ep.y, ext: true }, iv: n.iv, ct: n.ct };
    const i = v.entries.findIndex(e => e.id === n.id);
    if (i < 0) { v.entries.push(nova); novas++; } else if (v.entries[i].sp && !nova.sp) { v.entries[i] = nova; completadas++; }
  }
  gravar(uid, v); return { recebidas: j.entries.length, novas, completadas };
}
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
const E = { uid: "local", priv: null, itens: [], ver: new Set(), erro: "", msg: "", confirma: "", form: false, esqueci: false, timer: null, busy: false, painel: "", codigo: "", editando: "" };
const raiz = () => document.getElementById("cofre");
const ICO = {
  ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z"/><path d="M14 7l3 3"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
};
const pinHtml = (nome, rotulo) => `<div class="cofre-pin-grupo"><span>${rotulo}</span><div class="cofre-pin" data-pin="${nome}">${[0, 1, 2, 3].map(i => `<input type="password" inputmode="numeric" maxlength="1" autocomplete="off" aria-label="${rotulo}, dígito ${i + 1}" data-i="${i}">`).join("")}</div></div>`;
const lerPin = nome => [...raiz().querySelectorAll(`[data-pin="${nome}"] input`)].map(i => i.value).join("");

function quando(t) { return t ? new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : ""; }
function painelTransferencia() {
  if (E.painel === "enviar") {
    const codigo = E.codigo ? `<div class="cofre-cartao cofre-form"><h3>Código para enviar</h3><p class="cofre-ajuda">Só o Cofre dono da chave consegue abrir este código. Mande por qualquer canal.</p><textarea readonly rows="4">${esc(E.codigo)}</textarea><button class="cofre-btn" data-cofre="copiarcodigo" type="button">Copiar código</button></div>` : "";
    return `<form class="cofre-cartao cofre-form" data-cofre-enviar><h3>Enviar contas para outro Cofre</h3><p class="cofre-ajuda">Peça ao destinatário para abrir o Cofre dele, clicar em "Minha chave" e colar a chave aqui.</p><textarea name="chave" placeholder="COFRE-CHAVE:…" required rows="3"></textarea><label class="cofre-check"><input type="checkbox" name="mover"> Mover: remover do meu Cofre depois de gerar o código (fica uma cópia de segurança neste navegador)</label><button class="cofre-btn prim" type="submit">Gerar código com ${E.itens.length} conta(s)</button></form>${codigo}`;
  }
  if (E.painel === "importar") return `<form class="cofre-cartao cofre-form" data-cofre-importar><h3>Importar contas de um .txt</h3><p class="cofre-ajuda">Escolha o arquivo exportado de outro Cofre (Exportar .txt) ou cole o texto. Também vale uma conta por linha: usuário | e-mail | senha. Contas repetidas são ignoradas.</p><input type="file" accept=".txt,text/plain" data-cofre-arquivo><textarea name="texto" placeholder="Usuário: @conta&#10;Senha: …&#10;E-mail: …" required rows="6"></textarea><button class="cofre-btn prim" type="submit">Importar para este Cofre</button></form>`;
  if (E.painel === "receber") return `<form class="cofre-cartao cofre-form" data-cofre-receber><h3>Receber contas</h3><p class="cofre-ajuda">Cole o código que você recebeu. Ele só abre neste Cofre.</p><textarea name="codigo" placeholder="COFRE-ENVIO:…" required rows="4"></textarea><button class="cofre-btn prim" type="submit">Guardar no meu Cofre</button></form>`;
  return "";
}
// Situação de cada conta na API oficial do Instagram (conexões vindas de /api/instagram/status).
export function situacaoApiOficial(c, status) {
  if (!/instagram/i.test(c?.rede || "Instagram")) return "";
  if (!status) return "verificando";
  if (status.error || status.authenticated === false || !Array.isArray(status.connections)) return "";
  const nome = String(c?.usuario || "").replace(/^@/, "").toLowerCase(), x = (status.connections || []).find(k => String(k.username || "").toLowerCase() === nome);
  return !x ? "nao" : x.status === "connected" ? "ok" : "reconectar";
}
const ROTULO_API = { ok: "API oficial · conectada", reconectar: "API oficial · reconectar", nao: "API oficial · não conectada", verificando: "API oficial · verificando…" };
function filtrosApi(sit) {
  const l = [...sit.values()].filter(Boolean); if (!l.length) return "";
  const ok = l.filter(x => x === "ok").length, nao = l.filter(x => x === "nao" || x === "reconectar").length, f = E.filtroApi || "";
  const chip = (v, t, n) => `<button type="button" class="cofre-filtro ${f === v ? "ativo" : ""}" data-cofre="filtro-api" data-filtro="${v}" aria-pressed="${f === v}">${t} <b>${n}</b></button>`;
  return `<div class="cofre-filtros" role="group" aria-label="Filtrar pela API oficial do Instagram">${chip("", "Todas", E.itens.length)}${chip("ok", "Conectadas na API oficial", ok)}${chip("nao", "Não conectadas", nao)}</div>`;
}
function corpo() {
  const v = ler(E.uid), aviso = (E.erro ? `<p class="cofre-erro" role="alert">${esc(E.erro)}</p>` : "") + (E.msg ? `<p class="cofre-ok" role="status">${esc(E.msg)}</p>` : "");
  if (!v) return `<div class="cofre-cartao cofre-centro"><span class="cofre-selo">${ICO.lock}</span><h2>Crie o PIN do seu Cofre</h2><p>Toda conta criada pelo Maturador será guardada aqui, com a senha. Para abrir, só com um PIN de 4 números.</p>${pinHtml("novo", "Escolha o PIN")}${pinHtml("repetir", "Repita o PIN")}${aviso}<button class="cofre-btn prim" data-cofre="criar" ${E.busy ? "disabled" : ""}>${E.busy ? "Criando…" : "Criar cofre"}</button><p class="cofre-aviso"><b>Anote o PIN.</b> Ele não pode ser recuperado: sem ele, as senhas guardadas ficam ilegíveis. Os dados ficam só neste navegador, cifrados.</p></div>`;
  if (!E.priv) return `<div class="cofre-cartao cofre-centro"><span class="cofre-selo">${ICO.lock}</span><h2>Cofre trancado</h2><p>${v.entries.length ? v.entries.length + (v.entries.length === 1 ? " conta guardada" : " contas guardadas") : "Nenhuma conta guardada ainda"}. Digite o PIN para ver.</p>${pinHtml("abrir", "PIN")}${aviso}<button class="cofre-btn prim" data-cofre="abrir" ${E.busy ? "disabled" : ""}>${E.busy ? "Abrindo…" : "Abrir cofre"}</button>${E.esqueci ? `<div class="cofre-perigo"><p>Sem o PIN não dá para recuperar as senhas. Você pode apagar o cofre e começar de novo. Digite <b>APAGAR</b> para confirmar.</p><input id="cofreApagar" autocomplete="off" placeholder="APAGAR"><button class="cofre-btn risco" data-cofre="apagar">Apagar cofre</button></div>` : `<button class="cofre-link" data-cofre="esqueci">Esqueci meu PIN</button>`}</div>`;
  const sit = new Map(E.itens.map(c => [c.id, situacaoApiOficial(c, E.igStatus)]));
  const visiveis = E.itens.filter(c => !E.filtroApi || (E.filtroApi === "ok" ? sit.get(c.id) === "ok" : ["nao", "reconectar"].includes(sit.get(c.id))));
  const cards = visiveis.map(c => {
    const mostra = E.ver.has(c.id);
    if (E.editando === c.id) return `<form class="cofre-conta cofre-edicao" data-cofre-editar data-id="${esc(c.id)}"><span class="cofre-avatar">${esc((c.usuario || "?")[0].toUpperCase())}</span><div class="cofre-dados cofre-edicao-campos"><label>@usuário<input name="usuario" value="${esc(c.usuario)}" required maxlength="40"></label><label>E-mail<input name="email" value="${esc(c.email || "")}" maxlength="254"></label><label>Senha<input name="senha" value="${esc(c.senha || "")}" maxlength="200" placeholder="Digite a senha" autocomplete="off"></label><label>Status<input name="status" value="${esc(c.status || "")}" maxlength="80"></label></div><div class="cofre-acoes"><button class="cofre-btn prim" type="submit">Salvar</button><button class="cofre-btn" type="button" data-cofre="editar" data-id="${esc(c.id)}">Cancelar</button></div></form>`;
    return `<article class="cofre-conta"><span class="cofre-avatar">${esc((c.usuario || "?")[0].toUpperCase())}</span><div class="cofre-dados"><b>@${esc(c.usuario)}</b>${sit.get(c.id) ? `<span class="cofre-api ${sit.get(c.id)}">${ROTULO_API[sit.get(c.id)]}</span>` : ""}<small>${esc(c.email || "sem e-mail")}</small><div class="cofre-senha"><span>SENHA</span><code>${c.senha ? (mostra ? esc(c.senha) : "••••••••••") : "senha pendente"}</code></div><small class="cofre-meta">${esc(c.rede || "Instagram")}${c.status ? " · " + esc(c.status) : ""}${c.criadaEm ? " · " + quando(c.criadaEm) : ""}</small></div><div class="cofre-acoes"><button class="cofre-ic" data-cofre="editar" data-id="${esc(c.id)}" title="Editar (usuário, e-mail, senha)" aria-label="Editar conta">${ICO.edit}</button>${/instagram/i.test(c.rede || "Instagram") ? (() => { const ligada = sit.get(c.id) === "ok"; return `<button class="cofre-ic cofre-ig ${ligada ? "ligada" : ""}" data-acao="conectarInstagram" data-id="${esc(c.id)}" title="${ligada ? "Já conectada ao Instagram oficial · reconectar" : "Conectar ao Instagram oficial (entre como @" + esc(c.usuario) + " no Instagram)"}" aria-label="Conectar @${esc(c.usuario)} ao Instagram oficial">${ICO.ig}</button>`; })() : ""}<button class="cofre-ic" data-cofre="ver" data-id="${esc(c.id)}" title="${mostra ? "Ocultar" : "Ver"} senha" aria-label="${mostra ? "Ocultar" : "Ver"} senha">${ICO.eye}</button><button class="cofre-ic" data-cofre="copiar" data-id="${esc(c.id)}" title="Copiar senha" aria-label="Copiar senha">${ICO.copy}</button><button class="cofre-ic" data-cofre="usuario" data-id="${esc(c.id)}" title="Copiar @usuário" aria-label="Copiar usuário">@</button><button class="cofre-ic ${E.confirma === c.id ? "risco" : ""}" data-cofre="excluir" data-id="${esc(c.id)}" title="${E.confirma === c.id ? "Clique de novo para excluir" : "Excluir"}" aria-label="Excluir conta">${ICO.trash}</button></div></article>`;
  }).join("");
  const form = E.form ? `<form class="cofre-cartao cofre-form" data-cofre-form><h3>Adicionar conta manualmente</h3><div><input name="usuario" placeholder="@usuário" required maxlength="40"><input name="email" placeholder="E-mail" maxlength="254"><input name="senha" placeholder="Senha" required maxlength="200"></div><button class="cofre-btn prim" type="submit">Guardar no cofre</button></form>` : "";
  return `<div class="cofre-topo"><div><span class="cofre-kicker">COFRE · DESTRANCADO</span><h2>${E.itens.length} ${E.itens.length === 1 ? "conta" : "contas"} guardadas</h2></div><div class="cofre-barra"><button class="cofre-btn" data-cofre="form">Adicionar conta</button><button class="cofre-btn" data-cofre="baixar" ${E.itens.length ? "" : "disabled"}>Exportar .txt</button><button class="cofre-btn" data-cofre="copiartudo" ${E.itens.length ? "" : "disabled"}>Copiar tudo</button><button class="cofre-btn" data-cofre="importar">Importar .txt</button><button class="cofre-btn" data-cofre="enviar" ${E.itens.length ? "" : "disabled"}>Enviar contas</button><button class="cofre-btn" data-cofre="receber">Receber contas</button><button class="cofre-btn" data-cofre="minhachave" title="Copia a chave pública do seu Cofre para quem vai te enviar contas">Minha chave</button><button class="cofre-btn prim" data-cofre="trancar">Trancar</button></div></div>${aviso}${form}${painelTransferencia()}${filtrosApi(sit)}<div class="cofre-lista">${cards || (E.itens.length ? '<p class="cofre-vazio">Nenhuma conta neste filtro.</p>' : '') || '<p class="cofre-vazio">Nenhuma conta ainda. As contas criadas pelo Maturador aparecem aqui sozinhas.</p>'}</div><p class="cofre-aviso">Tranca sozinho depois de 5 minutos parado. As senhas ficam cifradas neste navegador.</p>`;
}
function pintar() {
  const r = raiz(); if (!r) return; r.innerHTML = corpo();
  const foco = r.querySelector(".cofre-pin input"); if (foco && !E.busy) foco.focus();
}
function trancar(msg = "") { E.priv = null; E.itens = []; E.ver.clear(); E.confirma = ""; E.form = false; E.painel = ""; E.codigo = ""; E.editando = ""; E.erro = ""; E.msg = msg; clearTimeout(E.timer); pintar(); }
function vigiar() { clearTimeout(E.timer); if (E.priv) E.timer = setTimeout(() => trancar("Cofre trancado por inatividade."), 5 * 60 * 1000); }
async function copiar(texto, ok) { try { await navigator.clipboard.writeText(texto); E.msg = ok; E.erro = ""; } catch { E.erro = "Não consegui copiar. Use o olho e copie na mão."; } pintar(); }

export function vCofre() { return `<section id="cofre" class="cofre" aria-label="Cofre de contas"></section>`; }
export function montarCofre(S, aviso) {
  const r = raiz(); if (!r) return; E.uid = S?.loginUsuario?.id || "local"; E.igStatus = S?.instagramStatus || null;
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
    r.addEventListener("change", async e => {
      const i = e.target.closest("[data-cofre-arquivo]"); const arq = i?.files?.[0]; if (!arq) return;
      const ta = r.querySelector("[data-cofre-importar] textarea"); if (ta) ta.value = (await arq.text()).slice(0, 2000000);
    });
    r.addEventListener("submit", async e => {
      const f = e.target; if (!f.matches("[data-cofre-enviar],[data-cofre-receber],[data-cofre-editar],[data-cofre-importar]")) return; e.preventDefault(); vigiar(); E.erro = ""; E.msg = "";
      try {
        const d = new FormData(f);
        if (f.matches("[data-cofre-importar]")) {
          const contas = lerContasDeTexto(String(d.get("texto") || ""));
          if (!contas.length) throw Error("Não encontrei contas no texto. Use o arquivo do Exportar .txt ou uma conta por linha: usuário | e-mail | senha.");
          const antes = (ler(E.uid)?.entries || []).length;
          const itens = contas.map(c => ({ id: "ig:" + c.usuario, dados: { usuario: c.usuario, email: c.email, senha: c.senha, rede: "Instagram", status: c.senha ? "Importada" : "Importada · senha pendente", criadaEm: Date.now() } }));
          if (!await adicionarAoCofre(E.uid, itens)) throw Error("Crie o PIN do Cofre antes de importar.");
          E.itens = await lerEntradas(E.uid, E.priv); E.painel = "";
          const novas = (ler(E.uid)?.entries || []).length - antes;
          E.msg = novas + " conta(s) importada(s)" + (contas.length - novas > 0 ? "; " + (contas.length - novas) + " já estavam no Cofre." : ".");
        } else if (f.matches("[data-cofre-editar]")) {
          const id = f.dataset.id, atual = E.itens.find(x => x.id === id); if (!atual) throw Error("Conta não encontrada.");
          const usuario = String(d.get("usuario") || "").trim().replace(/^@/, "").toLowerCase(); if (!usuario) throw Error("Informe o @ da conta.");
          const { id: _id, ...resto } = atual, senha = String(d.get("senha") || ""), status0 = String(d.get("status") || "").trim() || resto.status || "";
          const dados = { ...resto, usuario, email: String(d.get("email") || "").trim(), senha, status: senha && /senha pendente/i.test(status0) ? "Criada" : status0 };
          if (!await atualizarNoCofre(E.uid, id, dados)) throw Error("Não consegui salvar. Recarregue o Cofre e tente de novo.");
          E.itens = await lerEntradas(E.uid, E.priv); E.editando = ""; E.msg = "Conta atualizada.";
        } else if (f.matches("[data-cofre-enviar]")) {
          if (!E.itens.length) throw Error("Não há contas no Cofre para enviar.");
          E.codigo = await gerarEnvio(String(d.get("chave") || ""), E.itens);
          if (d.get("mover")) {
            // Cópia de segurança antes de remover: o código só existe nesta tela até ser copiado.
            localStorage.setItem("estudio-cofre-backup:" + E.uid + ":" + Date.now(), localStorage.getItem(chave(E.uid)) || "");
            const v = ler(E.uid), ids = new Set(E.itens.map(x => x.id)); v.entries = v.entries.filter(x => !ids.has(x.id)); gravar(E.uid, v);
            E.msg = ids.size + " conta(s) movida(s). Copie o código abaixo e envie; guarde-o até o destinatário confirmar que recebeu."; E.itens = [];
          } else E.msg = "Código gerado com " + E.itens.length + " conta(s).";
        } else {
          const res = await receberEnvio(E.uid, String(d.get("codigo") || ""));
          E.itens = await lerEntradas(E.uid, E.priv); E.painel = ""; E.msg = res.novas + " conta(s) recebida(s)" + (res.completadas ? ", " + res.completadas + " completada(s) com a senha" : "") + ".";
        }
      } catch (err) { E.erro = err.message || "Não foi possível concluir."; }
      pintar();
    });
    r.addEventListener("submit", async e => {
      if (!e.target.matches("[data-cofre-form]")) return; e.preventDefault(); const f = new FormData(e.target), usuario = String(f.get("usuario") || "").trim().replace(/^@/, "").toLowerCase();
      if (!usuario || !f.get("senha")) return;
      const id = "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), dados = { usuario, email: String(f.get("email") || "").trim(), senha: String(f.get("senha")), rede: "Instagram", status: "Adicionada à mão", criadaEm: Date.now() };
      await adicionarAoCofre(E.uid, [{ id, dados }]); E.itens = await lerEntradas(E.uid, E.priv); E.form = false; E.msg = "Conta guardada."; E.erro = ""; vigiar(); pintar();
    });
    r.addEventListener("click", async e => {
      const b = e.target.closest("[data-cofre]"); if (!b || E.busy) return; const a = b.dataset.cofre, id = b.dataset.id, c = E.itens.find(x => x.id === id); vigiar(); E.erro = ""; E.msg = "";
      if (a === "filtro-api") { E.filtroApi = b.dataset.filtro || ""; return pintar(); }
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
        if (a === "editar") { E.editando = E.editando === id ? "" : id; return pintar(); }
        if (a === "minhachave") return copiar(await chavePublicaDoCofre(E.uid), "Chave copiada. Envie para quem vai te mandar as contas.");
        if (a === "copiartudo") return copiar(textoExportacao(E.itens), "Todas as contas copiadas (com senhas). Cole no outro Cofre e limpe a área de transferência.");
        if (a === "enviar" || a === "receber" || a === "importar") { E.painel = E.painel === a ? "" : a; E.codigo = ""; return pintar(); }
        if (a === "copiarcodigo") return copiar(E.codigo, "Código copiado. Só o Cofre do destinatário consegue abri-lo.");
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
          const txt = textoExportacao(E.itens);
          const u = URL.createObjectURL(new Blob([txt], { type: "text/plain;charset=utf-8" })), l = document.createElement("a"); l.href = u; l.download = "cofre-contas.txt"; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); E.msg = "Arquivo baixado. Apague-o depois de usar."; return pintar();
        }
      } catch (err) { E.busy = false; E.erro = err.message || "Não foi possível concluir."; pintar(); }
    });
  }
  if (E.priv) vigiar(); pintar();
}

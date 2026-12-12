// Cofre de contas do Instagram.
// Guarda a sessão (sessionid/ds_user_id/csrftoken) de cada conta para publicar SEM
// depender da conta logada no navegador e SEM abrir aba do Instagram.
// A autenticação é o mesmo token IGT:2 que o transporte já usa; nenhuma senha é lida ou guardada.
(() => {
  const CONTAS = "estudioCofreContas", SELECIONADA = "estudioCofreSelecionada", DISPOSITIVO = "estudioDispositivo";
  const RULE = 88771;
  const USER_AGENT = "Instagram 449.0.0.52.84 Android (34/14; 480dpi; 1344x2992; Google/google; Pixel 8 Pro; husky; husky; en_US; 1079242191)";
  const APARELHOS = ["ios", "macbook", "android"];
  const limpo = u => String(u || "").replace(/^@/, "").trim().toLowerCase();
  let dispositivoAtual = "android";
  // Hash estável do dispositivo: o mesmo aparelho escolhido + a mesma conta
  // sempre devolvem o mesmo X-IG-Device-ID; trocar de aparelho muda o hash.
  function novoDeviceId(username) {
    const base = `IG|${dispositivoAtual}|${limpo(username)}`;
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < base.length; i++) {
      h1 ^= base.charCodeAt(i); h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = (Math.imul(h2 ^ base.charCodeAt(i), 0x85ebca6b) + Math.imul(i + 1, 0xc2b2ae35)) >>> 0;
    }
    const hex = (n, tam = 8) => (n >>> 0).toString(16).padStart(tam, "0");
    const corpo = hex(h1) + hex(h2) + hex(Math.imul(h1, 31) ^ h2) + hex((h1 ^ h2) >>> 0);
    return `${corpo.slice(0, 8)}-${corpo.slice(8, 12)}-4${corpo.slice(13, 16)}-a${corpo.slice(17, 20)}-${corpo.slice(20, 32)}`;
  }
  async function carregarDispositivo() {
    try {
      const v = (await chrome.storage.local.get(DISPOSITIVO))[DISPOSITIVO];
      if (APARELHOS.includes(v)) dispositivoAtual = v;
    } catch { /* fica no padrão */ }
    return dispositivoAtual;
  }
  async function definirDispositivo(d) {
    dispositivoAtual = APARELHOS.includes(d) ? d : "android";
    await chrome.storage.local.set({ [DISPOSITIVO]: dispositivoAtual });
    return { dispositivo: dispositivoAtual };
  }
  carregarDispositivo();

  async function mapa() { return (await chrome.storage.local.get(CONTAS))[CONTAS] || {}; }
  async function gravar(m) { await chrome.storage.local.set({ [CONTAS]: m }); }
  async function obter(username) { const u = limpo(username); return u ? (await mapa())[u] || null : null; }
  async function selecionada() { return (await chrome.storage.local.get(SELECIONADA))[SELECIONADA] || ""; }

  function cabecalhos(e) {
    return {
      Authorization: "Bearer IGT:2:" + btoa(JSON.stringify({ ds_user_id: String(e.uid), sessionid: e.sessionid, should_use_header_over_cookies: true })),
      "X-IG-App-ID": "567067343352427", "X-IG-Capabilities": "3brTv10=", "X-IG-WWW-Claim": "0",
      "X-IG-Device-ID": e.deviceId || novoDeviceId(e.username), "X-CSRFToken": e.csrftoken || "", "Accept-Language": "pt-BR,en-US;q=0.8",
    };
  }

  async function instalarRegraUA() {
    try {
      await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [RULE], addRules: [{
        id: RULE, priority: 1,
        condition: { urlFilter: "||i.instagram.com/", initiatorDomains: [chrome.runtime.id], resourceTypes: ["xmlhttprequest"] },
        action: { type: "modifyHeaders", requestHeaders: [{ header: "User-Agent", operation: "set", value: USER_AGENT }] },
      }] });
    } catch (e) { /* sem a regra o Instagram recusa; a chamada seguinte falha de forma explícita */ }
  }

  // Sessão pronta para o transporte (mesmo formato do story-transport).
  async function sessao(username) {
    const e = await obter(username);
    if (!e?.sessionid || !/^\d+$/.test(String(e.uid || ""))) return null;
    await instalarRegraUA();
    return { uid: String(e.uid), deviceId: e.deviceId || novoDeviceId(e.username), headers: cabecalhos(e), conta: limpo(e.username) };
  }

  // Descobre a conta a partir de um sessionid. O sessionid web já começa com o id numérico.
  function uidDoSessao(sessionid) {
    let s = String(sessionid || "").trim();
    try { s = decodeURIComponent(s); } catch { }
    const m = /^(\d{5,25})[:%]/.exec(s);
    return m ? m[1] : "";
  }

  async function confirmar(sessionid, uid, csrftoken) {
    const s = String(sessionid || "").trim();
    if (!s) throw Error("Informe o sessionid da conta.");
    const id = String(uid || uidDoSessao(s) || "").trim();
    if (!/^\d{5,25}$/.test(id)) throw Error("Não consegui identificar o id da conta. Cole o sessionid completo (ele começa com o número da conta).");
    await instalarRegraUA();
    const headers = cabecalhos({ uid: id, sessionid: s, csrftoken, deviceId: novoDeviceId() });
    let r;
    try {
      r = await fetch("https://i.instagram.com/api/v1/accounts/current_user/?edit=true", {
        credentials: "omit", redirect: "error", headers, signal: AbortSignal.timeout(20000),
      });
    } catch (e) {
      throw Error("Não consegui falar com o Instagram (" + (e?.message || "sem rede") + "). Confira a conexão e tente de novo.");
    }
    let d = null; try { d = await r.json(); } catch { }
    if (!r.ok || !d?.user?.username) throw Error("O Instagram recusou esta sessão (HTTP " + r.status + "). O cookie pode ter expirado: exporte de novo do navegador onde a conta está logada.");
    const pk = String(d.user.pk || d.user.pk_id || "");
    if (!pk) throw Error("O Instagram não devolveu o id desta sessão.");
    const temLink = !!(d.user.is_business || d.user.is_professional || d.user.show_link_sticker || d.user.link_sticker_available);
    return { username: limpo(d.user.username), uid: pk, nome: String(d.user.full_name || "").slice(0, 80), temLink, crsf: csrftoken || "" };
  }

  // Aceita: array do Cookie-Editor / da extensão Post Easy, objeto {sessionid:...},
  // objeto solto com os cookies, ou o sessionid puro como texto.
  function extrairCookies(entrada) {
    let doc = entrada;
    if (typeof doc === "string") {
      const texto = doc.trim();
      if (/^[\[{]/.test(texto)) { try { doc = JSON.parse(texto); } catch { doc = texto; } }
    }
    let sessionid = "", uid = "", csrftoken = "";
    const pegar = c => {
      if (!c) return;
      const nome = String(c.name || c.nome || "").toLowerCase();
      const valor = c.value ?? c.valor ?? "";
      if (nome === "sessionid") sessionid = String(valor);
      else if (nome === "ds_user_id") uid ||= String(valor || "");
      else if (nome === "csrftoken") csrftoken ||= String(valor || "");
    };
    if (Array.isArray(doc)) doc.forEach(pegar);
    else if (doc && typeof doc === "object") {
      if (Array.isArray(doc.cookies)) doc.cookies.forEach(pegar);
      else if (typeof doc.sessionid === "string") { sessionid = doc.sessionid; uid = String(doc.ds_user_id || doc.uid || ""); csrftoken = String(doc.csrftoken || ""); }
      else { for (const [k, v] of Object.entries(doc)) pegar({ name: k, value: v }); }
    } else if (typeof doc === "string" && doc) sessionid = doc;
    return { sessionid: sessionid.trim(), uid: uid.trim(), csrftoken: csrftoken.trim() };
  }

  async function importar(entrada) {
    const { sessionid, uid, csrftoken } = extrairCookies(entrada);
    if (!sessionid) throw Error("Não encontrei o cookie sessionid. Use o export do Cookie-Editor (Instagram) ou do conector de cookies.");
    const info = await confirmar(sessionid, uid, csrftoken);
    const m = await mapa();
    const atual = m[info.username] || {};
    m[info.username] = {
      ...atual, username: info.username, nome: info.nome, sessionid, uid: info.uid,
      csrftoken: csrftoken || atual.csrftoken || "", deviceId: atual.deviceId || novoDeviceId(info.username),
      adicionadoEm: new Date().toISOString(), verificadoEm: new Date().toISOString(), temLink: info.temLink,
    };
    await gravar(m);
    if (!(await selecionada())) await chrome.storage.local.set({ [SELECIONADA]: info.username });
    return { username: info.username, uid: info.uid, temLink: info.temLink, nome: info.nome };
  }

  // Sessão viva de uma aba do Instagram → cofre. O Criador chama logo depois do
  // cadastro para a conta sobreviver ao fim da aba, do contexto isolado e do lote.
  async function importarDaAba(tabId) {
    if (!chrome.cookies?.getAll) throw Error("A extensão não consegue ler os cookies desta janela.");
    const lojas = await chrome.cookies.getAllCookieStores().catch(() => []);
    const loja = tabId != null && (lojas || []).find(s => (s.tabIds || []).includes(tabId));
    const cookies = await chrome.cookies.getAll({ domain: "instagram.com", ...(loja ? { storeId: loja.id } : {}) });
    const valor = nome => String((cookies || []).find(c => c.name === nome && c.value)?.value || "");
    const sessionid = valor("sessionid"), uid = valor("ds_user_id"), csrftoken = valor("csrftoken");
    if (!sessionid) throw Error("A aba do Instagram não tem uma sessão para guardar.");
    return importar({ sessionid, uid, csrftoken });
  }

  // O @ muda pela Central de Contas: a sessão guardada acompanha o nome novo,
  // senão a conta fica no cofre com um @ que não existe mais.
  async function renomear(de, para) {
    const antigo = limpo(de), novo = limpo(para);
    if (!antigo || !novo || antigo === novo) return null;
    const m = await mapa();
    if (!m[antigo]) return null;
    if (m[novo]) return { username: novo, existente: true };
    m[novo] = { ...m[antigo], username: novo };
    delete m[antigo];
    await gravar(m);
    if ((await selecionada()) === antigo) await chrome.storage.local.set({ [SELECIONADA]: novo });
    return { username: novo };
  }

  async function listar() {
    const m = await mapa(), sel = await selecionada();
    return Object.values(m)
      .map(e => ({ username: e.username, uid: e.uid, nome: e.nome || "", adicionadoEm: e.adicionadoEm, verificadoEm: e.verificadoEm, temLink: !!e.temLink, selecionada: e.username === sel }))
      .sort((a, b) => (a.username > b.username ? 1 : -1));
  }

  async function selecionar(username) {
    const u = limpo(username);
    if (u && !(await obter(u))) throw Error("Conta não está no cofre.");
    if (u) await chrome.storage.local.set({ [SELECIONADA]: u });
    else await chrome.storage.local.remove(SELECIONADA);
    return { selecionada: u };
  }

  async function remover(username) {
    const u = limpo(username), m = await mapa();
    if (!m[u]) return { ok: true };
    delete m[u];
    await gravar(m);
    if ((await selecionada()) === u) {
      const proximo = Object.keys(m)[0];
      if (proximo) await chrome.storage.local.set({ [SELECIONADA]: proximo }); else await chrome.storage.local.remove(SELECIONADA);
    }
    return { ok: true };
  }

  // Confere se a sessão guardada ainda vale (sem publicar nada).
  async function verificar(username) {
    const e = await obter(username);
    if (!e) throw Error("Conta não está no cofre.");
    const info = await confirmar(e.sessionid, e.uid, e.csrftoken);
    const m = await mapa();
    m[info.username] = { ...e, ...m[info.username], username: info.username, uid: info.uid, nome: info.nome, temLink: info.temLink, verificadoEm: new Date().toISOString() };
    if (info.username !== limpo(username)) { delete m[limpo(username)]; }
    await gravar(m);
    return { username: info.username, uid: info.uid, temLink: info.temLink };
  }

  globalThis.EstudioContaCofre = { importar, importarDaAba, renomear, listar, selecionar, remover, verificar, obter, sessao, selecionada, extrairCookies, definirDispositivo, carregarDispositivo };
})();

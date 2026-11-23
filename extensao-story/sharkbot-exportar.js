// Exporta um fluxo do Shark Bot para o Hydra Scale. Roda só na sua aba do Shark Bot, com a sua sessão: lê o fluxo da própria
// página (mesma chamada que o editor faz) e gera um código (SHK1…) para colar em Bot Telegram > Fluxos > Importar de outro bot.
// Nada é enviado para servidores: o código fica na sua área de transferência (ou num arquivo).
(async () => { if (!(await globalThis.EstudioLicenca?.liberado())) return;
  "use strict";
  if (window.__shkExportar) return;
  window.__shkExportar = true;

  const ID = /^\/fluxos\/([0-9a-f]{24})\/?$/i, PREFIXO = "SHK1.";
  const TIRAR = ["_id", "ownerId", "botId", "bots", "audience", "topSubscribers", "createdAt", "updatedAt", "editor"]; // identificadores da conta, do bot e metadados
  let aviso = "";

  // Só o necessário para recriar o funil; tira identificadores da conta, do bot e do grupo.
  function limpar(f) {
    const c = JSON.parse(JSON.stringify(f)); for (const k of TIRAR) delete c[k];
    if (Array.isArray(c.nodes)) c.nodes = c.nodes.map((n) => {
      const o = { id: n.id, type: n.type, position: n.position, data: n.data || {} };
      if (n.type === "action" && o.data) { o.data.groupId = ""; o.data.destinationBotId = ""; o.data.destinationFlowId = ""; }
      return o;
    });
    if (Array.isArray(c.edges)) c.edges = c.edges.map((e) => ({ id: e.id, source: e.source, target: e.target, sourceHandle: e.sourceHandle, targetHandle: e.targetHandle }));
    return c;
  }
  async function buscar(id) {
    const r = await fetch(`/api/flows/${id}`, { credentials: "include" });
    if (!r.ok) throw new Error(r.status === 401 ? "Entre na sua conta do Shark Bot e tente de novo." : `O Shark Bot respondeu com erro ${r.status}.`);
    const j = await r.json(), f = j?.data?.flow ?? j?.flow ?? j;
    if (!f || typeof f !== "object") throw new Error("Não encontrei este fluxo.");
    return limpar(f);
  }
  function b64url(bytes) { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  async function codigoDe(fluxo) {
    const json = new TextEncoder().encode(JSON.stringify(fluxo)), gz = new Response(new Blob([json]).stream().pipeThrough(new CompressionStream("gzip")));
    return PREFIXO + b64url(new Uint8Array(await gz.arrayBuffer()));
  }
  async function copiar(texto) {
    try { await navigator.clipboard.writeText(texto); } catch { const t = document.createElement("textarea"); t.value = texto; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); }
  }

  async function exportar(id, nome, modo) {
    try {
      pintar("Lendo o fluxo…");
      const fluxo = await buscar(id);
      if (!Array.isArray(fluxo.nodes)) return pintar("Este fluxo é do tipo básico (sem blocos n8n): por enquanto só os fluxos n8n podem ser importados.");
      const codigo = await codigoDe(fluxo);
      if (modo === "arquivo") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([codigo], { type: "text/plain" })); a.download = `fluxo-shark-${id.slice(-6)}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); pintar(`Arquivo baixado (${fluxo.nodes.length} blocos).`); }
      else { await copiar(codigo); pintar(`Código copiado: ${fluxo.nodes.length} blocos, ${fluxo.edges.length} ligações. Cole em Fluxos > Importar de outro bot.`); }
    } catch (e) { pintar(e.message || "Não consegui exportar este fluxo."); }
  }

  // Todos os fluxos da conta: junta o que a lista da API devolver com os links da página "Meus Fluxos" e baixa um arquivo só.
  function idsDaPagina() {
    const mapa = new Map();
    for (const a of document.querySelectorAll('a[href^="/fluxos/"]')) {
      const m = /^\/fluxos\/([0-9a-f]{24})\/?$/i.exec(a.getAttribute("href")); if (!m || mapa.has(m[1])) continue;
      let el = a, nome = ""; for (let i = 0; i < 6 && el; i++, el = el.parentElement) { const t = (el.innerText || "").split("\n").map((x) => x.trim()).filter(Boolean); if (t.length > 3 && !el.querySelector('a[href="/fluxos/novo"]')) { nome = t[0]; break; } }
      mapa.set(m[1], nome || "Fluxo " + m[1].slice(-4));
    }
    return mapa;
  }
  async function exportarTodos() {
    try {
      pintar("Procurando os fluxos…");
      const ids = idsDaPagina();
      try { const j = await (await fetch("/api/flows?limit=500", { credentials: "include" })).json(); for (const f of j?.data?.flows || []) { const id = f._id || f.id; if (id && !ids.has(id)) ids.set(id, f.name || "Fluxo " + id.slice(-4)); } } catch { /* a página já traz os links */ }
      const atual = (ID.exec(location.pathname) || [])[1]; if (atual && !ids.has(atual)) ids.set(atual, document.title.replace(/\s*[-|].*$/, "") || "Fluxo");
      if (!ids.size) return pintar('Não achei fluxos. Abra "Meus Fluxos" no Shark Bot e tente de novo.');
      const fluxos = []; let n = 0;
      for (const [id, nome] of ids) { n++; pintar(`Lendo ${n} de ${ids.size}: ${nome}`); try { fluxos.push({ id, nome, flow: await buscar(id) }); } catch (e) { fluxos.push({ id, nome, erro: e.message }); } }
      const ok = fluxos.filter((f) => f.flow), pacote = { formato: "estudio-shark-pacote", versao: 1, geradoEm: new Date().toISOString(), fluxos };
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(pacote)], { type: "application/json" })); a.download = `fluxos-shark-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      pintar(`Arquivo baixado: ${ok.length} fluxo(s)${fluxos.length > ok.length ? `, ${fluxos.length - ok.length} com erro` : ""}. Importe em Fluxos > Importar de outro bot.`);
    } catch (e) { pintar(e.message || "Não consegui baixar os fluxos."); }
  }

  // ---------- painel ----------
  const host = document.createElement("div");
  host.id = "shk-exportar"; host.style.cssText = "position:fixed;left:16px;bottom:16px;z-index:2147483647";
  const sh = host.attachShadow({ mode: "open" });
  sh.innerHTML = `<style>
    *{box-sizing:border-box;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
    .p{width:300px;color:#eef2ff;border-radius:16px;background:linear-gradient(150deg,#161c33f2,#0b0f1ff2);border:1px solid #ffffff26;box-shadow:0 20px 50px #000a,inset 0 1px 0 #ffffff22;backdrop-filter:blur(18px)}
    .h{display:flex;align-items:center;gap:8px;padding:11px 14px;border-bottom:1px solid #ffffff14}.h b{font-size:13px;flex:1}
    .m{border:0;background:#ffffff12;color:#fff;width:24px;height:24px;border-radius:8px;cursor:pointer}
    .c{padding:12px 14px;display:grid;gap:9px}.c.fechado{display:none}
    .l{display:grid;gap:8px;max-height:240px;overflow:auto}
    .i{border:1px solid #ffffff1f;border-radius:11px;padding:9px 10px;display:grid;gap:7px}.i span{font-size:12.5px;color:#dbe5ff;word-break:break-word}
    .r{display:flex;gap:6px}
    button.b{flex:1;padding:7px 9px;border-radius:9px;border:1px solid #ffffff26;background:#ffffff0f;color:#fff;font-size:12px;font-weight:600;cursor:pointer}
    button.b:hover{background:#ffffff1c}button.pr{background:linear-gradient(120deg,#22d3ee,#6366f1 60%,#a855f7);border:0}
    .t{margin:0;font-size:11.5px;color:#9aa8c7;line-height:1.5}
  </style><div class="p"><div class="h"><b>Exportar para o Hydra Scale</b><button class="m" id="min" title="Minimizar">-</button></div><div class="c" id="c"></div></div>`;
  const c = sh.getElementById("c"); let min = false;
  sh.getElementById("min").onclick = () => { min = !min; c.className = "c" + (min ? " fechado" : ""); sh.getElementById("min").textContent = min ? "+" : "-"; };
  function pintar(msg) {
    if (msg !== undefined) aviso = msg;
    const id = (ID.exec(location.pathname) || [])[1];
    const itens = id ? [{ id, nome: document.title.replace(/\s*[-|].*$/, "") || "Este fluxo" }]
      : [...document.querySelectorAll('a[href^="/fluxos/"]')].map((a) => { const m = /^\/fluxos\/([0-9a-f]{24})\/?$/i.exec(a.getAttribute("href")); if (!m) return null; let el = a, nome = ""; for (let i = 0; i < 6 && el; i++, el = el.parentElement) { const t = (el.innerText || "").split("\n").map((x) => x.trim()).filter(Boolean); if (t.length > 3 && !el.querySelector('a[href="/fluxos/novo"]')) { nome = t[0]; break; } } return { id: m[1], nome: nome || "Fluxo " + m[1].slice(-4) }; }).filter(Boolean);
    const unicos = [...new Map(itens.map((x) => [x.id, x])).values()];
    c.innerHTML = unicos.length ? `<div class="l">${unicos.map((x) => `<div class="i"><span>${x.nome.replace(/[<>&]/g, "")}</span><div class="r"><button class="b pr" data-m="copiar" data-id="${x.id}" data-n="${encodeURIComponent(x.nome)}">Copiar código</button><button class="b" data-m="arquivo" data-id="${x.id}" data-n="${encodeURIComponent(x.nome)}">Baixar</button></div></div>`).join("")}</div>` : '<p class="t">Abra um fluxo (ou a lista Meus Fluxos) para exportar.</p>';
    c.innerHTML = `<button class="b pr" data-m="todos" style="width:100%">Baixar todos os fluxos</button>` + c.innerHTML;
    c.innerHTML += `<p class="t">${aviso || "O código leva o fluxo inteiro: blocos, textos, tempos, preços e ligações. Mídias vêm só com o link."}</p>`;
  }
  c.addEventListener("click", (e) => { const b = e.target.closest("button[data-m]"); if (b?.dataset.m === "todos") return exportarTodos(); if (b) exportar(b.dataset.id, decodeURIComponent(b.dataset.n || ""), b.dataset.m); });
  document.documentElement.appendChild(host); pintar();
  // comandos vindos do popup da extensão (modo Clonador de funil)
  if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) chrome.runtime.onMessage.addListener((m, _s, responder) => {
    if (m?.alvo !== "estudio") return;
    if (m.acao === "todos") { exportarTodos(); responder({ ok: true, mensagem: "Lendo os fluxos… o arquivo é baixado ao final." }); return; }
    if (m.acao === "codigo") {
      const id = (ID.exec(location.pathname) || [])[1];
      if (!id) { responder({ erro: "Abra um fluxo (a página do editor) para copiar só ele, ou use Baixar todos." }); return; }
      buscar(id).then(async (f) => { if (!Array.isArray(f.nodes)) return responder({ erro: "Este fluxo é do tipo básico: só os fluxos n8n podem ser importados." }); responder({ codigo: await codigoDe(f), blocos: f.nodes.length }); }).catch((e) => responder({ erro: e.message }));
      return true; // resposta assíncrona
    }
  });
  let ultima = location.href + document.querySelectorAll("a").length;
  setInterval(() => { const v = location.href + document.querySelectorAll("a").length; if (v !== ultima) { ultima = v; aviso = ""; pintar(); } }, 1200); // o Shark Bot troca de página sem recarregar
})();

/* Janela nativa: o usuário move pela barra do Windows e redimensiona pelas bordas. */
(() => {
  const params = new URL(location.href).searchParams;
  const livre = params.get("janela") === "1";
  const original = Number(params.get("origem"));
  if (livre) document.body.classList.add("janela-livre");
  async function browserWindow() {
    if (livre) {
      if (!Number.isSafeInteger(original) || original < 0) throw Error("Abra esta janela novamente pelo ícone da extensão no Chrome.");
      const w = await chrome.windows.get(original); if (w.type !== "normal") throw Error("A janela de origem do Chrome não está disponível.");
      return original;
    }
    return (await chrome.windows.getCurrent()).id;
  }
  globalThis.EstudioPopupBrowserWindowId = browserWindow;
  globalThis.EstudioPopupAba = async () => (await chrome.tabs.query({ active: true, windowId: await browserWindow() }))[0];
  globalThis.EstudioPopupAbrir = async (url) => chrome.tabs.create({ url, windowId: await browserWindow() });
  const linha = document.createElement("div"); linha.className = "janela-opcoes";
  const info = document.createElement("span"); info.textContent = livre ? "Arraste pela barra da janela · ajuste pelas bordas" : "";
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "abrir-janela";
  btn.textContent = livre ? "Janela livre" : "↗ Abrir em janela"; btn.disabled = livre;
  btn.title = "Mover e redimensionar livremente";
  linha.append(info, btn); document.querySelector("body > header").after(linha);
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      const origem = await browserWindow(), base = chrome.runtime.getURL("popup.html");
      const existentes = await chrome.windows.getAll({ populate: true, windowTypes: ["popup"] });
      const existe = existentes.find((w) => w.tabs?.some((t) => {
        if (!t.url?.startsWith(base + "?")) return false;
        const u = new URL(t.url); return u.searchParams.get("janela") === "1" && Number(u.searchParams.get("origem")) === origem;
      }));
      if (existe) await chrome.windows.update(existe.id, { focused: true, state: "normal" });
      else {
        const r = await chrome.storage.local.get("companionJanelaTamanho"), d = r.companionJanelaTamanho || {};
        const width = Math.max(330, Math.min(Number(d.width) || 400, Math.max(330, screen.availWidth)));
        const height = Math.max(380, Math.min(Number(d.height) || 680, Math.max(380, screen.availHeight)));
        await chrome.windows.create({ url: base + "?janela=1&origem=" + origem, type: "popup", focused: true, width, height });
      }
      window.close();
    } catch (e) { info.textContent = e.message || "Não foi possível abrir a janela."; btn.disabled = false; }
  };
  if (livre) {
    let timer;
    window.addEventListener("resize", () => {
      clearTimeout(timer); timer = setTimeout(async () => {
        try { const w = await chrome.windows.getCurrent(); if (w.state === "normal") await chrome.storage.local.set({ companionJanelaTamanho: { width: w.width, height: w.height } }); } catch {}
      }, 350);
    });
  }
})();

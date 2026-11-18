/* Entrada independente: não altera os modos existentes do popup. */
(() => {
  const caixa = document.createElement("div"); caixa.className = "entrada-midias";
  const button = document.createElement("button"); button.type = "button"; button.textContent = "⇄ Transferir mídias do Telegram";
  const status = document.createElement("p"); status.setAttribute("role", "status");
  status.textContent = "Imagens, vídeos ou ambos. Você escolhe a quantidade.";
  caixa.append(button, status); document.querySelector("nav.modos").after(caixa);
  button.onclick = async () => {
    button.disabled = true;
    try {
      const ativa = globalThis.EstudioPopupAba ? await EstudioPopupAba() : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
      const winId = globalThis.EstudioPopupBrowserWindowId ? await EstudioPopupBrowserWindowId() : ativa?.windowId;
      const eK = (t) => { try { const u = new URL(t.url); return u.origin === "https://web.telegram.org" && u.pathname.startsWith("/k/"); } catch { return false; } };
      let tab = eK(ativa) ? ativa : (await chrome.tabs.query({ url: "https://web.telegram.org/k/*", windowId: winId })).find(eK);
      if (!tab) { await chrome.tabs.create({ url: "https://web.telegram.org/k/", windowId: winId }); status.textContent = "Entre no Telegram e clique novamente neste botão para abrir a transferência."; return; }
      await chrome.tabs.update(tab.id, { active: true });
      let r; try { r = await chrome.tabs.sendMessage(tab.id, { tipo: "ESTUDIO_ABRIR_MIDIAS_TELEGRAM" }); } catch {}
      if (!r?.ok) {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["telegram-midias-core.js", "telegram-midias.js"] });
        r = await chrome.tabs.sendMessage(tab.id, { tipo: "ESTUDIO_ABRIR_MIDIAS_TELEGRAM" });
      }
      if (!r?.ok) throw Error("Recarregue a aba do Telegram e tente novamente.");
      status.textContent = "Painel aberto no canto inferior esquerdo do Telegram.";
    } catch (e) { status.textContent = e.message || "Não foi possível abrir o painel. Recarregue o Telegram e tente novamente."; }
    finally { button.disabled = false; }
  };
})();

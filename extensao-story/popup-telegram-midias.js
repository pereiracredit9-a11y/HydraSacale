/* Entrada independente: não altera os modos existentes do popup. */
(() => {
  const caixa = document.createElement("div"); caixa.style.cssText = "margin:14px 22px 0;padding:12px;border:1px solid #ffffff18;border-radius:12px;background:#ffffff04";
  const button = document.createElement("button"); button.type = "button"; button.textContent = "⇄ Transferir imagens e vídeos do Telegram";
  button.style.cssText = "width:100%;font-size:11px;border-radius:8px;text-align:left";
  const status = document.createElement("p"); status.setAttribute("role", "status"); status.style.cssText = "font-size:10px;line-height:1.5;color:#a3b1ca;margin:8px 0 0";
  status.textContent = "Escolha os grupos, os tipos de mídia e a quantidade. Os originais são mantidos.";
  caixa.append(button, status); document.querySelector("nav.modos").after(caixa);
  button.onclick = async () => {
    button.disabled = true;
    try {
      const [ativa] = await chrome.tabs.query({ active: true, currentWindow: true });
      const eK = (t) => { try { const u = new URL(t.url); return u.origin === "https://web.telegram.org" && u.pathname.startsWith("/k/"); } catch { return false; } };
      let tab = eK(ativa) ? ativa : (await chrome.tabs.query({ url: "https://web.telegram.org/k/*", currentWindow: true })).find(eK);
      if (!tab) { await chrome.tabs.create({ url: "https://web.telegram.org/k/" }); status.textContent = "Entre no Telegram e clique novamente neste botão para abrir a transferência."; return; }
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

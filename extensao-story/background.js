chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!["ESTUDIO_CHECK_INSTAGRAM_SESSION", "ESTUDIO_PREPARAR_STORY_COM_LINK", "ESTUDIO_PUBLICAR_STORY"].includes(msg.tipo)) return false;

  (async () => {
    const tabs = await chrome.tabs.query({ url: ["https://www.instagram.com/*", "https://instagram.com/*"] });
    const tab = tabs.find((item) => item.active) || tabs[0];
    if (!tab?.id) {
      return { ok: false, sessionLooksActive: false, note: "Abra o Instagram numa aba e entre na conta que deseja usar." };
    }

    try {
      if (msg.tipo !== "ESTUDIO_CHECK_INSTAGRAM_SESSION") await chrome.tabs.update(tab.id, { active: true });
      const resultado = await chrome.tabs.sendMessage(tab.id, msg);
      return resultado || { ok: false, note: "A aba do Instagram não respondeu. Atualize a página e tente novamente." };
    } catch {
      return { ok: false, note: "Atualize a aba do Instagram para carregar o Companion." };
    }
  })().then(sendResponse, (error) => sendResponse({ ok: false, note: error?.message || "Falha ao comunicar com o Instagram." }));

  return true;
});

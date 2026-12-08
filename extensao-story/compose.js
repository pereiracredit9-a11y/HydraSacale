// Documento offscreen: monta a mídia do Story quando não existe aba do Instagram.
(() => {
  const ALVO = "estudio-offscreen-compose";
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.tipo !== "ESTUDIO_OFFSCREEN_COMPOR" || msg?.alvo !== ALVO) return false;
    (async () => {
      const composed = await EstudioStoryComposer.compose(msg.draft);
      return { ok: true, composed };
    })().then(sendResponse, e => sendResponse({ ok: false, note: e?.message || "Não foi possível montar o Story." }));
    return true;
  });
  // avisa o service worker que a página está pronta (a primeira mensagem pode se perder no boot)
  chrome.runtime.sendMessage({ tipo: "ESTUDIO_OFFSCREEN_PRONTO", alvo: ALVO }).catch(() => { });
})();

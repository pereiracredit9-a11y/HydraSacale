// Monta o Story num documento offscreen: funciona sem aba do Instagram e com o popup fechado.
(() => {
  const ALVO = "estudio-offscreen-compose";
  let pendente = null;

  async function garantir() {
    let existe = false;
    try { existe = await chrome.offscreen.hasDocument(); } catch { existe = false; }
    if (existe) return;
    if (pendente) return pendente;
    pendente = chrome.offscreen.createDocument({
      url: "compose.html", reasons: ["BLOBS"],
      justification: "Montar o Story padrão (mídia + sticker de link) sem abrir aba do Instagram.",
    }).catch(e => { if (!/single offscreen/i.test(String(e?.message || e))) throw e; }).finally(() => { pendente = null; });
    return pendente;
  }

  async function compor(draft) {
    await garantir();
    let ultimo = null;
    for (let i = 0; i < 3; i++) {
      try {
        const r = await chrome.runtime.sendMessage({ tipo: "ESTUDIO_OFFSCREEN_COMPOR", alvo: ALVO, draft });
        if (r?.ok && r.composed) return r.composed;
        ultimo = r?.note || "Não foi possível montar o Story.";
      } catch (e) { ultimo = e?.message || String(e); }
      await new Promise(r => setTimeout(r, 400));
    }
    throw Error(ultimo || "Não foi possível montar o Story.");
  }

  globalThis.EstudioStoryOffscreen = { compor };
})();

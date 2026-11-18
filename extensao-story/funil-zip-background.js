/* Salva o ZIP do funil gravado no Telegram Web. O usuário escolhe a pasta na janela de salvar do Chrome.
 * Aceita apenas blob: criado pela própria página do Telegram Web, vindo do script de captura desta extensão. */
(() => {
  const nomeSeguro = (v) => String(v || "funil").normalize("NFKC").replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").replace(/^[.\s]+|[.\s]+$/g, "").slice(0, 80) || "funil";
  chrome.runtime.onMessage.addListener((m, sender, responder) => {
    if (m?.tipo !== "ESTUDIO_FUNIL_ZIP") return false;
    (async () => {
      let origemOk = false;
      try { origemOk = sender.id === chrome.runtime.id && Number.isInteger(sender.tab?.id) && new URL(sender.url).origin === "https://web.telegram.org"; } catch { /* origem inválida */ }
      if (!origemOk) throw Error("Origem não autorizada.");
      if (!/^blob:https:\/\/web\.telegram\.org\//.test(String(m.url || ""))) throw Error("Arquivo não permitido.");
      const id = await chrome.downloads.download({ url: m.url, filename: "Seu Estudio/Funis/" + nomeSeguro(m.nome) + ".zip", saveAs: true, conflictAction: "uniquify" });
      return { ok: true, id };
    })().then(responder, (e) => responder({ ok: false, erro: e.message || "Não consegui salvar o arquivo." }));
    return true;
  });
  globalThis.EstudioFunilZip = { nomeSeguro };
})();

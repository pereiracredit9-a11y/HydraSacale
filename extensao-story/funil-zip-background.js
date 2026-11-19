/* Salva o ZIP do funil gravado no Telegram Web. O usuário escolhe a pasta na janela de salvar do Chrome.
 * Aceita apenas blob: criado pela própria página do Telegram Web, vindo do script de captura desta extensão. */
(() => {
  const nomeSeguro = (v) => String(v || "funil").normalize("NFKC").replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").replace(/^[.\s]+|[.\s]+$/g, "").slice(0, 80) || "funil";
  // Nome do arquivo: o Chrome usa o endereço blob (um código aleatório) se ninguém decidir o nome na hora de salvar.
  // ATENÇÃO: o Chrome aceita UM único ouvinte de downloads.onDeterminingFilename por extensão; quem o registra é o
  // telegram-downloads.js, que consulta globalThis.EstudioFunilZip.nome(url). Não registre outro aqui.
  const nomes = new Map();
  chrome.runtime.onMessage.addListener((m, sender, responder) => {
    if (m?.tipo !== "ESTUDIO_FUNIL_ZIP") return false;
    (async () => {
      let origemOk = false;
      try { origemOk = sender.id === chrome.runtime.id && Number.isInteger(sender.tab?.id) && new URL(sender.url).origin === "https://web.telegram.org"; } catch { /* origem inválida */ }
      if (!origemOk) throw Error("Origem não autorizada.");
      if (!/^blob:https:\/\/web\.telegram\.org\//.test(String(m.url || ""))) throw Error("Arquivo não permitido.");
      const arquivo = "Seu Estudio/Funis/" + nomeSeguro(m.nome) + ".zip";
      nomes.set(m.url, arquivo); setTimeout(() => nomes.delete(m.url), 120000);
      const id = await chrome.downloads.download({ url: m.url, filename: arquivo, saveAs: true, conflictAction: "uniquify" });
      return { ok: true, id };
    })().then(responder, (e) => responder({ ok: false, erro: e.message || "Não consegui salvar o arquivo." }));
    return true;
  });
  globalThis.EstudioFunilZip = { nomeSeguro, possui: (url) => nomes.has(url), nome: (url) => nomes.get(url) || "" };
})();

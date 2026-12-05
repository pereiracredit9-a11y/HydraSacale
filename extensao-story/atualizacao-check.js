// Confere no Hydra Scale se há uma versão nova do Companion (ao abrir o Chrome, ao instalar e a cada 30 min).
// O resultado fica em chrome.storage.local: o aviso dourado (atualizacao-aviso.js) aparece sozinho em todas as abas.
(() => {
  const CHAVE = "companionAtualizacao", ALARME = "companion-atualizacao";
  const ORIGENS = ["https://www.hydrascale.com.br", "https://hydrascale.vercel.app", "https://hydra-sacale.vercel.app"];
  const comparar = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; } return 0; };
  let rodando = null;
  async function checar() {
    if (rodando) return rodando;
    rodando = (async () => {
      const atual = chrome.runtime.getManifest().version;
      for (const origem of ORIGENS) {
        try {
          const r = await fetch(origem + "/api/extensao-story/versao", { cache: "no-store" });
          if (!r.ok) continue;
          const d = await r.json();
          if (!/^\d+\.\d+\.\d+$/.test(d?.versao || "")) continue;
          const nova = comparar(d.versao, atual) > 0 ? { versao: d.versao, rotulo: String(d.rotulo || d.versao).slice(0, 40), url: origem + "/api/extensao-story/download?v=" + d.versao, atual, em: Date.now() } : null;
          if (nova) await chrome.storage.local.set({ [CHAVE]: nova }); else await chrome.storage.local.remove(CHAVE);
          await chrome.action?.setBadgeText?.({ text: nova ? "NOVO" : "" });
          if (nova) await chrome.action?.setBadgeBackgroundColor?.({ color: "#D4A017" });
          return nova;
        } catch {}
      }
      return undefined;
    })().finally(() => { rodando = null; });
    return rodando;
  }
  chrome.alarms?.get?.(ALARME)?.then?.((a) => { if (!a) chrome.alarms.create(ALARME, { delayInMinutes: 1, periodInMinutes: 30 }); })?.catch?.(() => {});
  chrome.alarms?.onAlarm?.addListener?.((a) => { if (a.name === ALARME) checar(); });
  chrome.runtime?.onStartup?.addListener?.(() => { checar(); });
  chrome.runtime?.onInstalled?.addListener?.(() => { checar(); });
  globalThis.EstudioAtualizacao = { checar, comparar };
})();

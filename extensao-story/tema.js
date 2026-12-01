/* A extensão segue o tema escolhido no painel. O content-bridge grava `temaPlataforma`; aqui as telas se vestem. */
(() => {
  const CHAVE = "temaPlataforma", PADRAO = "monobots";
  const MARCA = { mono: "mono-marca.svg", outro: "logo.png" };
  // [seletor, forma, cor, tamanho]: onde cada bonequinho entra nas telas da extensão.
  const BONECOS = [
    ["#passoBusca .num", "nuvem", "#14a8dc", 46], ["#passoOpcoes .num", "triangulo", "#e8ad00", 46],
    ["main > .hero", "bolha", "#4fbf26", 84], ["#providerIcon", "gota", "#9a55e8", 72],
  ];
  const raiz = document.documentElement;
  let tema = PADRAO;
  try { tema = localStorage.getItem(CHAVE) || PADRAO; } catch {}

  function vestir() {
    const mono = tema === "monobots";
    raiz.dataset.tema = mono ? "monobots" : "outro";
    for (const folha of document.querySelectorAll('link[href="mono-bots.css"], link[href="mono-paginas.css"]')) folha.disabled = !mono;
    for (const img of document.querySelectorAll('img[src="logo.png"], img[src="mono-marca.svg"]')) {
      const certa = mono ? MARCA.mono : MARCA.outro;
      if (img.getAttribute("src") !== certa) img.setAttribute("src", certa);
    }
    const desenho = globalThis.EstudioMonoDesenho;
    for (const [seletor, forma, cor, px] of BONECOS) {
      const lugar = document.querySelector(seletor); if (!lugar?.querySelector) continue;
      const boneco = lugar.querySelector(":scope > .mt-boneco");
      if (!mono) boneco?.remove();
      else if (!boneco && desenho) { const b = desenho.criarBot(forma, cor, px); b.classList.add("mt-boneco"); lugar.prepend(b); }
    }
  }

  function pronto() {
    // O popup (com .mb-palco) já tem folha e bonequinhos próprios.
    if (!document.querySelector(".mb-palco")) {
      // a folha entra por último no documento, para valer sobre as de cada tela
      const folha = document.createElement("link"); folha.rel = "stylesheet"; folha.href = "mono-paginas.css";
      document.head.append(folha);
      if (!globalThis.EstudioMonoDesenho) { const s = document.createElement("script"); s.src = "mono-desenho.js"; s.onload = vestir; document.body.append(s); }
      // a tela de ativação e os cartões aparecem depois: veste o que chegar
      let pendente = false;
      new MutationObserver(() => { if (!pendente) { pendente = true; requestAnimationFrame(() => { pendente = false; vestir(); }); } }).observe(document.body, { childList: true, subtree: true });
    }
    vestir();
  }
  raiz.dataset.tema = tema === "monobots" ? "monobots" : "outro";
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pronto, { once: true }); else pronto();

  function mudar(novo) { if (!novo || novo === tema) return; tema = novo; try { localStorage.setItem(CHAVE, novo); } catch {} vestir(); }
  globalThis.chrome?.storage?.local?.get(CHAVE)?.then((r) => mudar(r?.[CHAVE]))?.catch(() => {});
  globalThis.chrome?.storage?.onChanged?.addListener((mudancas, area) => { if (area === "local") mudar(mudancas[CHAVE]?.newValue); });
})();

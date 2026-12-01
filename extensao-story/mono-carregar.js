/* Decoração só depois da janela pronta e pintada: nada do Mono Bots participa da abertura. */
addEventListener("load", () => {
  if (globalThis.document?.documentElement?.dataset?.tema === "outro") return;
  const ocioso = globalThis.requestIdleCallback || ((f) => setTimeout(f, 50));
  requestAnimationFrame(() => requestAnimationFrame(() => ocioso(() => {
    for (const nome of ["mono-desenho.js", "mono-bots.js"]) { const s = document.createElement("script"); s.src = nome; s.async = false; document.body.append(s); }
  }, { timeout: 800 })));
}, { once: true });

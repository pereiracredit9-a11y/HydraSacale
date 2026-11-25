// Expansão da bio, compartilhada pela página publicada e pela prévia do editor.
export function iniciarDescricaoBio(doc = document) {
  const texto = doc.getElementById("bioDescricao"), botao = doc.querySelector("[data-bio-ler-mais]");
  if (!texto || !botao) return;
  const medir = () => {
    if (botao.getAttribute("aria-expanded") !== "true") botao.hidden = texto.scrollHeight <= texto.clientHeight + 1;
  };
  botao.addEventListener("click", () => {
    const aberta = botao.getAttribute("aria-expanded") !== "true";
    texto.classList.toggle("bio-descricao-aberta", aberta);
    botao.setAttribute("aria-expanded", String(aberta));
    botao.textContent = aberta ? "Ler menos" : "Ler mais";
  });
  medir();
  doc.fonts?.ready.then(medir);
  const Observer = doc.defaultView?.ResizeObserver;
  if (Observer) new Observer(medir).observe(texto);
}

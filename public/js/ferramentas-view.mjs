import {CATEGORIAS, PROMPTS} from "./ferramentas-dados.mjs?v=1";
import {mascote} from "./mascote.mjs?v=4.191.0";
// Ferramentas de imagem: prompts prontos, com o modelo indicado, dica de uso e botão de copiar.
const CENAS = {
  "retrato-estudio": '<circle cx="12" cy="9" r="3.6"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0"/><path d="M3.5 5.5h4M16.5 5.5h4"/>',
  "produto-perfume": '<path d="M9 8h6v11a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z"/><path d="M10.5 8V5.5h3V8M10 3h4"/>',
  "rua-flash": '<path d="M3 20h18"/><path d="M6 20V9l4-3v14M14 20V7l4 3v10"/><path d="M8 11h.01M16 12h.01"/>',
  "cafe-flatlay": '<path d="M4 8h11v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M15 10h2.5a2.5 2.5 0 0 1 0 5H15M7 3v2M11 3v2"/>',
  "moda-editorial": '<path d="M12 3 8 5 4 8l2 3 2-1v11h8V10l2 1 2-3-4-3z"/><path d="M9 5a3 3 0 0 0 6 0"/>',
  "comida-ad": '<path d="M4 9a8 8 0 0 1 16 0"/><path d="M4 12h16M5 16h14M7 20h10"/>',
  "academia": '<path d="M4 9v6M8 7v10M16 7v10M20 9v6M8 12h8"/>',
  "pet-estudio": '<circle cx="8" cy="7" r="2"/><circle cx="16" cy="7" r="2"/><circle cx="5.5" cy="13" r="1.8"/><circle cx="18.5" cy="13" r="1.8"/><path d="M12 11.5c2.6 0 4.6 2 4.6 4.2 0 2.3-2 4.3-4.6 4.3s-4.6-2-4.6-4.3c0-2.2 2-4.2 4.6-4.2Z"/>',
  "imovel": '<path d="M3 11 12 4l9 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
  "viagem": '<path d="M3 20c4-1 6-5 9-5s4 3 9 2"/><path d="M12 3c3 2 5 4 5 7 0 2-2 3-2 5M12 3C9 5 7 7 7 10c0 2 2 3 2 5"/>',
  "3d-personagem": '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  "antes-depois": '<path d="M12 3v18"/><path d="M4 8h5v8H4zM15 8h5v8h-5z" opacity=".55"/>',
};
const ETAPAS = [
  ["Abrir o modelo", "Gemini, ChatGPT, Nano Banana, Flux ou Midjourney. A etiqueta de cada cartão diz para qual ele foi escrito."],
  ["Anexar a foto", "Só quando o cartão pede referência. Uma foto nítida de frente, com boa luz, dá muito mais certo."],
  ["Colar e gerar", "Toque em Copiar prompt, cole no campo do modelo e troque o que estiver entre [colchetes] pelo seu."],
];
// Cada cartão é um case completo: a foto do resultado, o prompt que gerou e o botão de copiar.
// A foto é gerada com o próprio prompt (Flux) e vive em /img/biblioteca/<id>.jpg; sem foto,
// o bonequinho do Estúdio aparece no lugar — nada de quadrado quebrado.
const FOTO = (p) => `/img/biblioteca/${p.id}.jpg`;
if (typeof document !== "undefined")
  document.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || !img.classList.contains("ft-foto")) return;
      img.closest(".ft-capa")?.classList.add("ft-sem-foto");
      img.remove();
    },
    true
  );
function cartao(p, esc) {
  const dica = p.dica ? `<p class="ft-dica"><b>Dica</b> ${esc(p.dica)}</p>` : "";
  return `<article class="ft-card" data-prompt="${esc(p.texto)}">
    <div class="ft-capa" style="--ft-cor:${p.cor}">
      <span class="ft-capa-icone" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${CENAS[p.id] || CENAS["3d-personagem"]}</svg></span>
      ${mascote(p.forma, 96, "ft-capa-bot")}
      <img class="ft-foto" src="${FOTO(p)}" alt="Resultado de exemplo do prompt ${esc(p.titulo)}" loading="lazy" decoding="async" width="832" height="1040">
      <span class="ft-modelo">${esc(p.modelo)}</span>
      ${p.usaFoto ? '<span class="ft-foto-selo">usa sua foto</span>' : ""}
    </div>
    <div class="ft-corpo">
      <span class="ft-cat">${esc((CATEGORIAS.find(c => c[0] === p.cat) || [, p.cat])[1])}</span>
      <h2>${esc(p.titulo)}</h2>
      <p class="ft-resumo">${esc(p.resumo)}</p>
      ${dica}
      <details class="ft-prompt"><summary>Ver prompt completo</summary><pre>${esc(p.texto)}</pre></details>
      <button type="button" class="btn prim ft-copiar" data-acao="copiarPrompt"><span class="ft-copiar-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6.5A2.5 2.5 0 0 0 4 5.5v6A2.5 2.5 0 0 0 6.5 14"/></svg></span>Copiar prompt</button>
    </div>
  </article>`;
}
export function vFerramentas(S, esc) {
  const cat = CATEGORIAS.some(c => c[0] === S.ftCat) ? S.ftCat : "todas";
  const lista = cat === "todas" ? PROMPTS : PROMPTS.filter(p => p.cat === cat);
  return `<div class="ft">
  <header class="ft-topo">
    <div class="ft-topo-txt">
      <span class="ft-eyebrow">FERRAMENTAS / BIBLIOTECA POR CASE</span>
      <h1>Prompt bom é <em>atalho</em>.</h1>
      <p>Cada case traz a foto que o prompt entrega, o texto completo e o botão de copiar. Escolha o case, copie e cole no seu modelo de imagem — luz, lente, paleta e composição já vêm escritos.</p>
      <div class="ft-acoes"><span class="ft-selo">${PROMPTS.length} cases</span><span class="ft-selo">Gemini · ChatGPT · Nano Banana · Flux</span></div>
    </div>
    <div class="ft-cena" aria-hidden="true">${mascote("ideia", 100, "ft-bot-grande")}${mascote("acervo", 64, "ft-bot-par")}<span class="ft-fala">Copie, cole, gere.</span></div>
  </header>

  <section class="ft-como" aria-label="Como usar um prompt">
    ${ETAPAS.map(([t, d], i) => `<div class="ft-passo"><span class="ft-passo-n">0${i + 1}</span><div><b>${t}</b><p>${esc(d)}</p></div></div>`).join("")}
  </section>

  <nav class="ft-cats" aria-label="Categorias de prompt">
    ${CATEGORIAS.map(([id, nome]) => `<button type="button" class="ft-cat-btn" data-acao="ftCategoria" data-cat="${id}" aria-pressed="${cat === id}">${nome}</button>`).join("")}
  </nav>

  <div class="ft-grade">${lista.map(p => cartao(p, esc)).join("")}</div>
  <p class="ft-nota">As fotos de exemplo foram geradas com o próprio prompt da biblioteca, sem retoque. O resultado muda com o modelo e com a sua foto de referência — o cartão diz quando a foto é necessária.</p>
  </div>`;
}

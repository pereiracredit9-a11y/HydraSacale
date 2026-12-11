// Seletor de lista próprio: o <select> nativo muda de visual a cada sistema e
// abre aquele menu cinza do Windows. Aqui é botão + lista com o mesmo desenho
// do resto do painel, teclado de verdade e o valor guardado num input oculto —
// quem já lia [name="..."] continua lendo igual.

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// opcoes: [{v, t, sub?, desabilitado?, iso?}] — "iso" desenha a bandeira do país.
// "busca: true" (ou listas com mais de 25 itens) abre com uma lupa para filtrar.
const bandeira = (iso) =>
  iso
    ? `<img class="sel-bandeira" src="https://flagcdn.com/w40/${String(iso).toLowerCase()}.png" width="20" height="14" alt="" loading="lazy" onerror="this.remove()" />`
    : "";

export function seletor({ nome, valor = "", opcoes = [], vazio = "Nenhuma opção", classe = "", id = "", busca = false }) {
  const lista = Array.isArray(opcoes) ? opcoes : [];
  const atual = lista.find((o) => String(o.v) === String(valor)) || lista.find((o) => !o.desabilitado);
  const rotulo = atual ? atual.t : vazio;
  const procura = busca === true || lista.length > 25;
  return `<div class="sel ${classe}" data-sel data-aberto="0"${procura ? ' data-busca="1"' : ""}>
    <button type="button" class="sel-botao" aria-haspopup="listbox" aria-expanded="false">
      ${bandeira(atual?.iso)}
      <span class="sel-rotulo">${esc(rotulo)}</span>
      <svg class="sel-seta" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </button>
    <input type="hidden" name="${esc(nome)}"${id ? ` id="${esc(id)}"` : ""} value="${esc(atual ? atual.v : "")}" />
    <div class="sel-menu" hidden>
      ${
        procura
          ? `<label class="sel-procurar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg><input type="search" class="sel-filtro" placeholder="Pesquisar" autocomplete="off" spellcheck="false" aria-label="Pesquisar ${esc(nome)}" /></label>`
          : ""
      }
      <ul class="sel-lista" role="listbox" tabindex="-1">
        ${lista
          .map(
            (o) =>
              `<li role="option" class="sel-opcao" data-v="${esc(o.v)}" aria-selected="${o === atual}"${o.desabilitado ? ' aria-disabled="true"' : ""}>
                ${bandeira(o.iso)}
                <span class="sel-texto"><b>${esc(o.t)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ""}</span>
                <svg class="sel-marca" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg>
              </li>`
          )
          .join("")}
      </ul>
      <p class="sel-vazio" hidden>Nenhum resultado.</p>
    </div>
  </div>`;
}

let instalado = false;

function raizDo(el) {
  return el?.closest?.("[data-sel]") || null;
}

function fechar(todos = true) {
  for (const sel of document.querySelectorAll("[data-sel][data-aberto='1']")) {
    if (!todos && sel.contains(document.activeElement)) continue;
    sel.dataset.aberto = "0";
    sel.querySelector(".sel-botao")?.setAttribute("aria-expanded", "false");
    const menu = sel.querySelector(".sel-menu");
    if (menu) menu.hidden = true;
  }
}

// Lupa do seletor: filtra pelo nome e pelo código (sem acento, sem caixa).
function filtrar(sel, termo) {
  const limpo = (t) =>
    String(t || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  const alvo = limpo(termo);
  let visiveis = 0;
  for (const op of sel.querySelectorAll(".sel-opcao")) {
    const ok = !alvo || limpo(op.textContent).includes(alvo);
    op.hidden = !ok;
    if (ok) visiveis++;
  }
  const vazio = sel.querySelector(".sel-vazio");
  if (vazio) vazio.hidden = visiveis > 0;
  const lista = sel.querySelector(".sel-lista");
  if (lista) lista.scrollTop = 0;
}

function abrir(sel) {
  fechar();
  const menu = sel.querySelector(".sel-menu");
  if (!menu) return;
  sel.dataset.aberto = "1";
  sel.querySelector(".sel-botao")?.setAttribute("aria-expanded", "true");
  menu.hidden = false;
  const lupa = menu.querySelector(".sel-filtro");
  if (lupa) {
    lupa.value = "";
    filtrar(sel, "");
    lupa.focus({ preventScroll: true });
    return;
  }
  const lista = sel.querySelector(".sel-lista");
  const marcado = lista?.querySelector('[aria-selected="true"]:not([aria-disabled="true"])') || lista?.querySelector(".sel-opcao:not([aria-disabled])");
  (marcado || lista).focus?.({ preventScroll: true });
  marcado?.scrollIntoView?.({ block: "nearest" });
}

function escolher(op) {
  const sel = raizDo(op);
  if (!sel) return;
  const input = sel.querySelector('input[type="hidden"]');
  const rotulo = sel.querySelector(".sel-rotulo");
  if (!input || !rotulo) return;
  const opcoes = [...sel.querySelectorAll(".sel-opcao")];
  for (const o of opcoes) o.setAttribute("aria-selected", String(o === op));
  input.value = op.dataset.v || "";
  rotulo.textContent = op.querySelector(".sel-texto b")?.textContent || op.textContent.trim();
  // A bandeira do país acompanha a escolha (some quando a opção não tem bandeira).
  const botao = sel.querySelector(".sel-botao");
  if (botao) {
    botao.querySelector(".sel-bandeira")?.remove();
    const nova = op.querySelector("img.sel-bandeira");
    if (nova) botao.insertAdjacentHTML("afterbegin", nova.outerHTML);
  }
  fechar();
  sel.querySelector(".sel-botao")?.focus({ preventScroll: true });
  // Avisa quem escutava o <select>: mesmo evento "change", mesmo nome de campo.
  input.dispatchEvent(new Event("change", { bubbles: true }));
  const lupa = sel.querySelector(".sel-filtro");
  if (lupa) {
    lupa.value = "";
    filtrar(sel, "");
  }
}

function mover(sel, passo) {
  const lista = sel.querySelector(".sel-lista");
  if (!lista) return;
  const opcoes = [...lista.querySelectorAll(".sel-opcao:not([aria-disabled='true']):not([hidden])")];
  if (!opcoes.length) return;
  // Vindo da lupa (ou do botão), o primeiro passo cai na opção marcada — não pula uma.
  if (!document.activeElement?.closest?.(".sel-lista")) {
    const inicial = lista.querySelector('[aria-selected="true"]:not([hidden])') || opcoes[0];
    inicial.focus({ preventScroll: true });
    inicial.scrollIntoView?.({ block: "nearest" });
    return;
  }
  const atual = document.activeElement.classList.contains("sel-opcao") ? document.activeElement : opcoes[0];
  const i = Math.max(0, opcoes.indexOf(atual));
  const alvo = opcoes[Math.min(opcoes.length - 1, Math.max(0, i + passo))];
  alvo.focus({ preventScroll: true });
  alvo.scrollIntoView?.({ block: "nearest" });
}

export function instalarSeletores() {
  if (instalado) return;
  instalado = true;

  document.addEventListener("click", (ev) => {
    const botao = ev.target.closest(".sel-botao");
    if (botao) {
      const sel = raizDo(botao);
      if (sel) sel.dataset.aberto === "1" ? fechar() : abrir(sel);
      return;
    }
    const opcao = ev.target.closest(".sel-opcao");
    if (opcao) {
      if (opcao.getAttribute("aria-disabled") === "true") return;
      escolher(opcao);
      return;
    }
    if (!ev.target.closest("[data-sel]")) fechar();
  });

  document.addEventListener("input", (ev) => {
    const campo = ev.target.closest?.(".sel-filtro");
    if (!campo) return;
    const sel = raizDo(campo);
    if (sel) filtrar(sel, campo.value);
  });

  document.addEventListener("keydown", (ev) => {
    const sel = raizDo(ev.target);
    if (!sel) return;
    if (ev.key === "Enter" && ev.target.classList.contains("sel-filtro")) {
      const primeira = sel.querySelector('.sel-opcao:not([hidden]):not([aria-disabled="true"])');
      if (primeira) {
        ev.preventDefault();
        escolher(primeira);
      }
      return;
    }
    if (ev.key === "Escape") {
      fechar();
      sel.querySelector(".sel-botao")?.focus({ preventScroll: true });
      return;
    }
    const aberto = sel.dataset.aberto === "1";
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      if (!aberto) return abrir(sel);
      mover(sel, ev.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (ev.key === "Home" || ev.key === "End") {
      if (!aberto) return;
      ev.preventDefault();
      const opcoes = [...sel.querySelectorAll(".sel-lista .sel-opcao:not([aria-disabled='true'])")];
      (ev.key === "Home" ? opcoes[0] : opcoes[opcoes.length - 1])?.focus({ preventScroll: true });
      return;
    }
    if (ev.key === "Enter" || ev.key === " ") {
      if (!aberto) return;
      const opcao = document.activeElement?.closest?.(".sel-opcao");
      if (opcao) {
        ev.preventDefault();
        escolher(opcao);
      }
      return;
    }
  });

  document.addEventListener("focusin", (ev) => {
    const sel = raizDo(ev.target);
    if (sel && sel.dataset.aberto === "1" && ev.target.closest?.(".sel-lista")) return;
  });
}

export function selValor(nome) {
  return document.querySelector(`[data-sel] input[name="${nome}"]`)?.value || "";
}

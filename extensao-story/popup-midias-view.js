/* Uma única janela para Criador, Tracker e Mídias. */
(() => {
  const tab = document.createElement("button"); tab.type = "button"; tab.dataset.modo = "midias"; tab.textContent = "Mídias";
  document.querySelector(".modos").append(tab);
  const view = document.createElement("div"); view.id = "modoMidias"; view.className = "corpo mm"; view.hidden = true;
  view.innerHTML = `<div class="mm-topo"><span class="eyebrow">TELEGRAM / TRANSFERÊNCIA</span><h2>Transferir mídias</h2><button id="mm-conectar" type="button">Conectar Telegram</button></div>
  <div class="mm-grupos"><div class="mm-campo"><span>Origem</span><details id="mm-origem-menu" class="mm-menu"><summary><span id="mm-origem">Escolher grupo</span><i>⌄</i></summary><div class="mm-opcoes"><input data-busca="origem" placeholder="Buscar grupo…" aria-label="Buscar grupo de origem"><div id="mm-origem-lista"></div></div></details></div><div class="mm-campo"><span>Destino</span><details id="mm-destino-menu" class="mm-menu"><summary><span id="mm-destino">Escolher grupo</span><i>⌄</i></summary><div class="mm-opcoes"><input data-busca="destino" placeholder="Buscar grupo…" aria-label="Buscar grupo de destino"><div id="mm-destino-lista"></div></div></details></div></div>
  <div class="mm-grupos-nota"><span id="mm-grupos-total">Conecte o Telegram Web K para identificar seus grupos.</span><button type="button" data-acao="grupos">Buscar mais grupos</button></div>
  <fieldset class="mm-filtros"><legend>O que copiar</legend><div role="group" aria-label="Tipos de mídia"><button type="button" data-filtro="ambos" aria-pressed="true">Tudo</button><button type="button" data-filtro="imagem" aria-pressed="false">Imagens</button><button type="button" data-filtro="video" aria-pressed="false">Vídeos</button></div></fieldset>
  <label class="mm-quantidade">Quantidade<input id="mm-quantidade" type="number" min="1" step="1" inputmode="numeric" placeholder="Todas as encontradas"><small>Sem teto total. O Telegram recebe em lotes menores.</small></label>
  <div class="mm-stats"><div><small>ENCONTRADAS</small><b id="mm-encontradas">0</b></div><div><small>ESCOLHIDAS</small><b id="mm-escolhidas">0</b></div><div><small>CONFIRMADAS*</small><b id="mm-confirmadas">0</b></div></div><p class="mm-nota" id="mm-tipos"></p><progress id="mm-progresso" max="1" value="0"></progress>
  <div class="actions"><button data-acao="carregar" type="button">Carregar mídias</button><button data-acao="pausar" type="button" hidden>Pausar</button><button data-acao="iniciar" class="primary" type="button">Iniciar envio</button></div><p class="mm-nota">Prepara o lote e abre o encaminhamento. Confirme o destino no Telegram.</p>
  <div id="mm-revisao" class="mm-revisao" hidden><b id="mm-lote"></b><label><input id="mm-conferi" type="checkbox">Conferi que o lote inteiro chegou ao destino.</label><div class="actions"><button data-acao="confirmar" type="button">Confirmar recebimento*</button><button data-acao="liberar" type="button">Não enviei este lote</button></div></div>
  <p id="mm-status" role="status" aria-live="polite">Conecte a aba do Telegram para começar.</p><details class="tracker-tools"><summary>Como funciona e limites</summary><p>Use conteúdo que você pode redistribuir. Os originais são mantidos e as restrições de encaminhamento são respeitadas. Os grupos e canais encontrados dependem da conta e da pasta abertas no Telegram. Abra a pasta Todos para procurar os demais. A contagem inclui o histórico encontrado, não um total confirmado pelo servidor. O envio final é confirmado no Telegram. *Recebimento conferido manualmente por você. Lotes pendentes não são repetidos automaticamente.</p></details><div class="mm-rodape"><button type="button" id="mm-abrir-telegram">Abrir Telegram ↗</button><button type="button" data-acao="limpar">Nova transferência</button></div>`;
  document.querySelector("body > footer").before(view);
  const $ = id => document.getElementById(id);
  let telegramTab = null, ultimo = null, filtro = "ambos", solicitando = false, erroLocal = "", opcoesTimer, gruposMarca = "", sessaoVista = null, focarEncaminhamento = false;
  tab.onclick = () => trocarModo("midias");
  function status(t, erro = false) { $("mm-status").textContent = t; $("mm-status").dataset.error = String(erro); }
  async function conectar() {
    const win = await EstudioPopupBrowserWindowId();
    const eK = t => { try { const u = new URL(t.url); return u.origin === "https://web.telegram.org" && u.pathname.startsWith("/k/") && t.windowId === win; } catch { return false; } };
    if (telegramTab) { try { const t = await chrome.tabs.get(telegramTab); if (eK(t)) return t; } catch {} telegramTab = null; }
    const ativa = await EstudioPopupAba(), todas = await chrome.tabs.query({ url: "https://web.telegram.org/k/*", windowId: win });
    const t = eK(ativa) ? ativa : todas.length === 1 ? todas[0] : null;
    if (!t) throw Error(todas.length > 1 ? "Há várias abas do Telegram. Ative a aba desejada e conecte novamente." : "Abra o Telegram Web K, entre na sua conta e conecte a aba.");
    telegramTab = t.id; return t;
  }
  async function pedir(acao, extra = {}) {
    const t = await conectar(), msg = { tipo: "ESTUDIO_MIDIAS_ACAO", acao, ...extra };
    let r; try { r = await chrome.tabs.sendMessage(t.id, msg); } catch {}
    if (!r) { await chrome.scripting.executeScript({ target: { tabId: t.id }, files: ["telegram-midias-core.js", "telegram-midias.js"] }); r = await chrome.tabs.sendMessage(t.id, msg); }
    if (!r?.ok) throw Error(r?.erro || "Atualize a extensão e recarregue o Telegram (F5).");
    return r.estado;
  }
  function grupos(e) {
    const marca = JSON.stringify(e.grupos); if (marca === gruposMarca) return; gruposMarca = marca;
    for (const campo of ["origem", "destino"]) {
      const lista = $("mm-" + campo + "-lista"); lista.replaceChildren();
      for (const g of e.grupos || []) {
        const btn = document.createElement("button"); btn.type = "button"; btn.dataset.peer = g.id; btn.dataset.campo = campo; btn.title = "Grupo/canal " + g.id; btn.textContent = g.nome;
        btn.onclick = () => { $("mm-" + campo + "-menu").open = false; executar("grupo", { id: g.id, campo }); }; lista.append(btn);
      }
      if (!e.grupos?.length) { const p = document.createElement("p"); p.textContent = "Abra a pasta Todos no Telegram e clique em Buscar mais grupos."; lista.append(p); }
    }
  }
  function pintar(e) {
    if (!e) return;
    if (sessaoVista !== e.sessao) {
      sessaoVista = e.sessao; erroLocal = ""; gruposMarca = ""; focarEncaminhamento = false;
      clearTimeout(opcoesTimer); $("mm-quantidade").value = e.quantidade; $("mm-conferi").checked = false;
      view.querySelectorAll("[data-busca]").forEach(input => input.value = ""); view.querySelectorAll("details.mm-menu").forEach(d => d.open = false);
    }
    ultimo = e; filtro = e.filtro;
    for (const campo of ["origem", "destino"]) { $("mm-" + campo).textContent = e[campo]?.nome || "Escolher grupo"; $("mm-" + campo).title = e[campo]?.id || ""; }
    if (document.activeElement !== $("mm-quantidade")) $("mm-quantidade").value = e.quantidade;
    view.querySelectorAll("[data-filtro]").forEach(b => { b.setAttribute("aria-pressed", String(b.dataset.filtro === filtro)); b.disabled = e.ativo || !!e.lote || !e.carregado; });
    $("mm-quantidade").disabled = e.ativo || !!e.lote || !e.carregado;
    for (const id of ["encontradas", "escolhidas", "confirmadas"]) $("mm-" + id).textContent = Number(e.stats[id] || 0).toLocaleString("pt-BR");
    $("mm-tipos").textContent = `${e.stats.imagens} imagens · ${e.stats.videos} vídeos · busca: ${e.busca}`;
    $("mm-progresso").max = Math.max(1, e.stats.escolhidas); $("mm-progresso").value = e.stats.confirmadas;
    $("mm-grupos-total").textContent = `${e.grupos?.length || 0} grupos/canais identificados na lista aberta.`;
    $("mm-conectar").textContent = "Reconectar aba"; grupos(e);
    view.querySelectorAll("[data-acao]").forEach(b => { const a = b.dataset.acao; b.disabled = solicitando || !e.carregado || (a !== "pausar" && e.ativo) || (e.lote && ["origem", "destino", "carregar", "preparar", "grupos", "limpar"].includes(a)); });
    view.querySelector('[data-acao="carregar"]').disabled ||= !e.origem;
    const iniciar = view.querySelector('[data-acao="iniciar"]');
    iniciar.disabled ||= !e.origem || !e.destino || e.stats.escolhidas <= e.stats.confirmadas || (e.lote && e.lote.fase !== "selecionado");
    iniciar.textContent = e.ativo ? "Aguarde…" : e.lote?.fase === "conferir" ? "Aguardando confirmação no Telegram" : "Iniciar envio";
    view.querySelector('[data-acao="pausar"]').hidden = !e.ativo;
    $("mm-revisao").hidden = !e.lote;
    if (focarEncaminhamento && e.lote?.fase === "conferir" && e.lote.completo) {
      focarEncaminhamento = false;
      EstudioPopupBrowserWindowId().then(async id => { await chrome.tabs.update(telegramTab, { active: true }); await chrome.windows.update(id, { focused: true }); }).catch(() => {});
    }
    $("mm-lote").textContent = e.lote ? `${e.lote.selecionadas}/${e.lote.quantidade} mídias · ${e.destino?.nome}${e.lote.completo ? "" : " · seleção incompleta"}` : "";
    view.querySelector('[data-acao="confirmar"]').disabled ||= !e.lote?.completo || !$("mm-conferi").checked;
    if (!erroLocal) status(e.texto, e.erro);
    view.querySelectorAll(".mm-opcoes button").forEach(b => b.disabled = e.ativo || !!e.lote);
  }
  async function atualizar() { if (view.hidden || solicitando) return; try { pintar(await pedir("estado")); } catch (e) { status(e.message, true); } }
  async function executar(acao, extra = {}) {
    if (solicitando) return; solicitando = true; erroLocal = "";
    try { if (["carregar", "iniciar"].includes(acao) && !ultimo?.lote) { clearTimeout(opcoesTimer); await pedir("opcoes", { filtro, quantidade: $("mm-quantidade").value }); } if (acao === "iniciar") focarEncaminhamento = true; if (acao === "confirmar") extra.conferido = $("mm-conferi").checked; pintar(await pedir(acao, extra)); if (["confirmar", "liberar"].includes(acao)) $("mm-conferi").checked = false; }
    catch (e) { erroLocal = e.message; status(e.message, true); }
    finally { solicitando = false; if (ultimo) pintar(ultimo); }
  }
  view.querySelectorAll("[data-acao]").forEach(b => b.onclick = () => executar(b.dataset.acao));
  view.querySelectorAll("[data-filtro]").forEach(b => b.onclick = () => executar("opcoes", { filtro: b.dataset.filtro, quantidade: $("mm-quantidade").value }));
  $("mm-quantidade").oninput = () => { clearTimeout(opcoesTimer); opcoesTimer = setTimeout(() => executar("opcoes", { filtro, quantidade: $("mm-quantidade").value }), 400); };
  $("mm-conferi").onchange = () => ultimo && pintar(ultimo);
  $("mm-conectar").onclick = () => { telegramTab = null; erroLocal = ""; atualizar(); };
  $("mm-abrir-telegram").onclick = () => EstudioPopupAbrir("https://web.telegram.org/k/").catch(e => status(e.message, true));
  view.querySelectorAll("[data-busca]").forEach(input => input.oninput = () => { const lista = $("mm-" + input.dataset.busca + "-lista"); lista.querySelectorAll("button").forEach(b => b.hidden = !b.textContent.toLowerCase().includes(input.value.trim().toLowerCase())); });
  view.addEventListener("keydown", e => { if (e.key === "Escape") view.querySelectorAll("details.mm-menu[open]").forEach(d => { d.open = false; d.querySelector("summary").focus(); }); });
  window.addEventListener("estudio-modo-midias", atualizar); setInterval(atualizar, 1000);
  chrome.storage.local.get("modoPopup").then(r => { if (r.modoPopup === "midias") trocarModo("midias"); }).catch(() => {});
})();

/* Mídias: arquivos originais via importador local autenticado. Nunca encaminha posts. */
(() => {
  const tab = document.createElement("button"); tab.type = "button"; tab.dataset.modo = "midias"; tab.textContent = "Mídias";
  document.querySelector(".modos").append(tab);
  const view = document.createElement("div"); view.id = "modoMidias"; view.className = "corpo mm"; view.hidden = true;
  view.innerHTML = `<div class="mm-topo"><span class="eyebrow">TELEGRAM / ARQUIVOS ORIGINAIS</span><h2>Transferir mídias</h2></div>
  <details class="tracker-tools" open id="mm-setup"><summary>Conectar minha conta</summary><p>Baixe e extraia o importador. Execute Preparar-Importador e depois Iniciar-Importador. O primeiro acesso pede suas credenciais da API e o login do Telegram na janela local.</p><button type="button" id="mm-kit">Baixar importador local ↗</button><label class="mm-quantidade">Chave exibida pelo importador<input id="mm-chave" type="password" autocomplete="off" spellcheck="false" placeholder="Cole a chave local aqui"></label><button type="button" id="mm-conectar">Conectar importador</button><p>A chave fica somente nesta janela. Senha e código do Telegram são informados apenas no importador.</p></details>
  <div class="mm-grupos">${["origem", "destino"].map(c => `<div class="mm-campo"><span>${c === "origem" ? "Origem" : "Destino"}</span><details id="mm-${c}-menu" class="mm-menu"><summary><span id="mm-${c}">Escolher grupo</span><i>⌄</i></summary><div class="mm-opcoes"><input data-busca="${c}" placeholder="Buscar grupo…" aria-label="Buscar grupo de ${c}"><div id="mm-${c}-lista"></div></div></details></div>`).join("")}</div>
  <div class="mm-grupos-nota"><span id="mm-grupos-total">Nenhuma conta conectada.</span><button type="button" data-acao="grupos">Atualizar grupos</button></div>
  <fieldset class="mm-filtros"><legend>O que copiar</legend><div role="group" aria-label="Tipos de mídia"><button type="button" data-filtro="ambos" aria-pressed="true">Tudo</button><button type="button" data-filtro="imagem" aria-pressed="false">Imagens</button><button type="button" data-filtro="video" aria-pressed="false">Vídeos</button></div></fieldset>
  <label class="mm-quantidade">Quantidade<input id="mm-quantidade" type="number" min="1" step="1" inputmode="numeric" placeholder="Todas as encontradas"><small>Sem limite total definido pelo Estúdio. Copia da mais antiga para a mais recente.</small></label>
  <label class="mm-quantidade">Legenda para todas as mídias<textarea id="mm-legenda" rows="3" maxlength="1024" placeholder="Seu texto em cada imagem ou vídeo"></textarea><small>Até 1024 caracteres. Em branco, os arquivos são enviados sem legenda.</small></label>
  <div class="mm-stats"><div><small>ENCONTRADAS</small><b id="mm-encontradas">0</b></div><div><small>ESCOLHIDAS</small><b id="mm-escolhidas">0</b></div><div><small>CONFIRMADAS</small><b id="mm-confirmadas">0</b></div></div><progress id="mm-progresso" max="1" value="0"></progress>
  <div class="actions"><button data-acao="carregar" type="button">Carregar mídias</button><button data-acao="parar" type="button" hidden>Parar envio</button><button data-acao="iniciar" class="primary" type="button">Iniciar envio</button></div><p class="mm-nota">Baixa e publica cada arquivo com sua legenda. Os originais são mantidos. Mantenha esta janela e o importador abertos.</p>
  <p id="mm-status" role="status" aria-live="polite">Conecte o importador local para começar.</p><details class="tracker-tools"><summary>Como funciona</summary><p>Não precisa abrir os grupos no Telegram Web. A conta conectada ao importador lista os grupos e canais disponíveis. O destino precisa permitir publicação e a origem precisa permitir salvar as mídias. O contador confirma mensagens recebidas pelo servidor. Se um upload ficar incerto, confira o destino antes de começar outra transferência. Parar aguarda um upload já iniciado. Fechar esta janela interrompe a operação antes do próximo arquivo após até 30 segundos; não retoma automaticamente.</p></details><div class="mm-rodape"><button type="button" data-acao="novo">Nova transferência</button></div>`;
  document.querySelector("body > footer").before(view);
  const $ = id => document.getElementById("mm-" + id);
  const base = "http://127.0.0.1:4771";
  let chave = "", conectado = false, lista = [], origem = "", destino = "", filtro = "ambos", total = 0, estado = null, ocupado = false, pendente = false;
  const ativo = () => ["baixando", "enviando"].includes(estado?.fase);
  const bloqueado = () => ativo() || pendente || estado?.fase === "incerto" || !!estado?.job;
  function status(t, erro = false) { $("status").textContent = t; $("status").dataset.error = String(erro); }
  async function api(rota, dados) {
    let r;
    try { r = await fetch(base + rota, { method: dados === undefined ? "GET" : "POST", headers: { Authorization: "Bearer " + chave, ...(dados === undefined ? {} : { "Content-Type": "application/json" }) }, ...(dados === undefined ? {} : { body: JSON.stringify(dados) }), cache: "no-store", signal: AbortSignal.timeout(65000) }); }
    catch { throw Error("Sem resposta do importador. Confira a janela local e reconecte. Um envio pendente não será repetido automaticamente."); }
    const data = await r.json(); if (!r.ok) throw Error(data.erro || "O importador recusou a operação."); return data;
  }
  function pintar(e = estado) {
    estado = e;
    const travado = bloqueado();
    for (const c of ["origem", "destino"]) $(c).textContent = lista.find(g => g.id === (c === "origem" ? origem : destino))?.nome || "Escolher grupo";
    const escolhidas = estado?.job ? estado.escolhidas : Math.min(total, Number($("quantidade").value) || total);
    for (const [id, valor] of Object.entries({ encontradas: estado?.job ? estado.encontradas : total, escolhidas, confirmadas: estado?.confirmadas || 0 })) $(id).textContent = Number(valor).toLocaleString("pt-BR");
    $("progresso").max = Math.max(1, escolhidas); $("progresso").value = estado?.confirmadas || 0;
    $("quantidade").disabled = $("legenda").disabled = travado || ocupado;
    view.querySelectorAll("[data-filtro]").forEach(b => { b.disabled = travado || ocupado; b.setAttribute("aria-pressed", String(b.dataset.filtro === filtro)); });
    view.querySelectorAll(".mm-opcoes button").forEach(b => b.disabled = travado || ocupado);
    view.querySelectorAll("[data-acao]").forEach(b => {
      const a = b.dataset.acao;
      b.disabled = !conectado || ocupado || (a === "parar" ? !ativo() : a === "novo" ? ativo() || pendente : travado);
      if (a === "carregar") b.disabled ||= !origem;
      if (a === "iniciar") b.disabled ||= !origem || !destino || origem === destino || !total || !$("quantidade").checkValidity();
      if (a === "parar") b.hidden = !ativo();
    });
    $("conectar").disabled = ocupado;
    if (e) status(e.texto, ["erro", "incerto"].includes(e.fase));
  }
  function montarGrupos() {
    $("grupos-total").textContent = `${lista.length} grupos/canais da conta do importador.`;
    for (const c of ["origem", "destino"]) {
      const box = $(c + "-lista"); box.replaceChildren();
      for (const g of lista) {
        const b = document.createElement("button"); b.type = "button"; b.textContent = g.nome + (g.protegido ? " · salvamento restrito" : "");
        b.onclick = () => { if (bloqueado()) return; if (c === "origem") { origem = g.id; total = 0; } else destino = g.id; $(c + "-menu").open = false; pintar(); }; box.append(b);
      }
    }
  }
  async function executar(acao) {
    if (ocupado) return; ocupado = true; pintar();
    try {
      if (acao === "grupos") { lista = (await api("/grupos")).grupos; montarGrupos(); }
      if (acao === "carregar") { total = (await api("/contagem", { origem, filtro })).total; status(`${total} mídia(s) encontrada(s). Defina a quantidade e clique em Iniciar envio.`); }
      if (acao === "iniciar") {
        if (!$("quantidade").reportValidity() || !$("legenda").reportValidity()) return;
        // Trava antes da requisição: perda da resposta nunca gera um segundo pedido.
        pendente = true;
        const r = await api("/iniciar", { pedido: crypto.randomUUID(), origem, destino, filtro, quantidade: $("quantidade").value, legenda: $("legenda").value });
        estado = r.estado; pendente = false;
      }
      if (acao === "parar") estado = (await api("/parar", {})).estado;
      if (acao === "novo") {
        const incerto = estado?.fase === "incerto";
        if (incerto && !window.confirm("Você conferiu no grupo de destino quais arquivos chegaram? Um novo envio pode duplicar arquivos já publicados.")) return;
        if (!incerto && estado?.confirmadas && !window.confirm("A próxima transferência começa no início do histórico e pode repetir mídias que já chegaram. Deseja limpar as escolhas?")) return;
        estado = (await api("/novo", { conferido: incerto })).estado;
        origem = destino = ""; filtro = "ambos"; total = 0; $("quantidade").value = $("legenda").value = "";
      }
      pintar();
    } catch (e) { status(e.message, true); }
    finally { ocupado = false; const texto = $("status").textContent, erro = $("status").dataset.error === "true"; pintar(); status(texto, erro); }
  }
  $("conectar").onclick = async () => {
    if (ocupado) return; chave = $("chave").value.trim();
    if (!chave) return status("Cole a chave exibida pelo importador local.", true);
    ocupado = true;
    try { const r = await api("/status"); estado = r.estado; pendente = false; lista = (await api("/grupos")).grupos; conectado = true; montarGrupos(); $("setup").open = false; pintar(); }
    catch (e) { conectado = false; status(e.message, true); }
    finally { ocupado = false; pintar(); }
  };
  $("kit").onclick = () => chrome.downloads.download({ url: chrome.runtime.getURL("importador-telegram.zip"), filename: "Seu-Estudio-Importador-Telegram-1.0.0.zip", saveAs: true }).catch(e => status(e.message, true));
  view.querySelectorAll("[data-acao]").forEach(b => b.onclick = () => executar(b.dataset.acao));
  view.querySelectorAll("[data-filtro]").forEach(b => b.onclick = () => { filtro = b.dataset.filtro; total = 0; pintar(); });
  $("quantidade").oninput = () => pintar();
  view.querySelectorAll("[data-busca]").forEach(input => input.oninput = () => $(input.dataset.busca + "-lista").querySelectorAll("button").forEach(b => b.hidden = !b.textContent.toLowerCase().includes(input.value.trim().toLowerCase())));
  view.addEventListener("keydown", e => { if (e.key === "Escape") view.querySelectorAll("details.mm-menu[open]").forEach(d => d.open = false); });
  tab.onclick = () => trocarModo("midias");
  let consultando = false;
  setInterval(async () => {
    if (!conectado || ocupado || consultando || (view.hidden && !ativo() && !pendente)) return;
    consultando = true;
    try { const r = await api("/status"); estado = r.estado; pendente = false; pintar(); }
    catch (e) { status(e.message, true); } finally { consultando = false; }
  }, 1000);
  window.addEventListener("pagehide", () => { if (chave && (ativo() || pendente)) fetch(base + "/parar", { method: "POST", headers: { Authorization: "Bearer " + chave, "Content-Type": "application/json" }, body: "{}", keepalive: true }).catch(() => {}); });
  pintar();
  chrome.storage.local.get("modoPopup").then(r => { if (r.modoPopup === "midias") trocarModo("midias"); }).catch(() => {});
})();

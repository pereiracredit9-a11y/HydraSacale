// Tela do cofre de contas.
(() => {
  const el = id => document.getElementById(id);
  const status = (texto, tipo = "") => { const s = el("status"); s.textContent = texto; s.className = "status " + tipo; };
  const statusPost = (texto, tipo = "") => { const s = el("statusPost"); s.textContent = texto; s.className = "status " + tipo; };
  const pedir = async (tipo, dados = {}) => {
    const r = await chrome.runtime.sendMessage({ tipo, ...dados });
    if (!r?.ok) throw Error(r?.erro || r?.note || "Falha na operação.");
    return r;
  };

  let contas = [], selecionada = "";

  function desenhar() {
    const lista = el("lista");
    lista.replaceChildren();
    el("total").textContent = String(contas.length);
    el("vazio").hidden = contas.length > 0;
    el("postar").disabled = !selecionada;
    for (const c of contas) {
      const li = document.createElement("li");
      li.className = c.username === selecionada ? "sel" : "";
      const radio = document.createElement("input");
      radio.type = "radio"; radio.name = "conta"; radio.checked = c.username === selecionada;
      radio.title = "Usar esta conta para publicar";
      radio.onchange = () => selecionar(c.username);
      const quem = document.createElement("div"); quem.className = "quem";
      const user = document.createElement("div"); user.className = "user";
      user.textContent = "@" + c.username;
      const tag = document.createElement("span");
      tag.className = "tag " + (c.temLink ? "link" : "nolink");
      tag.textContent = c.temLink ? "link liberado" : "link não confirmado";
      user.append(" ", tag);
      const meta = document.createElement("div"); meta.className = "meta";
      const quando = c.verificadoEm ? new Date(c.verificadoEm).toLocaleString("pt-BR") : "—";
      meta.textContent = (c.nome ? c.nome + " · " : "") + "id " + c.uid + " · verificado " + quando;
      quem.append(user, meta);
      const acoes = document.createElement("div"); acoes.className = "acoes";
      const verificar = document.createElement("button");
      verificar.className = "mini"; verificar.textContent = "Testar";
      verificar.onclick = async () => {
        verificar.disabled = true; status("Testando @" + c.username + "…");
        try { const r = await pedir("ESTUDIO_CONTAS_VERIFICAR", { username: c.username }); status("Sessão de @" + r.username + " válida.", "ok"); await carregar(); }
        catch (e) { status(e.message, "erro"); }
        finally { verificar.disabled = false; }
      };
      const remover = document.createElement("button");
      remover.className = "mini"; remover.textContent = "Remover";
      remover.onclick = async () => {
        if (!confirm("Remover @" + c.username + " do cofre? A sessão guardada será apagada.")) return;
        try { await pedir("ESTUDIO_CONTAS_REMOVER", { username: c.username }); status("Conta removida.", "ok"); await carregar(); }
        catch (e) { status(e.message, "erro"); }
      };
      acoes.append(verificar, remover);
      li.append(radio, quem, acoes);
      lista.append(li);
    }
  }

  async function carregar() {
    const r = await pedir("ESTUDIO_CONTAS_LISTAR");
    contas = r.contas || [];
    selecionada = r.selecionada || "";
    desenhar();
  }

  async function selecionar(username) {
    try { await pedir("ESTUDIO_CONTAS_SELECIONAR", { username }); selecionada = username; desenhar(); }
    catch (e) { status(e.message, "erro"); }
  }

  el("importar").onclick = async () => {
    const entrada = el("entrada").value.trim();
    if (!entrada) { status("Cole os cookies ou o sessionid.", "erro"); return; }
    el("importar").disabled = true; status("Validando a sessão no Instagram…");
    try {
      const r = await pedir("ESTUDIO_CONTAS_IMPORTAR", { entrada });
      status("@" + r.username + " adicionada" + (r.temLink ? " (link liberado)." : ". Atenção: o Instagram não confirmou o sticker de link nesta conta."), "ok");
      el("entrada").value = "";
      selecionada = r.username;
      await carregar();
    } catch (e) { status(e.message, "erro"); }
    finally { el("importar").disabled = false; }
  };

  el("postar").onclick = async () => {
    if (!selecionada) return;
    const b = el("postar"); b.disabled = true;
    statusPost("Montando e publicando em @" + selecionada + "…");
    try {
      const r = await chrome.runtime.sendMessage({ tipo: "ESTUDIO_STORY_PADRAO_POSTAR", tabId: null });
      if (r?.published) statusPost("@" + selecionada + ": " + (r.note || "publicado."), "ok");
      else statusPost(r?.note || "O Instagram não confirmou a publicação.", "erro");
    } catch (e) { statusPost(e.message, "erro"); }
    finally { b.disabled = false; }
  };

  el("fechar").onclick = () => window.close();
  carregar().catch(e => status(e.message, "erro"));
})();

// Página de atualização do Companion instalado no modo desenvolvedor (pasta carregada, sem empacotar).
// Baixa o ZIP da versão nova, descompacta na memória e grava cada arquivo direto na pasta da extensão.
// A pasta é escolhida uma única vez com showDirectoryPicker; o handle fica no IndexedDB e é reaproveitado
// nas próximas atualizações (o Chrome só pede a permissão de gravação de novo no clique do botão).
(() => {
  const CHAVE = "companionAtualizacao";
  const BANCO = "companion-atualizacao", LOJA = "handles", REGISTRO = "pasta";
  const $ = (id) => document.getElementById(id);
  const INSTALADA = chrome.runtime.getManifest().version;
  let pasta = null, nova = null, ocupado = false, concluido = false;

  const comparar = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; } return 0; };

  function avisar(texto, erro = false) { const a = $("aviso"); a.textContent = texto; a.dataset.erro = String(erro); }

  function pintarVersoes() {
    $("versaoInstalada").textContent = "v" + INSTALADA;
    $("versaoNova").textContent = nova?.versao ? "v" + nova.versao : "—";
    const link = $("baixarZip");
    if (nova?.url) { link.href = nova.url; link.hidden = false; } else link.hidden = true;
  }

  function pintarBotoes() {
    $("atualizar").disabled = ocupado || !nova?.url || !pasta;
    $("escolherPasta").disabled = ocupado;
  }

  function progresso(feitos, total, arquivo) {
    $("progressoCartao").hidden = false;
    const pct = total ? Math.round((feitos / total) * 100) : 0;
    $("barraPreenchida").style.width = pct + "%";
    $("barra").setAttribute("aria-valuenow", String(pct));
    $("progressoTexto").textContent = total ? `${feitos} de ${total} · ${arquivo}` : "Preparando o download…";
  }

  // ---------- Pasta escolhida: handle no IndexedDB (FileSystemHandle é clonável estruturado) ----------
  function abrirBanco() {
    return new Promise((ok, falha) => {
      const pedido = indexedDB.open(BANCO, 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA);
      pedido.onsuccess = () => ok(pedido.result);
      pedido.onerror = () => falha(pedido.error || new Error("IndexedDB indisponível."));
    });
  }
  async function guardarPasta(handle) {
    const banco = await abrirBanco();
    try {
      await new Promise((ok, falha) => {
        const tx = banco.transaction(LOJA, "readwrite");
        tx.objectStore(LOJA).put(handle, REGISTRO);
        tx.oncomplete = ok;
        tx.onerror = () => falha(tx.error || new Error("Não consegui guardar a pasta."));
      });
    } finally { banco.close(); }
  }
  async function lerPastaSalva() {
    const banco = await abrirBanco();
    try {
      return await new Promise((ok, falha) => {
        const tx = banco.transaction(LOJA, "readonly"), pedido = tx.objectStore(LOJA).get(REGISTRO);
        pedido.onsuccess = () => ok(pedido.result || null);
        pedido.onerror = () => falha(pedido.error || new Error("Não consegui ler a pasta guardada."));
      });
    } finally { banco.close(); }
  }

  // queryPermission não gasta gesto do usuário; requestPermission precisa do clique (por isso só com pedir=true).
  async function permissao(handle, pedir) {
    if (!handle) return false;
    const opcoes = { mode: "readwrite" };
    try {
      if (await handle.queryPermission(opcoes) === "granted") return true;
      if (!pedir) return false;
      return (await handle.requestPermission(opcoes)) === "granted";
    } catch { return false; }
  }

  // Pasta errada: a escolhida precisa ter o manifest.json da extensão.
  async function ehPastaDaExtensao(handle) {
    try { await handle.getFileHandle("manifest.json"); return true; } catch { return false; }
  }

  async function mostrarPasta() {
    const alvo = $("pastaAtual");
    if (!pasta) { alvo.textContent = "Nenhuma pasta escolhida ainda."; alvo.dataset.ok = "false"; return; }
    const liberada = await permissao(pasta, false);
    alvo.textContent = pasta.name + (liberada ? " · pronta para gravar." : " · o Chrome vai pedir a permissão de novo no clique.");
    alvo.dataset.ok = String(liberada);
  }

  // ---------- ZIP: central directory + método 0 (store) e 8 (deflate) ----------
  function acharEOCD(v) {
    const limite = Math.max(0, v.byteLength - 65557); // comentário do ZIP tem no máximo 64 KB
    for (let p = v.byteLength - 22; p >= limite; p--) if (v.getUint32(p, true) === 0x06054b50) return p;
    return -1;
  }

  function lerZip(buffer, v) {
    const eocd = acharEOCD(v);
    if (eocd < 0) throw new Error("O arquivo baixado não é um ZIP válido.");
    const total = v.getUint16(eocd + 10, true), inicio = v.getUint32(eocd + 16, true);
    if (total === 0xffff || inicio === 0xffffffff) throw new Error("ZIP64 não é suportado por esta página. Baixe o ZIP e extraia na mão.");
    const itens = [];
    let p = inicio;
    for (let i = 0; i < total; i++) {
      if (p + 46 > v.byteLength || v.getUint32(p, true) !== 0x02014b50) throw new Error("O índice do ZIP está corrompido.");
      const metodo = v.getUint16(p + 10, true), comprimido = v.getUint32(p + 20, true);
      const nomeTam = v.getUint16(p + 28, true), extraTam = v.getUint16(p + 30, true), comentaTam = v.getUint16(p + 32, true);
      const local = v.getUint32(p + 42, true);
      const nome = new TextDecoder().decode(new Uint8Array(buffer, p + 46, nomeTam));
      itens.push({ nome, metodo, comprimido, local });
      p += 46 + nomeTam + extraTam + comentaTam;
    }
    return itens;
  }

  // Caminho relativo seguro: nada de absoluto, "..", barra invertida ou nome vazio.
  function caminho(nome) {
    const partes = String(nome || "").replace(/\\/g, "/").replace(/^\/+/, "").split("/").filter((p) => p && p !== "." && p !== "..");
    return partes.length ? partes : null;
  }

  async function dadosDoArquivo(buffer, v, item) {
    const { local, metodo, comprimido, nome } = item;
    if (local + 30 > v.byteLength || v.getUint32(local, true) !== 0x04034b50) throw new Error(`Cabeçalho inválido em ${nome}.`);
    const inicio = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    if (inicio + comprimido > buffer.byteLength) throw new Error(`Arquivo truncado: ${nome}.`);
    const bruto = new Uint8Array(buffer, inicio, comprimido);
    if (metodo === 0) return bruto; // store
    if (metodo === 8) { // deflate
      const fluxo = new Response(bruto).body.pipeThrough(new DecompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(fluxo).arrayBuffer());
    }
    throw new Error(`Compressão não suportada (método ${metodo}) em ${nome}.`);
  }

  // Grava um arquivo, criando as subpastas do caminho.
  async function gravar(raiz, partes, bytes) {
    let destino = raiz;
    for (const parte of partes.slice(0, -1)) destino = await destino.getDirectoryHandle(parte, { create: true });
    const arquivo = await destino.getFileHandle(partes[partes.length - 1], { create: true });
    const fluxo = await arquivo.createWritable();
    try { await fluxo.write(bytes); } finally { await fluxo.close(); }
  }

  // ---------- Versão nova: storage do companionAtualizacao ou checagem ao vivo ----------
  async function carregarNova() {
    let salva = null;
    try { salva = (await chrome.storage.local.get(CHAVE))[CHAVE]; } catch { /* sem storage */ }
    if (salva?.versao && comparar(salva.versao, INSTALADA) > 0 && salva.url) { nova = salva; return; }
    avisar("Conferindo no servidor se já existe versão nova…");
    try { nova = await globalThis.EstudioAtualizacao?.checar?.() || null; } catch { nova = null; }
  }

  // ---------- Download ----------
  async function baixarZip(url) {
    const buscar = async (u) => {
      const r = await fetch(u, { cache: "no-store" });
      if (!r.ok) throw new Error("O servidor respondeu " + r.status + " ao baixar a versão.");
      return await r.arrayBuffer(); // ArrayBuffer: o parser do ZIP lê os bytes por DataView
    };
    try {
      return await buscar(url);
    } catch (primeiro) {
      // O endereço salvo pode estar velho: confere de novo e tenta uma vez.
      let renovada = null;
      try { renovada = await globalThis.EstudioAtualizacao?.checar?.(); } catch { /* fica o erro original */ }
      if (renovada?.url && renovada.url !== url) { nova = renovada; pintarVersoes(); return buscar(renovada.url); }
      if (primeiro instanceof TypeError) throw new Error("Não consegui baixar a versão nova. Confira sua conexão e tente de novo.");
      throw primeiro;
    }
  }

  // ---------- Ações ----------
  $("escolherPasta").addEventListener("click", async () => {
    if (ocupado) return;
    if (typeof window.showDirectoryPicker !== "function") { avisar("Este Chrome não tem o seletor de pastas nesta página. Abra chrome://extensions e recarregue a extensão, ou baixe o ZIP.", true); return; }
    try {
      // O seletor precisa do gesto do clique: nada de await antes dele.
      const escolhida = await window.showDirectoryPicker({ mode: "readwrite", id: "extensao-companion" });
      if (!(await permissao(escolhida, true))) { avisar("O Chrome não liberou a gravação nessa pasta. Escolha de novo e toque em “Permitir”.", true); return; }
      if (!(await ehPastaDaExtensao(escolhida))) { avisar("Essa pasta não tem o manifest.json da extensão. Escolha a pasta que está carregada em chrome://extensions. Nada foi gravado.", true); return; }
      pasta = escolhida;
      await guardarPasta(pasta).catch(() => {}); // sem IndexedDB ainda dá para atualizar nesta sessão
      await mostrarPasta();
      avisar("Pasta guardada. Agora é só tocar em “Baixar e atualizar”.");
    } catch (e) {
      if (e?.name === "AbortError") { avisar("Você fechou o seletor sem escolher a pasta."); return; }
      avisar("Não consegui usar a pasta: " + (e?.message || e) + " Se o seletor não abrir neste Chrome, use o ZIP manual abaixo.", true);
    }
    pintarBotoes();
  });

  $("atualizar").addEventListener("click", async () => {
    if (ocupado) return;
    if (!pasta) { avisar("Escolha a pasta da extensão primeiro.", true); return; }
    if (!nova?.url) { avisar("Ainda não sei qual é a versão nova. Abra a página de novo em instantes.", true); return; }
    ocupado = true; pintarBotoes();
    try {
      // Pedir a permissão agora, ainda dentro do clique, antes do download.
      if (!(await permissao(pasta, true))) { avisar("Sem permissão de gravação na pasta. Escolha a pasta de novo e toque em “Permitir”.", true); return; }
      if (!(await ehPastaDaExtensao(pasta))) { avisar("A pasta escolhida não tem o manifest.json da extensão. Nada foi gravado.", true); return; }
      avisar("Baixando a versão " + nova.versao + "…");
      progresso(0, 0, "");
      const buffer = await baixarZip(nova.url);
      const v = new DataView(buffer);
      const itens = lerZip(buffer, v).filter((item) => {
        if (!item.nome || item.nome.endsWith("/")) return false; // pasta
        if (item.nome.startsWith("__MACOSX/") || item.nome.endsWith(".DS_Store")) return false;
        item.partes = caminho(item.nome);
        return !!item.partes;
      });
      if (!itens.length) throw new Error("O ZIP veio vazio.");
      if (!itens.some((i) => i.partes.length === 1 && i.partes[0] === "manifest.json")) throw new Error("O ZIP não tem manifest.json na raiz. O download veio incompleto: use o ZIP manual.");
      // manifest.json por último: se algo falhar no meio, a extensão continua com a versão antiga.
      const ordem = itens.filter((i) => i.partes.join("/") !== "manifest.json").concat(itens.filter((i) => i.partes.join("/") === "manifest.json"));
      for (let i = 0; i < ordem.length; i++) {
        const item = ordem[i], rotulo = item.partes.join("/");
        progresso(i, ordem.length, rotulo);
        await gravar(pasta, item.partes, await dadosDoArquivo(buffer, v, item));
      }
      progresso(ordem.length, ordem.length, "concluído");
      avisar("Atualizado. Recarregue a página do Instagram.");
      concluido = true;
      // O reload relê a pasta carregada: o código novo passa a valer sem desinstalar a extensão.
      setTimeout(() => { try { chrome.runtime.reload(); } catch { /* já recarregou */ } }, 800);
    } catch (e) {
      avisar(e?.message || "Não foi possível atualizar. Nada foi concluído.", true);
    } finally {
      if (!concluido) { ocupado = false; pintarBotoes(); }
    }
  });

  // ---------- Início ----------
  (async () => {
    pintarVersoes(); pintarBotoes();
    try { pasta = await lerPastaSalva(); } catch { pasta = null; }
    await mostrarPasta();
    await carregarNova();
    pintarVersoes(); pintarBotoes();
    if (!nova?.versao) { avisar("Sem versão nova para instalar agora (você está na v" + INSTALADA + "). Se acabou de sair uma versão, confira a conexão e abra esta página de novo."); return; }
    if (!pasta) avisar("Falta escolher a pasta da extensão uma vez. Depois disso a atualização é só um clique.");
    else if (!(await permissao(pasta, false))) avisar("A pasta guardada precisa da permissão de gravação de novo: toque em “Baixar e atualizar”.");
  })();

  // Se a checagem em segundo plano achar uma versão nova com a página aberta, ela aparece aqui.
  chrome.storage?.onChanged?.addListener?.((m, area) => {
    if (area !== "local" || !m[CHAVE]) return;
    const valor = m[CHAVE].newValue;
    if (valor?.versao && comparar(valor.versao, INSTALADA) > 0) { nova = valor; pintarVersoes(); pintarBotoes(); }
  });
})();

/* Telegram Web K: inventário e download pela interface nativa. Não envia nem apaga mensagens. */
(async () => { if (!(await globalThis.EstudioLicenca?.liberado())) return;
  "use strict";
  document.getElementById("estudio-telegram-midias")?.remove();
  if (globalThis.__estudioTelegramMidias === "4.150.0") return;
  globalThis.__estudioTelegramMidias = "4.150.0";
  const C = globalThis.EstudioTelegramMidias;
  let s = C.fresh(), ativo = false, parar = false, carregado = false, texto = "Nova transferência. Escolha a origem e o destino pela lista.", erro = false;
  const sessao = crypto.randomUUID();
  let baixados = [], pastaDownload = "", ultimoDownloadId = null, downloadPendente = null;
  // Progresso e checkpoints existem apenas nesta carga da página. F5 inicia limpo.
  const salvar = async () => { s.atualizado = Date.now(); };
  try {
    const antiga = sessionStorage.getItem("estudio-midias-janela");
    if (antiga && /^[a-zA-Z0-9-]{1,80}$/.test(antiga)) chrome.storage.local.remove("estudio-telegram-midias-" + antiga).catch(() => {});
    sessionStorage.removeItem("estudio-midias-janela");
  } catch {}
  const esperar = (ms = 600) => new Promise((r) => setTimeout(r, ms));
  const visivel = (e) => !!e && !!e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && !e.closest(".hide, [hidden]");
  function frame() {
    if (!location.pathname.startsWith("/k/")) throw Error("Use o Telegram Web K: web.telegram.org/k/. Esta versão não opera no Web A.");
    const roots = [...document.querySelectorAll(".bubbles")].filter(visivel);
    const root = roots.find((e) => e.querySelector(".bubble[data-mid][data-peer-id]") || e.dataset.peerId || e.closest(".chat")?.querySelector(".chat-info[data-peer-id], .chat-info .peer-title[data-peer-id]"));
    if (!root) throw Error("Não encontrei mensagens do grupo. Abra a conversa e aguarde carregar.");
    const todas = [...root.querySelectorAll(".bubble[data-mid][data-peer-id]")];
    const rows = todas.filter((e) => !e.classList.contains("service"));
    const headerPeer = root.dataset.peerId || root.closest(".chat")?.querySelector(".chat-info[data-peer-id], .chat-info .peer-title[data-peer-id]")?.dataset.peerId;
    const peers = [...new Set(todas.length ? todas.map((e) => e.dataset.peerId) : headerPeer ? [headerPeer] : [])];
    if (peers.length !== 1) throw Error("Não consegui identificar um único grupo na tela.");
    const chat = root.closest(".chat") || root.parentElement;
    const nome = chat.querySelector(".chat-info .peer-title, .chat-info .title, .chat-info .fullName")?.textContent?.trim();
    const p = C.peer({ id: peers[0], nome, contexto: location.pathname + location.search });
    let scroll = root.querySelector(".scrollable-y, .scrollable");
    if (!scroll || !rows[0] || !scroll.contains(rows[0])) scroll = rows[0]?.parentElement || root;
    while (scroll && scroll !== chat && !(scroll.clientHeight > 0 && scroll.scrollHeight > scroll.clientHeight + 3 && /(auto|scroll)/.test(getComputedStyle(scroll).overflowY))) scroll = scroll.parentElement;
    if (!scroll || scroll === chat) scroll = root.querySelector(".scrollable-y, .scrollable") || root;
    return { root, chat, rows, scroll, peer: p };
  }
  function unidades(f) {
    const result = [], vistos = new Set();
    for (const row of f.rows) {
      const album = [...row.querySelectorAll(".grouped-item[data-mid]")];
      for (const el of album.length ? album : [row]) {
        const id = String(el.dataset.mid || ""); if (!/^\d{1,20}$/.test(id) || vistos.has(id)) continue;
        let tipo = "";
        if (el.querySelector(".sticker, .webpage, .webpage-preview")) continue;
        if (el.querySelector("video, .video-time, .media-video, .video-play, .video-player") || el.matches(".video, .media-video")) tipo = "video";
        else if (el.querySelector(".media-photo, .attachment img:not(.emoji), .media-inner img:not(.emoji), img.full-media") || el.matches(".media-photo")) tipo = "imagem";
        if (!tipo) continue;
        vistos.add(id); result.push({ id, tipo, el, row });
      }
    }
    return result;
  }
  function certo() { if (parar) throw Error("Operação pausada. O que já foi encontrado está salvo."); const f = frame(); C.assertOrigin(s, f.peer); return f; }
  const selecionado = (u) => u.el.classList.contains("is-selected") || !!u.el.querySelector(":scope > .checkbox-field input:checked") || (u.el === u.row && u.row.classList.contains("is-selected"));
  function numeroSelecionadas(f) {
    const e = f.chat.querySelector(".selection-container-count");
    const n = Number((e?.textContent || "").replace(/[^\d]/g, ""));
    return e && Number.isSafeInteger(n) ? n : 0;
  }
  async function aguardar(fn, msg, timeout = 6000) {
    const inicio = Date.now(); while (Date.now() - inicio < timeout) { const r = fn(); if (r) return r; await esperar(120); } throw Error(msg);
  }
  async function selecionar(u) {
    let f = certo(); if (selecionado(u)) return;
    if (!visivel(f.chat.querySelector(".selection-container-forward")) || !numeroSelecionadas(f)) {
      const target = u.el.querySelector(".bubble-content") || u.el;
      const r = target.getBoundingClientRect();
      target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: r.left + Math.min(20, r.width / 2), clientY: r.top + Math.min(20, r.height / 2) }));
      const menu = await aguardar(() => [...document.querySelectorAll(".btn-menu .btn-menu-item, .btn-menu-item")].find((e) => visivel(e) && (e.querySelector(".tgico-select") || /^(selecionar|select|select message|selecionar mensagem)$/i.test(e.textContent.trim()))), "Não encontrei Selecionar no menu do Telegram. Cancele o lote e selecione uma mídia manualmente para conferir as permissões.");
      certo(); menu.click();
    } else {
      const input = u.el.querySelector(":scope > .checkbox-field input");
      certo(); (input || u.el).click();
    }
    await aguardar(() => selecionado(u), "O Telegram não confirmou a seleção da mídia. Confira o lote antes de repetir.");
  }
  async function inventario() {
    if (s.lote) throw Error("Confira o lote pendente antes de buscar mais mídias.");
    await abrirOrigem();
    let f = certo();
    if (numeroSelecionadas(f)) throw Error("Cancele a seleção atual do Telegram antes de carregar mídias.");
    let estavel = 0, anterior = "";
    while (!parar) {
      f = certo(); const lista = unidades(f); C.merge(s, lista); s.busca = "carregando histórico"; await salvar();
      mensagem(`${s.itens.length} mídias encontradas. Buscando mensagens anteriores…`);
      const assinatura = f.rows.slice(0, 3).map((e) => e.dataset.mid).join(",") + ":" + f.scroll.scrollHeight;
      estavel = assinatura === anterior && f.scroll.scrollTop < 3 ? estavel + 1 : 0; anterior = assinatura;
      if (estavel >= 15) { s.busca = "sem novas mensagens no topo"; await salvar(); mensagem("Busca chegou ao topo carregado. A contagem inclui o histórico encontrado; se a conexão atrasou, use Carregar mais para conferir novamente."); return; }
      f.scroll.scrollTop = Math.max(0, f.scroll.scrollTop - Math.max(180, f.scroll.clientHeight * .8));
      await esperar(800);
    }
    s.busca = "pausada"; await salvar(); mensagem("Busca pausada. Você pode continuar sem perder a contagem.");
  }
  async function preparar() {
    const plano = C.next(s);
    if (!plano.length) throw Error("Não há mídias pendentes neste filtro. Carregue o histórico ou ajuste a quantidade.");
    await abrirOrigem(); let f = certo();
    if (numeroSelecionadas(f)) throw Error("Cancele a seleção atual do Telegram antes de preparar um lote.");
    C.stage(s, plano.map((i) => i.id)); await salvar();
    let selecionadas = 0;
    for (const item of plano) {
      let semMudanca = 0, antes = "";
      while (true) {
        f = certo(); const items = unidades(f), achado = items.find((i) => i.id === item.id);
        if (achado) {
          await selecionar(achado); selecionadas++;
          await aguardar(() => numeroSelecionadas(certo()) === selecionadas, "O Telegram selecionou uma quantidade diferente (possível álbum). Confira e cancele este lote antes de continuar.");
          s.lote.selecionadas = selecionadas; await salvar();
          break;
        }
        const mids = f.rows.map((e) => e.dataset.mid).filter((m) => /^\d+$/.test(m));
        if (!mids.length) throw Error("O histórico não está carregado. Aguarde e confira o lote.");
        const min = mids.reduce((a, b) => BigInt(a) < BigInt(b) ? a : b), max = mids.reduce((a, b) => BigInt(a) > BigInt(b) ? a : b);
        const assinatura = min + ":" + max + ":" + f.scroll.scrollTop;
        semMudanca = assinatura === antes ? semMudanca + 1 : 0; antes = assinatura;
        if (semMudanca >= 15) throw Error("Não consegui reencontrar uma mídia no histórico. O lote ficou para conferência; nenhum envio foi feito pela extensão.");
        const direcao = BigInt(item.id) <= BigInt(min) ? -1 : 1;
        f.scroll.scrollTop += direcao * Math.max(160, f.scroll.clientHeight * .7);
        await esperar(700);
      }
      mensagem(`Selecionando lote: ${selecionadas}/${plano.length}. Não troque de grupo.`);
    }
    const forward = certo().chat.querySelector(".selection-container-forward");
    if (!visivel(forward) || forward.disabled || forward.hasAttribute("disabled")) throw Error("O Telegram não permite encaminhar este lote. Confira se o grupo protege o conteúdo.");
    s.lote.fase = "selecionado"; s.lote.completo = true; await salvar();
    mensagem(`Lote com ${plano.length} mídias selecionado. Abra Encaminhar, escolha ${s.destino.nome} e confirme o envio no Telegram.`);
  }
  async function encaminhar() {
    const f = certo();
    if (s.lote?.fase !== "selecionado" || numeroSelecionadas(f) !== s.lote.ids.length) throw Error("A seleção mudou. Confira o lote antes de continuar.");
    const btn = f.chat.querySelector(".selection-container-forward");
    if (!visivel(btn) || btn.disabled || btn.hasAttribute("disabled")) throw Error("Encaminhamento não disponível. A extensão não contorna conteúdo protegido.");
    // Registrar antes de abrir o fluxo nativo. Timeout não repete; F5 inicia outra transferência.
    s.lote.fase = "conferir"; await salvar(); certo(); btn.click();
    mensagem(`No Telegram, escolha exatamente ${s.destino.nome}. Envie e confira no destino; depois confirme o lote aqui.`);
  }
  async function iniciarEnvio() {
    throw Error("Use Baixar na pasta. Depois anexe os arquivos e a legenda no Telegram; esta versão não encaminha posts.");
  }
  async function downloadRpc(acao, extra = {}) {
    const r = await chrome.runtime.sendMessage({ tipo: "ESTUDIO_TELEGRAM_DOWNLOAD", acao, sessao, ...extra });
    if (!r?.ok) throw Error(r?.erro || "Recarregue a extensão antes de baixar as mídias.");
    return r.estado;
  }
  async function localizar(item) {
    let antes = "", estavel = 0;
    while (!parar) {
      const f = certo(), achado = unidades(f).find(u => u.id === item.id);
      if (achado) return achado;
      const mids = f.rows.map(e=>e.dataset.mid).filter(m=>/^\d+$/.test(m));
      if (!mids.length) throw Error("Aguarde o histórico carregar antes de baixar.");
      const min = mids.reduce((a,b)=>BigInt(a)<BigInt(b)?a:b);
      const marca = mids.join(",")+":"+f.scroll.scrollTop;
      estavel = marca === antes ? estavel + 1 : 0; antes = marca;
      if (estavel >= 15) throw Error("Não reencontrei uma mídia. Nenhum download incerto será repetido automaticamente.");
      f.scroll.scrollTop += (BigInt(item.id) <= BigInt(min) ? -1 : 1) * Math.max(160,f.scroll.clientHeight*.7);
      await esperar(700);
    }
    throw Error("Download pausado.");
  }
  async function baixarNaPasta(nome) {
    if (!s.origem) throw Error("Escolha a origem primeiro.");
    const plano = C.eligible(s).filter(i=>!baixados.includes(i.id));
    if (!plano.length) throw Error("Carregue mídias ou ajuste o filtro e a quantidade. Os arquivos já baixados não são repetidos nesta sessão.");
    if (pastaDownload && pastaDownload !== nome) throw Error("Use Nova transferência para mudar a pasta.");
    await abrirOrigem();
    for (const item of plano) {
      if (parar) break;
      const u = await localizar(item);
      const pedido = await downloadRpc("preparar", {mid:item.id,media:item.tipo,pasta:nome,ordem:baixados.length+1});
      pastaDownload = nome; downloadPendente = pedido;
      // Captura apenas as URLs que o botão Baixar do próprio Telegram produz.
      const conhecidos = new Set([...document.querySelectorAll('iframe[src]')].map(e=>e.src));
      const registrar = raw => {
        if (!raw || conhecidos.has(raw) || !downloadPendente) return;
        let url; try { url = new URL(raw, location.href).href; } catch { return; }
        if (!(url.startsWith('blob:https://web.telegram.org/') || /^https:\/\/web\.telegram\.org\/k\/d\/\d+$/.test(url))) return;
        conhecidos.add(raw);
        downloadRpc("url", {token:pedido.token,url}).catch(e=>mensagem(e.message,true));
      };
      const clique = e => { const a=e.target.closest?.('a[download]'); if(a)registrar(a.href); };
      const observer = new MutationObserver(records=>{ for(const r of records) for(const n of r.addedNodes) { if(n.nodeType!==1)continue; if(n.matches?.('iframe[src]'))registrar(n.src); n.querySelectorAll?.('iframe[src]').forEach(e=>registrar(e.src)); } });
      observer.observe(document.documentElement,{childList:true,subtree:true});
      document.addEventListener('click',clique,true);
      try {
        certo();
        const alvo = u.el.querySelector('.attachment, .media-photo, video, img.full-media') || u.el.querySelector('.bubble-content') || u.el;
        const r=alvo.getBoundingClientRect();
        alvo.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2,clientX:r.left+Math.min(20,r.width/2),clientY:r.top+Math.min(20,r.height/2)}));
        const menu=await aguardar(()=>[...document.querySelectorAll('.btn-menu-item')].find(e=>{
          if(!visivel(e))return false;
          const label=(e.querySelector('.btn-menu-item-text')?.textContent || e.textContent).replace(/[\uE000-\uF8FF]/g,'').trim();
          return /^(baixar(?: m[ií]dia)?|download(?: media)?|salvar como[.…]*|save as[.…]*)$/i.test(label);
        }),"O Telegram não ofereceu Baixar para esta mídia. Confira se ela permite salvar arquivos; a extensão não contorna essa restrição.");
        certo(); menu.click();
        mensagem(`Baixando arquivo ${baixados.length+1}. Se o Chrome pedir, permita o download. Não troque de conversa.`);
        while (!parar) {
          certo();
          const d=await downloadRpc('estado',{token:pedido.token});
          if(d.fase==='concluido') { baixados.push(item.id); ultimoDownloadId=d.downloadId; mensagem(`${baixados.length} arquivo(s) baixado(s). Pasta: Downloads/${d.pasta}.`); break; }
          if(['erro','cancelado'].includes(d.fase))throw Error('O Chrome interrompeu o download. Confira a pasta antes de tentar novamente.');
          await esperar(1000);
        }
      } finally {
        observer.disconnect(); document.removeEventListener('click',clique,true);
        if (!baixados.includes(item.id)) await downloadRpc('cancelar',{token:pedido.token}).catch(()=>{});
        downloadPendente=null;
      }
    }
    mensagem(parar ? `Downloads pausados: ${baixados.length} concluído(s).` : `${baixados.length} arquivo(s) baixado(s). Abra a pasta e anexe os arquivos no destino. A legenda fica em legenda.txt; nenhum post foi enviado.`);
  }
  async function trabalhar(fn) {
    if (ativo || !carregado) return; ativo = true; parar = false; pintar();
    try { await fn(); } catch (e) { if (s.lote) { s.lote.fase = "conferir"; try { await salvar(); } catch {} } else if (parar) { s.busca = "pausada"; try { await salvar(); } catch {} } mensagem(e.message, true); }
    finally { ativo = false; pintar(); }
  }
  const host = document.createElement("div"); host.id = "estudio-telegram-midias";
  host.style.cssText = "position:fixed;left:16px;bottom:16px;z-index:2147483647";
  const sh = host.attachShadow({ mode: "open" });
  sh.innerHTML = `<style>
  *{box-sizing:border-box} :host{font:13px system-ui,sans-serif;color:#e4e7ef}button,input,select{font:inherit}button{cursor:pointer}button:disabled{opacity:.45;cursor:default}[hidden]{display:none!important}
  .abrir{padding:10px 15px;border:1px solid #41495c;border-radius:10px;color:#e4e7ef;background:#171b24;box-shadow:0 8px 22px #0005}section{width:min(380px,calc(100vw - 32px));max-height:calc(100vh - 90px);overflow:auto;margin-bottom:9px;border:1px solid #353b49;border-radius:14px;background:#15181f;box-shadow:0 16px 45px #0007}
  header{padding:17px;border-bottom:1px solid #ffffff0e;display:flex;align-items:center;justify-content:space-between;gap:12px}h2{margin:0;font-size:16px;font-weight:600}header small{color:#909aac;font-size:10px;display:block;margin-top:5px}header button{background:none;border:0;color:#aab3c6;font-size:20px}main{padding:16px;display:grid;gap:15px}
  .grupos{display:grid;gap:9px}.grupo{display:grid;grid-template-columns:1fr auto;gap:5px 8px;padding:11px;border:1px solid #ffffff12;border-radius:9px;background:#11141a}.grupo small{font-size:9px;letter-spacing:1px;color:#8590a5}.grupo b{font-size:12px;font-weight:500;overflow-wrap:anywhere;grid-column:1}.grupo button{grid-column:2;grid-row:1/3;align-self:center;padding:7px;font-size:10px}
  button{border:1px solid #ffffff20;border-radius:7px;background:#ffffff05;color:#d9dfec;padding:9px 11px;font-size:11px}button:hover{background:#ffffff0a}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #9bb4ff;outline-offset:2px}.prim{background:#3f5fb8;border-color:#607dcc;color:white}.linha{display:flex;gap:8px;flex-wrap:wrap}.linha>button{flex:1}.linha>label{flex:1;min-width:120px}
  label{display:grid;gap:7px;font-size:11px;color:#9ba6ba}select,input{width:100%;min-width:0;background:#0f1219;border:1px solid #ffffff22;border-radius:7px;padding:9px;color:#e5e9f2;font-size:12px}.stats{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #ffffff12;border-radius:9px;padding:11px 0}.stats>div{padding:0 11px}.stats>div+div{border-left:1px solid #ffffff10}.stats small{display:block;font-size:9px;color:#8d98ad}.stats b{display:block;font-size:20px;font-weight:500;margin-top:4px}.nota{font-size:10px;color:#8793a9;line-height:1.65;margin:0}.aviso{padding:11px;border:1px solid #ffffff14;border-radius:8px;color:#b4bfd3;background:#11151e;font-size:11px;line-height:1.6;overflow-wrap:anywhere}.aviso.erro{border-color:#aa8c4c60;color:#e3c98b}.revisao{display:grid;gap:10px;border:1px solid #64799e50;border-radius:9px;padding:12px}.revisao b{font-size:12px}.revisao label{display:flex;align-items:start;line-height:1.5}.revisao input{width:auto;margin-top:2px}footer{padding:0 16px 15px}.fim{font-size:10px;color:#8b97af;line-height:1.6}progress{width:100%;height:5px;accent-color:#6f8cda}summary{cursor:pointer;color:#a5b3ce;font-size:11px}details p{font-size:10px;line-height:1.65;color:#8a97af}
  </style><section hidden><header><div><h2>Transferir mídias</h2><small>HYDRA SCALE / TELEGRAM</small></div><button id="fechar" aria-label="Fechar painel">×</button></header><main>
  <div class="grupos"><div class="grupo"><small>01 · ORIGEM</small><b id="origem">Não escolhida</b><button id="usarOrigem">Usar grupo aberto</button></div><div class="grupo"><small>02 · DESTINO</small><b id="destino">Não escolhido</b><button id="usarDestino">Usar grupo aberto</button></div></div>
  <p class="nota">Crie seu grupo no Telegram. Marque a origem e o destino acima; depois volte à origem para carregar as mídias.</p>
  <div class="linha"><label>Tipos de mídia<select id="filtro"><option value="ambos">Imagens e vídeos</option><option value="imagem">Só imagens</option><option value="video">Só vídeos</option></select></label><label>Quantidade a copiar<input id="quantidade" type="number" min="1" step="1" inputmode="numeric" placeholder="Todas as encontradas"></label></div>
  <div class="stats"><div><small>ENCONTRADAS</small><b id="encontradas">0</b></div><div><small>ESCOLHIDAS</small><b id="escolhidas">0</b></div><div><small>CONFIRMADAS*</small><b id="confirmadas">0</b></div></div><p id="tipos" class="nota"></p><progress id="progresso" value="0" max="1"></progress>
  <div class="linha"><button id="carregar">Carregar mídias / continuar</button><button id="pausar" hidden>Pausar</button></div>
  <button class="prim" id="preparar">Selecionar próximo lote</button><button id="encaminhar" hidden>Abrir Encaminhar no Telegram</button>
  <div class="revisao" id="revisao" hidden><b id="lote"></b><p class="nota">O envio é confirmado no Telegram. Confira o grupo e o lote antes de marcar como enviado; em caso de dúvida, não repita.</p><label><input type="checkbox" id="conferi">Conferi que o lote inteiro chegou ao grupo de destino marcado acima.</label><button id="confirmar" disabled>Confirmar lote recebido*</button><button id="liberar">Não enviei este lote</button></div>
  <div class="aviso" id="status" role="status" aria-live="polite"></div><details><summary>Como funciona</summary><p>Abra a origem na mensagem mais recente. A busca lê imagens e vídeos do histórico que o Telegram carrega, sem baixar arquivos. Não há limite total imposto pela extensão; a seleção é dividida em lotes de até 80 mensagens. O encaminhamento usa o Telegram, mantém os originais e respeita conteúdo protegido. Álbuns cuja seleção não possa ser conferida param para revisão. A ordem é da mídia mais antiga encontrada para a mais recente. Deixe a aba aberta e não troque de conta durante a operação.</p><p>*Confirmadas significa lotes recebidos que você conferiu manualmente. A extensão não afirma confirmação pelo servidor do Telegram.</p></details></main><footer><button id="limpar">Nova transferência</button></footer></section><button class="abrir" id="abrir">⇄ Transferir mídias</button>`;
  // Controles privados do motor. A interface fica apenas na janela da extensão.
  const $ = (id) => sh.getElementById(id);
  function mensagem(t, e = false) { texto = t; erro = e; pintar(); }
  function pintar() {
    $("origem").textContent = s.origem?.nome || "Não escolhida"; $("destino").textContent = s.destino?.nome || "Não escolhido";
    $("origem").title = s.origem?.id || ""; $("destino").title = s.destino?.id || "";
    let st; try { st = C.stats(s); } catch (e) { st = { encontradas: s.itens.length, escolhidas: 0, confirmadas: 0, imagens: 0, videos: 0 }; texto = e.message; erro = true; }
    for (const id of ["encontradas", "escolhidas", "confirmadas"]) $(id).textContent = st[id].toLocaleString("pt-BR");
    $("tipos").textContent = `${st.imagens} imagens · ${st.videos} vídeos · busca: ${s.busca}.`;
    $("progresso").max = Math.max(1, st.escolhidas); $("progresso").value = st.confirmadas;
    $("status").textContent = texto; $("status").className = "aviso" + (erro ? " erro" : "");
    for (const id of ["usarOrigem", "usarDestino", "filtro", "quantidade", "carregar", "preparar", "limpar"]) $(id).disabled = !carregado || ativo || !!s.lote;
    $("carregar").disabled ||= !s.origem; $("preparar").disabled ||= !s.destino || !st.escolhidas;
    $("pausar").hidden = !ativo; $("revisao").hidden = !s.lote;
    $("encaminhar").hidden = s.lote?.fase !== "selecionado"; $("encaminhar").disabled = ativo;
    $("lote").textContent = s.lote ? `${s.lote.selecionadas || 0}/${s.lote.ids.length} mídias selecionadas · destino: ${s.destino?.nome}${s.lote.completo ? "" : " · seleção incompleta: não encaminhe este lote"}` : "";
    $("confirmar").disabled = ativo || !$("conferi").checked || !s.lote?.completo; $("liberar").disabled = ativo;
  }
  $("abrir").onclick = () => { sh.querySelector("section").hidden = !sh.querySelector("section").hidden; };
  $("fechar").onclick = () => { sh.querySelector("section").hidden = true; };
  for (const [btn, field] of [["usarOrigem", "origem"], ["usarDestino", "destino"]]) $(btn).onclick = () => trabalhar(async () => {
    if (s.lote) throw Error("Confira o lote pendente antes de mudar de grupo.");
    const p = frame().peer;
    if (field === "origem" && s.origem && s.origem.id !== p.id && s.itens.length) throw Error("Use Nova transferência antes de escolher outra origem.");
    if (field === "destino" && s.confirmados.length && s.destino?.id !== p.id) throw Error("Use Nova transferência antes de mudar um destino que já recebeu lotes.");
    const outro = s[field === "origem" ? "destino" : "origem"];
    if (outro && (outro.id === p.id || outro.contexto !== p.contexto)) throw Error("Escolha grupos diferentes na mesma conta e na mesma aba.");
    s[field] = p; await salvar(); mensagem(`${field === "origem" ? "Origem" : "Destino"} marcado: ${p.nome}.`);
  });
  $("filtro").onchange = () => { if (ativo || s.lote) return; s.filtro = $("filtro").value; salvar().catch((e) => mensagem(e.message, true)); pintar(); };
  $("quantidade").oninput = () => { if (ativo || s.lote) return; s.quantidade = $("quantidade").value; salvar().catch((e) => mensagem(e.message, true)); pintar(); };
  $("carregar").onclick = () => trabalhar(inventario); $("preparar").onclick = () => trabalhar(preparar); $("encaminhar").onclick = () => trabalhar(encaminhar);
  $("pausar").onclick = () => { parar = true; mensagem("Pausando na próxima etapa…"); };
  $("conferi").onchange = pintar;
  $("confirmar").onclick = () => trabalhar(async () => { if (!$("conferi").checked) return; const f = frame(); if (!s.destino || f.peer.id !== s.destino.id || f.peer.contexto !== s.destino.contexto) throw Error("Abra o grupo de destino e confira o recebimento antes de confirmar o lote."); C.resolve(s, true); $("conferi").checked = false; await salvar(); mensagem("Lote registrado como recebido, conforme sua conferência. Volte à origem para preparar o próximo."); });
  $("liberar").onclick = () => trabalhar(async () => { if (!confirm("Confirma que este lote NÃO foi enviado? Se você enviou ou está em dúvida, cancele para evitar duplicações.")) return; const f = certo(); const cancel = f.chat.querySelector(".selection-container-close"); if (visivel(cancel)) cancel.click(); await esperar(300); if (numeroSelecionadas(certo())) throw Error("Cancele a seleção no Telegram antes de liberar este lote."); C.resolve(s, false); $("conferi").checked = false; await salvar(); mensagem("Lote liberado porque você confirmou que não houve envio."); });
  $("limpar").onclick = () => trabalhar(async () => { if (s.lote) throw Error("Confira o lote pendente antes de iniciar outra transferência."); if (s.itens.length && !confirm("Iniciar outra transferência e limpar apenas este histórico local? As mensagens dos grupos não serão apagadas.")) return; s = C.fresh(); await salvar(); $("filtro").value = "ambos"; $("quantidade").value = ""; mensagem("Abra o próximo grupo de origem."); });
  carregado = true; $("filtro").value = "ambos"; $("quantidade").value = ""; pintar();
  const grupos = new Map(); let contextoGrupos = location.pathname + location.search;
  function linhasGrupos() {
    if (contextoGrupos !== location.pathname + location.search) { grupos.clear(); contextoGrupos = location.pathname + location.search; }
    const list = [...document.querySelectorAll("#column-left .chatlist [data-peer-id], #column-left .chatlist-chat[data-peer-id], .chatlist [data-peer-id]")];
    const rows = new Map();
    for (const e of list) {
      const id = e.dataset.peerId; if (!/^-\d{1,20}$/.test(id)) continue;
      const row = e.closest(".chatlist-chat, .chatlist-item, li, a") || e;
      const nome = (row.querySelector(".peer-title, .fullName, .chat-title") || (e.matches(".peer-title") ? e : null))?.textContent?.trim();
      if (nome) { grupos.set(id, { id, nome: nome.slice(0, 160) }); rows.set(id, row); }
    }
    try { const atual = frame().peer; grupos.set(atual.id, { id: atual.id, nome: atual.nome }); } catch {}
    return rows;
  }
  function estado() {
    linhasGrupos(); let stats; try { stats = C.stats(s); } catch { stats = { encontradas: s.itens.length, escolhidas: 0, confirmadas: 0, imagens: 0, videos: 0 }; }
    let baixadosEscolhidos=0; try {baixadosEscolhidos=C.eligible(s).filter(i=>baixados.includes(i.id)).length;} catch {}
    return { sessao, origem: s.origem, destino: s.destino, filtro: s.filtro, quantidade: s.quantidade, busca: s.busca, stats, ativo, carregado, texto, erro, baixados:baixadosEscolhidos, totalBaixados:baixados.length, pastaDownload, ultimoDownloadId, grupos: [...grupos.values()].sort((a, b) => a.nome.localeCompare(b.nome)), lote: s.lote ? { quantidade: s.lote.ids.length, selecionadas: s.lote.selecionadas || 0, fase: s.lote.fase, completo: s.lote.completo } : null };
  }
  function scrollLista() {
    let el = document.querySelector("#column-left .chatlist, .chatlist");
    while (el && el !== document.body) { if (el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 3 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) return el; el = el.parentElement; }
    return null;
  }
  async function buscarGrupos() {
    const scroll = scrollLista(); linhasGrupos();
    if (!scroll) { mensagem("Grupos da lista carregada identificados. Abra a pasta Todos no Telegram para procurar os demais."); return; }
    let anterior = "", estavel = 0;
    while (!parar) {
      linhasGrupos(); mensagem(`${grupos.size} grupos e canais identificados na lista aberta do Telegram…`);
      const marca = grupos.size + ":" + scroll.scrollHeight + ":" + scroll.scrollTop;
      estavel = marca === anterior ? estavel + 1 : 0; anterior = marca;
      if (estavel >= 12) break;
      scroll.scrollTop += Math.max(160, scroll.clientHeight * .8); await esperar(700);
    }
    mensagem(`${grupos.size} grupos e canais encontrados. A lista depende da conta e da pasta abertas no Telegram.`);
  }
  async function abrirGrupo(id) {
    let atual; try { atual = frame().peer; } catch {}
    if (atual?.id !== id) {
      let row = linhasGrupos().get(id);
      if (!row) {
        const scroll = scrollLista(); if (!scroll) throw Error("Abra esse grupo no Telegram e use Usar grupo aberto.");
        scroll.scrollTop = 0; let antes = "", estavel = 0;
        while (!parar && !row) {
          await esperar(600); row = linhasGrupos().get(id); if (row) break;
          const marca = scroll.scrollTop + ":" + scroll.scrollHeight;
          estavel = marca === antes ? estavel + 1 : 0; antes = marca;
          if (estavel >= 12) throw Error("Não consegui localizar o grupo nesta pasta. Abra-o no Telegram e use Usar grupo aberto.");
          scroll.scrollTop += Math.max(160, scroll.clientHeight * .7);
        }
      }
      if (parar || !row) throw Error("Seleção de grupo pausada.");
      row.click(); await aguardar(() => { try { return frame().peer.id === id; } catch { return false; } }, "Aguarde o grupo abrir no Telegram e tente novamente.", 12000);
    }
    if (parar) throw Error("Seleção de grupo pausada.");
    if (frame().peer.id !== id) throw Error("O Telegram abriu outra conversa. A operação foi interrompida.");
  }
  async function abrirOrigem() {
    if (!s.origem) throw Error("Escolha a origem na lista de grupos.");
    if (s.origem.contexto !== location.pathname + location.search) throw Error("Volte à mesma conta do Telegram da origem selecionada.");
    await abrirGrupo(s.origem.id);
    C.assertOrigin(s, frame().peer);
  }
  async function escolherGrupo(id, campo) {
    linhasGrupos();
    if (!["origem", "destino"].includes(campo) || !grupos.has(id)) throw Error("Grupo não encontrado na lista desta conta. Use Buscar mais grupos.");
    if (s.lote) throw Error("Confira o lote pendente antes de trocar de grupo.");
    // Escolher um destino não exige abrir o grupo nem carregar mensagens.
    // Grupos vazios usam o ID e o nome identificados na própria lista do Telegram.
    const p = C.peer({ ...grupos.get(id), contexto: location.pathname + location.search });
    if (campo === "origem" && s.origem && s.origem.id !== p.id && s.itens.length) throw Error("Use Nova transferência antes de escolher outra origem.");
    if (campo === "destino" && s.confirmados.length && s.destino?.id !== p.id) throw Error("Use Nova transferência antes de mudar o destino.");
    const outro = s[campo === "origem" ? "destino" : "origem"];
    if (outro && (outro.id === p.id || outro.contexto !== p.contexto)) throw Error("Origem e destino devem ser grupos diferentes na mesma conta.");
    s[campo] = p; await salvar(); mensagem(`${campo === "origem" ? "Origem" : "Destino"} marcado: ${p.nome}.`);
  }
  chrome.runtime.onMessage.addListener((m, sender, reply) => {
    if (m?.tipo !== "ESTUDIO_MIDIAS_ACAO") return;
    if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL(""))) { reply({ ok: false, erro: "Origem não autorizada." }); return false; }
    try {
      if (m.acao === "estado") { reply({ ok: true, estado: estado() }); return false; }
      if (!carregado) throw Error("O histórico local ainda não está disponível. Aguarde ou recarregue o Telegram.");
      if (m.acao === "pausar") { $("pausar").onclick(); reply({ ok: true, estado: estado() }); return false; }
      if (ativo) throw Error("Aguarde a operação atual ou use Pausar.");
      if (["preparar","encaminhar","confirmar","liberar"].includes(m.acao)) throw Error("Use Baixar na pasta e anexe os arquivos no Telegram. Encaminhamento não está ativo nesta versão.");
      if (m.acao === "opcoes") {
        if (s.lote) throw Error("Confira o lote antes de mudar os filtros.");
        if (!["imagem", "video", "ambos"].includes(m.filtro)) throw Error("Filtro inválido.");
        const antes = { filtro: s.filtro, quantidade: s.quantidade };
        s.filtro = m.filtro; s.quantidade = String(m.quantidade ?? "");
        try { C.eligible(s); } catch (e) { Object.assign(s, antes); throw e; }
        salvar().catch((e) => mensagem(e.message, true)); pintar();
      } else if (m.acao === "iniciar") trabalhar(iniciarEnvio);
      else if (m.acao === "baixar") trabalhar(()=>baixarNaPasta(String(m.pasta||"")));
      else if (m.acao === "abrir-destino") trabalhar(async()=>{ if(!s.destino)throw Error("Escolha o destino na lista."); await abrirGrupo(s.destino.id); mensagem(`Destino aberto: ${s.destino.nome}. Anexe os arquivos pelo clipe, cole a legenda e confira antes de enviar.`); });
      else if (m.acao === "limpar") { s=C.fresh(); baixados=[]; pastaDownload=""; ultimoDownloadId=null; mensagem("Nova transferência. Escolha a origem."); }
      else if (m.acao === "grupos") trabalhar(buscarGrupos);
      else if (m.acao === "grupo") trabalhar(() => escolherGrupo(String(m.id || ""), m.campo));
      else {
        const ids = { origem: "usarOrigem", destino: "usarDestino", carregar: "carregar", preparar: "preparar", encaminhar: "encaminhar", confirmar: "confirmar", liberar: "liberar", limpar: "limpar" };
        const id = ids[m.acao]; if (!id) throw Error("Comando de transferência desconhecido.");
        if (m.acao === "confirmar") { $("conferi").checked = m.conferido === true; }
        $(id).onclick();
      }
      reply({ ok: true, estado: estado() });
    } catch (e) { reply({ ok: false, erro: e.message, estado: estado() }); }
    return false;
  });
})();

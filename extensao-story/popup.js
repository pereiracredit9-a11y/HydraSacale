function mostrarStatus(texto, erro = false) {
  const status = document.getElementById("status");
  status.textContent = texto;
  status.dataset.error = String(erro);
}

async function abrir(url) {
  try {
    await (globalThis.EstudioPopupAbrir ? EstudioPopupAbrir(url) : chrome.tabs.create({ url }));
  } catch {
    mostrarStatus("Não foi possível abrir a página. Tente novamente.", true);
  }
}

async function verificarSessao() {
  const text = document.getElementById("sessionText");
  const dot = document.getElementById("sessionDot");
  text.textContent = "Verificando…";
  dot.style.background = "#f6b94b";
  document.getElementById("perfil").textContent = "Verificando sua conta…";
  try {
    const result = await Promise.race([chrome.runtime.sendMessage({ tipo: "ESTUDIO_CHECK_INSTAGRAM_SESSION", tabId:Number(document.getElementById("instagramTab").value) || undefined }), new Promise((_, no) => setTimeout(() => no(Error("prazo")), 12000))]);
    if (result && result.licenca === "bloqueada") { document.getElementById("perfil").textContent = "Extensão bloqueada"; text.textContent = result.nota || "Entre com a sua chave do Hydra Scale."; dot.style.background = "#ff7070"; return; }
    const select=document.getElementById("instagramTab"); select.replaceChildren();
    for(const a of result?.abas || []) { const o=document.createElement("option");o.value=a.id;o.textContent=(a.username?"@"+a.username:"Perfil não identificado")+" · aba "+a.id;select.append(o); }
    if(result?.selecionada) select.value=result.selecionada;
    document.getElementById("perfil").textContent=result?.username?"@"+result.username:result?.abas?.length?"Confira o perfil no Instagram":"Instagram não encontrado";
    text.textContent = result?.note || "Abra Instagram para verificar a sessão.";
    dot.style.background = result?.sessionLooksActive ? "#36ce91" : "#f6b94b";
  } catch (e) {
    document.getElementById("perfil").textContent = "Sem resposta da extensão";
    text.textContent = e && e.message === "prazo" ? "A extensão em segundo plano não respondeu. Recarregue-a em chrome://extensions e abra o popup de novo." : "Não foi possível verificar. Abra o Instagram e tente novamente.";
    dot.style.background = "#ff7070";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("abrirInstagram").addEventListener("click", () => abrir("https://www.instagram.com/"));
  document.getElementById("verificar").addEventListener("click", verificarSessao);
  document.getElementById("instagramTab").addEventListener("change", verificarSessao);
  document.getElementById("abrirEstudio").addEventListener("click", () => abrir("https://hydrascale.vercel.app/#storylink"));
  verificarSessao();
});

// ---------- Tracker: um menu e uma ferramenta por vez (Instagram, Telegram Import, Telegram Funil, Shark Bot) ----------
const SITES = { telegram: "web.telegram.org", shark: "sharkbot.com.br" };
const $ = (id) => document.getElementById(id);
function status2(t, erro = false) { const s = $("status2"); s.textContent = t; s.dataset.error = String(erro); }
async function abaAtiva() { if (globalThis.EstudioPopupAba) return EstudioPopupAba(); const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); return t; }
async function pedir(site, acao) {
  const t = await abaAtiva();
  if (!t?.url || !t.url.includes(SITES[site])) throw new Error(site === "telegram" ? "Abra a conversa com o bot no Telegram Web e tente de novo." : "Abra o Shark Bot (Meus Fluxos ou um fluxo) e tente de novo.");
  try { return await chrome.tabs.sendMessage(t.id, { alvo: "estudio", acao }); }
  catch { throw new Error("A página ainda não carregou a extensão. Recarregue a aba (F5) e tente de novo."); }
}
async function copiarTexto(texto) { await navigator.clipboard.writeText(texto); }
const bytesLegivel = (n) => n >= 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";

let funilGravando = false;
function pintarGravar() { const b = $("tgGravar"); b.textContent = funilGravando ? "Parar gravação" : "Ligar gravação"; b.classList.toggle("gravando", funilGravando); }
async function atualizarFunil() {
  const t = await abaAtiva(), url = t?.url || "", tel = url.includes(SITES.telegram);
  $("clDot").style.background = tel ? "#36ce91" : "#f6b94b";
  if (!tel) { $("clSite").textContent = "Abra a conversa com o bot"; $("clTexto").textContent = "Abra o Telegram Web em uma conversa com o bot que você quer gravar."; $("fnBot").hidden = true; return; }
  let r = null; try { r = await chrome.tabs.sendMessage(t.id, { alvo: "estudio", acao: "estado" }); } catch { /* página sem a extensão ainda */ }
  if (!r?.ok) { $("clSite").textContent = "Telegram Web"; $("clTexto").textContent = "Recarregue a aba (F5) para a extensão ler a conversa."; return; }
  funilGravando = !!r.gravando; pintarGravar();
  $("clSite").textContent = r.bot ? r.bot + (r.usuario ? " · @" + r.usuario : "") : "Telegram Web";
  const foto = $("fnFoto"); if (r.foto) { if (foto.src !== r.foto) foto.src = r.foto; foto.hidden = false; $("clDot").hidden = true; } else { foto.hidden = true; $("clDot").hidden = false; }
  $("clTexto").textContent = r.gravando ? "Gravando: use o bot normalmente. Eu anoto mensagens, pausas e mídias." : "Abra a conversa com o bot e ligue a gravação antes de rodar o funil.";
  $("fnMsgs").textContent = r.mensagens ?? 0; $("fnMidias").textContent = r.midias ?? 0; $("fnSalvas").textContent = (r.midiasSalvas ?? 0) + (r.baixando ? "…" : "");
  if (r.secao) $("tgSecao").value = r.secao;
  const fa = $("fnFotoAviso"); fa.hidden = !(r.foto && r.fotoLargura > 0 && r.fotoLargura < 300); if (!fa.hidden) fa.textContent = `Foto do bot pequena (${r.fotoLargura} px). Clique no nome do bot no Telegram para abrir “Dados do bot”: a foto grande é capturada sozinha.`;
  const aviso = $("fnAviso"); aviso.hidden = !(r.semArquivo > 0);
  if (r.semArquivo > 0) aviso.textContent = `${r.semArquivo} mídia(s) ainda sem arquivo. Vídeos e áudios só carregam depois do play: dê play no Telegram e eu pego automaticamente.`;
  const bot = $("fnBot"); bot.hidden = !r.bytes; if (r.bytes) bot.textContent = "Guardado para o ZIP: " + bytesLegivel(r.bytes);
}
const VISTAS = ["menu", "instagram", "import", "funil", "shark"];
function trk(v) {
  $("trkMenu").hidden = v !== "menu";
  for (const k of ["instagram", "funil", "shark"]) $("trk-" + k).hidden = v !== k;
  const midias = $("modoMidias"); if (midias) midias.hidden = v !== "import";
  $("modoClonador").hidden = v === "import";
  status2("");
  try { chrome.storage.local.set({ trkVista: v }); } catch { /* sem armazenamento */ }
  if (v === "funil") atualizarFunil().catch(() => {});
  if (v === "import") window.dispatchEvent(new CustomEvent("estudio-modo-midias"));
}
function trocarModo(m) {
  const tracker = m === "clonador" || m === "midias";
  $("modoCriador").hidden = m !== "criador"; $("modoClonador").hidden = m !== "clonador"; if ($("modoMidias") && m === "criador") $("modoMidias").hidden = true;
  document.querySelectorAll(".modos button").forEach((b) => b.classList.toggle("sel", (b.dataset.modo === "clonador" && tracker) || b.dataset.modo === m));
  if (tracker) trk(m === "midias" ? "import" : "menu");
  try { chrome.storage.local.set({ modoPopup: m === "midias" ? "clonador" : m }); } catch { /* sem armazenamento */ }
}
document.querySelectorAll(".modos button").forEach((b) => b.addEventListener("click", () => trocarModo(b.dataset.modo)));
document.querySelectorAll("[data-trk]").forEach((b) => b.addEventListener("click", () => { const v = b.dataset.trk; if (VISTAS.includes(v)) trk(v); }));
document.querySelectorAll("[data-trk-voltar]").forEach((b) => b.addEventListener("click", () => trk("menu")));
try { chrome.storage.local.get(["modoPopup", "trkVista"], (r) => { if (r?.modoPopup === "clonador") { trocarModo("clonador"); if (VISTAS.includes(r.trkVista) && r.trkVista !== "menu") trk(r.trkVista); } }); } catch { /* ignora */ }
setInterval(() => { if (!$("trk-funil").hidden && !$("modoClonador").hidden) atualizarFunil().catch(() => {}); }, 1500);

const agir = (id, fn) => $(id).addEventListener("click", async () => { try { status2(""); await fn(); } catch (e) { status2(e.message || "Não consegui concluir.", true); } });
agir("tgGravar", async () => { const r = await pedir("telegram", "gravar"); funilGravando = !!r?.gravando; pintarGravar(); status2(funilGravando ? "Gravando: rode o funil no bot. Dê play nos vídeos e áudios para eu pegar os arquivos." : "Gravação parada. Baixe o ZIP quando quiser."); atualizarFunil().catch(() => {}); });
agir("tgTela", async () => { const r = await pedir("telegram", "tela"); status2(`Capturado: ${r?.itens ?? 0} itens no total.`); atualizarFunil().catch(() => {}); });
agir("tgZip", async () => {
  status2("Preparando o ZIP…"); const r = await pedir("telegram", "zip");
  if (!r?.ok) throw new Error(r?.erro || "Não consegui gerar o ZIP.");
  status2(`ZIP pronto: “${r.nomeArquivo}” (${bytesLegivel(r.bytes)}). Escolha a pasta na janela de salvar. ${r.midias} mídia(s)${r.semArquivo ? `, ${r.semArquivo} sem arquivo` : ""}${r.foto ? ", foto do bot incluída" : ", sem foto do bot (abra a conversa para ela carregar)"}. ${r.respostaImediata === true ? "O bot responde na hora." : r.respostaImediata === false ? "O bot demora para responder: as pausas foram anotadas." : ""} No Estúdio: Bot Telegram > Fluxos > Clonar fluxo Telegram.`);
});
agir("tgCopiar", async () => { const r = await pedir("telegram", "codigo"); if (!r?.codigo) throw new Error("Nada gravado ainda. Ligue a gravação ou capture a tela."); await copiarTexto(r.codigo); status2(`Código copiado (${r.itens} itens). Cole em Fluxos > Importar de outro bot.`); });
agir("shCopiar", async () => { const r = await pedir("shark", "codigo"); if (r?.erro) throw new Error(r.erro); await copiarTexto(r.codigo); status2(`Código copiado: ${r.blocos} blocos. Cole em Fluxos > Importar de outro bot.`); });
agir("shTodos", async () => { const r = await pedir("shark", "todos"); status2(r?.mensagem || "Baixando o arquivo com todos os fluxos…"); });
agir("abrirTelegram", () => abrir("https://web.telegram.org/k/")); agir("abrirShark", () => abrir("https://sharkbot.com.br/fluxos"));
agir("abrirImportar", () => abrir("https://hydrascale.vercel.app/painel#telegram"));

$("importarPerfil").addEventListener("click", () => abrir(chrome.runtime.getURL("importar.html")));
$("trackerPerfil").addEventListener("click", async () => { const t = await abaAtiva(), win = await EstudioPopupBrowserWindowId(); const u = new URL(chrome.runtime.getURL("importar.html")); u.searchParams.set("origem", win); if (t?.id) u.searchParams.set("tab", t.id); await abrir(u.href); });
$("abrirMaturador").addEventListener("click", () => abrir("https://hydrascale.vercel.app/painel#maturador"));
$("permitirGmail").addEventListener("click", async () => {
  try {
    // Scope: Gmail (read the Instagram confirmation code) and the official Google sign-in page.
    const permitido = await chrome.permissions.request({ origins: ["https://mail.google.com/*", "https://accounts.google.com/*"] });
    mostrarStatus(permitido ? "Acesso permitido apenas ao Gmail e ao login do Google. A extensão só abre o Gmail das contas da sua lista e lê o código do Instagram." : "Permissão não concedida. Você pode colar o código no Maturador.");
  } catch { mostrarStatus("Não foi possível habilitar a leitura. Você pode colar o código no Maturador.", true); }
});
$("permitirZernio").addEventListener("click",async()=>{try{const ok=await chrome.permissions.request({origins:['https://zernio.com/*']});mostrarStatus(ok?'Zernio permitida: cadastro, chave privada e conexão da dupla.':'Permissão Zernio não concedida.');}catch{mostrarStatus('Não foi possível habilitar a Zernio.',true);}});
$("permitirOutlook").addEventListener("click", async () => {
  try {
    const permitido=await chrome.permissions.request({origins:['https://outlook.live.com/*','https://login.live.com/*','https://login.microsoftonline.com/*','https://account.live.com/*']});
    mostrarStatus(permitido?'Acesso ao Outlook e login Microsoft permitido para as contas da sua lista.':'Permissão não concedida. Você pode colar o código no Maturador.');
  } catch {mostrarStatus('Não foi possível habilitar o Outlook. Você pode colar o código no Maturador.',true);}
});

// Etapa do funil, baixar só o código e limpar a captura.
$("tgSecao").addEventListener("change", async (e) => { try { const t = await abaAtiva(); if (new URL(t.url).hostname !== "web.telegram.org") throw Error("Abra o Telegram Web."); await chrome.tabs.sendMessage(t.id, { alvo: "estudio", acao: "secao", sec: e.target.value }); status2("Etapa marcada."); } catch (err) { status2(err.message, true); } });
agir("tgLimpar", async () => { if (!confirm("Limpar a captura deste funil (mensagens e mídias guardadas)?")) return; await pedir("telegram", "limpar"); status2("Captura limpa."); atualizarFunil().catch(() => {}); });
agir("tgBaixar", async () => { const r = await pedir("telegram", "codigo"); if (!r?.codigo) throw Error("Capture mensagens antes de baixar."); await chrome.downloads.download({ url: "data:text/plain;charset=utf-8," + encodeURIComponent(r.codigo), filename: "fluxo-telegram.txt", saveAs: true }); status2("Arquivo do funil preparado."); });

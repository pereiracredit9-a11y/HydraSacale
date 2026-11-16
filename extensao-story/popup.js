function mostrarStatus(texto, erro = false) {
  const status = document.getElementById("status");
  status.textContent = texto;
  status.dataset.error = String(erro);
}

async function abrir(url) {
  try {
    await chrome.tabs.create({ url });
  } catch {
    mostrarStatus("Não foi possível abrir a página. Tente novamente.", true);
  }
}

async function verificarSessao() {
  const text = document.getElementById("sessionText");
  const dot = document.getElementById("sessionDot");
  text.textContent = "Verificando…";
  dot.style.background = "#f6b94b";
  try {
    const result = await chrome.runtime.sendMessage({ tipo: "ESTUDIO_CHECK_INSTAGRAM_SESSION", tabId:Number(document.getElementById("instagramTab").value) || undefined });
    const select=document.getElementById("instagramTab"); select.replaceChildren();
    for(const a of result?.abas || []) { const o=document.createElement("option");o.value=a.id;o.textContent=(a.username?"@"+a.username:"Perfil não identificado")+" · aba "+a.id;select.append(o); }
    if(result?.selecionada) select.value=result.selecionada;
    document.getElementById("perfil").textContent=result?.username?"@"+result.username:result?.abas?.length?"Confira o perfil no Instagram":"Instagram não encontrado";
    text.textContent = result?.note || "Abra Instagram para verificar a sessão.";
    dot.style.background = result?.sessionLooksActive ? "#36ce91" : "#f6b94b";
  } catch {
    text.textContent = "Não foi possível verificar. Abra Instagram e tente novamente.";
    dot.style.background = "#ff7070";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("abrirInstagram").addEventListener("click", () => abrir("https://www.instagram.com/"));
  document.getElementById("verificar").addEventListener("click", verificarSessao);
  document.getElementById("instagramTab").addEventListener("change", verificarSessao);
  document.getElementById("abrirEstudio").addEventListener("click", () => abrir("https://seuestudio.vercel.app/#storylink"));
  verificarSessao();
});

document.getElementById("importarPerfil").addEventListener("click",()=>chrome.tabs.create({url:chrome.runtime.getURL("importar.html")}));
document.getElementById('abrirMaturador').addEventListener('click',()=>abrir('https://seuestudio.vercel.app/painel#maturador'));
document.getElementById('permitirGmail').addEventListener('click',async()=>{
  try {
    // Scope: Gmail (read the Instagram confirmation code) and the official Google sign-in page.
    const permitido=await chrome.permissions.request({origins:['https://mail.google.com/*','https://accounts.google.com/*']});
    mostrarStatus(permitido?'Acesso permitido apenas ao Gmail e ao login do Google. A extensão só abre o Gmail das contas da sua lista e lê o código do Instagram.':'Permissão não concedida. Você pode colar o código no Maturador.');
  } catch {mostrarStatus('Não foi possível habilitar a leitura. Você pode colar o código no Maturador.',true);}
});

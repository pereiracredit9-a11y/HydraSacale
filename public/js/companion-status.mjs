// Cartão "Conexão com o Instagram" para telas que dependem do Companion (Importar perfil), igual ao do Story com link:
// mostra se a extensão responde, a versão, as abas do Instagram abertas e a conta de cada uma. Atualiza sozinho.
import { pedirCompanion, VERSAO_COMPANION } from "./story-editor.mjs";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cs = { testando: false, diag: null, erro: "", em: 0 };

// Texto e situação a partir do último teste: função pura, testável.
export function situacaoCompanion({ versaoInstalada, diag, erro, versaoEsperada = VERSAO_COMPANION }) {
  if (erro && !diag) return { tom: "ruim", titulo: "Companion sem resposta", dica: erro };
  if (!versaoInstalada && !diag) return { tom: "ruim", titulo: "Companion não encontrado", dica: "Instale a extensão (botão Baixar Companion), carregue em chrome://extensions e recarregue o Estúdio." };
  const v = diag?.versao || versaoInstalada;
  if (v && v !== versaoEsperada) return { tom: "atencao", titulo: "Atualize o Companion", dica: `Instalada v${v}; o Estúdio precisa da versão ${versaoEsperada==='1.1.2'?'1.1.2 OFICIAL':'v'+versaoEsperada}. Recarregue a extensão e o Estúdio.` };
  const abas = diag?.abas || [];
  if (!abas.length) return { tom: "atencao", titulo: "Abra o Instagram", dica: "Abra o instagram.com neste mesmo Chrome (perfil logado). A aba é reconhecida sozinha." };
  const ativa = abas.find((a) => a.id === diag.selecionada) || abas.find((a) => a.username && a.sessionLooksActive);
  if (!ativa?.username) return { tom: "atencao", titulo: "Aba encontrada, conta não identificada", dica: "Recarregue a aba do Instagram e confirme que está logado." };
  return { tom: "ok", titulo: "Conectado ao Instagram", dica: `Conta ativa: @${ativa.username}. Para clonar nas outras contas, deixe-as adicionadas em "Trocar de conta" no Instagram: a troca é automática.`, conta: ativa.username };
}

export function vStatusCompanion(agora = Date.now()) {
  const versaoInstalada = typeof document !== "undefined" ? document.documentElement?.dataset?.estudioCompanion || "" : "";
  const s = situacaoCompanion({ versaoInstalada, diag: cs.diag, erro: cs.erro }), abas = cs.diag?.abas || [];
  const lista = abas.length ? `<ul class="comp-abas">${abas.map((a) => `<li class="${a.username ? "ok" : ""}"><b>${a.username ? "@" + esc(a.username) : "conta não identificada"}</b><small>${esc(a.title || "Instagram")}${a.ativa ? " · aba em uso" : ""}</small></li>`).join("")}</ul>` : "";
  return `<section class="comp-status comp-${s.tom}" data-comp-status aria-live="polite"><div class="comp-topo"><span class="comp-ponto" aria-hidden="true"></span><div><span class="rotulo">COMPANION · INSTAGRAM</span><h2>${esc(s.titulo)}</h2><p>${esc(s.dica)}</p></div><button class="btn sm" data-comp-testar ${cs.testando ? "disabled" : ""}>${cs.testando ? "Verificando…" : "Testar conexão"}</button></div>${lista}<small class="comp-hora">${cs.em ? "Conferido às " + new Date(cs.em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) + " · atualiza sozinho" : "Ainda não conferido"}</small></section>`;
}

export function instalarStatusCompanion({ pedir = pedirCompanion, intervalo = 10_000 } = {}) {
  // Troca só o cartão (sem redesenhar a página inteira), para não tirar o foco de quem está editando legendas.
  const render = () => { const el = document.querySelector("[data-comp-status]"); if (el) el.outerHTML = vStatusCompanion(); };
  const verificar = async () => {
    if (cs.testando) return; cs.testando = true; render();
    try { const r = await pedir("ESTUDIO_STORY_DIAGNOSTICAR", "ESTUDIO_STORY_DIAGNOSTICO_RESULT", {}, 20_000); if (!r?.ok) throw Error(r?.note || "A conexão não pôde ser verificada."); cs.diag = r; cs.erro = ""; }
    catch (e) { cs.diag = null; cs.erro = e.message; }
    cs.em = Date.now(); cs.testando = false; render();
  };
  document.addEventListener("click", (e) => { const b = e.target.closest?.("[data-comp-testar]"); if (b?.matches?.("[data-comp-testar]")) return verificar(); });
  // Só consulta enquanto o cartão está na tela; confere logo ao abrir e depois a cada 10 s.
  const timer = setInterval(() => { if (document.querySelector("[data-comp-status]") && Date.now() - cs.em > intervalo) verificar(); }, 3000); timer.unref?.();
  return verificar;
}

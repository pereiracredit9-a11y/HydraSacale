// Replicação do Story da conta mãe nas contas filhas (Clonador), com a menção personalizada por conta.
// A conta filha só publica de um Instagram logado nela neste Chrome: sem a aba, o Story espera na fila e sai
// sozinho quando a conta aparecer (a pessoa entra na filha, ou usa outro perfil/janela do Chrome com o Estúdio aberto).
// Sem dependência do navegador aqui: o Companion entra pela função `pedir`, então tudo é testável no Node.
const norm = (u) => String(u || "").trim().replace(/^@/, "").toLowerCase();
export const mencaoValida = (v) => !String(v ?? "").trim() || /^[a-z0-9._]{1,30}$/.test(norm(v));
export const pendente = (j) => j.estado === "aguardando" || j.estado === "sem-conta";
const INTERVALO_CHECAGEM = 30_000;

// Uma fila por Story publicado na mãe. Cada filha sai `atrasoMin` minutos depois da anterior (como o Clonador).
// A menção padrão de cada filha é a conta mãe: o Story da filha marca a mãe ("conta reversa"); dá para trocar ou apagar.
export function criarReplicas({ maeUsuario, filhas, atrasoMin = 2, agora = Date.now(), arquivo, link, textoBotao, estilo, estiloMencao }) {
  const passo = Math.max(1, Number(atrasoMin) || 2) * 60_000;
  return {
    maeUsuario: norm(maeUsuario), rodando: false,
    base: { arquivo, link, textoBotao: textoBotao || "Ver mais", estilo, estiloMencao },
    itens: filhas.map((f, i) => ({ id: f.integracao + "/" + f.conta, filha: { integracao: f.integracao, conta: f.conta, usuario: norm(f.usuario || f.conta) }, mencao: norm(maeUsuario), estado: "aguardando", quando: agora + (i + 1) * passo, proximaChecagem: 0, nota: "" })),
  };
}
export const proximaDevida = (R, agora = Date.now()) => R.itens.find((j) => pendente(j) && j.quando <= agora && (j.proximaChecagem || 0) <= agora) || null;

export async function publicarPreparado(R, job, { pedir, agora = Date.now() }) {
  let r;
  try { r = await pedir("ESTUDIO_STORY_PUBLICAR", "ESTUDIO_STORY_PUBLICAR_RESULT", { draftId: job.draftId, confirmAccount: false }, 110_000); }
  catch { r = { uncertain: true, note: "O Companion não confirmou o resultado." }; }
  if (r?.published === true) { job.estado = "feito"; job.nota = r.note || "O Instagram confirmou a publicação."; job.publicadoEm = agora; }
  else if (r?.uncertain) { job.estado = "incerto"; job.nota = "O Instagram não confirmou. Confira o perfil de @" + job.filha.usuario + " antes de tentar de novo."; }
  else { job.estado = "erro"; job.nota = r?.note || "O Instagram não confirmou a publicação."; }
  return job;
}

export async function publicarReplica(R, job, { pedir, agora = Date.now() }) {
  const u = job.filha.usuario;
  if (!mencaoValida(job.mencao)) { job.estado = "erro"; job.nota = "Menção inválida: use só o @usuário (letras, números, ponto e _)."; return job; }
  job.estado = "procurando"; job.nota = "";
  // Conta no cofre do Companion: publica pela sessão guardada, sem aba do Instagram e sem login no Chrome.
  let noCofre = false;
  try {
    const cofre = await pedir("ESTUDIO_STORY_COFRE_LISTAR", "ESTUDIO_STORY_COFRE_RESULT", {}, 8_000);
    noCofre = !!cofre?.ok && (cofre.contas || []).some((x) => norm(x.usuario) === u);
  } catch { noCofre = false; }
  let aba = null;
  if (!noCofre) {
    let diag; try { diag = await pedir("ESTUDIO_STORY_DIAGNOSTICAR", "ESTUDIO_STORY_DIAGNOSTICO_RESULT", { expectedUsername: u }, 60_000); } catch { diag = null; }
    aba = diag?.ok ? (diag.abas || []).find((a) => a.id === diag.selecionada) : null;
    if (!aba || norm(aba.username) !== u) {
      job.estado = "sem-conta"; job.proximaChecagem = agora + INTERVALO_CHECAGEM;
      job.nota = diag?.ok === false ? (diag.note || "Não consegui falar com o Companion.") : `Abra o Instagram logado em @${u} neste Chrome, ou coloque a sessão dela no cofre do Companion. O Story sai sozinho assim que a conta aparecer.`;
      return job;
    }
  }
  job.estado = "publicando";
  let prep; try { prep = await pedir("ESTUDIO_STORY_PREPARAR", "ESTUDIO_STORY_PREPARAR_RESULT", { tabId: noCofre ? null : aba.id, expectedUsername: u, confirmAccount: false, draft: { file: R.base.arquivo, link: R.base.link, buttonText: R.base.textoBotao, style: R.base.estilo, mention: job.mencao ? { username: norm(job.mencao), ...R.base.estiloMencao } : null } }, 90_000); }
  catch (e) { job.estado = "erro"; job.nota = e.message || "O Companion não respondeu."; return job; }
  if (!prep?.ok) { job.estado = "erro"; job.nota = prep?.note || "Não foi possível preparar o Story nesta conta."; return job; }
  job.draftId = prep.draftId; job.tabId = prep.tabId;
  if (prep.ajustesManuais) { job.estado = "conferir"; job.nota = `Confira o rascunho no Instagram (@${u}) e clique em "Já conferi, publicar".`; return job; }
  // Story diário com "Eu confirmo cada postagem": fica preparado até a pessoa tocar em postar.
  if (job.confirmar) { job.estado = "conferir"; job.nota = `Story preparado em @${u}. Toque em "Postar nesta conta".`; return job; }
  return publicarPreparado(R, job, { pedir, agora });
}

// Estado de uma filha para a tela do Clonador: [classe, rótulo, detalhe].
export function resumoReplica(j) {
  const hora = (ms) => { try { return new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); } catch { return ""; } };
  const m = j.mencao ? " · menção @" + j.mencao : "";
  switch (j.estado) {
    case "aguardando": return ["agenda", "Story na fila", "Story sai às " + hora(j.quando) + m];
    case "sem-conta": return ["espera", "Esperando a conta", j.nota || "Abra o Instagram logado nesta conta"];
    case "procurando": case "publicando": return ["espera", "Publicando…", "Story em andamento"];
    case "conferir": return ["espera", "Conferir", j.nota || "Confira o rascunho no Instagram"];
    case "feito": return ["ok", "Story publicado", "Story" + m];
    case "incerto": return ["erro", "Confira o perfil", j.nota || "O Instagram não confirmou"];
    case "erro": return ["erro", "Story falhou", j.nota || "Falhou"];
    default: return null;
  }
}

// ---------- tela ----------
const CHIP = { aguardando: ["Na fila", "espera"], "sem-conta": ["Esperando a conta", "atencao"], procurando: ["Procurando a conta…", "atencao"], publicando: ["Publicando…", "atencao"], conferir: ["Conferir no Instagram", "atencao"], feito: ["Publicado ✓", "ok"], erro: ["Falhou", "ruim"], incerto: ["Confira o perfil", "ruim"], pulado: ["Pulado", "espera"] };
export function vReplicasStory(R, esc, agora = Date.now()) {
  if (!R?.itens?.length) return "";
  const hora = (ms) => { try { return new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); } catch { return ""; } };
  const feitas = R.itens.filter((j) => j.estado === "feito").length, abertas = R.itens.some(pendente);
  return `<section class="cartao story-replicas" aria-label="Replicar o Story nas contas filhas">
    <div class="sr-topo"><div><span class="rotulo">CLONADOR · STORY</span><h2>Replicar nas contas filhas</h2><p class="ajuda">${feitas} de ${R.itens.length} publicado(s). Cada filha recebe o mesmo Story com a menção que você escolher abaixo (por padrão, a conta mãe @${esc(R.maeUsuario)}, a conta reversa).</p></div>
    <div class="sr-acoes">${abertas ? '<button class="btn sm prim" data-acao="storyReplicasTodas">Publicar todas agora</button>' : ""}<button class="btn sm" data-acao="storyReplicasFechar">Fechar</button></div></div>
    <ul class="sr-lista">${R.itens.map((j) => {
      const [rot, tom] = CHIP[j.estado] || ["", ""], edita = pendente(j), invalida = !mencaoValida(j.mencao);
      return `<li class="sr-item ${tom}"><div class="sr-id"><span class="sr-av">${esc(String(j.filha.usuario || "?")[0]?.toUpperCase() || "?")}</span><div><b>@${esc(j.filha.usuario)}</b><small>${j.estado === "aguardando" ? "Sai às " + hora(j.quando) : esc(j.nota || "")}</small></div><span class="sr-chip ${tom}">${rot}</span></div>
      <label class="sr-mencao">Menção neste Story<input data-replica-mencao="${esc(j.id)}" value="${esc(j.mencao ? "@" + j.mencao : "")}" placeholder="@conta (vazio = sem menção)" maxlength="31" autocomplete="off" spellcheck="false" aria-invalid="${invalida}" ${edita ? "" : "disabled"}></label>
      <div class="sr-ops">${edita ? `<button class="btn sm" data-acao="storyReplicaAgora" data-id="${esc(j.id)}">Publicar agora</button><button class="btn sm" data-acao="storyReplicaPular" data-id="${esc(j.id)}">Pular</button>` : ""}${j.estado === "conferir" ? `<button class="btn sm prim" data-acao="storyReplicaConferido" data-id="${esc(j.id)}">Já conferi, publicar</button>` : ""}${j.estado === "erro" ? `<button class="btn sm" data-acao="storyReplicaRepetir" data-id="${esc(j.id)}">Tentar de novo</button>` : ""}</div></li>`;
    }).join("")}</ul>
    <p class="ajuda">A conta filha só publica de um Instagram logado nela neste Chrome (entre na filha numa aba do Instagram). Se ela ainda não estiver aberta, o Story espera na fila e sai sozinho quando a conta aparecer. Mantenha esta página aberta até terminar: a fila fica nesta página.</p>
  </section>`;
}

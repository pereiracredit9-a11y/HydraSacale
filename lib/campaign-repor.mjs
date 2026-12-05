// Chave "repor horário perdido". Regra do dono: horário sem post de verdade no perfil entra numa fila (o mais antigo
// primeiro) e um conteúdo sai no lugar, com nova tentativa a cada 10 min até sair. Um por vez, no máximo um post por
// horário perdido e teto diário de tentativas. Publica sozinho, então só age depois de olhar o perfil.
import { localParaUtc } from "./contexto-agenda.mjs";
import { relogio } from "./alertas.mjs";

const MIN = 60_000, DIA = 24 * 60 * MIN;
const ESPERA = 10 * MIN, ENTRE_TENTATIVAS = 10 * MIN, TRAVADO = 20 * MIN, GUARDAR_APOS = 20 * MIN, DAQUI_A = 7 * MIN, MAXIMO_DIA = 12, POR_CONTEUDO = 3;
const GUARDADO = "Horário perdido: guardado para não sair junto com os outros. Agende de novo se quiser.";
// Conta restrita: insistir só piora. Os horários normais continuam tentando (1 por horário) e servem de sonda.
export const RESTRITA = /restrict|restringi/i;
const AVISO_RESTRITA = "a Meta restringiu a conta: nada sai até liberar (no app do Instagram: Configurações > Status da conta)";
const legendaDe = (i) => String(i.legenda?.instagram ?? i.legenda ?? "").slice(0, 2200).trim();
const daFonte = (todos, fonte) => todos.filter((i) => String(i.importacao?.fonte || "").toLowerCase() === String(fonte).toLowerCase() && i.quando);
const atrasavel = (i) => i.status === "agendado" || i.status === "erro" || i.status === "pronto" && /foi apagado/i.test(i.erro || "");
// Item que ocupa um horário da campanha. O substituto de uma reposição não é horário novo.
const ocupa = (i) => !i.importacao.compensa && !i.pausado && (["agendado", "publicando", "publicado", "erro"].includes(i.status) || i.status === "pronto" && /foi apagado|Horário (perdido|reposto)/i.test(i.erro || ""));
function localDe(t, fuso) {
  const { dia, minuto } = relogio(t, fuso);
  return `${dia}T${String(Math.floor(minuto / 60)).padStart(2, "0")}:${String(minuto % 60).padStart(2, "0")}`;
}
// "horarios" é a agenda da campanha (cobre horário que nem tem post na fila).
function slotsDe(lista, horarios = []) {
  return [...new Set([...lista.filter(ocupa).map((i) => i.quando), ...(Array.isArray(horarios) ? horarios.slice(-60) : [])]
    .filter((q) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(q)).map((q) => q.slice(0, 16)))].sort();
}
// Cada publicação do perfil cobre um horário só: o mais recente que já tinha chegado.
function semPost(slots, posts, T, utc) {
  const livres = slots.filter((q) => utc(q) <= T);
  if (!livres.length) return [];
  const inicio = utc(livres[0]) - 5 * MIN;
  for (const t of posts.map((p) => Date.parse(p.createdTime || p.timestamp || "")).filter((t) => t >= inicio && t <= T + MIN).sort((a, b) => a - b)) {
    const n = livres.findLastIndex((q) => utc(q) <= t + 5 * MIN);
    if (n >= 0) livres.splice(n, 1);
  }
  return livres.filter((q) => T - utc(q) >= ESPERA);
}
async function registrarTentativa(e, id, T) {
  const c = await e.config();
  await e.gravarConfig?.({ ...c, reporTentativas: [...(c.reporTentativas || []).filter((x) => T - x.em < DIA), { id, em: T }] });
}

// Atrasados anteriores a "antesDe" saem da fila e ficam "pronto" na Biblioteca: o envio automático não os solta em rajada.
export async function guardarAtrasados(e, fonte, antesDe, { agora = Date.now, salvarParcial = async () => {} } = {}) {
  const cfg = await e.config(), fuso = cfg.fuso || "America/Sao_Paulo", T = agora();
  const velhos = daFonte(await e.itens.listar(), fonte).filter((i) => atrasavel(i) && !i.importacao.compensado && !i.importacao.compensa && i.quando.slice(0, 16) < String(antesDe).slice(0, 16) && T - localParaUtc(i.quando, fuso) >= GUARDAR_APOS && T - localParaUtc(i.quando, fuso) <= DIA);
  let guardados = 0;
  const cli = velhos.length ? e.cliente(cfg) : null;
  for (const item of velhos) {
    if (item.zernio?.postId && typeof cli.apagarPost === "function") {
      // Se o provedor não deixa apagar (pode estar saindo), o post fica como está.
      try { await cli.apagarPost(item.zernio.postId); } catch (x) { if (x.status !== 404) continue; }
    }
    await e.itens.salvar({ ...item, status: "pronto", zernio: null, erro: GUARDADO });
    guardados++;
  }
  if (guardados) await salvarParcial();
  return guardados;
}

export async function reporPerdido(e, fonte, { agora = Date.now, salvarParcial = async () => {}, horarios = [], repor = false } = {}) {
  const cfg = await e.config();
  if (!cfg.compensarPerdidos && !repor) return { resultado: "desligado" };
  const fuso = cfg.fuso || "America/Sao_Paulo", T = agora(), utc = (q) => localParaUtc(q, fuso), quando = (i) => utc(i.quando);
  const todos = await e.itens.listar(), lista = daFonte(todos, fonte);
  const slots = slotsDe(lista, horarios).filter((q) => T - utc(q) <= DIA);
  if (!slots.some((q) => T - utc(q) >= ESPERA)) return { resultado: "nada" };
  // Stories e Reels de teste não aparecem na lista do perfil: sem como conferir, não publica.
  if (lista.some((i) => i.story || i.instagram?.trial)) return { resultado: "semConferencia" };
  const ultimoResultado = lista.filter((i) => ["erro", "publicado"].includes(i.status) && quando(i) <= T).sort((a, b) => quando(b) - quando(a))[0];
  if (ultimoResultado?.status === "erro" && RESTRITA.test(ultimoResultado.erro || "")) return { resultado: "restrita", erro: AVISO_RESTRITA };
  const tentativas = (cfg.reporTentativas || []).filter((x) => T - x.em < DIA), marcas = lista.map((i) => i.importacao.compensaEm || 0).filter((em) => T - em < DIA);
  if (Math.max(tentativas.length, marcas.length) >= MAXIMO_DIA) return { resultado: "limite" };
  // Post realmente a caminho segura a fila; "publicando" há mais de 20 min é considerado travado.
  const saindo = todos.some((i) => i.quando && (i.status === "publicando" && quando(i) > T - TRAVADO || i.status === "agendado" && quando(i) > T - ESPERA && quando(i) <= T + 5 * MIN));
  if (saindo || [...marcas, ...tentativas.map((x) => x.em)].some((em) => T - em < ENTRE_TENTATIVAS)) return { resultado: "aguardar" };

  const cli = e.cliente(cfg);
  if (typeof cli.postsPublicados !== "function") return { resultado: "semConferencia" };
  let posts;
  try { posts = (await cli.postsPublicados({ limite: 50 })).posts; } catch { return { resultado: "semConferencia", temporario: true }; }
  // O que falhou mas está no perfil com a mesma legenda: saiu. Marca e confere o resto na próxima volta.
  for (const item of lista.filter((i) => i.status === "erro" && slots.includes(i.quando.slice(0, 16)) && quando(i) <= T)) {
    if (legendaDe(item) && posts.some((p) => Date.parse(p.createdTime || p.timestamp || "") >= quando(item) - 2 * MIN && String(p.caption ?? p.content ?? "").trim() === legendaDe(item))) {
      await e.itens.salvar({ ...item, status: "publicado", erro: null, atualizadoEm: new Date(T).toISOString() });
      await salvarParcial();
      return { resultado: "jaSaiu", original: item.id };
    }
  }
  const faltam = semPost(slots, posts, T, utc);
  if (!faltam.length) return { resultado: "coberto" };
  const horario = faltam[0], alvo = lista.find((i) => i.quando.slice(0, 16) === horario && !i.importacao.compensa), quandoNovo = localDe(T + DAQUI_A, fuso);

  // Substituto que falhou: insiste nele (até 3 vezes) antes de gastar outro conteúdo da fila.
  const pendente = lista.filter((i) => i.importacao.compensa && i.status === "erro" && T - quando(i) <= DIA).sort((a, b) => (b.importacao.compensaEm || 0) - (a.importacao.compensaEm || 0))[0];
  if (pendente) {
    if (tentativas.filter((x) => x.id === pendente.id).length < POR_CONTEUDO) {
      await e.itens.salvar({ ...pendente, importacao: { ...pendente.importacao, compensaEm: T } });
      await registrarTentativa(e, pendente.id, T);
      await salvarParcial();
      try { await e.agendar(pendente.id, { quando: quandoNovo, agora: false }); }
      catch (x) { return { resultado: "falhou", horario, original: pendente.importacao.compensa, erro: String(x.message || x).slice(0, 200) }; }
      await salvarParcial();
      return { resultado: "reposto", horario, original: pendente.importacao.compensa, substituto: pendente.id, guardados: 0 };
    }
    await e.itens.salvar({ ...pendente, status: "pronto", zernio: null, erro: GUARDADO });
  }

  const substituto = lista.filter((i) => i.status === "agendado" && !i.pausado && !i.importacao.compensa && quando(i) > T + 60 * MIN).sort((a, b) => quando(b) - quando(a))[0];
  if (!substituto) return { resultado: "semFila", horario, original: alvo?.id };
  const apagar = alvo?.zernio?.postId && typeof cli.apagarPost === "function" ? () => cli.apagarPost(alvo.zernio.postId) : null;
  // O que nunca foi enviado precisa sair da fila ANTES, senão sairia junto com o substituto.
  if (apagar && alvo.status === "agendado") { try { await apagar(); } catch (x) { if (x.status !== 404) return { resultado: "aguardar" }; } }
  // As marcas são gravadas ANTES de agendar: se a função for cortada no meio, o mesmo horário não é reposto duas vezes.
  const marcarAlvo = alvo && ["erro", "agendado", "pronto"].includes(alvo.status);
  if (marcarAlvo) await e.itens.salvar({ ...alvo, status: "pronto", zernio: null, erro: "Horário reposto com outro post da fila.", importacao: { ...alvo.importacao, compensado: { por: substituto.id, em: T } } });
  await e.itens.salvar({ ...substituto, importacao: { ...substituto.importacao, compensa: alvo?.id || "horario " + horario, compensaEm: T } });
  await registrarTentativa(e, substituto.id, T);
  await salvarParcial();
  try { await e.agendar(substituto.id, { quando: quandoNovo, agora: false }); }
  catch (x) {
    if (marcarAlvo) await e.itens.salvar(alvo.status === "agendado" ? { ...alvo, status: "erro", zernio: null, erro: "Não saiu no horário." } : alvo);
    await e.itens.salvar(substituto);
    await salvarParcial();
    return { resultado: "falhou", horario, original: alvo?.id, erro: String(x.message || x).slice(0, 200) };
  }
  // Envio antigo com erro: tira da fila do provedor para não ser repetido depois (envio incerto ele recusa: tudo bem).
  if (apagar && alvo.status === "erro") { try { await apagar(); } catch {} }
  const guardados = await guardarAtrasados(e, fonte, horario, { agora, salvarParcial });
  await salvarParcial();
  return { resultado: "reposto", horario, original: alvo?.id, substituto: substituto.id, guardados };
}

// Automático (sincronizar e crons): guarda atrasados que sairiam em rajada, repõe no máximo UM por chamada em cada
// conta e grava quando o cron precisa voltar (config.reporProximo, lido pelo índice do pg_cron).
export async function reporConta(e, { agora = Date.now, salvarParcial = async () => {} } = {}) {
  const cfg = await e.config();
  if (!cfg.compensarPerdidos && !cfg.forcarFalhas) return 0;
  const fuso = cfg.fuso || "America/Sao_Paulo", T = agora(), utc = (q) => localParaUtc(q, fuso), todos = await e.itens.listar();
  const fontes = new Set(todos.filter((i) => String(i.importacao?.fonte || "").startsWith("campanha_")).map((i) => i.importacao.fonte));
  const visto = { ...cfg.reporVisto }, voltas = [];
  let repostos = 0;
  for (const fonte of fontes) {
    const lista = daFonte(todos, fonte);
    const velho = slotsDe(lista).filter((q) => T - utc(q) >= GUARDAR_APOS && T - utc(q) <= DIA).at(-1);
    if (velho) await guardarAtrasados(e, fonte, velho, { agora, salvarParcial });
    if (!cfg.compensarPerdidos) continue;
    const slots = slotsDe(lista), vencido = slots.filter((q) => T - utc(q) >= ESPERA && T - utc(q) <= DIA).at(-1);
    const seguinte = slots.map((q) => utc(q) + ESPERA).find((t) => t > T);
    let volta = seguinte;
    if (vencido && utc(vencido) > (visto[fonte] || 0)) {
      const x = repostos ? { resultado: "aguardar" } : await reporPerdido(e, fonte, { agora, salvarParcial });
      if (x.resultado === "reposto") repostos = 1;
      if (["reposto", "aguardar", "falhou", "jaSaiu"].includes(x.resultado) || x.temporario) volta = T + ESPERA;
      else if (x.resultado === "coberto") visto[fonte] = utc(vencido);
      if (!["nada", "coberto"].includes(x.resultado)) console.log("[repor]", e.scopeContext?.accountId || "", fonte, x.resultado, x.horario || vencido, x.erro || "");
    }
    if (volta) voltas.push(volta);
  }
  const atual = await e.config(), reporProximo = voltas.length ? Math.min(...voltas) : null;
  if ((atual.reporProximo ?? null) !== reporProximo || JSON.stringify(atual.reporVisto || {}) !== JSON.stringify(visto)) {
    await e.gravarConfig?.({ ...atual, reporProximo, reporVisto: visto });
    await salvarParcial();
  }
  return repostos;
}

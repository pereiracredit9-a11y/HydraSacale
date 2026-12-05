// Chave "repor horário perdido". Regra do dono: se o ÚLTIMO horário ficou sem post, publica UM outro conteúdo
// da fila no lugar. Nunca deixa de publicar e nunca solta vários de uma vez: atrasados antigos são guardados.
// Publica sozinho, então só age depois de olhar o perfil. O substituto sai em poucos minutos pelo caminho normal.
import { localParaUtc } from "./contexto-agenda.mjs";
import { relogio } from "./alertas.mjs";

const MIN = 60_000, DIA = 24 * 60 * MIN;
const ESPERA = 20 * MIN, ENTRE_REPOSICOES = 30 * MIN, DAQUI_A = 7 * MIN, MAXIMO_DIA = 8;
const GUARDADO = "Horário perdido: guardado para não sair junto com os outros. Agende de novo se quiser.";
const legendaDe = (i) => String(i.legenda?.instagram ?? i.legenda ?? "").slice(0, 2200).trim();
const daFonte = (todos, fonte) => todos.filter((i) => String(i.importacao?.fonte || "").toLowerCase() === String(fonte).toLowerCase() && i.quando);
const atrasavel = (i) => i.status === "agendado" || i.status === "erro" || i.status === "pronto" && /foi apagado/i.test(i.erro || "");
function localDe(t, fuso) {
  const { dia, minuto } = relogio(t, fuso);
  return `${dia}T${String(Math.floor(minuto / 60)).padStart(2, "0")}:${String(minuto % 60).padStart(2, "0")}`;
}
// Último horário que já deveria ter saído. "horarios" é a agenda da campanha (cobre horário que nem tem post na fila).
function ultimoHorario(lista, horarios, T, utc) {
  const planejados = [...lista.filter((i) => !i.importacao.compensado).map((i) => i.quando), ...(Array.isArray(horarios) ? horarios.slice(-60) : [])]
    .filter((q) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(q)).map((q) => q.slice(0, 16));
  return planejados.filter((q) => T - utc(q) >= ESPERA && T - utc(q) <= DIA).sort().at(-1) || "";
}

// Atrasados anteriores a "antesDe" saem da fila e ficam "pronto" na Biblioteca: o envio automático não os solta em rajada.
export async function guardarAtrasados(e, fonte, antesDe, { agora = Date.now, salvarParcial = async () => {} } = {}) {
  const cfg = await e.config(), fuso = cfg.fuso || "America/Sao_Paulo", T = agora();
  const velhos = daFonte(await e.itens.listar(), fonte).filter((i) => atrasavel(i) && !i.importacao.compensado && i.quando.slice(0, 16) < String(antesDe).slice(0, 16) && T - localParaUtc(i.quando, fuso) >= ESPERA && T - localParaUtc(i.quando, fuso) <= DIA);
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
  const ultimo = ultimoHorario(lista, horarios, T, utc);
  if (!ultimo) return { resultado: "nada" };
  // Stories e Reels de teste não aparecem na lista do perfil: sem como conferir, não publica.
  if (lista.some((i) => i.story || i.instagram?.trial)) return { resultado: "semConferencia" };
  // Conta quebrada não pode consumir a fila inteira.
  if (lista.some((i) => i.importacao.compensa && i.status === "erro" && T - quando(i) <= DIA)) return { resultado: "parado" };
  const repostas = lista.map((i) => i.importacao.compensaEm || 0).filter((em) => T - em < DIA);
  if (repostas.length >= MAXIMO_DIA) return { resultado: "limite" };
  const saindo = todos.some((i) => i.status === "publicando" && T - quando(i) <= DIA / 24 || i.status === "agendado" && i.quando && quando(i) >= T - 5 * MIN && quando(i) <= T + ESPERA);
  if (saindo || repostas.some((em) => T - em < ENTRE_REPOSICOES)) return { resultado: "aguardar" };

  const cli = e.cliente(cfg);
  if (typeof cli.postsPublicados !== "function") return { resultado: "semConferencia" };
  let posts;
  try { posts = (await cli.postsPublicados({ limite: 25 })).posts; } catch { return { resultado: "semConferencia" }; }
  const alvo = lista.find((i) => i.quando.slice(0, 16) === ultimo && !i.importacao.compensado);
  const depois = posts.filter((p) => { const t = Date.parse(p.createdTime || p.timestamp || ""); return t >= utc(ultimo) - 2 * MIN && t <= T + MIN; });
  if (depois.length) {
    if (alvo?.status === "erro" && depois.some((p) => String(p.caption ?? p.content ?? "").trim() === legendaDe(alvo))) {
      await e.itens.salvar({ ...alvo, status: "publicado", erro: null, atualizadoEm: new Date(T).toISOString() });
      await salvarParcial();
      return { resultado: "jaSaiu", original: alvo.id };
    }
    return { resultado: "coberto" };
  }

  const substituto = lista.filter((i) => i.status === "agendado" && !i.pausado && !i.importacao.compensa && quando(i) > T + 60 * MIN).sort((a, b) => quando(b) - quando(a))[0];
  if (!substituto) return { resultado: "semFila", original: alvo?.id };
  const apagar = alvo?.zernio?.postId && typeof cli.apagarPost === "function" ? () => cli.apagarPost(alvo.zernio.postId) : null;
  // O que nunca foi enviado precisa sair da fila ANTES, senão sairia junto com o substituto.
  if (apagar && alvo.status === "agendado") { try { await apagar(); } catch (x) { if (x.status !== 404) return { resultado: "aguardar" }; } }
  // As marcas são gravadas ANTES de agendar: se a função for cortada no meio, o mesmo horário não é reposto duas vezes.
  const marcarAlvo = alvo && alvo.status !== "publicado";
  if (marcarAlvo) await e.itens.salvar({ ...alvo, status: "pronto", zernio: null, erro: "Horário reposto com outro post da fila.", importacao: { ...alvo.importacao, compensado: { por: substituto.id, em: T } } });
  await e.itens.salvar({ ...substituto, importacao: { ...substituto.importacao, compensa: alvo?.id || "horario " + ultimo, compensaEm: T } });
  await salvarParcial();
  try { await e.agendar(substituto.id, { quando: localDe(T + DAQUI_A, fuso), agora: false }); }
  catch (x) {
    if (marcarAlvo) await e.itens.salvar(alvo.status === "agendado" ? { ...alvo, status: "erro", zernio: null, erro: "Não saiu no horário." } : alvo);
    await e.itens.salvar(substituto);
    await salvarParcial();
    return { resultado: "falhou", original: alvo?.id, erro: String(x.message || x).slice(0, 200) };
  }
  // Envio antigo com erro: tira da fila do provedor para não ser repetido depois (envio incerto ele recusa: tudo bem).
  if (apagar && alvo.status === "erro") { try { await apagar(); } catch {} }
  const guardados = await guardarAtrasados(e, fonte, ultimo, { agora, salvarParcial });
  await salvarParcial();
  return { resultado: "reposto", original: alvo?.id, substituto: substituto.id, guardados };
}

// Automático (sincronizar e crons): guarda atrasados antigos e repõe no máximo UM por chamada em cada conta.
export async function reporConta(e, { agora = Date.now, salvarParcial = async () => {} } = {}) {
  const cfg = await e.config();
  if (!cfg.compensarPerdidos && !cfg.forcarFalhas) return 0;
  const fuso = cfg.fuso || "America/Sao_Paulo", T = agora(), utc = (q) => localParaUtc(q, fuso), todos = await e.itens.listar();
  const fontes = new Set(todos.filter((i) => String(i.importacao?.fonte || "").startsWith("campanha_")).map((i) => i.importacao.fonte));
  for (const fonte of fontes) {
    const lista = daFonte(todos, fonte), ultimo = ultimoHorario(lista, [], T, utc);
    if (!ultimo) continue;
    await guardarAtrasados(e, fonte, ultimo, { agora, salvarParcial });
    // Só consulta o perfil quando o próprio registro diz que o último horário não saiu.
    if (!cfg.compensarPerdidos || lista.some((i) => i.quando.slice(0, 16) === ultimo && i.status === "publicado")) continue;
    if ((await reporPerdido(e, fonte, { agora, salvarParcial })).resultado === "reposto") return 1;
  }
  return 0;
}

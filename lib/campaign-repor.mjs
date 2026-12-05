// Chave "repor horário perdido": quando um post de campanha não saiu, o ÚLTIMO da fila entra no lugar.
// Publica sozinho, então só age depois de olhar o perfil, um por vez, e para se a conta continuar falhando.
// O substituto é agendado para daqui a poucos minutos e sai pelo caminho normal de publicação.
import { localParaUtc } from "./contexto-agenda.mjs";
import { relogio } from "./alertas.mjs";

const MIN = 60_000, DIA = 24 * 60 * MIN;
const ESPERA = 20 * MIN, ENTRE_REPOSICOES = 30 * MIN, DAQUI_A = 7 * MIN, MAXIMO_DIA = 8;
const legendaDe = (i) => String(i.legenda?.instagram ?? i.legenda ?? "").slice(0, 2200).trim();
function localDe(t, fuso) {
  const { dia, minuto } = relogio(t, fuso);
  return `${dia}T${String(Math.floor(minuto / 60)).padStart(2, "0")}:${String(minuto % 60).padStart(2, "0")}`;
}

export async function reporPerdido(e, fonte, { agora = Date.now, salvarParcial = async () => {} } = {}) {
  const cfg = await e.config();
  if (!cfg.compensarPerdidos) return { resultado: "desligado" };
  const fuso = cfg.fuso || "America/Sao_Paulo", T = agora(), quando = (i) => localParaUtc(i.quando, fuso);
  const todos = await e.itens.listar();
  const lista = todos.filter((i) => String(i.importacao?.fonte || "").toLowerCase() === String(fonte).toLowerCase() && i.quando);
  const perdidos = lista.filter((i) => i.status === "erro" && !i.importacao.compensado && T - quando(i) >= ESPERA && T - quando(i) <= DIA).sort((a, b) => quando(a) - quando(b));
  if (!perdidos.length) return { resultado: "nada" };
  // Conta quebrada não pode consumir a fila inteira.
  if (lista.some((i) => i.importacao.compensa && i.status === "erro" && T - quando(i) <= DIA)) return { resultado: "parado" };
  const repostas = lista.map((i) => i.importacao.compensado?.em || 0).filter((em) => T - em < DIA);
  if (repostas.length >= MAXIMO_DIA) return { resultado: "limite" };
  const saindo = todos.some((i) => i.status === "publicando" || i.status === "agendado" && i.quando && quando(i) >= T - 5 * MIN && quando(i) <= T + ESPERA);
  if (saindo || repostas.some((em) => T - em < ENTRE_REPOSICOES)) return { resultado: "aguardar" };

  const alvo = perdidos[0], cli = e.cliente(cfg);
  if (typeof cli.postsPublicados !== "function") return { resultado: "semConferencia" };
  let posts;
  try { posts = (await cli.postsPublicados({ limite: 25 })).posts; } catch { return { resultado: "semConferencia" }; }
  const desde = quando(alvo) - 2 * MIN, seguinte = lista.map(quando).filter((t) => t > quando(alvo)).sort((a, b) => a - b)[0];
  const ate = Math.min(seguinte ? seguinte - MIN : T, T);
  const dentro = (t) => t >= desde && t <= ate;
  const noPerfil = posts.filter((p) => dentro(Date.parse(p.createdTime || p.timestamp || "")));
  if (noPerfil.some((p) => String(p.caption ?? p.content ?? "").trim() === legendaDe(alvo))) {
    await e.itens.salvar({ ...alvo, status: "publicado", erro: null, atualizadoEm: new Date(T).toISOString() });
    await salvarParcial();
    return { resultado: "jaSaiu", original: alvo.id };
  }
  // Post no perfil que nenhum item publicado explica: pode ser o próprio, com a legenda alterada. Na dúvida, não repete.
  if (noPerfil.length > todos.filter((i) => i.status === "publicado" && i.quando && dentro(quando(i))).length) return { resultado: "duvida", original: alvo.id };

  const substituto = lista.filter((i) => i.status === "agendado" && !i.pausado && !i.importacao.compensa && quando(i) > T + 60 * MIN).sort((a, b) => quando(b) - quando(a))[0];
  if (!substituto) return { resultado: "semFila", original: alvo.id };
  // As marcas são gravadas ANTES de agendar: se a função for cortada no meio, o mesmo horário não é reposto duas vezes.
  await e.itens.salvar({ ...alvo, status: "pronto", zernio: null, erro: "Horário reposto com outro post da fila.", importacao: { ...alvo.importacao, compensado: { por: substituto.id, em: T } } });
  await e.itens.salvar({ ...substituto, importacao: { ...substituto.importacao, compensa: alvo.id } });
  await salvarParcial();
  try { await e.agendar(substituto.id, { quando: localDe(T + DAQUI_A, fuso), agora: false }); }
  catch (x) {
    await e.itens.salvar(alvo);
    await e.itens.salvar(substituto);
    await salvarParcial();
    return { resultado: "falhou", original: alvo.id, erro: String(x.message || x).slice(0, 200) };
  }
  // Tira o envio antigo da fila do provedor, para ele não sair depois. Envio incerto o provedor recusa apagar: tudo bem.
  if (alvo.zernio?.postId && typeof cli.apagarPost === "function") { try { await cli.apagarPost(alvo.zernio.postId); } catch {} }
  await salvarParcial();
  return { resultado: "reposto", original: alvo.id, substituto: substituto.id };
}

// Automático (sincronizar e crons): no máximo uma reposição por chamada em cada conta.
export async function reporConta(e, opcoes = {}) {
  if (!(await e.config()).compensarPerdidos) return 0;
  const fontes = new Set((await e.itens.listar()).filter((i) => i.status === "erro" && String(i.importacao?.fonte || "").startsWith("campanha_")).map((i) => i.importacao.fonte));
  for (const fonte of fontes) if ((await reporPerdido(e, fonte, opcoes)).resultado === "reposto") return 1;
  return 0;
}

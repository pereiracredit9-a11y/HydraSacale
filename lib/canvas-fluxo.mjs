// Canvas de funil no servidor: guarda os desenhos da conta e executa UM bloco por vez.
// Um bloco por requisição = a tela mostra o progresso e nenhuma chamada passa do limite de tempo da Vercel.
import path from "node:path";
import { lerJSON, gravarJSON } from "./util.mjs";
import { LIMITES, normalizarFluxo, planejar } from "../public/js/canvas-plano.mjs";
import { clonarPost } from "./clonador.mjs";

const erro = (msg, status = 400) => Object.assign(new Error(msg), { status });
export const arquivoCanvas = (estudio) => path.join(estudio.p.dados, "canvas.json");

export async function lerCanvas(estudio) {
  const d = await lerJSON(arquivoCanvas(estudio), null);
  const fluxos = (Array.isArray(d?.fluxos) ? d.fluxos : []).map(normalizarFluxo).filter(Boolean).slice(0, LIMITES.fluxos);
  return { fluxos };
}

async function gravar(estudio, fluxos) { await gravarJSON(arquivoCanvas(estudio), { fluxos }); }

// O que vem da tela substitui o desenho, mas o resultado das execuções é do servidor (a tela não pode forjar "agendado").
export async function salvarFluxo(estudio, bruto) {
  const novo = normalizarFluxo(bruto);
  if (!novo) throw erro("Funil inválido.");
  const { fluxos } = await lerCanvas(estudio);
  const i = fluxos.findIndex((f) => f.id === novo.id);
  if (i < 0 && fluxos.length >= LIMITES.fluxos) throw erro(`Limite de ${LIMITES.fluxos} funis. Apague algum antes de criar outro.`, 409);
  const agora = new Date().toISOString();
  const anterior = i >= 0 ? fluxos[i] : null;
  novo.execucao = anterior?.execucao || {};
  for (const id of Object.keys(novo.execucao)) if (!novo.nos.some((n) => n.id === id)) delete novo.execucao[id];
  novo.criadoEm = anterior?.criadoEm || agora; novo.atualizadoEm = agora;
  if (i >= 0) fluxos[i] = novo; else fluxos.push(novo);
  await gravar(estudio, fluxos);
  return novo;
}

export async function removerFluxo(estudio, id) {
  const { fluxos } = await lerCanvas(estudio);
  const resto = fluxos.filter((f) => f.id !== id);
  if (resto.length === fluxos.length) throw erro("Funil não encontrado.", 404);
  await gravar(estudio, resto);
  return { ok: true, id };
}

/**
 * Agenda um bloco do funil na conta atual e copia nas contas do bloco "Rodar em".
 * Nunca lança por falha de publicação: devolve { ok:false, erro } para a tela seguir com os outros blocos.
 */
export async function rodarNo({ estudio, integracoes = null, owner = null, principal = null, origem = null, fluxoId, noId, agoraLocal, reagendar = false }) {
  const { fluxos } = await lerCanvas(estudio);
  const fluxo = fluxos.find((f) => f.id === fluxoId);
  if (!fluxo) throw erro("Funil não encontrado.", 404);
  const plano = planejar(fluxo, agoraLocal);
  if (plano.erros.length) throw erro(plano.erros.join(" "), 422);
  const passo = plano.passos.find((p) => p.noId === noId);
  if (!passo) throw erro("Esse bloco não faz parte do caminho do Início (ligue ele ao Início).", 404);

  const registro = { ok: false, status: null, quando: passo.quando, em: new Date().toISOString(), erro: null, pulado: false, clones: [] };
  const guardar = async () => { const atual = (await lerCanvas(estudio)).fluxos; const f = atual.find((x) => x.id === fluxoId); if (f) { f.execucao[noId] = registro; await gravar(estudio, atual); } return registro; };

  if (passo.extensao) { registro.pulado = true; registro.erro = "Story com link é enviado pela extensão no Chrome: agende na página Story com link."; return guardar(); }
  if (passo.problemas.length) { registro.erro = passo.problemas.join(" "); return guardar(); }
  const anterior = fluxo.execucao[noId];
  if (anterior?.ok && !reagendar) { return { ...anterior, ja: true }; } // não agenda duas vezes o mesmo bloco

  try {
    const item = await estudio.agendar(passo.itemId, { quando: passo.quando, agora: false });
    registro.ok = true; registro.status = item?.status || null;
    const contas = fluxo.nos.find((n) => n.tipo === "contas");
    if (contas?.dados.destinos.length && integracoes && origem) {
      const clones = await clonarPost({ integracoes, owner, principal, origem, item, quando: passo.quando, agora: false, config: { ligado: true, atrasoMin: contas.dados.atrasoMin, destinos: contas.dados.destinos } });
      registro.clones = clones.map((c) => ({ conta: c.conta, ok: c.ok, erro: c.erro, quando: c.quando }));
      if (clones.length) { item.clones = clones; await estudio.itens.salvar(item); }
    }
  } catch (e) {
    registro.ok = false; registro.erro = e?.message || "Não foi possível agendar este bloco.";
  }
  return guardar();
}

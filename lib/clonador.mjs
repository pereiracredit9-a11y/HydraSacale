// Clonador: tudo o que é agendado/publicado numa conta pode sair igual em outras contas do mesmo dono.
// Cada conta continua com o seu próprio estúdio: o clone é uma CÓPIA do post dentro da conta destino
// (com os arquivos), agendada lá com o próprio cliente/token daquela conta. Falha numa conta não derruba as outras.
import { promises as fs } from "node:fs";

export const MAX_DESTINOS = 10;
export const ATRASO_PADRAO_MIN = 3; // mesmo conteúdo no mesmo minuto em várias contas parece robô: escalona.
const ID = /^[A-Za-z0-9_-]{1,120}$/;

export function normalizarClonador(c) {
  const bruto = c && typeof c === "object" ? c : {};
  const vistos = new Set();
  const destinos = [];
  for (const d of Array.isArray(bruto.destinos) ? bruto.destinos : []) {
    const integracao = String(d?.integracao || ""), conta = String(d?.conta || "");
    if (!ID.test(integracao) || !ID.test(conta) || vistos.has(integracao + "/" + conta)) continue;
    vistos.add(integracao + "/" + conta);
    destinos.push({ integracao, conta });
    if (destinos.length >= MAX_DESTINOS) break;
  }
  const atraso = Number(bruto.atrasoMin);
  const atrasoMin = Number.isFinite(atraso) ? Math.min(120, Math.max(0, Math.round(atraso))) : ATRASO_PADRAO_MIN;
  // "aleatorio": cada conta filha sai de atrasoMin a atrasoMaxMin minutos depois da anterior (horários sorteados, nunca em fila certinha).
  const max = Number(bruto.atrasoMaxMin);
  const atrasoMaxMin = Number.isFinite(max) ? Math.min(240, Math.max(atrasoMin, Math.round(max))) : Math.min(240, Math.max(atrasoMin, atrasoMin * 3 || 10));
  return {
    ligado: bruto.ligado === true,
    modo: bruto.modo === "aleatorio" ? "aleatorio" : "fixo",
    atrasoMin,
    atrasoMaxMin,
    destinos,
  };
}

// Contas ativas do dono (todas as integrações), marcando qual é a conta que está aberta agora.
export async function contasDoDono(integracoes, owner, principal, sc, { inativas = false } = {}) {
  const todas = await integracoes.listar(owner, principal);
  return todas.flatMap((i) => i.contas.filter((c) => inativas || c.ativa).map((c) => ({ ativa: !!c.ativa, integracao: i.id, conta: c.id, rede: c.rede, usuario: c.usuario, foto: c.foto || '', integracaoNome: i.nome, atual: !!sc && i.id === sc.integracao && c.id === sc.accountId })));
}

// "2026-11-18T14:30" + N minutos, sem depender do fuso do servidor (o texto já está no fuso do usuário).
export function somarMinutos(quando, minutos) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(quando || ""));
  if (!m) return quando;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) + minutos * 60000;
  return new Date(t).toISOString().slice(0, 16);
}

async function copiarArquivos(origem, destino, idOrigem, idDestino, item) {
  const nomes = [...item.midias.filter((m) => !m.remota).map((m) => m.arquivo), ...(item.capa ? [item.capa] : [])];
  for (const nome of nomes) {
    try { await fs.copyFile(origem.itens.caminho(idOrigem, nome), destino.itens.caminho(idDestino, nome)); }
    catch (e) { if (e.code !== "ENOENT") throw e; } // arquivo só existe no link remoto: o clone usa o mesmo link
  }
}

// Cópia limpa do post: mesmo conteúdo, sem nada que seja da publicação original.
function copiaDoPost(item, id, origemRef, agora) {
  return {
    ...item,
    id,
    status: "rascunho", zernio: null, erro: null, quando: null,
    automacao: null, importacao: undefined,
    clones: undefined,
    origem: "clone",
    cloneDe: origemRef,
    criadoEm: agora, atualizadoEm: null,
  };
}

/**
 * Clona o post para as contas destino. Nunca lança por causa de uma conta: devolve o resultado de cada uma.
 * @param {object} p
 * @param {object} p.integracoes  gerenciador (precisa de contexto(owner, integracao, conta, legado) e commit(ctx))
 * @param {string} p.owner
 * @param {object} p.origem       { estudio, integracao, conta }
 * @param {object} p.item         post já agendado/publicado na conta de origem
 * @param {string|null} p.quando  horário local "YYYY-MM-DDTHH:mm" (null quando for "publicar agora")
 * @param {boolean} p.agora
 * @param {{destinos:Array,atrasoMin:number}} p.config
 */
export async function clonarPost({ integracoes, owner, principal = null, origem, item, quando, agora = false, config, relogio = () => new Date().toISOString(), sorteio = Math.random }) {
  const cfg = normalizarClonador(config);
  const resultados = [];
  if (!item || item.cloneDe) return resultados; // clone de clone = loop
  const destinos = cfg.destinos.filter((d) => !(d.integracao === origem.integracao && d.conta === origem.conta));
  const anteriores = new Map((item.clones || []).map((c) => [c.integracao + "/" + c.conta, c]));
  let posicao = 0, acumulado = 0;
  for (const d of destinos) {
    posicao++;
    // fixo: 1ª filha depois de N min, 2ª depois de 2N...; aleatório: soma um sorteio entre o mínimo e o máximo a cada filha.
    acumulado = cfg.modo === "aleatorio" ? acumulado + Math.round(cfg.atrasoMin + Math.min(0.999999, Math.max(0, sorteio())) * (cfg.atrasoMaxMin - cfg.atrasoMin)) : cfg.atrasoMin * posicao;
    const res = { integracao: d.integracao, conta: d.conta, ok: false, itemId: null, status: null, erro: null, quando: null };
    let ctx = null;
    try {
      ctx = await integracoes.contexto(owner, d.integracao, d.conta, principal);
      const alvo = ctx.estudio;
      const previo = anteriores.get(d.integracao + "/" + d.conta);
      let id = previo?.itemId && await alvo.itens.ler(previo.itemId).then((x) => (x ? previo.itemId : null), () => null);
      if (!id) {
        const novo = await alvo.itens.criar({ titulo: item.titulo });
        id = novo.id;
        await copiarArquivos(origem.estudio, alvo, item.id, id, item);
        await alvo.itens.salvar(copiaDoPost(item, id, { integracao: origem.integracao, conta: origem.conta, itemId: item.id }, relogio()));
      }
      const quandoClone = agora ? null : somarMinutos(quando, acumulado);
      res.itemId = id; res.quando = quandoClone;
      const feito = await alvo.agendar(id, { quando: quandoClone, agora: !!agora });
      res.status = feito?.status || null; res.ok = true;
    } catch (e) {
      res.erro = e?.message || "Não foi possível clonar para esta conta.";
    }
    try { if (ctx) await integracoes.commit(ctx); }
    catch (e) { res.ok = false; res.erro = res.erro || e?.message || "Não foi possível salvar a conta destino."; }
    finally { if (ctx?.cloud && ctx.raiz) await fs.rm(ctx.raiz, { recursive: true, force: true }).catch(() => {}); }
    resultados.push(res);
  }
  return resultados;
}

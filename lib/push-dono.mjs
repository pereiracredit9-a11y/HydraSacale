// Avisos que são do DONO, e não de uma conta: total de views do dia e um push por rodada de campanha.
// Cada conta conferida grava um resumo pequeno (só itens de campanha recentes e views do dia); as rodadas e
// o total saem desses resumos, sem abrir todas as contas a cada publicação.
import { rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { marcoViews, relogio } from "./alertas.mjs";
import { localParaUtc } from "./contexto-agenda.mjs";
import { contasDoDono } from "./clonador.mjs";
import { anotarViews } from "./ranking-geral.mjs";
import { guardarArquivoDia } from "./dashboard.mjs";

const MIN = 60_000, HORA = 60 * MIN;
export const INTERVALO_MARCOS = 5 * MIN;
const ESPERA = 10 * MIN, LIMITE = 70 * MIN, JANELA = 3 * HORA, ORCAMENTO = 40_000, SEM_APARELHO = 24 * HORA;
const FUSO = "America/Sao_Paulo";
const EM_ANDAMENTO = ["agendando", "agendada", "parcial"];
// Horários (hora local da conta, "AAAA-MM-DDTHH:MM") de hoje que já passaram, somando todas as contas das campanhas em andamento.
export function postsDaAgenda(campanhas, agora, fusoDe = () => FUSO) {
  let n = 0;
  for (const c of Array.isArray(campanhas) ? campanhas : []) {
    if (!EM_ANDAMENTO.includes(c?.status)) continue;
    for (const [k, lista] of Object.entries(c.agenda || {})) {
      const r = relogio(agora, fusoDe(k)), limite = r.dia + "T" + String(Math.floor(r.minuto / 60)).padStart(2, "0") + ":" + String(r.minuto % 60).padStart(2, "0");
      for (const t of Array.isArray(lista) ? lista : []) if (typeof t === "string" && t.startsWith(r.dia) && t.slice(0, 16) <= limite) n++;
    }
  }
  return n;
}
// Mesma regra do painel (campaign-control.mjs): rodada reprocessada ganha o sufixo "_rN".
const fonteDe = (c) => "campanha_" + c.id + (Number(c.rodada) > 1 ? "_r" + Number(c.rodada) : "");
const fmt = (n) => Math.round(n).toLocaleString("pt-BR");
const hash = (s) => createHash("sha256").update(s).digest("hex");
const chaveDe = (estudio) => estudio.scopeContext.integracao + "/" + estudio.scopeContext.accountId;
const semHora = (e) => JSON.stringify({ ...e, vistoEm: 0, resumo: e.resumo && { ...e.resumo, atualizadoEm: 0 } });
// Conta com post saindo agora fica para a próxima: gravar nela disputaria a versão com a publicação.
async function publicandoAgora(estudio, agora) {
  const fuso = (await estudio.config()).fuso || FUSO;
  return (await estudio.itens.listar()).some((i) => {
    if (!["agendado", "publicando"].includes(i.status) || i.pausado) return false;
    const t = localParaUtc(i.quando, fuso);
    return t !== null && t >= agora - 20 * MIN && t <= agora + 5 * MIN;
  });
}

function trecho(texto) {
  const linha = String(texto || "").split("\n").map((l) => l.replace(/#[^\s#]+/g, "").replace(/\s+/g, " ").trim()).find(Boolean) || "";
  return linha.length > 40 ? linha.slice(0, 39).trimEnd() + "…" : linha;
}
const maisComum = (lista) => {
  const n = new Map();
  for (const x of lista) if (x) n.set(x, (n.get(x) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
};
function quandoTexto(local, agora, fuso) {
  const hoje = relogio(agora, fuso).dia, amanha = relogio(agora + 24 * HORA, fuso).dia, dia = local.slice(0, 10);
  const nome = dia === hoje ? "hoje" : dia === amanha ? "amanhã" : dia.slice(8, 10) + "/" + dia.slice(5, 7);
  return nome + " " + local.slice(11, 16);
}

// Pura: devolve um evento por rodada (campanha + hora) que já pode ser anunciada.
export function avaliarRodadas(campanhas, entradas, agora) {
  const eventos = [];
  for (const c of campanhas || []) {
    if (!EM_ANDAMENTO.includes(c.status)) continue;
    const fonte = fonteDe(c), destinos = c.destinos || Object.keys(c.agenda || {});
    const fusoDe = (k) => c.preferencias?.[k]?.fuso || entradas[k]?.fuso || FUSO;
    const rodadas = new Map(); // hora local -> conta -> { ultimo, itens }
    const juntar = (k, quando, item) => {
      const t = localParaUtc(quando, fusoDe(k));
      if (t === null || t < agora - JANELA - HORA || t > agora + HORA) return;
      const hora = quando.slice(0, 13), contas = rodadas.get(hora) || new Map(), conta = contas.get(k) || { ultimo: 0, itens: [] };
      conta.ultimo = Math.max(conta.ultimo, t);
      if (item) conta.itens.push(item);
      contas.set(k, conta); rodadas.set(hora, contas);
    };
    for (const k of destinos) {
      for (const quando of c.agenda?.[k] || []) juntar(k, quando);
      for (const i of entradas[k]?.itens || []) if (i.fonte === fonte) juntar(k, i.quando, i);
    }
    for (const [hora, contas] of [...rodadas].sort(([a], [b]) => a.localeCompare(b))) {
      const ultimo = Math.max(...[...contas.values()].map((x) => x.ultimo));
      if (ultimo > agora || agora - ultimo > JANELA) continue;
      const linhas = [...contas].map(([k, x]) => ({
        situacao: x.itens.length && x.itens.every((i) => i.status === "publicado") ? "postada" : x.itens.some((i) => ["erro", "parcial"].includes(i.status)) ? "erro" : "atrasada",
        conferida: (entradas[k]?.vistoEm || 0) >= x.ultimo + ESPERA,
      }));
      const n = (s) => linhas.filter((l) => l.situacao === s).length;
      const total = linhas.length, postadas = n("postada"), erros = n("erro"), atrasadas = n("atrasada");
      const pronta = postadas === total || agora - ultimo >= LIMITE || (agora - ultimo >= ESPERA && linhas.every((l) => l.situacao === "postada" || l.conferida));
      if (!pronta) continue;
      const conteudo = trecho(maisComum([...contas.values()].flatMap((x) => x.itens.map((i) => i.texto)))) || "publicação";
      const proximo = destinos.flatMap((k) => (c.agenda?.[k] || []).map((q) => ({ q, t: localParaUtc(q, fusoDe(k)), fuso: fusoDe(k) })))
        .filter((x) => x.t > agora && x.q.slice(0, 13) > hora).sort((a, b) => a.t - b.t)[0];
      const campanha = String(c.nome || "Campanha").slice(0, 40);
      eventos.push({
        tipo: "disparo", tag: `rodada-${fonte}-${hora}`,
        title: postadas ? `✅ ${campanha} · ‘${conteudo}’ postado em ${postadas} de ${total} conta${total === 1 ? "" : "s"}`
          : `⚠️ ${campanha} · ‘${conteudo}’ não saiu em nenhuma das ${total} contas`,
        body: [proximo ? "Próximo horário: " + quandoTexto(proximo.q, agora, proximo.fuso) : "Sem próximo horário nesta campanha",
          erros ? `${erros} com erro` : "", atrasadas ? `${atrasadas} atrasada${atrasadas === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · "),
        url: "/#painel", em: new Date(agora).toISOString(),
      });
    }
  }
  return eventos;
}

export class PushDono {
  constructor({ manager, workspace, notificacoes, agora = Date.now }) {
    this.manager = manager; this.workspace = workspace; this.notificacoes = notificacoes; this.agora = agora; this.filas = new Map();
  }
  async serial(owner, fn) {
    const anterior = this.filas.get(owner) || Promise.resolve();
    const r = anterior.catch(() => {}).then(fn); this.filas.set(owner, r);
    try { return await r; } finally { if (this.filas.get(owner) === r) this.filas.delete(owner); }
  }
  estado(owner) { return this.workspace.ler("push-marcos", owner, {}); }
  // Relê antes de gravar: cada rotina muda só os campos dela.
  async anotar(owner, mudar) { const e = await this.estado(owner); mudar(e); await this.workspace.salvar("push-marcos", owner, e); return e; }
  entrada(owner, chave) { return this.workspace.ler("push-contas/" + owner, hash(chave), null); }
  async entradas(owner, chaves) {
    const lidas = await Promise.all(chaves.map(async (k) => [k, await this.entrada(owner, k)]));
    return Object.fromEntries(lidas.filter(([, v]) => v));
  }
  async abrir(owner, chave, usar, principal) {
    const [integracao, conta] = chave.split("/");
    const ctx = await this.manager.contexto(owner, integracao, conta, principal);
    try { return await usar(ctx); }
    finally { if (ctx.cloud && ctx.raiz) await rm(ctx.raiz, { recursive: true, force: true }); }
  }
  // Resumo de uma conta já aberta. Um arquivo por conta: crons em paralelo não apagam o resumo um do outro.
  async registrar(owner, estudio) {
    const chave = chaveDe(estudio), agora = this.agora(), cfg = await estudio.config(), avisos = await this.notificacoes(estudio).config();
    const fuso = cfg.fuso || FUSO;
    const itens = (await estudio.itens.listar()).filter((i) => {
      if (!String(i.importacao?.fonte || "").startsWith("campanha_")) return false;
      const t = localParaUtc(i.quando, fuso);
      return t !== null && t >= agora - JANELA - 3 * HORA && t <= agora + HORA;
    }).map((i) => ({ id: i.id, fonte: i.importacao.fonte, quando: i.quando.slice(0, 16), status: i.status, texto: String(i.legenda || i.titulo || "").slice(0, 160) }));
    const entrada = { chave, fuso, vistoEm: agora, assinada: avisos.subscriptions.length > 0, resumo: avisos.estadoAlertas.resumo || null, itens };
    const antes = await this.entrada(owner, chave);
    const igual = antes && semHora(antes) === semHora(entrada);
    // Sem novidade não regrava; com post de campanha, renova o "visto em" a cada 5 min (poupa o Storage).
    if ((antes || itens.length || entrada.assinada || entrada.resumo) && !(igual && (!itens.length || agora - antes.vistoEm < INTERVALO_MARCOS))) await this.workspace.salvar("push-contas/" + owner, hash(chave), entrada);
    // O aparelho que recebe os avisos do dono é sempre a mesma conta (a primeira em ordem), para a trava por tag valer.
    const destino = (await this.estado(owner)).destino;
    if (entrada.assinada && (!destino || chave < destino)) await this.anotar(owner, (e) => { e.destino = chave; });
    else if (!entrada.assinada && destino === chave) await this.anotar(owner, (e) => { delete e.destino; });
    return entrada;
  }
  // Põe os avisos na fila da conta destino e entrega. "atual" evita abrir de novo a conta que já está aberta.
  async publicar(owner, eventos, atual, principal) {
    const destino = (await this.estado(owner)).destino;
    if (!destino || !eventos.length) return false;
    const enviar = async (estudio, ctx) => {
      const avisos = this.notificacoes(estudio);
      if (!(await avisos.config()).subscriptions.length) return false;
      const novos = await avisos.publicar(eventos);
      if (ctx) await this.manager.commit(ctx);
      if (novos) { await avisos.entregar(); if (ctx) await this.manager.commit(ctx); }
      return true;
    };
    if (atual && chaveDe(atual.estudio) === destino) return enviar(atual.estudio, atual.ctx);
    return this.abrir(owner, destino, (ctx) => enviar(ctx.estudio, ctx), principal);
  }
  async rodadas(owner, { fontes, atual, principal } = {}) {
    const campanhas = (await this.workspace.ler("biblioteca-campanhas", owner, [])).filter((c) => EM_ANDAMENTO.includes(c.status) && (!fontes || fontes.has(fonteDe(c))));
    if (!campanhas.length) return 0;
    const entradas = await this.entradas(owner, [...new Set(campanhas.flatMap((c) => c.destinos || Object.keys(c.agenda || {})))]);
    const enviadas = new Set((await this.estado(owner)).enviadas || []);
    const novas = avaliarRodadas(campanhas, entradas, this.agora()).filter((e) => !enviadas.has(e.tag));
    if (!novas.length || !await this.publicar(owner, novas, atual, principal)) return 0;
    await this.anotar(owner, (e) => { e.enviadas = [...new Set([...(e.enviadas || []), ...novas.map((n) => n.tag)])].slice(-300); });
    return novas.length;
  }
  // Chamado depois de sincronizar ou publicar numa conta (rota Sincronizar, webhook e crons).
  async conta(owner, estudio, ctx) {
    if (!owner || !estudio.scopeContext) return { rodadas: 0 };
    return this.serial(owner, async () => {
      const entrada = await this.registrar(owner, estudio);
      // Só há o que avaliar se algum horário recente desta conta ainda não virou aviso.
      const agora = this.agora(), enviadas = new Set((await this.estado(owner)).enviadas || []);
      const abertas = entrada.itens.filter((i) => { const t = localParaUtc(i.quando, entrada.fuso); return t <= agora && agora - t <= JANELA && !enviadas.has(`rodada-${i.fonte}-${i.quando.slice(0, 13)}`); });
      if (!abertas.length) return { rodadas: 0 };
      return { rodadas: await this.rodadas(owner, { fontes: new Set(abertas.map((i) => i.fonte)), atual: { estudio, ctx } }) };
    });
  }
  async contas(owner, principal) { return (await contasDoDono(this.manager, owner, principal, null)).map((c) => c.integracao + "/" + c.conta).sort(); }
  async somarDia(owner, chaves, principal) {
    const estado = await this.estado(owner), entradas = await this.entradas(owner, chaves), agora = this.agora();
    const fuso = entradas[estado.destino]?.fuso || FUSO, dia = relogio(agora, fuso).dia;
    const doDia = Object.values(entradas).filter((e) => e.resumo?.dia === dia);
    const soma = doDia.reduce((n, e) => n + (Number(e.resumo.views) || 0), 0), marco = marcoViews(soma);
    // O ranking geral aproveita a mesma soma; falha nele não pode segurar o aviso.
    // Posts de hoje: horários das campanhas em andamento que já passaram hoje (a mesma base do "Já postadas" do painel).
    // Se a leitura do Instagram contar mais, vale o maior.
    const metricas = doDia.reduce((n, e) => n + (Number(e.resumo.posts) || 0), 0);
    const posts = Math.max(metricas, postsDaAgenda(await this.workspace.ler("biblioteca-campanhas", owner, []), agora, (k) => entradas[k]?.fuso || fuso));
    try { await anotarViews(this.workspace, owner, { dia, views: soma, posts, contas: chaves.length, contadoEm: agora }); } catch (e) { console.error("[ranking-geral]", e.message); }
    if (!marco || marco <= (estado.total?.dia === dia ? estado.total.marco : 0)) return false;
    const evento = { tipo: "meta", tag: `meta-total-${dia}-${marco}`, title: `📈 Hoje: ${fmt(marco)} views nas suas contas`,
      body: `${fmt(soma)} views registradas hoje em ${doDia.length} conta${doDia.length === 1 ? "" : "s"}.`, url: "/#painel", em: new Date(agora).toISOString() };
    if (!await this.publicar(owner, [evento], null, principal)) return false;
    await this.anotar(owner, (e) => { e.total = { dia, marco }; });
    return true;
  }
  async total(owner, principal) { return this.serial(owner, async () => this.somarDia(owner, await this.contas(owner, principal), principal)); }
  // Pedido pelo painel aberto: confere os marcos de todas as contas sem depender de cron. No máximo 1 vez a cada 5 min.
  async marcos(owner, principal, { orcamento = ORCAMENTO } = {}) {
    return this.serial(owner, async () => {
      const inicio = this.agora(), estado = await this.estado(owner);
      if (estado.ultimo && inicio - estado.ultimo < INTERVALO_MARCOS) return { ok: true, pulado: true };
      await this.anotar(owner, (e) => { e.ultimo = inicio; });
      const chaves = await this.contas(owner, principal), corte = Math.max(0, chaves.indexOf(estado.cursor));
      const fila = [...chaves.slice(corte), ...chaves.slice(0, corte)], semAparelho = [], comecou = Date.now();
      let conferidas = 0, adiadas = 0, falhas = 0, cursor = "";
      for (const chave of fila) {
        // Tempo de função serverless é curto: o que não couber é o começo da próxima conferência.
        if (Date.now() - comecou > orcamento) { cursor = chave; break; }
        try {
          await this.abrir(owner, chave, async (ctx) => {
            if (await publicandoAgora(ctx.estudio, this.agora())) { adiadas++; return; }
            const avisos = this.notificacoes(ctx.estudio), r = await avisos.conferir({ somenteViews: true });
            if (r.demo) return;
            // Arquivo diário do painel também pelo cron: o dia fica guardado mesmo sem abrir o painel e mesmo se a conta cair depois.
            if (r.metricas?.length) try { const fuso = r.fuso || FUSO, dia = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t)), [integracao, conta] = chave.split("/");
              await guardarArquivoDia(this.workspace, owner, { integracao, conta, usuario: r.usuario || "" }, r.metricas.filter((p) => p.publicadoEm && Number.isFinite(Date.parse(p.publicadoEm))).map((p) => ({ dia: dia(p.publicadoEm), views: p.views })), dia(this.agora())); } catch (e) { console.error("[arquivo-dia]", chave, e.message); }
            if (r.gravar) await this.manager.commit(ctx);
            const cfg = await avisos.config();
            if (r.novos?.length && !cfg.subscriptions.length) semAparelho.push(...r.novos);
            if (r.novos?.length || cfg.entregas.length) { await avisos.entregar(); await this.manager.commit(ctx); }
            await this.registrar(owner, ctx.estudio);
            conferidas++;
          }, principal);
        } catch (e) { falhas++; console.error("[marcos]", chave, e.message); }
      }
      await this.anotar(owner, (e) => { e.cursor = cursor; });
      await this.publicar(owner, semAparelho, null, principal);
      await this.somarDia(owner, chaves, principal);
      await this.rodadas(owner, { principal });
      return { ok: true, conferidas, adiadas, falhas, completo: !cursor };
    });
  }
  // Relógio do banco (de 30 em 30 min): marcos de views com o app fechado. Primeiro o dono há mais tempo sem conferir.
  async cron() {
    const comecou = Date.now(), fila = [];
    for (const owner of await this.manager.donos()) {
      const e = await this.estado(owner);
      // Dono sem nenhum aparelho assinado: uma olhada por dia basta. Ativar os avisos o traz de volta na hora.
      if (!e.destino && !e.cursor && e.ultimo && this.agora() - e.ultimo < SEM_APARELHO) continue;
      fila.push({ owner, ultimo: e.ultimo || 0 });
    }
    let donos = 0, falhas = 0;
    for (const { owner } of fila.sort((a, b) => a.ultimo - b.ultimo)) {
      const orcamento = ORCAMENTO - (Date.now() - comecou);
      if (orcamento < 5_000) break;
      try { if (!(await this.marcos(owner, undefined, { orcamento })).pulado) donos++; }
      catch (e) { falhas++; console.error("[views-cron]", e.message); }
    }
    return { ok: true, donos, falhas, naFila: fila.length };
  }
}

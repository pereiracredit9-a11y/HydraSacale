// Ranking geral da plataforma: todo mundo que tem conta conectada, quantas contas, posts e views no dia e no mês.
// As views vêm do resumo diário que o motor de avisos já calcula; aqui nada consulta o Instagram.
// Para os outros usuários saem só nome, foto, quantidade de contas, de posts e views.
import { identidadeDoEmail } from "./user-workspace.mjs";

const VALIDADE = 5 * 60_000, RECONTAR = 24 * 60 * 60_000, LOTE = 10, FUSO = "America/Sao_Paulo";
const falha = (m, status = 400) => Object.assign(Error(m), { status });
const dono = (v) => /^[a-zA-Z0-9-]{1,80}$/.test(v || "");

// Um arquivo por dono com o maior total visto em cada dia do mês corrente. Só grava quando muda.
export async function anotarViews(workspace, owner, { dia, views, posts, contas, contadoEm = Date.now() }) {
  // Guarda ~4 meses: o ranking do mês soma só o mês corrente (filtro em listar); o relatório do painel usa os dias passados.
  const antes = await workspace.ler("ranking-views", owner, {}), corte = new Date(Date.parse(dia + "T12:00:00Z") - 120 * 86400000).toISOString().slice(0, 10);
  const dias = Object.fromEntries(Object.entries(antes.dias || {}).filter(([d]) => d >= corte));
  const valor = Math.max(dias[dia] || 0, Math.max(0, Math.round(Number(views) || 0)));
  if (valor) dias[dia] = valor;
  // Posts do dia: mesmo esquema (maior valor visto no dia, só o mês corrente).
  const postsDias = Object.fromEntries(Object.entries(antes.posts || {}).filter(([d]) => d >= corte));
  const qtd = Math.max(postsDias[dia] || 0, Math.max(0, Math.round(Number(posts) || 0)));
  if (qtd) postsDias[dia] = qtd;
  const contasDias = Object.fromEntries(Object.entries(antes.contasDias || {}).filter(([d]) => d >= corte));
  const nContas = Math.max(contasDias[dia] || 0, Math.max(0, Math.round(Number(contas) || 0)));
  if (nContas) contasDias[dia] = nContas;
  const novo = { contas, dias, posts: postsDias, contasDias, contadoEm };
  if (antes.contas === contas && JSON.stringify(antes.dias || {}) === JSON.stringify(dias) && JSON.stringify(antes.posts || {}) === JSON.stringify(postsDias) && JSON.stringify(antes.contasDias || {}) === JSON.stringify(contasDias)) return antes;
  return workspace.salvar("ranking-views", owner, novo);
}

// Relatório do dia do próprio dono no período: o mesmo número do ranking (maior valor visto no dia),
// que não cai quando uma conta é desconectada, removida ou fica fora do ar.
export async function relatorioDias(workspace, owner, de, ate) {
  const r = await workspace.ler("ranking-views", owner, {}), dentro = ([d]) => d >= de && d <= ate;
  const views = Object.entries(r.dias || {}).filter(dentro), posts = Object.entries(r.posts || {}).filter(dentro);
  return { de, ate, views: views.reduce((n, [, v]) => n + v, 0), posts: posts.reduce((n, [, v]) => n + v, 0), dias: Object.fromEntries(views), comDados: views.length + posts.length > 0 };
}

export class RankingGeral {
  constructor({ manager, workspace, agora = Date.now, nomeDe = null }) {
    Object.assign(this, { manager, workspace, agora, nomes: new Map(), cache: null });
    this.nomeDe = nomeDe || ((owner) => this.nomeDaPlataforma(owner));
  }
  // Nome da conta na plataforma: o do cadastro; sem ele, só o primeiro nome tirado do e-mail (o e-mail nunca sai).
  async nomeDaPlataforma(owner) {
    let user = null;
    try { if (this.manager.cloud) user = (await this.manager.db.auth.admin.getUserById(owner))?.data?.user; } catch {}
    const meta = user?.user_metadata || {}, ident = identidadeDoEmail(user?.email || "");
    const cadastro = String(meta.full_name || meta.name || meta.nome || "").trim();
    return { nick: (cadastro.includes("@") ? "" : cadastro) || ident.nick, foto: ident.foto };
  }
  async padrao(owner) {
    if (!this.nomes.has(owner)) this.nomes.set(owner, await this.nomeDe(owner));
    const n = this.nomes.get(owner);
    return { nome: String(n?.nick || "Participante").slice(0, 40), foto: n?.foto || "" };
  }
  async pessoa(owner, principal) {
    let v = await this.workspace.ler("ranking-views", owner, {});
    if (!Number.isInteger(v.contas) || !v.contas && this.agora() - (v.contadoEm || 0) > RECONTAR) {
      const contas = (await this.manager.listar(owner, principal)).flatMap((i) => i.contas || []).filter((c) => c.ativa).length;
      v = await this.workspace.salvar("ranking-views", owner, { ...v, contas, dias: v.dias || {}, posts: v.posts || {}, contadoEm: this.agora() });
    }
    // Quem desconectou as contas continua no ranking enquanto tiver views no mês: o dia é o relatório daquele dia.
    const mes = this.hoje().slice(0, 7), noMes = (m = {}) => Object.entries(m).some(([d, n]) => d.startsWith(mes) && n > 0);
    if (!v.contas && !noMes(v.dias) && !noMes(v.posts)) return null;
    const meu = await this.workspace.ler("ranking-geral-perfil", owner, {});
    let aparecer = meu.aparecer;
    if (typeof aparecer !== "boolean") {
      // Quem já tinha preenchido o perfil e deixado "Aparecer no ranking" desligado continua de fora.
      const p = await this.workspace.ler("perfis", owner, null);
      aparecer = !(p && p.participar === false && (p.nick || p.arroba || p.foto));
    }
    const base = await this.padrao(owner);
    return { owner, contas: v.contas || 0, contasDias: v.contasDias || {}, dias: v.dias || {}, posts: v.posts || {}, aparecer, nome: meu.nome || base.nome, foto: meu.foto || base.foto };
  }
  async pessoas(principal) {
    if (this.cache && this.agora() - this.cache.em < VALIDADE) return this.cache.lista;
    const donos = (await this.manager.donos()).filter(dono), lista = [];
    for (let i = 0; i < donos.length && i < 500; i += LOTE) {
      const lote = await Promise.all(donos.slice(i, i + LOTE).map((o) => this.pessoa(o, principal).catch((e) => { console.error("[ranking-geral]", e.message); return null; })));
      lista.push(...lote.filter(Boolean));
    }
    this.cache = { em: this.agora(), lista };
    return lista;
  }
  async listar(periodo, owner, principal) {
    const p = periodo === "mes" ? "mes" : "dia", hoje = this.hoje();
    const todos = [...await this.pessoas(principal)];
    const somar = (m = {}) => (p === "dia" ? m[hoje] || 0 : Object.entries(m).filter(([d]) => d.startsWith(hoje.slice(0, 7))).reduce((n, [, v]) => n + v, 0));
    // Sem conta conectada agora, vale o maior número de contas do dia (ou do mês).
    const contasDe = (x) => Math.max(x.contas || 0, ...(p === "dia" ? [x.contasDias?.[hoje] || 0] : Object.entries(x.contasDias || {}).filter(([d]) => d.startsWith(hoje.slice(0, 7))).map(([, n]) => n)));
    // O próprio dono sempre se vê, mesmo se a lista de donos não o trouxe (todas as conexões removidas).
    if (owner && !todos.some((x) => x.owner === owner)) { const eu = await this.pessoa(owner, principal).catch(() => null); if (eu) todos.push(eu); }
    const linhas = todos.filter((x) => x.aparecer).map((x) => ({ nome: x.nome, foto: x.foto, contas: contasDe(x), posts: somar(x.posts), views: somar(x.dias), meu: x.owner === owner }))
      .sort((a, b) => b.views - a.views || b.contas - a.contas || a.nome.localeCompare(b.nome))
      .map((x, i) => ({ posicao: i + 1, ...x }));
    const eu = todos.find((x) => x.owner === owner) || await this.pessoa(owner, principal).catch(() => null);
    const base = eu || { ...(await this.padrao(owner)), aparecer: true };
    return { periodo: p, dia: hoje, linhas, eu: { nome: base.nome, foto: base.foto, aparecer: base.aparecer } };
  }
  hoje() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(this.agora()));
  }
  // Engrenagem: nome e foto do ranking ficam separados do perfil de faturamento.
  async salvar(owner, b = {}) {
    const antes = await this.workspace.ler("ranking-geral-perfil", owner, {}), novo = { ...antes };
    if (b.nome !== undefined) novo.nome = String(b.nome || "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (b.foto !== undefined) {
      const foto = String(b.foto || "");
      if (foto && !/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(foto)) throw falha("Selecione uma imagem JPG, PNG ou WebP.");
      if (foto.length > 65000) throw falha("A foto é grande demais.");
      novo.foto = foto;
    }
    if (typeof b.aparecer === "boolean") novo.aparecer = b.aparecer;
    await this.workspace.salvar("ranking-geral-perfil", owner, novo);
    this.cache = null;
    return novo;
  }
}

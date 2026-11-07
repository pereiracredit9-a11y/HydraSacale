// Pauta: ideias de post. O Claude anota as ideias que surgem na conversa; a pessoa também anota pela tela.
// Fica em dados/pauta.json. Cada ideia anda: ideia → produzindo → feito (virou post) ou descartada.
import path from "node:path";
import crypto from "node:crypto";
import { lerJSON, gravarJSON } from "./util.mjs";

export const STATUS_PAUTA = ["ideia", "produzindo", "feito", "descartada"];
export const FORMATOS_PAUTA = ["reels", "carrossel", "foto", "story", ""];

const erro = (msg, status = 400) => Object.assign(new Error(msg), { status });
const texto = (v, max) => String(v ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
const chave = (t) => texto(t, 200).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

function limpar(d, { parcial = false } = {}) {
  const o = {};
  if (!parcial || d.titulo !== undefined) {
    o.titulo = texto(d.titulo, 140);
    if (!o.titulo) throw erro("A ideia precisa de um título.");
  }
  if (!parcial || d.gancho !== undefined) o.gancho = texto(d.gancho, 220);
  if (!parcial || d.notas !== undefined) o.notas = texto(d.notas, 2000);
  if (!parcial || d.formato !== undefined) {
    o.formato = FORMATOS_PAUTA.includes(d.formato) ? d.formato : "";
  }
  if (!parcial || d.fonte !== undefined) {
    const f = texto(d.fonte, 500);
    if (f && !/^https?:\/\/\S+$/.test(f)) throw erro("O campo fonte (link de referência) precisa ser um endereço começando com https://. Se não tiver link, deixe vazio e escreva a referência nas notas.");
    o.fonte = f;
  }
  if (!parcial || d.prazo !== undefined) {
    const pz = texto(d.prazo, 10);
    if (pz && (!/^\d{4}-\d{2}-\d{2}$/.test(pz) || isNaN(Date.parse(pz)))) throw erro("O prazo precisa ser uma data no formato AAAA-MM-DD.");
    o.prazo = pz;
  }
  if (d.status === "virou" || d.status === "virou-post") d = { ...d, status: "feito" };
  if (d.status !== undefined) {
    if (!STATUS_PAUTA.includes(d.status)) throw erro("Status inválido. Use ideia, produzindo, feito ou descartada.");
    o.status = d.status;
  }
  if (d.itemId !== undefined) o.itemId = d.itemId ? texto(d.itemId, 120) : null;
  return o;
}

export class Pauta {
  constructor(P) { this.arq = path.join(P.dados, "pauta.json"); }

  async ler() {
    const d = await lerJSON(this.arq, null);
    return Array.isArray(d?.ideias) ? d.ideias.filter((i) => i && i.id && i.titulo) : [];
  }
  async gravar(ideias) { await gravarJSON(this.arq, { ideias }); }

  async listar() {
    const ordem = Object.fromEntries(STATUS_PAUTA.map((s, i) => [s, i]));
    // dentro de cada coluna: quem tem prazo vem primeiro (o mais perto antes), depois as mais recentes
    return (await this.ler()).sort((a, b) => ordem[a.status] - ordem[b.status] || (a.prazo || "9999").localeCompare(b.prazo || "9999") || String(b.atualizadaEm).localeCompare(String(a.atualizadaEm)));
  }

  // aceita uma ideia ou uma lista; ideia com o mesmo título de uma que já existe (e não foi descartada) não duplica
  async adicionar(entrada, origem = "claude") {
    const lista = Array.isArray(entrada) ? entrada : [entrada];
    if (!lista.length) throw erro("Nenhuma ideia pra anotar.");
    if (lista.length > 100) throw erro("No máximo 100 ideias de uma vez.");
    const ideias = await this.ler();
    const criadas = [], repetidas = [];
    const agora = new Date().toISOString();
    for (const d of lista) {
      const o = limpar(d || {});
      const igual = ideias.find((i) => i.status !== "descartada" && chave(i.titulo) === chave(o.titulo));
      if (igual) { repetidas.push(igual); continue; }
      const nova = { id: `p${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`, ...o, status: "ideia", itemId: null, origem: origem === "pessoa" ? "pessoa" : "claude", criadaEm: agora, atualizadaEm: agora };
      ideias.push(nova);
      criadas.push(nova);
    }
    await this.gravar(ideias);
    return { criadas, repetidas };
  }

  async editar(id, campos) {
    const ideias = await this.ler();
    const i = ideias.find((x) => x.id === id);
    if (!i) throw erro("Ideia não encontrada.", 404);
    Object.assign(i, limpar(campos || {}, { parcial: true }), { atualizadaEm: new Date().toISOString() });
    await this.gravar(ideias);
    return i;
  }

  // o post nasceu dessa ideia: marca como feita e guarda o post
  async ligar(id, itemId) { return this.editar(id, { status: "feito", itemId }); }

  async excluir(id) {
    const ideias = await this.ler();
    if (!ideias.some((x) => x.id === id)) throw erro("Ideia não encontrada.", 404);
    await this.gravar(ideias.filter((x) => x.id !== id));
    return { ok: true };
  }
}

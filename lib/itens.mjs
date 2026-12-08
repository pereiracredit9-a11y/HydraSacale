import {prepararMetadadosVideo,opcoesMetadados} from "../public/js/video-metadata-options.mjs";
﻿// Cada post é uma pasta em conteudo/<id>/ com os arquivos (01.png, 02.png… ou video.mp4) e um item.json.
// O Claude pode criar só a pasta com os arquivos e um legenda.txt: o estúdio monta o item.json sozinho.
import { promises as fs } from "node:fs";
import path from "node:path";
import { lerJSON, gravarJSON, tipoMidia, idValido, slug, nomeSeguro, novoId } from "./util.mjs";
import { medir } from "./midia.mjs";

export const STATUS = ["rascunho", "pronto", "agendado", "publicando", "publicado", "parcial", "erro"];

export class Itens {
  constructor(pastaConteudo) {
    this.pasta = pastaConteudo;
  }
  dir(id) {
    if (!idValido(id)) throw Object.assign(new Error("Identificador de post inválido."), { status: 400 });
    return path.join(this.pasta, id);
  }

  async listar() {
    await fs.mkdir(this.pasta, { recursive: true });
    const nomes = await fs.readdir(this.pasta, { withFileTypes: true });
    const itens = [];
    for (const n of nomes) {
      if (!n.isDirectory() || !idValido(n.name)) continue;
      try {
        const it = await this.ler(n.name);
        if (it) itens.push(it);
      } catch (e) {
        itens.push({ id: n.name, titulo: n.name, status: "erro", midias: [], redes: {}, legenda: {}, problema: e.message });
      }
    }
    return itens.sort((a, b) => (a.quando || "9999").localeCompare(b.quando || "9999") || (b.criadoEm || "").localeCompare(a.criadoEm || ""));
  }

  async ler(id) {
    const d = this.dir(id);
    let item = await lerJSON(path.join(d, "item.json"), null);
    const todos = await fs.readdir(d).catch(() => []);
    // capa.jpg só é capa quando o post é um vídeo (num carrossel, "capa.png" é um slide normal)
    const temVideo = todos.some((f) => tipoMidia(f) === "video");
    const capa = (temVideo && todos.find((f) => /^capa\.(jpe?g|png)$/i.test(f))) || null;
    const arquivos = todos.filter((f) => tipoMidia(f) && f !== capa).sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
    if (!item) {
      if (!arquivos.length) return null;
      item = await this.montar(id, d, arquivos, capa);
      await gravarJSON(path.join(d, "item.json"), item);
      return item;
    }
    // completa o que o Claude não preencheu e mede arquivos novos
    let mudou = false;
    if (!Array.isArray(item.midias) || !item.midias.length) {
      item.midias = arquivos.map((arquivo) => ({ arquivo }));
      mudou = true;
    }
    item.midias = item.midias.filter((m) => m && typeof m.arquivo === "string" && (arquivos.includes(m.arquivo) || (m.remota === true && /^https:\/\//.test(m.url || ""))));
    for (const m of item.midias) {
      if (m.bytes == null && !m.remota) {
        Object.assign(m, await medir(path.join(d, m.arquivo)));
        mudou = true;
      }
    }
    if ((item.capa || null) !== capa) { item.capa = capa; item.capaUrl = null; mudou = true; }
    const norm = normalizar(item, id);
    if (mudou || JSON.stringify(norm) !== JSON.stringify(item)) await gravarJSON(path.join(d, "item.json"), norm);
    return norm;
  }

  async montar(id, d, arquivos, capa = null) {
    const leg = (await fs.readFile(path.join(d, "legenda.txt"), "utf8").catch(() => "")).trim();
    const legTT = (await fs.readFile(path.join(d, "legenda-tiktok.txt"), "utf8").catch(() => "")).trim();
    const midias = [];
    for (const arquivo of arquivos) midias.push({ arquivo, ...(await medir(path.join(d, arquivo))) });
    return normalizar({
      id,
      titulo: id.replace(/^\d{4}-\d{2}-\d{2}-/, "").replace(/-[0-9a-f]{6}$/, "").replace(/-/g, " "),
      midias,
      legenda: { instagram: leg, tiktok: legTT || leg },
      origem: "pasta",
      capa,
    }, id);
  }

  async salvar(item) {
    const d = this.dir(item.id);
    await fs.mkdir(d, { recursive: true });
    return gravarJSON(path.join(d, "item.json"), normalizar(item, item.id));
  }

  async criar({ titulo = "Novo post" } = {}) {
    const id = novoId(titulo);
    await fs.mkdir(this.dir(id), { recursive: true });
    const item = normalizar({ id, titulo, midias: [], legenda: {}, origem: "envio" }, id);
    await gravarJSON(path.join(this.dir(id), "item.json"), item);
    return item;
  }

  async guardarArquivo(id, nome, corpo, metadados = {}) {
    metadados=opcoesMetadados(metadados);
    if(/\.(mp4|mov|webm|m4v)$/i.test(nome)){const limpo=await prepararMetadadosVideo(new File([corpo],nome),metadados);corpo=Buffer.from(await limpo.arrayBuffer());}
    const tipo = tipoMidia(nome);
    if (!tipo) throw Object.assign(new Error("Formato não aceito. Use PNG, JPG, WebP, MP4 ou MOV."), { status: 400 });
    const d = this.dir(id);
    const item = await this.ler(id);
    if (!item) throw Object.assign(new Error("Post não encontrado."), { status: 404 });
    let arquivo = nomeSeguro(nome);
    const existentes = new Set(item.midias.map((m) => m.arquivo));
    const n = String(item.midias.length + 1).padStart(2, "0");
    if (existentes.has(arquivo) || !/^\d/.test(arquivo)) arquivo = `${n}-${arquivo}`;
    await fs.writeFile(path.join(d, arquivo), corpo);
    item.midias.push({ arquivo, ...(tipo === "video" ? {metadados} : {}), ...(await medir(path.join(d, arquivo))) });
    return this.salvar(item);
  }

  async removerArquivo(id, arquivo) {
    const item = await this.ler(id);
    if (!item) throw Object.assign(new Error("Post não encontrado."), { status: 404 });
    const m = item.midias.find((x) => x.arquivo === arquivo);
    if (!m) throw Object.assign(new Error("Arquivo não encontrado."), { status: 404 });
    await fs.rm(path.join(this.dir(id), m.arquivo), { force: true });
    item.midias = item.midias.filter((x) => x !== m);
    return this.salvar(item);
  }

  async ordenar(id, ordem) {
    const item = await this.ler(id);
    if (!item) throw Object.assign(new Error("Post não encontrado."), { status: 404 });
    if (!Array.isArray(ordem) || ordem.length !== item.midias.length || new Set(ordem).size !== ordem.length) {
      throw Object.assign(new Error("Ordem inválida."), { status: 400 });
    }
    const por = new Map(item.midias.map((m) => [m.arquivo, m]));
    if (!ordem.every((a) => por.has(a))) throw Object.assign(new Error("Ordem inválida."), { status: 400 });
    item.midias = ordem.map((a) => por.get(a));
    return this.salvar(item);
  }

  async apagar(id) {
    await fs.rm(this.dir(id), { recursive: true, force: true });
  }

  async moverParaLixeira(id) {
    const item = await this.ler(id);
    if (!item) throw Object.assign(new Error("Post não encontrado."), { status: 404 });
    const raiz = path.resolve(this.pasta, "..", ".lixeira");
    await fs.mkdir(raiz, { recursive: true });
    const lixoId = `${id}-${Date.now()}`;
    await fs.rename(this.dir(id), path.join(raiz, lixoId));
    await gravarJSON(path.join(raiz, lixoId, "lixeira.json"), { id, lixoId, titulo: item.titulo, removidoEm: new Date().toISOString() });
    return { ok: true, id, lixoId };
  }

  async listarLixeira() {
    const raiz = path.resolve(this.pasta, "..", ".lixeira");
    const entradas = await fs.readdir(raiz, { withFileTypes: true }).catch(() => []);
    const itens = await Promise.all(entradas.filter((x) => x.isDirectory() && /^[a-z0-9-]{3,120}$/.test(x.name)).map((x) => lerJSON(path.join(raiz, x.name, "lixeira.json"), null)));
    return itens.filter(Boolean).sort((a, b) => b.removidoEm.localeCompare(a.removidoEm));
  }

  async restaurar(lixoId) {
    if (!/^[a-z0-9-]{3,120}$/.test(lixoId)) throw Object.assign(new Error("Item da lixeira inválido."), { status: 400 });
    const origem = path.resolve(this.pasta, "..", ".lixeira", lixoId);
    const meta = await lerJSON(path.join(origem, "lixeira.json"), null);
    if (!meta || !idValido(meta.id)) throw Object.assign(new Error("Item não encontrado na lixeira."), { status: 404 });
    try { await fs.access(this.dir(meta.id)); throw Object.assign(new Error("Já existe um post com esse identificador."), { status: 409 }); } catch (e) { if (e.code !== "ENOENT") throw e; }
    await fs.rename(origem, this.dir(meta.id));
    return this.ler(meta.id);
  }

  caminho(id, arquivo) {
    const seguro = path.basename(arquivo);
    if (seguro !== arquivo || !tipoMidia(seguro)) throw Object.assign(new Error("Arquivo inválido."), { status: 400 });
    return path.join(this.dir(id), seguro);
  }
}

// Deixa o item sempre no mesmo formato, venha de onde vier (Claude, envio pela tela, pasta solta).
export function normalizar(item, id) {
  const midias = (item.midias || []).filter((m) => m && m.arquivo).map((m) => ({
    ...(m.metadados ? {metadados:opcoesMetadados(m.metadados)} : {}),
    arquivo: m.arquivo, tipo: m.tipo || tipoMidia(m.arquivo), bytes: m.bytes ?? null,
    ...(m.remota === true ? { remota: true } : {}),
    ...(m.w ? { w: m.w, h: m.h } : {}), ...(m.dur ? { dur: m.dur } : {}),
    ...(m.url ? { url: m.url, urlEm: m.urlEm, ...(m.urlDe ? { urlDe: m.urlDe } : {}) } : {}), // urlDe: linha que guardou o link
    ...(m.variado && ["leve", "media", "forte"].includes(m.variado.forca) ? { variado: { forca: m.variado.forca, semente: String(m.variado.semente || "").slice(0, 160), em: m.variado.em || null } } : {}),
  }));
  const temVideo = midias.some((m) => m.tipo === "video");
  // Story: 1 imagem ou 1 vídeo em pé, só Instagram, some em 24 h e não tem legenda
  const story = item.story === true;
  const tipo = story ? "story" : midias.length > 1 ? "carrossel" : temVideo ? "reels" : midias.length ? "foto" : "vazio";
  const legenda = { instagram: String(item.legenda?.instagram ?? ""), tiktok: String(item.legenda?.tiktok ?? item.legenda?.instagram ?? ""), youtube: String(item.legenda?.youtube ?? item.legenda?.instagram ?? "") };
  const redes = item.redes && typeof item.redes === "object"
    ? { instagram: !!item.redes.instagram, tiktok: !!item.redes.tiktok, ...(item.redes.youtube ? { youtube: true } : {}) }
    : { instagram: true, tiktok: tipo === "reels" };
  const zernio = item.zernio && typeof item.zernio === "object" ? item.zernio : null;
  const temTexto = story || !!(legenda.instagram.trim() || legenda.tiktok.trim() || legenda.youtube.trim()); // Story fica pronto sem legenda
  let status = STATUS.includes(item.status) ? item.status : "rascunho";
  if (!zernio?.postId && ["agendado", "publicando", "publicado", "parcial"].includes(status)) status = "rascunho";
  if (!zernio?.postId && status === "rascunho" && midias.length && temTexto) status = "pronto";
  if (!zernio?.postId && status === "pronto" && (!midias.length || !temTexto)) status = "rascunho";
  const auto = item.automacao || null;
  return {
    id,
    titulo: String(item.titulo || id).slice(0, 120),
    tipo,
    story,
    midias,
    legenda,
    redes,
    primeiroComentario: String(item.primeiroComentario || ""),
    ...(item.youtube ? {youtube: item.youtube} : {}),
    ...(item.instagram ? {instagram: item.instagram} : {}),
    ...(item.tiktok ? {tiktok: item.tiktok} : {}),
    automacao: auto
      ? { ativa: !!auto.ativa, palavra: String(auto.palavra || "").trim().slice(0, 40), mensagem: String(auto.mensagem || "").slice(0, 1000),
          link: /^https?:\/\/\S+$/.test(String(auto.link || "").trim()) ? String(auto.link).trim().slice(0, 500) : "",
          textoBotao: String(auto.textoBotao || "").trim().slice(0, 20), exigirSeguir: !!auto.exigirSeguir, automacaoId: auto.automacaoId || null,
          existenteId: auto.existenteId || null, pendenteCriacao: auto.pendenteCriacao === true }
      : { ativa: false, palavra: "", mensagem: "", link: "", textoBotao: "", exigirSeguir: false, automacaoId: null, existenteId: null, pendenteCriacao: false },
    capa: typeof item.capa === "string" && /^capa\.(jpe?g|png)$/i.test(item.capa) ? item.capa : null,
    capaUrl: item.capaUrl || null,
    pasta: typeof item.pasta === "string" ? item.pasta.trim().slice(0, 60) : "",
    quando: typeof item.quando === "string" ? item.quando.slice(0, 16) : null,
    status,
    zernio,
    erro: item.erro || null,
    origem: item.origem || "claude",
    // clonador: de onde veio a cópia / para onde este post foi copiado
    ...(item.cloneDe && typeof item.cloneDe === "object" ? { cloneDe: { integracao: String(item.cloneDe.integracao || "").slice(0, 120), conta: String(item.cloneDe.conta || "").slice(0, 120), itemId: String(item.cloneDe.itemId || "").slice(0, 160) } } : {}),
    ...(Array.isArray(item.clones) && item.clones.length ? { clones: item.clones.slice(0, 10).map((c) => ({ integracao: String(c.integracao || "").slice(0, 120), conta: String(c.conta || "").slice(0, 120), itemId: c.itemId ? String(c.itemId).slice(0, 160) : null, ok: c.ok === true, status: c.status ? String(c.status).slice(0, 30) : null, erro: c.erro ? String(c.erro).slice(0, 300) : null, quando: c.quando ? String(c.quando).slice(0, 16) : null })) } : {}),
    ...(item.importacao && /^[a-f0-9]{64}$/.test(item.importacao.chave||"") ? {importacao:{chave:item.importacao.chave,fonte:String(item.importacao.fonte||"").slice(0,80),origemId:String(item.importacao.origemId||"").slice(0,180),grupo:String(item.importacao.grupo||"").slice(0,100),dataOriginal:String(item.importacao.dataOriginal||"").slice(0,60),quantidade:Number(item.importacao.quantidade)||0,completo:item.importacao.completo===true,...(item.importacao.variacao&&["leve","media","forte"].includes(item.importacao.variacao.forca)?{variacao:{forca:item.importacao.variacao.forca,semente:String(item.importacao.variacao.semente||"").slice(0,160)}}:{}),...(item.importacao.compensado?{compensado:{por:String(item.importacao.compensado.por||"").slice(0,160),em:Number(item.importacao.compensado.em)||0}}:{}),...(item.importacao.compensa?{compensa:String(item.importacao.compensa).slice(0,160),compensaEm:Number(item.importacao.compensaEm)||0}:{})}} : {}),
    criadoEm: item.criadoEm || new Date().toISOString(),
    atualizadoEm: item.atualizadoEm || null,
  };
}

export { slug };

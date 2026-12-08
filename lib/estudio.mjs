import {opcoesInstagram} from '../public/js/instagram-reels.mjs';
import {configuracaoTikTok, youtubePadrao, NOMES_PLATAFORMA} from "../public/js/platform-settings.mjs";
import { localParaUtc } from "./contexto-agenda.mjs";
// Post de campanha que voltou para "pronto" com o aviso de apagado (sumiu da fila do provedor), dentro da janela.
export const postPerdido = (it, desde, limite) => it?.status === "pronto" && !!it.importacao?.fonte && /foi apagado/i.test(it.erro || "") && !!it.quando && it.quando >= desde && it.quando <= limite;
// Só o horário mais recente da campanha é recuperado sozinho: vários perdidos não saem todos de uma vez.
const ultimoDaCampanha = (item, lista, agora) => !lista.some((o) => o !== item && o.importacao?.fonte === item.importacao?.fonte && o.quando > item.quando && o.quando <= somaMinutos(agora, -11));
// O motor do estúdio: configuração, agendar, reagendar, cancelar, sincronizar e encaixar na grade.
import path from "node:path";
import { promises as fs } from "node:fs";
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { lerJSON, gravarJSON, mimeDe } from "./util.mjs";
import { Itens } from "./itens.mjs";
import { Pauta } from "./pauta.mjs";
import { Zernio, ErroZernio } from "./zernio.mjs";
import { participanteDe, mensagemDe, numeroDisponivel, previaConversa, urlMidiaDireta } from "./inbox.mjs";
import { idMensagemValido, validarWav, textoResposta } from "./dm-actions.mjs";
import { montarPanorama } from "./panorama.mjs";
import { ZernioSimulado } from "./simulado.mjs";
import { GHL, ErroGHL, ESCOPOS } from "./ghl.mjs";
import * as R from "./resultados.mjs";
import {isStory,mediaType,matchPost,reconcilePosts} from "./published-media.mjs";
import { conferir, temErro } from "../public/js/conferencia.mjs";
import { GRADE_PADRAO, agoraNoFuso, proximosLivres, quandoValido, somaMinutos, fusoValido, gradeValida, somaDias } from "../public/js/agenda.mjs";
import { nomeVariante, normalizarForca, variarArquivo } from "./variacao-midia.mjs";
import { medir } from "./midia.mjs";

const STATUS_ZERNIO = { draft: "pronto", scheduled: "agendado", publishing: "publicando", published: "publicado", partial: "parcial", failed: "erro", cancelled: "pronto" };
const OCUPA = new Set(["agendado", "publicando", "publicado", "parcial"]);
const erro = (msg, status = 400, extra = {}) => Object.assign(new Error(msg), { status, ...extra });

// Ids que vêm da rede (post, comentário, conta): só letras, números e _ - . : (até 120). Nada de barra,
// e pelo menos uma letra ou número (".." viraria "pasta de cima" no endereço do Zernio).
export const ID_SEGURO = /^(?=.*[A-Za-z0-9])[A-Za-z0-9_.:-]{1,120}$/;
export const LIMITE_RESPOSTA = 2200;
const REDES_COMENTARIO = ["instagram", "tiktok", "youtube"];
const primeiraLinha = (t) => String(t || "").split("\n").map((x) => x.trim()).find(Boolean)?.slice(0, 140) || "";

// Comentário no formato do estúdio. "respondido" = alguma resposta é da própria conta.
function normalizarComentario(c, ehResposta = false) {
  const respostas = ehResposta ? [] : (c.replies || []).map((r) => normalizarComentario(r, true));
  return {
    id: String(c.id || ""), texto: String(c.message || ""), quando: c.createdTime || null,
    autor: { nome: c.from?.name || "", usuario: c.from?.username || c.from?.name || "", foto: c.from?.picture || null },
    meu: !!c.from?.isOwner, curtidas: c.likeCount || 0, nRespostas: c.replyCount ?? respostas.length,
    url: c.url || null, podeResponder: c.canReply !== false && !ehResposta, podeApagar: !!c.canDelete, podeOcultar: !!c.canHide, oculto: !!c.isHidden,
    ...(ehResposta ? {} : { respostas, respondido: respostas.some((r) => r.meu) }),
  };
}

// O cursor da lista de posts junta o cursor de cada conta (Instagram e TikTok) num texto só.
const juntarCursor = (mapa) => (Object.keys(mapa).length ? Buffer.from(JSON.stringify(mapa)).toString("base64url") : null);
function separarCursor(cursor) {
  if (!cursor) return null;
  try {
    const m = JSON.parse(Buffer.from(String(cursor), "base64url").toString("utf8"));
    if (m && typeof m === "object" && !Array.isArray(m) && Object.values(m).every((v) => typeof v === "string")) return m;
  } catch {}
  throw erro("Página da lista de comentários inválida. Atualize a tela.");
}

// Mensagem do direct + botão de link. O link também vai no texto: quem não segue a conta recebe só texto.
export function corpoDirect(a) {
  const link = a.link || "";
  return {
    dmMessage: link ? `${a.mensagem.trim()}\n\n${link}` : a.mensagem.trim(),
    buttons: link ? [{ type: "url", title: (a.textoBotao || "Abrir link").slice(0, 20), url: link }] : [],
    ...portaoSeguir(!!a.exigirSeguir, a),
  };
}

// "Exigir seguir": o Instagram só mostra quem segue depois que a pessoa manda uma mensagem.
// Por isso o Zernio manda antes um botão "Já sigo"; o toque conta como mensagem, ele confere e libera.
export function portaoSeguir(exigir, { mensagemSeguir = "Pra eu te mandar, é só seguir o perfil e tocar no botão aqui embaixo.", textoBotaoSeguir = "Já sigo" } = {}) {
  return exigir
    ? {
        audience: { followerStatus: "follower", whenUnknown: "verify" },
        followGate: {
          message: String(mensagemSeguir).trim() || "Pra eu te mandar, é só seguir o perfil e tocar no botão aqui embaixo.",
          buttonLabel: String(textoBotaoSeguir).trim() || "Já sigo",
          notFollowingMessage: "Ainda não achei seu follow. Segue o perfil e toca no botão de novo que eu te mando na hora.",
        },
      }
    : { audience: { followerStatus: "any", whenUnknown: "send" } };
}

const TIPOS_AUTO = { comment: "post", story_reply: "story", story_mention: "mencao", live_comment: "live" };

const resumoAutomacao = (a, item) => {
  const s = a.stats || {};
  return {
    id: a.id || a._id, nome: a.name || "", palavras: a.keywords || [], ativa: a.isActive !== false,
    tipo: a.trigger === "comment" && !a.postId && !a.platformPostId ? "conta" : TIPOS_AUTO[a.trigger || "comment"] || "post",
    exigirSeguir: a.audience?.followerStatus === "follower",
    postId: a.postId || a.platformPostId || null,
    mensagem: a.dmMessage || "", botoes: (a.buttons || []).map((b) => ({ texto: b.title, link: b.url })),
    mensagemSeguir: a.followGate?.message || "Pra eu te mandar, é só seguir o perfil e tocar no botão aqui embaixo.",
    textoBotaoSeguir: a.followGate?.buttonLabel || "Já sigo",
    respostaPublica: a.commentReply || "", postId: a.postId || null, criadaEm: a.createdAt || null,
    numeros: { comentarios: numeroDisponivel(s.triggered), enviados: numeroDisponivel(s.dmsSent), entregues: numeroDisponivel(s.dmsDelivered, s.delivered), lidos: numeroDisponivel(s.dmsRead, s.read), falhas: numeroDisponivel(s.dmsFailed), cliques: numeroDisponivel(s.linkClicks), pessoas: numeroDisponivel(s.uniqueContacts), pedidosSeguir: numeroDisponivel(s.followGateSent), liberadosSeguir: numeroDisponivel(s.followGatePassed) },
    post: item ? { id: item.id, titulo: item.titulo, status: item.status, link: item.zernio?.plataformas?.instagram?.url || null, arquivo: item.midias[0]?.arquivo || null, tipoMidia: item.midias[0]?.tipo || null } : null,
  };
};

// Duas linhas de publicação. Zernio é a recomendada (tudo funciona). GoHighLevel é pra quem já tem
// subconta: publica e mostra números básicos; direct automático e comentários ficam nos Workflows do GHL.
export const LINHAS = ["zernio", "ghl", "instagram"];
export const NOME_LINHA = { zernio: "Zernio", ghl: "GoHighLevel", instagram: 'Instagram · API oficial' };
export const RECURSOS = {
  instagram: { redes: ['instagram'], story: true, primeiroComentario: true, capa: true, direct: true, comentarios: true, conectarPelaTela: true, resultados: 'completo', melhoresHorarios: true, periodos: [7, 30, 90] },
  zernio: { redes: ["instagram", "tiktok", "youtube"], story: true, primeiroComentario: true, capa: true, direct: true, comentarios: true, conectarPelaTela: true, resultados: "completo", melhoresHorarios: true, periodos: [7, 30, 90] },
  // Story e primeiro comentário: a documentação do GHL cita, mas nada provado na conta real nem no código em produção.
  ghl: { redes: ["instagram", "tiktok"], story: false, primeiroComentario: false, capa: false, direct: false, comentarios: false, conectarPelaTela: false, resultados: "basico", melhoresHorarios: false, periodos: [7] },
};
const SO_ZERNIO = {
  direct: "Na linha GoHighLevel, o direct automático é feito nos Workflows do GHL (gatilho Instagram Comment). Aqui no estúdio você agenda e acompanha. Se quiser o direct pelo estúdio, peça pro Claude trocar pra linha Zernio.",
  comentarios: "Na linha GoHighLevel, comentários são respondidos no próprio GHL (Social Planner) e nos Workflows (gatilho Instagram Comment). Aqui no estúdio você agenda e acompanha.",
  melhoresHorarios: "Na linha GoHighLevel o estúdio não calcula os melhores horários (o GHL não dá esse número). Monte a grade em Ajustes.",
  conectarPelaTela: "Na linha GoHighLevel você conecta o Instagram e o TikTok no Social Planner da sua subconta do GHL. Depois toque em “Atualizar contas” em Ajustes.",
  story: "Story não está disponível na linha GoHighLevel. Publique como post ou Reels (ou peça pro Claude trocar pra linha Zernio).",
};
const ehReal = (cfg) => (cfg.linha === "ghl" ? !!(cfg.ghl?.token && cfg.ghl?.locationId && cfg.ghl?.userId) : !!cfg.chave);
const linhaDoItem = (item) => item.zernio?.linha || (String(item.zernio?.postId || "").startsWith("ghl:") ? "ghl" : "zernio");
// de onde veio o link do arquivo: link de uma linha (ou da demonstração da linha GHL) não serve pra outra
const origemUrl = (cfg) => cfg.linha === 'instagram' ? 'instagram' : (cfg.linha === "ghl" ? (ehReal(cfg) ? "ghl" : "demo-ghl") : "zernio");
const mascarar = (t) => (t ? `${t.slice(0, 6)}…${t.slice(-4)}` : null);
// Na demonstração da linha GHL as contas já aparecem "conectadas" (lá não tem botão de conectar).
const CONTAS_DEMO_GHL = [{ _id: "demo-instagram", platform: "instagram", username: "sua.marca", isActive: true }, { _id: "demo-tiktok", platform: "tiktok", username: "sua.marca", isActive: true }];

export const MARCA_PADRAO = {
  nome: "", usuario: "", cor: "#2952E3", nicho: "", publico: "", oferta: "", tom: "", cta: "", linkBio: "",
  fontes: { titulo: "", texto: "" }, logo: "", foto: "",
};

export class Estudio {
  constructor(p) {
    this.p = p;
    this.itens = new Itens(p.conteudo);
    this.pauta = new Pauta(p);
    this.arqConfig = path.join(p.dados, "config.json");
    this.arqMarca = path.join(p.dados, "marca.json");
    this.fila = Promise.resolve();
    this.cacheRes = new Map(); // resultados por período (10 min)
  }

  // Uma operação por vez: evita duas gravações do mesmo post ao mesmo tempo.
  emFila(fn) {
    const r = this.fila.then(fn, fn);
    this.fila = r.catch(() => {});
    return r;
  }

  async config() {
    const c = (await lerJSON(this.arqConfig, {})) || {};
    return {
      ...c, // guarda chaves extras (groq, openai) que a edição de vídeo usa
      chave: c.chave || null,
      profileId: c.profileId || null,
      fuso: fusoValido(c.fuso) ? c.fuso : "America/Sao_Paulo",
      grade: gradeValida(c.grade) ? c.grade : GRADE_PADRAO,
      contas: Array.isArray(c.contas) ? c.contas : [],
      contasEm: c.contasEm || null,
      linha: ['ghl', 'instagram'].includes(c.linha) ? c.linha : "zernio",
      ghl: c.ghl && typeof c.ghl === "object" ? c.ghl : null,
    };
  }
  recursos(cfg) { return RECURSOS[cfg.linha] || RECURSOS.zernio; }
  // O que a linha não tem responde com erro claro (a tela esconde; o CLI e a API explicam).
  exigir(cfg, recurso) {
    if (!this.recursos(cfg)[recurso]) throw erro(SO_ZERNIO[recurso] || `Isso não está disponível na linha ${NOME_LINHA[cfg.linha]}.`, 400, { indisponivel: recurso });
  }
  async gravarConfig(c) { return gravarJSON(this.arqConfig, c); }
  async marca() { return { ...MARCA_PADRAO, ...((await lerJSON(this.arqMarca, {})) || {}) }; }
  async panorama(novo = false) {
    if (!novo && this.cachePanorama && Date.now() - this.cachePanorama.em < 300_000) return this.cachePanorama.dados;
    const dados = await montarPanorama(this);
    this.cachePanorama = { em: Date.now(), dados };
    return dados;
  }
  async gravarMarca(m) {
    const atual = await this.marca();
    const nova = { ...atual };
    for (const k of Object.keys(MARCA_PADRAO)) {
      if (m[k] === undefined) continue;
      if (k === "fontes") nova.fontes = { titulo: String(m.fontes?.titulo || ""), texto: String(m.fontes?.texto || "") };
      else nova[k] = String(m[k] ?? "").slice(0, k === "logo" || k === "foto" ? 500 : 400);
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(nova.cor)) nova.cor = MARCA_PADRAO.cor;
    nova.usuario = nova.usuario.replace(/^@/, "");
    return gravarJSON(this.arqMarca, nova);
  }

  // Na primeira vez, copia os posts de exemplo pra pessoa ver o estúdio funcionando.
  async primeiraVez() {
    const marcador = path.join(this.p.dados, "primeira-vez.json");
    if (await lerJSON(marcador, null)) return false;
    await fs.mkdir(this.p.conteudo, { recursive: true });
    const ja = (await fs.readdir(this.p.conteudo, { withFileTypes: true })).some((d) => d.isDirectory());
    if (!ja) {
      const exemplos = await fs.readdir(this.p.demo, { withFileTypes: true }).catch(() => []);
      for (const d of exemplos) {
        if (d.isDirectory()) await fs.cp(path.join(this.p.demo, d.name), path.join(this.p.conteudo, d.name), { recursive: true });
      }
    }
    await gravarJSON(marcador, { em: new Date().toISOString(), exemplos: !ja });
    return !ja;
  }

  cliente(cfg) {
    if (cfg.linha === 'instagram') { if (!this.officialClient) throw erro('Abra esta conta pelo seletor de contas para usar a API oficial.', 503); return this.officialClient; }
    if (!ehReal(cfg)) return new ZernioSimulado(this.p.dados, cfg.fuso);
    return cfg.linha === "ghl" ? new GHL(cfg.ghl, undefined, cfg.fuso) : new Zernio(cfg.chave);
  }

  async estado() {
    const cfg = await this.config();
    const g = cfg.ghl;
    return {
      demo: !ehReal(cfg),
      uploadDireto: ['zernio', 'instagram'].includes(cfg.linha) && ehReal(cfg),
      linha: cfg.linha,
      recursos: this.recursos(cfg),
      chave: cfg.linha === "zernio" && cfg.chave ? mascarar(cfg.chave) : null,
      // nunca o token inteiro: só o começo e o fim, igual a chave do Zernio
      ghl: cfg.linha === "ghl" ? { conectado: ehReal(cfg), token: mascarar(g?.token), locationId: g?.locationId || null, subconta: g?.subconta || null, userId: g?.userId || null, usuario: g?.userNome || null, escopos: ESCOPOS.map(([e, para]) => ({ escopo: e, para })) } : null,
      fuso: cfg.fuso,
      grade: cfg.grade,
      contas: (await this.contasAtuais(cfg, this.cliente(cfg))).map((a) => ({ id: a._id, rede: a.platform, usuario: a.username, ativa: a.isActive !== false, ...(a.provider ? { provider: a.provider } : {}) })),
      contasEm: cfg.contasEm,
      agora: agoraNoFuso(cfg.fuso),
      marca: await this.marca(),
    };
  }

  // Troca a linha de publicação (só pelo Claude, com o comando "linha"). Guarda os dados das duas:
  // voltar pra linha antiga não pede a chave de novo. Posts agendados numa linha continuam lá.
  async trocarLinha(linha) {
    if (!LINHAS.includes(linha)) throw erro("Linha inválida. Use zernio ou ghl.");
    const cfg = await this.config();
    const antes = cfg.linha;
    const ficam = (await this.itens.listar()).filter((i) => i.zernio?.postId && ["agendado", "publicando", "parcial"].includes(i.status) && linhaDoItem(i) !== linha);
    await this.gravarConfig({ ...cfg, linha, contas: linha === antes ? cfg.contas : [], contasEm: linha === antes ? cfg.contasEm : null });
    this.cacheRes.clear();
    if (linha !== antes && ehReal({ ...cfg, linha })) await this.atualizarContas().catch(() => {});
    return { antes, linha, agendadosNaOutraLinha: ficam.map((i) => ({ id: i.id, titulo: i.titulo, quando: i.quando, linha: linhaDoItem(i) })), estado: await this.estado() };
  }

  // Liga a linha GoHighLevel: token da integração privada + ID da subconta. O usuário (quem "cria" o post
  // no GHL) é descoberto sozinho; se faltar o escopo users.readonly, dá pra informar na mão.
  async salvarGHL({ token, locationId, userId } = {}) {
    const cfg = await this.config();
    if (cfg.linha !== "ghl") throw erro("O estúdio está na linha Zernio. Pra usar o GoHighLevel, peça pro Claude trocar a linha antes.");
    const atual = cfg.ghl || {};
    token = String(token || "").trim() || atual.token || "";
    locationId = String(locationId || "").trim() || atual.locationId || "";
    userId = String(userId || "").trim();
    if (!/^pit-[A-Za-z0-9-]{20,80}$/.test(token)) throw erro("Esse não parece um token de integração privada do GoHighLevel. Ele começa com pit- e aparece uma vez só, quando você cria a integração em Configurações → Integrações privadas.");
    if (!/^[A-Za-z0-9]{10,40}$/.test(locationId)) throw erro("Esse não parece o ID da subconta. Ele é um código de letras e números (uns 20) que aparece no endereço do navegador depois de /location/.");
    if (userId && !/^[A-Za-z0-9]{10,40}$/.test(userId)) throw erro("O ID do usuário é um código de letras e números (uns 20). Deixe vazio que o estúdio descobre sozinho.");
    const g = new GHL({ token, locationId, userId: userId || null }, undefined, cfg.fuso);
    const contas = await g.contas(); // confere token, subconta e o escopo de contas de uma vez
    const sub = await g.subconta().catch((e) => { if (e.status === 401) throw e; return null; });
    let nome = null;
    if (!userId) {
      const u = await g.descobrirUsuario().catch((e) => {
        if (e.status === 403) throw erro("Não consegui descobrir o seu usuário no GHL: a integração privada está sem o escopo users.readonly. Ligue esse escopo ou informe o ID do usuário (em Configurações → Equipe, ao abrir o usuário, o código aparece no endereço).", 400);
        throw e;
      });
      if (!u) throw erro("A subconta não tem nenhum usuário. Informe o ID do usuário que vai aparecer como autor dos posts.");
      userId = u.id; nome = u.nome;
    } else if (userId === atual.userId) nome = atual.userNome || null;
    await this.gravarConfig({ ...cfg, ghl: { token, locationId, userId, userNome: nome, subconta: sub?.nome || null, em: new Date().toISOString() }, contas, contasEm: new Date().toISOString() });
    this.cacheRes.clear();
    return this.estado();
  }

  async removerGHL() {
    const cfg = await this.config();
    await this.gravarConfig({ ...cfg, ghl: null, ...(cfg.linha === "ghl" ? { contas: [], contasEm: null } : {}) });
    this.cacheRes.clear();
    return this.estado();
  }

  async salvarChave(chave) {
    if ((await this.config()).linha === "ghl") throw erro("O estúdio está na linha GoHighLevel: a chave do Zernio não é usada aqui. Pra usar o Zernio, peça pro Claude trocar a linha.");
    chave = String(chave || "").trim();
    if (!/^sk_[A-Za-z0-9]{20,100}$/.test(chave)) throw erro("Essa não parece uma chave do Zernio. Ela começa com sk_ e fica na página API Keys do Zernio.");
    const z = new Zernio(chave);
    const perfis = await z.perfis();
    const perfil = perfis.find((x) => x.isDefault) || perfis[0];
    if (!perfil) throw erro("A conta do Zernio não tem nenhum perfil. Entre no Zernio uma vez e tente de novo.");
    const cfg = await this.config();
    await this.gravarConfig({ ...cfg, chave, profileId: perfil._id, contas: await z.contas(), contasEm: new Date().toISOString() });
    return this.estado();
  }

  async removerChave() {
    const cfg = await this.config();
    await this.gravarConfig({ ...cfg, chave: null, profileId: null, contas: [], contasEm: null });
    return this.estado();
  }

  async ajustes({ fuso, grade }) {
    const cfg = await this.config();
    if (fuso !== undefined) {
      if (!fusoValido(fuso)) throw erro("Fuso horário inválido.");
      cfg.fuso = fuso;
    }
    if (grade !== undefined) {
      if (!gradeValida(grade)) throw erro("Grade de horários inválida.");
      cfg.grade = grade;
    }
    await this.gravarConfig(cfg);
    return this.estado();
  }

  async atualizarContas() {
    const cfg = await this.config();
    const cli = this.cliente(cfg);
    cfg.contas = await this.contasAtuais(cfg, cli, true);
    cfg.contasEm = new Date().toISOString();
    if (ehReal(cfg)) await this.gravarConfig(cfg);
    else await this.gravarConfig({ ...cfg, contas: [] });
    return { ...(await this.estado()), contas: cfg.contas.map((a) => ({ id: a._id, rede: a.platform, usuario: a.username, ativa: a.isActive !== false })) };
  }

  async infoCriadorTikTok(tipo="video") {
    const cfg=await this.config(),cli=this.cliente(cfg);const conta=(await this.contasAtuais(cfg,cli)).find(a=>a.platform==="tiktok"&&a.isActive!==false);
    if(!conta)throw erro("Selecione uma conta TikTok conectada.",409);
    return cli.criadorTikTok(conta._id,tipo==="photo"?"photo":"video");
  }
  async linkConectar(rede, voltarPara) {
    if (!["instagram", "tiktok", "youtube"].includes(rede)) throw erro("Rede não suportada.");
    const cfg = await this.config();
    this.exigir(cfg, "conectarPelaTela");
    const cli = this.cliente(cfg);
    const perfil = cfg.profileId || (await cli.perfis())[0]?._id;
    return cli.urlConectar(rede, perfil, voltarPara);
  }

  async contasAtuais(cfg, cli, buscar = false) {
    if (!ehReal(cfg)) {
      if (cfg.linha !== "ghl") return cli.contas();
      const u = String((await this.marca()).usuario || "").replace(/^@/, "") || "sua.marca";
      return CONTAS_DEMO_GHL.map((c) => ({ ...c, username: u }));
    }
    const contas = buscar ? await cli.contas() : cfg.contas;
    return this.scopeContext ? contas.filter(a => a._id === this.scopeContext.accountId) : contas;
  }

  // Story não ocupa horário da grade: ele não aparece no feed, pode sair junto com um post.
  async ocupados(excetoId) {
    const lista = await this.itens.listar();
    return new Set(lista.filter((i) => i.id !== excetoId && !i.story && OCUPA.has(i.status) && i.quando).map((i) => i.quando));
  }

  async proximoLivre(excetoId) {
    const cfg = await this.config();
    return proximosLivres(cfg.grade, await this.ocupados(excetoId), agoraNoFuso(cfg.fuso), 1)[0] || null;
  }

  // Versão da mídia para esta conta: a mesma semente sempre devolve o mesmo arquivo, que fica
  // guardado na pasta do post. Reagendar não roda o ffmpeg de novo; trocar o nível gera outra versão.
  async arquivoVariado(item, m, variacao) {
    const forca = normalizarForca(variacao?.forca);
    if (forca === "nenhuma") return null;
    const semente = String(variacao?.semente || item.importacao?.chave || item.id).slice(0, 160);
    const extBruta = String(m.arquivo || "").split(".").pop().toLowerCase() || "mp4";
    const tipo = m.tipo || (/^(mp4|mov|m4v)$/.test(extBruta) ? "video" : "image");
    const ext = tipo === "video" ? "mp4" : extBruta;
    const nome = nomeVariante(m.arquivo, { forca, semente, ext });
    const pasta = this.itens.dir(item.id), destino = path.join(pasta, nome);
    if (await fs.stat(destino).then((st) => st.size > 0, () => false)) return { arquivo: destino, nome, forca, semente };
    let entrada = this.itens.caminho(item.id, m.arquivo), temporario = null;
    if (!(await fs.stat(entrada).then((st) => st.size > 0, () => false))) {
      if (!m.url) throw erro("A mídia ainda não chegou ao servidor para receber a versão desta conta. Envie a mídia de novo.", 409);
      const r = await fetch(m.url, { redirect: "follow", signal: AbortSignal.timeout(180000) });
      if (!r.ok || !r.body) throw erro("Não foi possível baixar a mídia para gerar a versão desta conta.", 502);
      const tamanho = Number(r.headers.get("content-length") || 0);
      if (tamanho > 400 * 1024 ** 2) throw erro("A mídia é grande demais para gerar a versão desta conta.", 413);
      temporario = path.join(pasta, "origem-" + Date.now() + "." + ext);
      await pipeline(Readable.fromWeb(r.body), createWriteStream(temporario));
      if (!(await fs.stat(temporario)).size) throw erro("A mídia baixada veio vazia; tente agendar de novo.", 502);
      entrada = temporario;
    }
    try {
      const medidas = m.w && m.h ? { w: m.w, h: m.h } : await medir(entrada);
      const r = await variarArquivo(entrada, destino, { tipo, chave: `${item.id}/${semente}`, forca, largura: medidas.w, altura: medidas.h });
      return { arquivo: destino, nome, forca, semente, bytes: r.bytes.length };
    } catch (e) {
      // Sem ffmpeg a conta recebe o original: a campanha não para por isso.
      if (e?.codigo === "sem-ffmpeg") return null;
      throw e;
    } finally {
      if (temporario) await fs.rm(temporario, { force: true }).catch(() => {});
    }
  }

  // Agenda (ou publica agora) um post. Se já estiver agendado, atualiza o mesmo post no Zernio.

  agendar(id, opcoes = {}) { return this.emFila(() => this._agendar(id, opcoes)); }
  async _agendar(id, { quando = null, agora = false, somenteAtualizar = false } = {}) {
    if(typeof agora!=="boolean")throw erro("O modo de publicação deve ser explícito: agendar ou publicar agora.");
    const item = await this.itens.ler(id);
    if (!item) throw erro("Post não encontrado.", 404);
    if(item.importacao && !item.importacao.completo)throw erro("Termine a importação de todas as mídias antes de agendar este post.",409);
    if (item.status === "publicado") throw erro("Esse post já foi publicado.", 409);
    if (item.status === "publicando") throw erro("Esse post está sendo publicado agora. Espere um minuto.", 409);
    const cfg0 = await this.config();
    if(item.redes?.instagram) { try { opcoesInstagram(item); } catch(e) { throw erro(e.message,422); } }
    if(item.instagram?.trial && !['zernio', 'instagram'].includes(cfg0.linha)) throw erro("Reels de teste requer Instagram oficial ou Zernio.",422);
    if (item.origem === "exemplo" && ehReal(cfg0)) throw erro("Esse é um post de exemplo do kit e não pode ir pro seu Instagram. Apague ele (botão Excluir) e peça um post seu pro Claude.", 400);
    const lista = conferir(item, { recursos: this.recursos(cfg0) });
    if (temErro(lista)) {
      const motivos = lista.filter((x) => x.nivel === "erro").map((x) => x.texto);
      throw erro(motivos.length ? motivos.join(" ") : "Corrija os problemas indicados antes de agendar.", 422, { conferencia: lista });
    }

    const cfg = await this.config();
    const rec = this.recursos(cfg);
    if (item.story) this.exigir(cfg, "story");
    const jaExiste = item.zernio?.postId && ["agendado", "erro", "parcial"].includes(item.status);
    if(somenteAtualizar && !jaExiste)throw erro("O agendamento original não está disponível. Atualize a conta antes de continuar.",409);
    if (jaExiste && linhaDoItem(item) !== cfg.linha) throw erro(`Esse post foi agendado pela linha ${NOME_LINHA[linhaDoItem(item)]}. Pra mudar, peça pro Claude voltar pra essa linha ou mude direto lá.`, 409);
    const cli = this.cliente(cfg);
    const contas = await this.contasAtuais(cfg, cli);
    const conta = (rede) => contas.find((a) => a.platform === rede && a.isActive !== false);
    const redes = ["instagram", "tiktok", "youtube"].filter((r) => item.redes[r]);
    for (const r of redes) {
      if (!conta(r)) throw erro(cfg.linha === "ghl"
        ? `Conecte o ${NOMES_PLATAFORMA[r] || r} no Social Planner do GoHighLevel e toque em “Atualizar contas” em Ajustes.`
        : `Conecte o ${NOMES_PLATAFORMA[r] || r} antes de agendar (Ajustes → Contas).`, 400, { faltaConta: r });
    }

    const agoraLocal = agoraNoFuso(cfg.fuso);
    if (!agora) {
      quando = quando || item.quando || (await this.proximoLivre(item.id));
      if (!quandoValido(quando)) throw erro("Escolha o dia e a hora do post.");
      if (quando <= somaMinutos(agoraLocal, 5)) throw erro("Esse horário já passou ou está a menos de 5 minutos. Escolha outro ou use “Publicar agora”.");
    }

    // 1. sobe os arquivos que ainda não estão na linha (link de outra linha não serve).
    // Post de campanha com variação: cada conta recebe a sua versão do arquivo antes de subir.
    const origem = origemUrl(cfg);
    const forca = normalizarForca(item.importacao?.variacao?.forca);
    for (const m of item.midias) {
      const mesma = (m.urlDe || "zernio") === origem;
      const pronto = forca === "nenhuma" || m.variado?.forca === forca;
      if (mesma && pronto && m.url && !m.url.includes("/temp/")) continue;
      if (mesma && pronto && m.url && m.urlEm && Date.now() - Date.parse(m.urlEm) < 6 * 24 * 3600 * 1000) continue;
      let arquivo = this.itens.caminho(item.id, m.arquivo), nome = m.arquivo;
      if (forca !== "nenhuma") {
        const versao = await this.arquivoVariado(item, m, item.importacao.variacao);
        if (versao) { arquivo = versao.arquivo; nome = versao.nome; m.variado = { forca: versao.forca, semente: versao.semente, em: new Date().toISOString() }; }
        else delete m.variado;
      }
      m.url = await cli.subirArquivo(arquivo, nome, mimeDe(nome), m.metadados);
      m.urlEm = new Date().toISOString();
      m.urlDe = origem;
      await this.itens.salvar(item);
    }

    // capa do Reels (feita pela edição de vídeo): sobe uma vez e reaproveita. Story não tem capa.
    // Na linha GHL a capa não vai: o Instagram usa o primeiro quadro do vídeo.
    let capaUrl = null;
    if (rec.capa && item.capa && !item.story && item.midias.length === 1 && item.midias[0].tipo === "video") {
      if (item.capaUrl && !item.capaUrl.includes("/temp/")) capaUrl = item.capaUrl;
      else {
        if(item.redes.youtube && (await fs.stat(this.itens.caminho(item.id,item.capa))).size>2*1024*1024)throw erro("A miniatura do YouTube deve ter até 2 MB.",422);
        capaUrl = await cli.subirArquivo(this.itens.caminho(item.id, item.capa), item.capa, mimeDe(item.capa));
        item.capaUrl = capaUrl;
        await this.itens.salvar(item);
      }
    }

    // 2. monta o post (Story: só Instagram, sem legenda, sem primeiro comentário e sem capa)
    const story = item.story;
    const conteudo = story ? "" : (item.redes.instagram ? item.legenda.instagram : "") || (item.redes.tiktok ? item.legenda.tiktok : "") || item.legenda.youtube || item.legenda.instagram;
    const ehVideo = item.midias.some((m) => m.tipo === "video");
    const plataformas = [];
    if (item.redes.instagram) {
      if(item.instagram?.trial && !['zernio', 'instagram'].includes(cfg.linha)) throw erro("Reels de teste requer Instagram oficial ou Zernio.",422);
      let especifico; try { especifico=opcoesInstagram(item); } catch(e) { throw erro(e.message,422); }
      plataformas.push({ platform: "instagram", accountId: conta("instagram")._id, ...(especifico ? { platformSpecificData: especifico } : {}) });
    }
    let tiktokSettings;
    if (item.redes.tiktok && !story) {
      const acc = conta("tiktok");
      const info = await cli.criadorTikTok(acc._id, ehVideo ? "video" : "photo");
      try { tiktokSettings = configuracaoTikTok(item, info); } catch(e) { throw erro(e.message,422); }
      if (capaUrl && ehVideo) tiktokSettings.video_cover_image_url = capaUrl;
      plataformas.push({
        platform: "tiktok", accountId: acc._id,
        ...(item.legenda.tiktok && item.legenda.tiktok !== conteudo ? { customContent: item.legenda.tiktok } : {}),
      });
    }
    if (item.redes.youtube && !story) {
      const y = youtubePadrao(item.youtube,item.titulo);
      plataformas.push({platform:"youtube",accountId:conta("youtube")._id,customContent:item.legenda.youtube || "",platformSpecificData:{title:y.title,visibility:y.visibility,madeForKids:y.madeForKids,categoryId:y.categoryId,containsSyntheticMedia:y.containsSyntheticMedia,...(item.primeiroComentario.trim()?{firstComment:item.primeiroComentario.trim()}:{})}});
    }
    const corpo = {
      ...(item.redes.youtube ? {tags:youtubePadrao(item.youtube,item.titulo).tags} : {}),
      ...(conteudo ? { content: conteudo } : {}), // com mídia o Zernio aceita sem texto (o Story não mostra legenda)
      mediaItems: item.midias.map((m, i) => ({ type: m.tipo, url: m.url, ...(i === 0 && capaUrl ? { ...(item.redes.instagram ? {instagramThumbnail:capaUrl} : {}), ...(item.redes.youtube ? {thumbnail:capaUrl} : {}) } : {}), ...(cfg.linha === "ghl" ? { mime: mimeDe(m.arquivo) } : {}) })),
      platforms: plataformas,
      ...(tiktokSettings ? { tiktokSettings } : {}),
      ...(agora ? { publishNow: true } : { scheduledFor: `${quando}:00`, timezone: cfg.fuso }),
    };

    // 3. cria ou atualiza
    let dados;
    try {
      dados = jaExiste
        ? await cli.atualizarPost(item.zernio.postId, corpo)
        : await cli.criarPost(corpo, cfg.linha === 'instagram' ? item.id : `${item.id}-${Date.now()}`);
    } catch (e) {
      if (jaExiste && e.status === 404 && !somenteAtualizar) {
        item.zernio = null;
        dados = await cli.criarPost(corpo, cfg.linha === 'instagram' ? item.id : `${item.id}-${Date.now()}`);
      } else {
        item.erro = e.message;
        item.status = item.zernio?.postId ? item.status : "erro";
        await this.itens.salvar(item);
        throw e;
      }
    }
    const post = dados.post || dados;
    this.aplicarPost(item, post, cfg.linha);
    item.quando = agora ? agoraLocal : quando;

    // guarda os links permanentes que o Zernio devolve (o link temporário some em 7 dias)
    if (Array.isArray(post.mediaItems)) {
      post.mediaItems.forEach((mi, i) => { if (mi?.url && item.midias[i]) { item.midias[i].url = mi.url; item.midias[i].urlEm = new Date().toISOString(); } });
    }

    // 4. resposta automática no direct (só na linha Zernio; no GHL isso é feito nos Workflows de lá)
    if (rec.direct && item.automacao?.ativa && item.automacao.pendenteCriacao && !story && item.redes.instagram && item.zernio?.postId && item.status !== "erro") {
      try {
        const r=await cli.criarAutomacao({profileId:cfg.profileId||"demo-perfil",accountId:conta("instagram")._id,postId:item.zernio.plataformas?.instagram?.id||item.zernio.postId,name:`Comenta ${item.automacao.palavra} · ${item.titulo}`.slice(0,80),keywords:[item.automacao.palavra],matchMode:"word",typoTolerance:true,...corpoDirect(item.automacao),commentReply:"Te mandei no direct!",publicReplyPolicy:"after_dm"});
        item.automacao.automacaoId=r?.automation?.id||r?.automation?._id||r?.id||r?._id||"criada"; item.automacao.pendenteCriacao=false; item.automacaoId=item.automacao.automacaoId;
      } catch(e) { item.erro=`Post saiu, mas a automação não foi criada: ${e.message}`; }
    }    if (rec.direct && item.automacao.ativa && item.automacao.existenteId && !story && item.redes.instagram && item.status !== "erro") {
      try {
        const existente = (await this.automacoesDaConta(cli, cfg)).find(a => (a.id || a._id) === item.automacao.existenteId);
        if (!existente) throw erro("A automação escolhida não está disponível nesta conta.",404);
        const ids = [...new Set([...(existente.postIds || []), ...(existente.postId ? [existente.postId] : []), item.zernio.postId].filter(Boolean))];
        await cli.editarAutomacao(item.automacao.existenteId, { postIds: ids });
        item.automacao.automacaoId = item.automacao.existenteId;
      } catch(e) { item.erro = `Post publicado, mas não foi possível associar a automação escolhida: ${e.message}`; }
    }
    if (rec.direct && item.automacao.ativa && !item.automacao.existenteId && !story && item.redes.instagram && !item.automacao.automacaoId && item.status !== "erro") {
      try {
        const r = await cli.criarAutomacao({
          profileId: cfg.profileId || "demo-perfil",
          accountId: conta("instagram")._id,
          postId: item.zernio.plataformas?.instagram?.id || item.zernio.postId,
          name: `Comenta ${item.automacao.palavra} · ${item.titulo}`.slice(0, 80),
          keywords: [item.automacao.palavra],
          matchMode: "word",
          typoTolerance: true,
          ...corpoDirect(item.automacao),
          commentReply: "Te mandei no direct!",
          publicReplyPolicy: "after_dm",
        });
        item.automacao.automacaoId = r?.automation?.id || r?.automation?._id || r?.id || r?._id || "criada";
      } catch (e) {
        item.erro = `Post agendado, mas a resposta no direct não foi criada: ${e.message}`;
      }
    }
    item.atualizadoEm = new Date().toISOString();
    return this.itens.salvar(item);
  }

  aplicarPost(item, post, linha = linhaDoItem(item)) {
    const plat = {};
    for (const p of post.platforms || []) {
      plat[p.platform] = { id: p.platformPostId || p.postId || null, status: p.status || null, url: p.platformPostUrl || null, erro: p.errorMessage || null };
    }
    // "zernio" é só o nome antigo do campo: guarda o post da linha que agendou (linha diz qual)
    item.zernio = { postId: post._id || item.zernio?.postId, status: post.status, plataformas: plat, em: new Date().toISOString(), linha };
    item.status = STATUS_ZERNIO[post.status] || "agendado";
    const erros = Object.entries(plat).filter(([, v]) => v.erro).map(([k, v]) => `${NOMES_PLATAFORMA[k] || k}: ${v.erro}`);
    item.erro = erros.length ? erros.join(" · ") : null;
  }

  cancelar(id) { return this.emFila(() => this._cancelar(id)); }
  async _cancelar(id) {
    const item = await this.itens.ler(id);
    if (!item) throw erro("Post não encontrado.", 404);
    if (item.status === "publicado") throw erro("Esse post já saiu. Pra tirar do ar, apague direto no Instagram ou no TikTok.", 409);
    const cfg = await this.config();
    const cli = this.cliente(cfg);
    if (item.zernio?.postId && linhaDoItem(item) !== cfg.linha) throw erro(`Esse post foi agendado pela linha ${NOME_LINHA[linhaDoItem(item)]}. Pra cancelar, peça pro Claude voltar pra essa linha ou apague direto lá.`, 409);
    if (item.zernio?.postId) {
      try { await cli.apagarPost(item.zernio.postId); }
      catch (e) {
        if (e.status === 400) throw erro(`O ${NOME_LINHA[cfg.linha]} diz que esse post já foi publicado. Atualize a tela.`, 409);
        if (e.status !== 404) throw e;
      }
    }
    if (this.recursos(cfg).direct && item.automacao.automacaoId && item.automacao.automacaoId !== "criada") {
      await cli.apagarAutomacao(item.automacao.automacaoId).catch(() => {});
    }
    item.automacao.automacaoId = null;
    item.zernio = null;
    item.status = "pronto";
    item.erro = null;
    item.atualizadoEm = new Date().toISOString();
    return this.itens.salvar(item);
  }

  republicarPerdido(id) { return this.emFila(async () => { const cfg = await this.config(), lista = await this.itens.listar(), item = lista.find((x) => x.id === id); if (!item) throw erro("Post não encontrado.", 404); return this._republicarPerdido(item, lista, cfg, this.cliente(cfg)); }); }
  // Post de campanha que sumiu da fila: antes de publicar de novo, confere no Instagram se já saiu um post entre
  // este horário e o próximo da conta (a execução cortada pode ter chegado a publicar). Se saiu, marca publicado e não duplica.
  async _republicarPerdido(item, lista, cfg, cli) {
    if (typeof cli.postsPublicados === "function") {
      const desde = localParaUtc(item.quando, cfg.fuso) - 2 * 60000, proximo = lista.map((x) => x.quando).filter((q) => q && q > item.quando).sort()[0];
      const ate = proximo ? localParaUtc(proximo, cfg.fuso) - 60000 : Infinity;
      const ja = (await cli.postsPublicados({ limite: 15 })).posts.some((p) => { const t = Date.parse(p.createdTime || p.timestamp || ""); return t >= desde && t < ate; });
      if (ja) { item.status = "publicado"; item.erro = null; item.atualizadoEm = new Date().toISOString(); await this.itens.salvar(item); return { jaSaiu: true }; }
    }
    await this._agendar(item.id, { agora: true });
    return { jaSaiu: false };
  }

  // Confere no Zernio o que já passou da hora (ou está saindo) e atualiza o status.
  sincronizar(opcoes = {}) { return this.emFila(() => this._sincronizar(opcoes)); }
  async _sincronizar({ prazo } = {}) {
    const cfg = await this.config();
    const cli = this.cliente(cfg);
    const agora = somaMinutos(agoraNoFuso(cfg.fuso), 1);
    const lista = await this.itens.listar();
    let mudou = 0;
    for (const item of lista) {
      if (prazo && Date.now() >= prazo) break; // orçamento do cron esgotado: o resto fica para o próximo minuto
      if (!item.zernio?.postId) continue;
      if (linhaDoItem(item) !== cfg.linha) continue; // post da outra linha: só acompanha quando voltar pra ela
      // "erro" das últimas 24h também é conferido: a linha oficial pode ter agendado uma nova tentativa automática.
      const pendente = ["publicando", "parcial"].includes(item.status) || (item.status === "agendado" && item.quando && item.quando <= agora) || (item.status === "erro" && item.quando && item.quando >= somaMinutos(agora, -24 * 60));
      if (!pendente) continue;
      try {
        const d = await cli.lerPost(item.zernio.postId);
        const antes = item.status;
        this.aplicarPost(item, d.post || d);
        if (antes !== item.status) mudou++;
        await this.itens.salvar(item);
      } catch (e) {
        if (e.status === 404) {
          // Com "Forçar postagem nos perfis que falharam" ligado, um post de campanha que sumiu da fila
          // (ex.: execução cortada por tempo antes de gravar) é publicado agora, em vez de virar "apagado".
          if (cfg.forcarFalhas && item.importacao?.fonte && item.quando && item.quando >= somaMinutos(agora, -24 * 60) && ultimoDaCampanha(item, lista, agora)) {
            try {
              // Antes de publicar de novo, confere no Instagram: se já saiu um post entre este horário e o próximo da conta,
              // a execução cortada chegou a publicar. Marca como publicado e não duplica.
              await this._republicarPerdido(item, lista, cfg, cli); mudou++; continue;
            } catch { /* segue para o aviso abaixo */ }
          }
          item.zernio = null;
          item.status = "pronto";
          item.erro = `Esse post foi apagado no ${NOME_LINHA[cfg.linha]}. Agende de novo se quiser.`;
          await this.itens.salvar(item);
          mudou++;
        }
      }
    }
    // Posts de campanha que ficaram "apagados" antes desta proteção existir (status pronto com o aviso) também voltam sozinhos.
    if (cfg.forcarFalhas) {
      const limite = somaMinutos(agora, -11), desde = somaMinutos(agora, -24 * 60);
      for (const item of lista) {
        if (prazo && Date.now() >= prazo) break;
        if (!postPerdido(item, desde, limite) || !ultimoDaCampanha(item, lista, agora)) continue;   // a linha do post se perdeu junto (zernio = null)
        try { await this._republicarPerdido(item, lista, cfg, cli); mudou++; } catch { /* tenta de novo no próximo minuto */ }
      }
    }
    // Use the live feed; probing historical posts on every serverless request floods the provider.
    return { mudou };
  }

  async descartarPost(id) {
    const item = await this.itens.ler(id);
    if (!item) throw erro("Post não encontrado.", 404);
    if (item.status === "publicando") throw erro("Aguarde a publicação terminar antes de mover para a lixeira.", 409);
    if (["agendado", "parcial"].includes(item.status) && item.zernio?.postId) await this.cancelar(id);
    return this.itens.moverParaLixeira(id);
  }

  // ---------- respostas no direct (automações de comentário) ----------
  async automacoesDaConta(cli, cfg) {
    const lista = await cli.listarAutomacoes(cfg.profileId);
    return this.scopeContext ? lista.filter(a => (a.accountId?._id || a.accountId) === this.scopeContext.accountId || a.accountIds?.includes(this.scopeContext.accountId)) : lista;
  }
  async exigirAutomacaoDaConta(id) {
    if (!this.scopeContext) return;
    const cfg = await this.config();
    if (!(await this.automacoesDaConta(this.cliente(cfg), cfg)).some(a => (a.id || a._id) === id)) throw erro("Automação não encontrada nesta conta.", 404);
  }
  async automacoes() {
    const cfg = await this.config();
    this.exigir(cfg, "direct");
    const cli = this.cliente(cfg);
    const lista = await this.automacoesDaConta(cli, cfg);
    const itens = await this.itens.listar();
    const porAuto = new Map(itens.filter((i) => i.automacao.automacaoId).map((i) => [i.automacao.automacaoId, i]));
    const porPost = new Map(itens.filter((i) => i.zernio?.postId).map((i) => [i.zernio.postId, i]));
    return lista.map((a) => resumoAutomacao(a, porAuto.get(a.id || a._id) || porPost.get(a.postId)))
      .sort((x, y) => (y.criadaEm || "").localeCompare(x.criadaEm || ""));
  }

  async registroAutomacao(id, pular = 0) {
    const cfg = await this.config();
    this.exigir(cfg, "direct");
    await this.exigirAutomacaoDaConta(id);
    const r = await this.cliente(cfg).registroAutomacao(id, { limite: 50, pular });
    return {
      total: r.total, temMais: r.temMais,
      linhas: r.logs.map((l) => ({
        quando: l.createdAt || l.timestamp || l.sentAt || null, quem: l.commenterUsername || l.commenterName || "",
        comentario: l.commentText || "", status: l.status || "", erro: l.error || l.platformError || null,
      })),
    };
  }

  async editarAutomacao(id, { ativa, qualquerComentario, palavra, mensagem, link, textoBotao, exigirSeguir, mensagemSeguir, textoBotaoSeguir } = {}) {
    const cfg = await this.config();
    this.exigir(cfg, "direct");
    await this.exigirAutomacaoDaConta(id);
    const cli = this.cliente(cfg);
    const corpo = {};
    if (ativa !== undefined) corpo.isActive = !!ativa;
    if (exigirSeguir !== undefined || mensagemSeguir !== undefined || textoBotaoSeguir !== undefined) {
      const atual = (await this.automacoes()).find((a) => a.id === id);
      Object.assign(corpo, portaoSeguir(exigirSeguir !== undefined ? !!exigirSeguir : !!atual?.exigirSeguir, {
        mensagemSeguir: mensagemSeguir !== undefined ? mensagemSeguir : atual?.mensagemSeguir,
        textoBotaoSeguir: textoBotaoSeguir !== undefined ? textoBotaoSeguir : atual?.textoBotaoSeguir,
      }));
    }
    if (palavra !== undefined || qualquerComentario !== undefined) {
      if (qualquerComentario !== undefined && typeof qualquerComentario !== "boolean") throw erro("Escolha um modo válido para os comentários.");
      const tipo = (await this.automacoes()).find((a) => a.id === id)?.tipo;
      const p = qualquerComentario === true && ["conta","post"].includes(tipo) ? "" : String(palavra || "").trim();
      if (!p && (tipo === "story" || tipo === "mencao" || qualquerComentario === true)) corpo.keywords = []; // Story sem palavra = qualquer resposta
      else if (!p || p.length > 40 || /\s/.test(p)) throw erro("A palavra precisa ser uma palavra só, sem espaço (até 40 letras).");
      else corpo.keywords = [p];
    }
    if (mensagem !== undefined || link !== undefined || textoBotao !== undefined) {
      const atual = (await this.automacoes()).find((a) => a.id === id);
      if (!atual) throw erro("Automação não encontrada.", 404);
      const linkAtual = atual.botoes[0]?.link || "";
      const l = link !== undefined ? String(link).trim() : linkAtual;
      if (l && !/^https?:\/\/\S+$/.test(l)) throw erro("O link precisa começar com https://");
      const semLink = linkAtual && atual.mensagem.endsWith(`\n\n${linkAtual}`) ? atual.mensagem.slice(0, -(linkAtual.length + 2)) : atual.mensagem;
      const msg = mensagem !== undefined ? String(mensagem) : semLink;
      if (!msg.trim()) throw erro("A mensagem do direct não pode ficar vazia.");
      const c = corpoDirect({ mensagem: msg, link: l, textoBotao: textoBotao !== undefined ? textoBotao : atual.botoes[0]?.texto || "", exigirSeguir: exigirSeguir !== undefined ? !!exigirSeguir : atual.exigirSeguir, mensagemSeguir: mensagemSeguir !== undefined ? mensagemSeguir : atual.mensagemSeguir, textoBotaoSeguir: textoBotaoSeguir !== undefined ? textoBotaoSeguir : atual.textoBotaoSeguir });
      const max = l ? 640 : 1000;
      if (c.dmMessage.length > max) throw erro(`A mensagem ficou com ${c.dmMessage.length} caracteres. O Instagram aceita até ${max}${l ? " quando tem botão de link" : ""}.`);
      Object.assign(corpo, c);
    }
    if (!Object.keys(corpo).length) throw erro("Nada pra mudar.");
    await cli.editarAutomacao(id, corpo);
    const item = (await this.itens.listar()).find((i) => i.automacao.automacaoId === id);
    if (item) {
      if (corpo.keywords) item.automacao.palavra = corpo.keywords[0];
      if (mensagem !== undefined) item.automacao.mensagem = String(mensagem);
      if (link !== undefined) item.automacao.link = String(link).trim();
      if (textoBotao !== undefined) item.automacao.textoBotao = String(textoBotao).trim();
      if (exigirSeguir !== undefined) item.automacao.exigirSeguir = !!exigirSeguir;
      if (mensagemSeguir !== undefined) item.automacao.mensagemSeguir = String(mensagemSeguir);
      if (textoBotaoSeguir !== undefined) item.automacao.textoBotaoSeguir = String(textoBotaoSeguir);
      await this.itens.salvar(item);
    }
    return (await this.automacoes()).find((a) => a.id === id) || null;
  }

  // Respostas que não dependem de um post do estúdio: Story, qualquer post da conta, menção no Story.
  async criarAutomacao({ tipo, qualquerComentario = false, palavra = "", mensagem = "", link = "", textoBotao = "", exigirSeguir = false, mensagemSeguir = "", textoBotaoSeguir = "", postId = null } = {}) {
    const cfg = await this.config();
    this.exigir(cfg, "direct");
    if (!["story", "conta", "mencao", "post"].includes(tipo)) throw erro("Escolha onde a resposta vale: Story, qualquer post ou menção no Story.");
    const cli = this.cliente(cfg);
    const contas = await this.contasAtuais(cfg, cli);
    const ig = contas.find((a) => a.platform === "instagram" && a.isActive !== false);
    if (!ig) throw erro("Conecte o Instagram antes (Ajustes → Contas).", 400, { faltaConta: "instagram" });
    if (typeof qualquerComentario !== "boolean") throw erro("Escolha um modo válido para os comentários.");
    const p = qualquerComentario && ["conta","post"].includes(tipo) ? "" : String(palavra || "").trim();
    if (["conta", "post"].includes(tipo) && !qualquerComentario && !p) throw erro("Pra valer em qualquer post, precisa de uma palavra (senão todo comentário recebe direct).");
    if (p && (p.length > 40 || /\s/.test(p))) throw erro("A palavra precisa ser uma palavra só, sem espaço (até 40 letras).");
    if (!String(mensagem).trim()) throw erro("Escreva a mensagem que vai no direct.");
    const l = String(link || "").trim();
    if (l && !/^https?:\/\/\S+$/.test(l)) throw erro("O link precisa começar com https://");
    const c = corpoDirect({ mensagem: String(mensagem), link: l, textoBotao, exigirSeguir, mensagemSeguir, textoBotaoSeguir });
    const max = l ? 640 : 1000;
    if (c.dmMessage.length > max) throw erro(`A mensagem ficou com ${c.dmMessage.length} caracteres. O Instagram aceita até ${max}${l ? " quando tem botão de link" : ""}.`);
    if(tipo === "post" && !postId) throw erro("Escolha o post ou Story correto para vincular esta automação.");
    const nome = { post: `Comenta ${p} · post`, story: `Story${p ? ` · ${p}` : " · qualquer resposta"}`, conta: `Qualquer post · ${p}`, mencao: "Menção no Story" }[tipo];
    const trigger = { post: "comment", story: "story_reply", conta: "comment", mencao: "story_mention" }[tipo];
    const r = await cli.criarAutomacao({
      profileId: cfg.profileId || "demo-perfil", accountId: ig._id, trigger, name: nome,
      keywords: tipo === "mencao" ? [] : p ? [p] : [], ...(tipo === "post" ? { postId } : {}), matchMode: "word", typoTolerance: true, ...c,
      ...(tipo === "conta" ? { commentReply: "Te mandei no direct!", publicReplyPolicy: "after_dm" } : {}),
    });
    const id = r?.automation?.id || r?.automation?._id || r?.id || r?._id;
    return (await this.automacoes()).find((a) => a.id === id) || { id };
  }

  // ---------- resultados (números do Instagram) ----------
  // Guarda por 10 minutos por período: trocar de aba ou de período não pede tudo de novo ao Zernio
  // (limite de 60 pedidos por minuto; os números de lá já vêm de um cache de ~1 hora).
  // Se algum bloco falhou, guarda só 1 minuto pra tentar de novo logo.
  async resultados(dias = 30, { novo = false } = {}) {
    const cfg = await this.config();
    const periodos = this.recursos(cfg).periodos;
    dias = periodos.includes(Number(dias)) ? Number(dias) : periodos.includes(30) ? 30 : periodos[0];
    const quem = cfg.linha === "ghl" ? `ghl:${ehReal(cfg) ? cfg.ghl.locationId : "demo"}` : cfg.chave ? cfg.chave.slice(-8) : "demo";
    const chave = `${dias}|${quem}|${cfg.fuso}|${cfg.profileId || ""}`;
    const guardado = this.cacheRes.get(chave);
    if (!novo && guardado && (guardado.buscando || Date.now() - guardado.em < guardado.validade)) return guardado.valor;
    const valor = cfg.linha === "ghl" ? this.buscarResultadosGHL(cfg) : this.buscarResultados(dias, cfg);
    this.cacheRes.set(chave, { em: Date.now(), validade: 0, valor, buscando: true });
    try {
      const r = await valor;
      this.cacheRes.set(chave, { em: Date.now(), validade: Object.values(r.falhas).some(Boolean) ? 60_000 : 10 * 60_000, valor: Promise.resolve(r), buscando: false });
      return r;
    } catch (e) { this.cacheRes.delete(chave); throw e; }
  }

  async buscarResultados(dias, cfg) {
    const cli = this.cliente(cfg);
    const contas = await this.contasAtuais(cfg, cli);
    const ig = contas.find(a=>a._id===this.scopeContext?.accountId && a.isActive!==false) || contas.find(a=>a.platform==="instagram"&&a.isActive!==false) || contas.find(a=>a.isActive!==false);
    const plataforma=ig?.platform||"instagram";
    // dias no calendário do perfil (o Zernio conta em UTC: à noite no Brasil "hoje" lá já seria amanhã)
    const hojeLocal = agoraNoFuso(cfg.fuso).slice(0, 10);
    const dia = (n) => somaDias(hojeLocal, -n);
    const hoje = dia(0), ini = dia(dias - 1), iniAntes = dia(2 * dias - 1), desde = ini;
    const temConta = !!ig || !cfg.chave; // na demonstração mostra o exemplo mesmo sem conta
    const daConta = (fn) => (temConta ? fn() : Promise.reject(Object.assign(new Error("sem conta"), { semConta: true })));
    const daContaInstagram=fn=>plataforma==="instagram"?daConta(fn):Promise.reject(Object.assign(new Error("Esta métrica detalhada está disponível somente para Instagram no provedor."),{semConta:true}));
    const [num, seg, best, pai, diaria, hist, onl, pub, freq, vida, live, stories] = await Promise.allSettled([
      cli.numeros({ plataforma, desde, limite: 100, accountId: ig?._id }),
      ig || !cfg.chave ? cli.seguidores(ig?._id, desde) : Promise.resolve(null),
      cli.melhorHorario(plataforma, ig?._id),
      this.scopeContext && !this.scopeContext.painelPorPerfilSeguro ? Promise.resolve(null) : cli.painel({ plataforma, desde: ini, ate: hoje, profileId: cfg.profileId }),
      cli.metricasDiarias({ plataforma, desde: iniAntes, accountId: ig?._id }),
      daContaInstagram(() => cli.historicoSeguidores(ig?._id, dias > 88 ? dia(88) : ini, hoje)),
      daContaInstagram(() => cli.seguidoresOnline(ig?._id)),
      daContaInstagram(() => cli.publico(ig?._id)),
      daConta(() => cli.frequencia(ig?._id,plataforma)),
      daConta(() => cli.vidaDosPosts(ig?._id,plataforma)),
      cfg.chave && ig && cli.postsPublicados ? cli.postsPublicados({plataforma,accountId:ig._id,nova:true}) : Promise.resolve(null),
      cfg.chave && ig && plataforma==="instagram" && cli.storiesPublicados ? cli.storiesPublicados(ig._id) : Promise.resolve(null),
    ]);
    const ok = (x) => (x.status === "fulfilled" ? x.value : null);
    const porque = (x) => (x.status === "rejected" ? (x.reason?.semConta ? plataforma==="instagram"?"Conecte o Instagram em Ajustes pra ver isso.":"Métrica detalhada não disponibilizada para esta rede pelo provedor." : R.motivo(x.reason)) : null);

    const itens = await this.itens.listar();
    const porPost = new Map(itens.filter((i) => i.zernio?.postId).map((i) => [i.zernio.postId, i]));
    const livePosts = ok(live)?.posts;
    let sourcePosts = (ok(num)?.posts || []).filter(p=>p.status===undefined||p.status==="published");
    if (Array.isArray(livePosts)) sourcePosts=reconcilePosts(sourcePosts,livePosts,ig?._id,{complete:!ok(live).temMais&&livePosts.length<25});
    for(const story of ok(stories)||[]) {
      const found=sourcePosts.find(p=>matchPost(p,story,ig?._id));
      if(found)Object.assign(found,story,{analytics:found.analytics||story.metrics||{}});
      else sourcePosts.push({...story,_id:story.id,mediaProductType:"STORY",analytics:story.metrics||{}});
    }
    const posts = sourcePosts.filter(p=>!p.timestamp||p.timestamp.slice(0,10)>=desde).map((p) => {
      const a = p.analytics || {};
      const it = porPost.get(p._id);
      return {
        id: p._id || p.id, titulo: it?.titulo || String(p.message || p.caption || p.content || "").split("\n")[0].slice(0, 90) || (isStory(p) ? "Story" : "(sem legenda)"),
        accountId: ig?._id, rede: plataforma, platformPostId:p.platformPostId||p.id||p.platformAnalytics?.find(a=>a.accountId===ig?._id)?.platformPostId||p._id,
        legenda:p.message||p.caption||p.content||"", publicadoEm: p.createdTime||p.timestamp||p.publishedAt||null, link:p.permalink||p.platformPostUrl||null,
        capa:p.thumbnailUrl||p.picture||(/video/i.test(p.mediaType||"")?null:p.mediaUrl)||null,
        tipo:mediaType(p),tipoMidia:/video|reel/i.test(p.mediaType||"")?"video":"imagem",
        midiaUrl:p.mediaUrl||p.videoUrl||null,
        midias:(p.mediaItems||[]).map(m=>({url:m.url||m.mediaUrl,tipo:/video/i.test(m.type||m.mediaType||"")?"video":"image",capa:m.thumbnailUrl||null})),
        doEstudio: !!it, itemId: it?.id || null,
        n: { views: a.views || a.impressions || 0, alcance: a.reach || 0, curtidas: a.likes || 0, comentarios: a.comments || 0, salvos: a.saves || 0, compart: a.shares || 0, engajamento: a.engagementRate || 0 },
      };
    });
    const soma = (k) => posts.reduce((s, p) => s + (p.n[k] || 0), 0);
    const offset = Math.round((Date.parse(`${agoraNoFuso(cfg.fuso)}:00Z`) - Date.now()) / 3600e3);
    const horarios = (ok(best) || []).filter((s) => s.post_count > 0).map((s) => {
      const h = ((((s.day_of_week + 1) % 7) * 24 + s.hour + offset) % 168 + 168) % 168; // Zernio: 0 = segunda, em UTC; aqui: 0 = domingo, no fuso do perfil
      return { dia: Math.floor(h / 24), hora: `${String(h % 24).padStart(2, "0")}:00`, engajamento: Math.round(s.avg_engagement), posts: s.post_count };
    }).sort((a, b) => b.engajamento - a.engajamento).slice(0, 7);
    const sg = ok(seg);
    const totais = { posts: posts.length, views: soma("views"), alcance: soma("alcance"), curtidas: soma("curtidas"), comentarios: soma("comentarios"), salvos: soma("salvos"), compart: soma("compart"),
      engajamento: posts.length ? +(posts.reduce((s, p) => s + p.n.engajamento, 0) / posts.length).toFixed(2) : 0 };

    // comparação com o período anterior (mesmo tamanho, logo antes)
    const pn = ok(pai);
    const t = pn?.totals, a = pn?.previousTotals;
    const vw = (x) => (x ? x.views || x.impressions || 0 : null);
    const se = (x) => (x ? (x.saves || 0) + (x.shares || 0) : null);
    const dd = ok(diaria);
    const contaPosts = (de, ate) => (dd || []).filter((x) => x.date >= de && (!ate || x.date < ate)).reduce((s, x) => s + (x.platforms?.[plataforma] ?? x.postCount ?? 0), 0);
    const total = sg?.currentFollowers ?? pn?.followers?.current ?? null;
    const ganho = sg?.growth ?? pn?.followers?.gained ?? null;
    const comparacao = {
      seguidores: R.comparar(ganho, pn?.previousFollowers?.gained ?? null),
      views: t ? R.comparar(vw(t), vw(a)) : R.comparar(totais.views, null),
      alcance: t ? R.comparar(t.reach || 0, a ? a.reach || 0 : null) : R.comparar(totais.alcance, null),
      engajamento: t ? R.comparar(+(t.engagementRate || 0).toFixed(2), a ? +(a.engagementRate || 0).toFixed(2) : null) : R.comparar(totais.engajamento, null),
      salvosEnvios: t ? R.comparar(se(t), se(a)) : R.comparar(totais.salvos + totais.compart, null),
      posts: R.comparar(posts.length, dd ? contaPosts(iniAntes, ini) : null), // agora = os mesmos da tabela
    };
    const serie = pn ? R.serieDiaria(pn) : null;
    const gp = R.ganhosPerdas(ok(hist), serie || []);
    const fmts = R.formatos(posts);
    const online = R.mapaOnline(ok(onl), cfg.fuso);
    const pubco = R.publico(ok(pub));
    const freqR = R.frequencia(ok(freq));
    const vidaR = R.vidaDosPosts(ok(vida));
    const poucos = total != null && total < 100 ? "Aparece quando o perfil tiver 100 seguidores." : null;
    const atraso = "O Instagram ainda não mandou esses dados (eles chegam com até 2 dias de atraso).";
    const r = {
      linha: cfg.linha, rede:plataforma, demo: !cfg.chave, dias, desde, fuso: cfg.fuso,
      // sem nenhuma foto diária do número ainda, "+0" enganaria: a tela diz "ainda sem histórico"
      seguidores: sg || pn ? { total, ganho, pct: sg?.growthPercentage ?? null, semHistorico: !gp && !ganho && !pn?.previousFollowers?.gained } : null,
      totais, comparacao,
      serie, ganhosPerdas: gp, formatos: fmts.lista, formatoDica: fmts.recomendacao,
      metricasRanking: {viewsDiarias:(pn?.daily||[]).filter(x=>Number.isFinite(x.views)&&x.views>=0).map(x=>({data:x.date,views:x.views})),posts:num.status==='fulfilled'?posts.length:null},
      melhores: [...posts].sort((x, y) => y.n.views - x.n.views || y.n.engajamento - x.n.engajamento).slice(0, 5),
      posts: posts.slice(0, 60),
      horarios, online, publico: pubco, frequencia: freqR, vida: vidaR,
      // por que um bloco não aparece, em linguagem simples (null = veio certo)
      avisos: {
        serie: porque(pai) || (serie && !serie.some((x) => x.views || x.alcance) ? "Ainda não tem visualização registrada nesse período." : null),
        seguidores: gp ? null : porque(hist) || "O Zernio anota seus seguidores uma vez por dia. Em alguns dias os ganhos e perdas aparecem aqui.",
        online: porque(onl) || (online ? null : poucos || atraso),
        publico: porque(pub) || (pubco ? null : poucos || atraso),
        publicacoes:porque(live), stories:porque(stories),
        frequencia: porque(freq) || (freqR?.ideal ? null : "Precisa de mais algumas semanas postando pra saber o ritmo que rende mais."),
      },
      // falhas de verdade (não é "sem dado"): com alguma, o cache dura só 1 minuto
      falhas: Object.fromEntries([["numeros", num], ["painel", pai], ["historico", hist], ["online", onl], ["publico", pub], ["frequencia", freq]]
        .map(([k, x]) => [k, x.status === "rejected" && !x.reason?.semConta ? R.motivo(x.reason) : null])),
      erro: num.status === "rejected" ? num.reason.message : null,
      atualizadoEm: ok(num)?.overview?.lastSync || pn?.dataAsOf || null,
    };
    if (cfg.linha === 'instagram') {
      const fields = { views: 'views', alcance: 'reach', curtidas: 'likes', comentarios: 'comments', salvos: 'saves', compart: 'shares' };
      for (const post of posts) {
        const source = sourcePosts.find(p => String(p.platformPostId || p.id || p._id) === String(post.platformPostId));
        for (const [field, key] of Object.entries(fields)) post.n[field] = Number.isFinite(source?.analytics?.[key]) ? source.analytics[key] : null;
      }
      for (const field of Object.keys(fields)) r.totais[field] = posts.length && posts.every(p => Number.isFinite(p.n[field])) ? posts.reduce((sum, p) => sum + p.n[field], 0) : null;
      r.comparacao.views = R.comparar(Number.isFinite(t?.views) ? t.views : r.totais.views, null);
      r.comparacao.alcance = R.comparar(Number.isFinite(t?.reach) ? t.reach : r.totais.alcance, null);
      r.comparacao.posts = R.comparar(posts.length, null);
      r.avisos.seguidores = gp ? null : 'O histórico começa nas coletas realizadas após a conexão oficial.';
      if (ok(num)?.pagination?.hasMore) { r.metricasRanking.posts = null; r.avisos.publicacoes = 'Esta consulta contém parte das publicações do período.'; }
    }
    r.recomendacoes = R.recomendacoes(r);
    return r;
  }

  // Linha GoHighLevel: só o que as estatísticas do Social Planner dão. Sempre os últimos 7 dias
  // (até hoje), comparados com os 7 dias antes. Sem mapa de calor, público, formatos e melhores horários.
  async buscarResultadosGHL(cfg) {
    const cli = this.cliente(cfg);
    let contas = await this.contasAtuais(cfg, cli);
    let ig = contas.find((a) => a.platform === "instagram" && a.isActive !== false);
    if (ig && !ig.profileId && ehReal(cfg)) { contas = await cli.contas(); ig = contas.find((a) => a.platform === "instagram" && a.isActive !== false); }
    const hoje = agoraNoFuso(cfg.fuso).slice(0, 10), desde = somaDias(hoje, -6);
    const base = { linha: "ghl", demo: !ehReal(cfg), dias: 7, desde, fuso: cfg.fuso, recomendacoes: [], melhores: [], posts: [] };
    const zero = { posts: 0, views: 0, alcance: 0, curtidas: 0, comentarios: 0, compart: 0, interacoes: 0, engajamento: 0 };
    if (!ig) return { ...base, semConta: true, seguidores: null, totais: zero, comparacao: {}, serie: null, ganhosPerdas: null, avisos: { conta: "Conecte o Instagram no Social Planner do GoHighLevel e toque em “Atualizar contas” em Ajustes." }, falhas: {}, erro: null, atualizadoEm: null };
    const [est, pubs] = await Promise.allSettled([
      cli.estatisticas(ig.profileId ? [ig.profileId] : [ig._id], ["instagram"]),
      cli.postsPublicados({ desde: Date.now() - 8 * 864e5, ate: Date.now() + 864e5 }),
    ]);
    const ok = (x) => (x.status === "fulfilled" ? x.value : null);
    const porque = (x) => (x.status === "rejected" ? x.reason?.message || "Não deu pra carregar agora." : null);
    const num = (v) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));
    // o GHL dá o valor e a mudança em % contra os 7 dias antes; o "antes" sai da conta.
    // Mudança 0 com valor maior que 0 é ambígua (o GHL também manda 0 quando antes não tinha nada): sem comparação.
    const comMudanca = (valor, mudanca) => {
      const v = num(valor), m = num(mudanca);
      if (v == null) return null;
      if (m == null || m <= -100 || (m === 0 && v > 0)) return R.comparar(v, m === 0 && v === 0 ? 0 : null);
      return R.comparar(v, Math.round(v / (1 + m / 100)));
    };
    const s = ok(est);
    const b = s?.breakdowns || {};
    const e = b.engagement?.instagram || {};
    const views = num(b.impressions?.platforms?.instagram?.value ?? s?.totals?.impressions);
    const alcance = num(b.reach?.platforms?.instagram?.value);
    const curtidas = num(e.likes ?? s?.totals?.likes) || 0, comentarios = num(e.comments ?? s?.totals?.comments) || 0, compart = num(e.shares) || 0;
    const interacoes = curtidas + comentarios + compart;
    const nPosts = num(b.posts?.platforms?.instagram?.value ?? s?.totals?.posts);
    const seg = s?.platformTotals?.followers?.instagram;
    const ganho = num(seg?.total ?? s?.totals?.followers);
    const imp = s?.postPerformance?.impressions || [];
    const n = Math.max(imp.length, seg?.series?.length || 0);
    // a série do GHL termina hoje (último dia do "dayRange")
    const serie = s && n ? Array.from({ length: n }, (_, i) => ({ data: somaDias(hoje, i - (n - 1)), views: imp[i] || 0, alcance: 0,
      engajamento: (s.postPerformance?.likes?.[i] || 0) + (s.postPerformance?.comments?.[i] || 0), seguidores: seg?.series?.[i] || 0 })) : null;

    const itens = await this.itens.listar();
    const porLink = new Map(itens.filter((i) => i.zernio?.plataformas?.instagram?.url).map((i) => [i.zernio.plataformas.instagram.url, i]));
    const limite = Date.parse(`${desde}T00:00:00Z`) - 864e5;
    const posts = (ok(pubs) || []).filter((p) => p.status === "published" && (p.accountIds || [p.accountId]).includes(ig._id) && Date.parse(p.publishedAt || p.updatedAt || 0) >= limite).map((p) => {
      const i = p.insights || {}, it = p.previewLink ? porLink.get(p.previewLink) : null;
      return {
        id: p._id, titulo: it?.titulo || primeiraLinha(p.summary).slice(0, 90) || "(sem legenda)", publicadoEm: p.publishedAt || null, link: p.previewLink || null, capa: null,
        tipo: p.type === "reel" || p.instagramPostDetails?.type === "reel" ? "reels" : (p.media || []).length > 1 ? "carrossel" : "foto",
        doEstudio: !!it, itemId: it?.id || null, n: { curtidas: i.like || 0, comentarios: i.comment || 0, compart: i.share || 0 },
      };
    }).sort((x, y) => String(y.publicadoEm || "").localeCompare(String(x.publicadoEm || "")));
    const soma = (p) => p.n.curtidas + p.n.comentarios + p.n.compart;
    const engaj = views ? +((interacoes / views) * 100).toFixed(2) : 0;
    const gp = serie ? R.ganhosPerdas(null, serie) : null;
    const r = {
      ...base,
      seguidores: s ? { total: null, ganho, pct: null, semHistorico: false } : null,
      totais: { ...zero, posts: nPosts ?? posts.length, views: views || 0, alcance: alcance || 0, curtidas, comentarios, compart, interacoes, engajamento: engaj },
      comparacao: s ? {
        seguidores: R.comparar(ganho, null),
        views: comMudanca(views, b.impressions?.platforms?.instagram?.change),
        alcance: alcance == null ? null : comMudanca(alcance, b.reach?.platforms?.instagram?.change),
        interacoes: comMudanca(interacoes, e.change),
        engajamento: R.comparar(engaj, null),
        posts: nPosts == null ? null : comMudanca(nPosts, b.posts?.platforms?.instagram?.change),
      } : {},
      serie, ganhosPerdas: gp,
      posts: posts.slice(0, 60),
      melhores: [...posts].sort((x, y) => soma(y) - soma(x)).slice(0, 5),
      avisos: {
        linha: "Na linha GoHighLevel os números vêm das estatísticas do Social Planner: só os últimos 7 dias, comparados com os 7 dias antes. Mapa de calor, público, formatos e melhores horários ficam só na linha Zernio.",
        serie: porque(est) || (serie && !serie.some((x) => x.views) ? "Ainda não tem visualização registrada nesses 7 dias." : null),
        seguidores: porque(est) || (gp ? null : "O GoHighLevel ainda não registrou seguidores novos nesses 7 dias."),
        posts: porque(pubs),
      },
      falhas: { estatisticas: porque(est), posts: porque(pubs) },
      erro: est.status === "rejected" ? est.reason?.message || "Não deu pra buscar os números." : null,
      atualizadoEm: s ? new Date().toISOString() : null,
    };
    // recomendações por regra simples, só com o que o GHL dá
    const m = r.melhores[0], media = posts.length ? posts.reduce((t, p) => t + soma(p), 0) / posts.length : 0;
    if (m && posts.length >= 3 && media && soma(m) >= 1.5 * media) r.recomendacoes.push({ tipo: "campeao", titulo: "Reaproveite seu post campeão", texto: `“${m.titulo}” teve ${soma(m).toLocaleString("pt-BR")} interações, ${(soma(m) / media).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}× a sua média da semana. Faça uma parte 2 ou repita o formato com outro tema.`, link: m.link });
    if (r.totais.posts === 0 && s) r.recomendacoes.push({ tipo: "comeco", titulo: "Publique nessa semana", texto: "Sem post publicado nos últimos 7 dias não tem número pra comparar. Agende 2 ou 3 posts e volte aqui." });
    return r;
  }

  async usarMelhoresHorarios() {
    this.exigir(await this.config(), "melhoresHorarios");
    const r = await this.resultados(90);
    if (r.horarios.length < 3) throw erro("Ainda não tem posts suficientes pra saber seus melhores horários. Poste por umas 2 semanas e tente de novo.");
    return this.ajustes({ grade: r.horarios.map((h) => ({ dia: h.dia, hora: h.hora })) });
  }

  // Muda campos de um post que já existe (legenda, título, redes, resposta no direct…). Tela e CLI usam esta mesma regra.
  async editarItem(id, b = {}) {
    const it = await this.itens.ler(id);
    if (!it) throw erro("Post não encontrado.", 404);
    if (it.status === "publicado") throw erro("Esse post já foi publicado. Pra mudar, edite direto no Instagram ou no TikTok.", 409);
    for (const k of ["titulo", "legenda", "redes", "primeiroComentario", "story", "youtube", "tiktok", "instagram"]) if (b[k] !== undefined) it[k] = b[k];
    if (b.legenda && typeof b.legenda === "string") it.legenda = { instagram: b.legenda, tiktok: b.legenda, youtube:b.legenda };
    if (b.automacao) it.automacao = { ...it.automacao, ...b.automacao, automacaoId: it.automacao?.automacaoId || null };
    if (b.quando !== undefined) it.quando = b.quando || null;
    it.atualizadoEm = new Date().toISOString();
    return this.itens.salvar(it);
  }

  async excluirAutomacao(id) {
    const cfg = await this.config();
    this.exigir(cfg, "direct");
    await this.exigirAutomacaoDaConta(id);
    try { await this.cliente(cfg).apagarAutomacao(id); }
    catch (e) { if (e.status !== 404) throw e; }
    const item = (await this.itens.listar()).find((i) => i.automacao.automacaoId === id);
    if (item) { item.automacao = { ...item.automacao, ativa: false, automacaoId: null }; await this.itens.salvar(item); }
    return { ok: true };
  }

  // Directs enviados no mês (o Zernio dá 10 mil grátis por mês; acima disso só cobra se tiver cartão cadastrado).
  async usoDoMes() {
    const cfg = await this.config();
    this.exigir(cfg, "direct");
    const cli = this.cliente(cfg);
    const inicio = new Date(); inicio.setDate(1); inicio.setHours(0, 0, 0, 0);
    let enviados = 0, conferido = true;
    for (const a of await this.automacoesDaConta(cli, cfg)) {
      for (let pular = 0, pag = 0; pag < 20; pag++, pular += 100) {
        const r = await cli.registroAutomacao(a.id || a._id, { limite: 100, pular });
        let antigo = false;
        for (const l of r.logs) {
          const t = Date.parse(l.createdAt || l.timestamp || l.sentAt || "");
          if (t && t < inicio.getTime()) { antigo = true; continue; }
          if (["sent", "delivered", "read"].includes(l.status)) enviados++;
        }
        if (!r.temMais || antigo) break;
        if (pag === 19) conferido = false;
      }
    }
    return { enviados, limiteGratis: cfg.linha === 'instagram' ? null : 10000, provider: cfg.linha, conferido, desde: inicio.toISOString().slice(0, 10) };
  }

  // ---------- comentários (Instagram e TikTok) ----------
  // Contas que têm caixa de comentários. Na demonstração mostra as duas de exemplo mesmo sem conectar.
  async contasComentario(cfg, cli) {
    if (!ehReal(cfg)) {
      const con = Object.fromEntries((await cli.contas()).map((a) => [a.platform, a.username]));
      return REDES_COMENTARIO.map((r) => ({ _id: `demo-${r}`, platform: r, username: con[r] || "sua.marca" }));
    }
    return (cfg.contas || []).filter((a) => REDES_COMENTARIO.includes(a.platform) && a.isActive !== false);
  }
  async contaComentario(accountId) {
    const cfg = await this.config();
    this.exigir(cfg, "comentarios");
    if (!ID_SEGURO.test(String(accountId || ""))) throw erro("Conta inválida.");
    const cli = this.cliente(cfg);
    const conta = (await this.contasComentario(cfg, cli)).find((a) => a._id === accountId);
    if (!conta) throw erro("Essa conta não está conectada no estúdio. Atualize as contas em Ajustes.", 404);
    return { cfg, cli, conta };
  }

  // Posts com comentário de todas as contas, do mais novo pro mais velho.
  async comentariosPosts(cursor = null) {
    const cfg = await this.config();
    this.exigir(cfg, "comentarios");
    const cli = this.cliente(cfg);
    const contas = await this.contasComentario(cfg, cli);
    if (!contas.length) return { posts: [], cursor: null, semConta: true, avisos: [] };
    const mapa = separarCursor(cursor);
    const alvo = mapa ? contas.filter((a) => mapa[a._id]) : contas;
    const itens = await this.itens.listar();
    const porLink = new Map(itens.flatMap((i) => Object.values(i.zernio?.plataformas || {}).filter((p) => p.url).map((p) => [p.url, i])));
    const posts = [], proximo = {}, avisos = [];
    await Promise.all(alvo.map(async (a) => {
      try {
        const r = await cli.postsComComentarios({ accountId: a._id, plataforma: a.platform, limite: 30, cursor: mapa?.[a._id] });
        for (const p of r.posts) {
          if (!p?.id || !ID_SEGURO.test(String(p.id)) || p.isAd) continue;
          const n = p.commentCount || 0;
          if (!n) continue;
          const it = p.permalink ? porLink.get(p.permalink) : null;
          posts.push({
            postId: String(p.id), accountId: p.accountId || a._id, rede: p.platform || a.platform, conta: p.accountUsername || a.username || "",
            texto: primeiraLinha(p.content) || it?.titulo || "", capa: p.picture || null, link: p.permalink || null,
            quando: p.createdTime || null, nComentarios: n, curtidas: p.likeCount || 0, itemId: it?.id || null,
          });
        }
        if (r.temMais && r.cursor) proximo[a._id] = r.cursor;
        for (const f of r.falhas || []) avisos.push(`${f.platform === "tiktok" ? "TikTok" : "Instagram"}${f.accountUsername ? ` @${f.accountUsername}` : ""}: ${f.error || "não respondeu"}`);
      } catch (e) {
        avisos.push(`${a.platform === "tiktok" ? "TikTok" : "Instagram"} @${a.username || ""}: ${e.message}`);
      }
    }));
    posts.sort((x, y) => String(y.quando || "").localeCompare(String(x.quando || "")));
    return { posts, cursor: juntarCursor(proximo), semConta: false, avisos };
  }

  async comentariosDoPost(postId, accountId, { cursor } = {}) {
    this.exigir(await this.config(), "comentarios");
    if (!ID_SEGURO.test(String(postId || ""))) throw erro("Post inválido.");
    const { cli, conta } = await this.contaComentario(accountId);
    const r = await cli.comentarios(postId, accountId, { cursor: cursor || undefined });
    return {
      postId, accountId, rede: conta.platform, conta: conta.username || "",
      comentarios: r.comentarios.filter((c) => c && c.id).map((c) => normalizarComentario(c)),
      cursor: r.temMais ? r.cursor : null,
    };
  }

  async responderComentario(postId, { accountId, texto, comentarioId } = {}) {
    this.exigir(await this.config(), "comentarios");
    if (!ID_SEGURO.test(String(postId || ""))) throw erro("Post inválido.");
    if (comentarioId && !ID_SEGURO.test(String(comentarioId))) throw erro("Comentário inválido.");
    const t = String(texto ?? "").trim();
    if (!t) throw erro("Escreva a resposta antes de enviar.");
    if (t.length > LIMITE_RESPOSTA) throw erro(`A resposta tem ${t.length} caracteres. O máximo é ${LIMITE_RESPOSTA}.`);
    const { cli, conta } = await this.contaComentario(accountId);
    const r = await cli.responderComentario(postId, { accountId, mensagem: t, ...(comentarioId ? { commentId: comentarioId } : {}) });
    return { ok: true, comentarioId: r?.data?.commentId || null, ehResposta: !!(r?.data?.isReply ?? comentarioId), texto: t, conta: conta.username || "", rede: conta.platform };
  }

  async apagarComentario(postId, accountId, comentarioId) {
    this.exigir(await this.config(), "comentarios");
    if (!ID_SEGURO.test(String(postId || ""))) throw erro("Post inválido.");
    if (!ID_SEGURO.test(String(comentarioId || ""))) throw erro("Comentário inválido.");
    const { cli } = await this.contaComentario(accountId);
    await cli.apagarComentario(postId, accountId, comentarioId);
    return { ok: true };
  }

  async ocultarComentario(postId, comentarioId, accountId, ocultar = true) {
    this.exigir(await this.config(), "comentarios");
    if (!ID_SEGURO.test(String(postId || ""))) throw erro("Post inválido.");
    if (!ID_SEGURO.test(String(comentarioId || ""))) throw erro("Comentário inválido.");
    const { cli, conta } = await this.contaComentario(accountId);
    if (conta.platform !== "instagram") throw erro("Só dá pra ocultar comentário no Instagram.");
    const r = await cli.ocultarComentario(postId, comentarioId, accountId, !!ocultar);
    return { ok: true, oculto: typeof r?.hidden === "boolean" ? r.hidden : !!ocultar };
  }

  // ---------- direct (DMs reais da conta) ----------
  // A Meta só expõe conversas de quem já mandou mensagem pra conta; é igual ao app.
  async directConversas({ nova = false, cursor = null } = {}) {
    const cfg = await this.config();
    this.exigir(cfg, "direct");
    const cli = this.cliente(cfg);
    const contas = (await this.contasAtuais(cfg, cli)).filter((a) => a.isActive !== false && ["instagram", "tiktok"].includes(a.platform));
    const temPermissao = (a) => !(a.permissions || []).length || (a.permissions || []).some((p) => /manage_messages|message\.list/i.test(p));
    const mapa = separarCursor(cursor);
    const alvo = contas.filter((a) => temPermissao(a) && (!mapa || mapa[a._id]));
    if (!alvo.length) return { conversas: [], avisos: contas.length ? ["A conta conectada não tem permissão de mensagens: reconecte em Ajustes."] : ["Conecte o Instagram em Ajustes pra ver as conversas."] };
    const avisos = [];
    const conversas = [], proximo = {};
    await Promise.all(alvo.map(async (a) => {
      try {
        const r = await cli.conversas({ plataforma: a.platform, accountId: a._id, limite: 50, cursor: mapa?.[a._id] });
        if (r.temMais && r.cursor) proximo[a._id] = r.cursor;
        for (const c of r.conversas || []) {
          if (!c?.id || (c.accountId && c.accountId !== a._id)) continue;
          conversas.push({
            id: String(c.id), accountId: a._id, rede: c.platform || a.platform, conta: a.username || "",
            participante: participanteDe(c),
            ...previaConversa(c),
            quando: c.lastMessageAt || c.updatedTime || c.updatedAt || c.createdAt || null,
            seguindoVoce: c.instagramProfile?.isFollower ?? c.isFollower ?? null,
            voceSegue: c.instagramProfile?.isFollowing ?? c.isFollowing ?? null,
            url: c.url || null,
          });
        }
      } catch (e) {
        avisos.push(`${a.platform === "tiktok" ? "TikTok" : "Instagram"} @${a.username || ""}: ${e.message}`);
      }
    }));
    // Render the provider list immediately; fetch messages only when a conversation opens.
    conversas.sort((x, y) => String(y.quando || "").localeCompare(String(x.quando || "")));
    return { conversas, cursor: juntarCursor(proximo), avisos, demo: !ehReal(cfg) };
  }

  async contaDirect(accountId, rede = "instagram") {
    const cfg = await this.config();
    this.exigir(cfg, "direct");
    const cli = this.cliente(cfg);
    const contas = (await this.contasAtuais(cfg, cli)).filter((a) => a.isActive !== false);
    const conta = accountId ? contas.find((a) => a._id === accountId) : contas.filter((a) => a.platform === rede).length === 1 ? contas.find((a) => a.platform === rede) : null;
    if (!conta) throw erro("Conta não encontrada para esta conversa. Atualize a lista de conversas.");
    return { cfg, cli, conta };
  }

  async directMarcarLida(conversaId, accountId, rede = "instagram") {
    if (!ID_SEGURO.test(String(conversaId || ""))) throw erro("Conversa inválida.");
    const { cli, conta } = await this.contaDirect(accountId, rede);
    await cli.marcarConversaLida(conversaId, conta._id);
    return { ok: true };
  }

  async directMensagens(conversaId, accountId, rede, cursor = null) {
    const cfg = await this.config();
    this.exigir(cfg, "direct");
    if (!ID_SEGURO.test(String(conversaId || ""))) throw erro("Conversa inválida.");
    const { cli, conta } = await this.contaDirect(accountId, rede);
    const contaId = conta._id;
    const [r, detalhe] = await Promise.all([
      cli.mensagensDaConversa(conversaId, { accountId: contaId, limite: 60, cursor }),
      !cursor && cli.detalheConversa ? cli.detalheConversa(conversaId, contaId).catch(() => null) : null,
    ]);
    const mensagens = (r.mensagens || []).map(mensagemDe).filter((m) => m.texto || m.anexos.length || m.indisponivel || m.storyId || m.storyMidia);
    const semStory = mensagens.filter(m => m.storyId && !m.storyMidia);
    if (semStory.length && cli.storiesPublicados) {
      try {
        const stories = await cli.storiesPublicados(contaId);
        for (const m of semStory) {
          const story = stories.find(s => String(s.id) === String(m.storyId));
          if (!story) continue;
          m.storyMidia = urlMidiaDireta(story.mediaUrl || story.media_url);
          m.storyCapa = urlMidiaDireta(story.thumbnailUrl || story.thumbnail_url);
          m.storyTipo = /video/i.test(story.mediaType || story.media_type || '') ? 'video' : 'image';
        }
      } catch { /* O histórico continua disponível se o Story já expirou. */ }
    }
    for (const m of mensagens) for (const [i, a] of m.anexos.entries()) {
      const proxy = `/api/direct-anexo?${new URLSearchParams({ conversa: conversaId, conta: contaId, mensagem: m.platformId, indice: String(i), ...(this.scopeContext ? { integracao: this.scopeContext.integracao } : {}) })}`;
      if (a.renovavel) a.url = proxy;
      if (a.tipo === 'share' && (a.renovavel || (!a.midiaUrl && a.tipoMidia === 'video'))) a.midiaUrl = proxy;
    }
    mensagens.sort((x, y) => String(x.quando || "").localeCompare(String(y.quando || "")));
    const perfil = detalhe?.instagramProfile || detalhe?.participant?.instagramProfile || r.participante?.instagramProfile || null;
    return {
      conversaId, accountId: contaId, rede: conta.platform,
      participante: detalhe ? participanteDe(detalhe) : r.participante ? participanteDe({ participant: r.participante }) : null,
      seguindoVoce: perfil?.isFollower ?? detalhe?.isFollower ?? null,
      voceSegue: perfil?.isFollowing ?? detalhe?.isFollowing ?? null,
      mensagens, cursor: r.cursor || null, demo: !ehReal(cfg),
    };
  }

  async responderDirect(conversaId, accountId, texto, anexoUrl = null, respostaA = null, chaveUnica = null, anexoTipo = "image") {
    const cfg = await this.config();
    this.exigir(cfg, "direct");
    if (!ID_SEGURO.test(String(conversaId || ""))) throw erro("Conversa inválida.");
    const t = textoResposta(texto, respostaA);
    if (!t && !anexoUrl) throw erro("Escreva a mensagem antes de enviar.");
    if (t.length > 1000) throw erro(`A mensagem tem ${t.length} caracteres. O máximo é 1000.`);
    if (anexoUrl && !/^https:\/\//.test(String(anexoUrl))) throw erro("O anexo precisa ser um endereço https:// de imagem ou vídeo.");
    if (!["image", "video", "audio"].includes(anexoTipo)) throw erro("Tipo de anexo inválido.");
    const { cli, conta } = await this.contaDirect(accountId);
    const r = await cli.responderDirect(conversaId, conta._id, t || null, anexoUrl || null, { tipo: anexoTipo, chaveUnica });
    return { ok: true, texto: t, mensagemId: r?.data?.messageId || r?.messageId || null };
  }

  async reagirDirect(conversa, accountId, mensagem, emoji, remover = false) {
    if (!ID_SEGURO.test(String(conversa || "")) || !idMensagemValido(mensagem)) throw erro("Mensagem inválida.");
    if (!["❤️", "👍", "😂", "😮", "😢", "🔥"].includes(emoji)) throw erro("Escolha uma reação da lista.");
    const { cli, conta } = await this.contaDirect(accountId);
    await cli.reagirMensagem(conversa, mensagem, conta._id, emoji, remover);
    return { ok: true, emoji, removida: remover };
  }

  async audioDirect(conversa, accountId, bytes, texto = "", respostaA = null, chaveUnica = null) {
    if (!ID_SEGURO.test(String(conversa || ""))) throw erro("Conversa inválida.");
    validarWav(bytes);
    const t = textoResposta(texto, respostaA);
    if (t.length > 1000) throw erro("A mensagem com citação deve ter até 1000 caracteres.");
    const { cli, conta } = await this.contaDirect(accountId);
    const url = await cli.subirAudio(bytes);
    const r = await cli.responderDirect(conversa, conta._id, t || null, url, { tipo: "audio", chaveUnica });
    return { ok: true, url, texto: t, mensagemId: r?.data?.messageId || r?.messageId || null };
  }

  async anexoDirect(conversa, accountId, mensagem, indice) {
    if (!ID_SEGURO.test(String(conversa || "")) || !idMensagemValido(mensagem) || !/^\d{1,2}$/.test(String(indice))) throw erro("Anexo inválido.");
    const { cli, conta } = await this.contaDirect(accountId);
    const url = await cli.anexoMensagem(conversa, mensagem, Number(indice), conta._id);
    if (!urlMidiaDireta(url)) throw erro("Este anexo não está mais disponível.", 404);
    return url;
  }

  // URL bruta da mídia de um post publicado (pro player da tela).
  async midiaPublicada(postId, accountId = null, indice = 0) {
    const cfg = await this.config();
    if (!ID_SEGURO.test(String(postId || ""))) throw erro("Post inválido.");
    if (!Number.isInteger(indice) || indice < 0 || indice > 9) throw erro("Mídia inválida.");
    const cli = this.cliente(cfg);
    const contas = (await this.contasAtuais(cfg, cli)).filter((a) => a.isActive !== false && (!accountId || a._id === accountId));
    for (const a of contas) {
      try { const u = await cli.midiaPublicada(postId, a._id, indice); if (u) return u; }
      catch {}
    }
    return null;
  }

  // ---------- feed (o que já está publicado na conta) ----------
  async feedPublicado({ rede = null, nova = false } = {}) {
    const cfg = await this.config();
    const cli = this.cliente(cfg);
    rede ||= cfg.contas?.find(a=>a._id===this.scopeContext?.accountId)?.platform || cfg.contas?.find(a=>a.isActive!==false)?.platform || "instagram";
    const contas = (await this.contasAtuais(cfg, cli)).filter((a) => a.platform === rede && a.isActive !== false);
    const conta = contas[0];
    if (!conta && ehReal(cfg)) return { posts: [], conta: null, demo: false };
    const itens = await this.itens.listar();
    const porLink = new Map(itens.flatMap((i) => Object.values(i.zernio?.plataformas || {}).filter((p) => p.url).map((p) => [p.url, i])));
    let posts = [];
    const avisosFeed = [];
    try {
      const r = await cli.postsPublicados({ plataforma: rede, accountId: conta._id, limite: 50, nova });
      let completo=!r.temMais;
      r.posts ||= [];
      // Percorre páginas recentes para não deixar fotos e carrosséis de fora
      // quando a conta tem mais de uma página de publicações.
      if (r.temMais) for (let pagina = 2; pagina <= 5; pagina++) {
        const seguinte = await cli.postsPublicados({ plataforma: rede, accountId: conta._id, limite: 50, pagina, nova });
        r.posts.push(...(seguinte.posts || []));
        completo=!seguinte.temMais;
        if (!seguinte.temMais) break;
      }
      r.completo=completo;
      // Only the live account listing defines which posts still exist.
      // Sync history and analytics may retain posts deleted on the platform.
      let metricas = [];
      try { metricas = (await cli.numeros({ plataforma: rede, accountId: conta._id, limite: 100, rapido: true, desde: new Date(Date.now() - 365 * 86400e3).toISOString().slice(0, 10) })).posts || []; } catch { /* O feed continua disponível sem o adicional de métricas. */ }
      posts = (r.posts || []).filter(Boolean).map(p => ({ ...p, id: p.id || p.platformPostId || p._id })).filter(p => p.id).map((p) => {
        const it = p.permalink ? porLink.get(p.permalink) : null;
        const a = metricas.find((x) => String(x.platformPostId || x.id || x._id) === String(p.id) || (x.platformPostUrl && x.platformPostUrl === p.permalink) || x.platformAnalytics?.some((y) => String(y.platformPostId) === String(p.id) && y.accountId === conta._id));
        const n = a?.platformAnalytics?.find((x) => x.accountId === conta._id)?.analytics || a?.analytics || p.analytics || {};
        const midiasOriginais = p.mediaItems || p.media || p.children || a?.mediaItems || (p.mediaUrl||p.media_url||p.videoUrl ? [{url:p.mediaUrl||p.media_url||p.videoUrl,type:p.mediaType||p.media_type}] : []);
        const midias = (Array.isArray(midiasOriginais) ? midiasOriginais : midiasOriginais?.data || []).map((m) => ({
          ...m, url: m.url || m.mediaUrl || m.media_url || m.permalink || null,
          type: m.type || m.mediaType || m.media_type || (m.videoUrl || m.video_url ? "video" : "image"),
          thumbnail: m.thumbnail || m.thumbnailUrl || m.thumbnail_url || m.previewUrl || null,
        }));
        const tipo = String(p.mediaType || p.media_type || p.mediaProductType || (midias.length > 1 ? "carousel" : midias[0]?.type) || "").toLowerCase();
        const carrossel = tipo.includes("carousel") || tipo.includes("album") || midias.length > 1;
        const video = tipo.includes("video") || tipo.includes("reel") || midias.some((m) => String(m.type).toLowerCase().includes("video"));
        return {
          id: String(p.id || p._id || p.platformPostId), accountId: conta._id, rede, titulo: String(p.message || p.caption || p.content || "").split("\n")[0].slice(0, 90) || "(sem legenda)",
          legenda: String(p.message || p.caption || p.content || ""), publicadoEm: p.createdTime || p.timestamp || p.publishedAt || null,
          link: p.permalink || p.platformPostUrl || null, capa: p.picture || p.thumbnailUrl || p.thumbnail_url || midias[0]?.thumbnail || midias[0]?.url || null, tipoMidia: video ? "video" : "imagem",
          tipo: isStory(p) ? "story" : carrossel ? "carrossel" : video ? "reels" : "foto", doEstudio: !!it, itemId: it?.id || null,
          midias: midias.map((m) => ({ tipo: String(m.type || "image").toLowerCase(), url: m.url, capa: m.thumbnail || null })),
          n: { curtidas: numeroDisponivel(p.likeCount, n.likes), comentarios: numeroDisponivel(p.commentCount, n.comments), views: numeroDisponivel(n.views, p.viewCount), alcance: numeroDisponivel(n.reach), salvos: numeroDisponivel(n.saves), compart: numeroDisponivel(n.shares) },
        };
      });
    } catch (e) {
      if (ehReal(cfg)) throw e;
    }
    posts.sort((x, y) => String(y.publicadoEm || "").localeCompare(String(x.publicadoEm || "")));
    return { posts, conferidoEm: new Date().toISOString(), avisos: avisosFeed, conta: conta ? { id: conta._id, usuario: conta.username, foto: conta.profilePicture || null, seguidores: conta.followersCount ?? null } : null, demo: !ehReal(cfg) };
  }

  // ---------- saúde das contas (desconectou? token venceu?) ----------
  async saude() {
    const cfg = await this.config();
    const cli = this.cliente(cfg);
    const r = await cli.saudeContas(cfg.profileId || undefined);
    const contas = (r.contas || []).filter((a) => ["instagram", "tiktok", "youtube"].includes(a.platform) && (!this.scopeContext || a.accountId === this.scopeContext.accountId)).map((a) => {
      const reconectar = !!a.needsReconnect || a.tokenValid === false;
      const podePostar = a.canPost !== false;
      return {
        id: a.accountId || null, rede: a.platform, usuario: a.username || "", status: a.status || null,
        ok: !reconectar && podePostar, reconectar, podePostar,
        problemas: (a.issues || []).map(String).slice(0, 5), venceEm: a.tokenExpiresAt || null,
      };
    });
    return { demo: !ehReal(cfg), linha: cfg.linha, contas, conferidoEm: new Date().toISOString() };
  }

  // Encaixa todos os posts prontos e sem erro nos próximos horários livres da grade.
  // Story fica de fora: ele não ocupa a grade, a pessoa escolhe o horário de cada um.
  async encaixar() {
    const rec = this.recursos(await this.config());
    const lista = (await this.itens.listar()).filter((i) => i.status === "pronto" && !i.story && i.origem !== "exemplo" && !temErro(conferir(i, { recursos: rec })));
    lista.sort((a, b) => (a.criadoEm || "").localeCompare(b.criadoEm || ""));
    const ok = [], falhas = [];
    for (const item of lista) {
      try {
        const quando = await this.proximoLivre(item.id);
        if (!quando) { falhas.push({ id: item.id, titulo: item.titulo, erro: "A grade não tem horário livre. Adicione horários em Ajustes." }); break; }
        const r = await this.agendar(item.id, { quando });
        ok.push({ id: r.id, titulo: r.titulo, quando: r.quando });
      } catch (e) {
        falhas.push({ id: item.id, titulo: item.titulo, erro: e.message });
        if (e.faltaConta) break;
      }
    }
    return { ok, falhas };
  }
}

export { ErroZernio, ErroGHL };

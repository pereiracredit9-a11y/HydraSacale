// Clonador de Telegram — motor que roda na máquina da pessoa (ponte local).
//
// Faz o que o painel do site pede: conecta a conta (número + código ou QR),
// lista grupos, canais e bots em que a pessoa é dono, admin ou membro, varre as
// mídias, reenvia para os destinos escolhidos com texto/botão próprios,
// respeitando a pausa entre envios, baixa mídias em ZIP, extrai membros e
// mantém regras de espelho 24/7 enquanto esta janela estiver aberta.
//
// Nada sobe para a nuvem: a sessão do Telegram fica em dados/telegram.
import fs from "node:fs/promises";
import path from "node:path";
import { createWriteStream } from "node:fs";
import { randomUUID } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import { execFile } from "node:child_process";
import bigInt from "big-integer";
import QRCode from "qrcode-generator";
import { TelegramClient, Api } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { NewMessage } from "telegram/events/index.js";
import { EditedMessage } from "telegram/events/EditedMessage.js";
import { computeCheck } from "telegram/Password.js";

// Tipos que o painel mostra (mesmos nomes do painel de referência).
const TIPOS = ["texto", "foto", "video", "audio", "voz", "gif", "sticker", "arquivo"];
const ANALISE = { photo: "foto", video: "video", audio: "audio", voice: "voz", gif: "gif", sticker: "sticker", document: "arquivo" };
// Credenciais padrão de cliente (as mesmas do Telegram Desktop). Quem quiser
// usar o próprio api_id/api_hash informa na tela; em branco, usa estas.
const API_PADRAO = { id: 2040, hash: "b18441a1ff607e10a989891a5462e627" };
const apiDe = (apiId, apiHash) => ({
  id: Number(apiId) || Number(process.env.TG_API_ID) || API_PADRAO.id,
  hash: String(apiHash || "").trim() || process.env.TG_API_HASH || API_PADRAO.hash,
});
const ROTULO = { foto: "Foto", video: "Vídeo", audio: "Áudio", voz: "Voz", gif: "GIF", sticker: "Sticker", arquivo: "Arquivo", texto: "Texto" };
const EXT = { foto: "jpg", video: "mp4", gif: "mp4", audio: "mp3", voz: "ogg", sticker: "webp", arquivo: "bin", texto: "txt" };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const aleatorio = ([min, max]) => (min + Math.random() * Math.max(0, max - min)) * 1000;
// Canal com "Restringir salvamento" recusa forward nesta forma:
const RESTRITO = /FORWARDS?_RESTRICTED|CHAT_FORWARDS|NOFORWARDS|noforwards/i;

// ---------- perfil: nome/@ que o Telegram aceita + ZIP do Instagram ----------
const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Nome de bot: letras, números, espaço, ponto, traço e _. Sem emoji, sem acento.
function nomeBotAceito(texto, extra = "") {
  let t = semAcento(texto).replace(/[^A-Za-z0-9 _.-]/g, " ").replace(/[._-]+/g, " ").replace(/\s+/g, " ").trim();
  if (extra) t = (t + " " + extra).trim();
  if (!t) t = "Bot";
  if (t.replace(/\s+/g, "").length < 3) t = (t + " Bot").trim();
  return t.slice(0, 64).trim();
}

// @ do bot: CamelCase do nome/@, termina em "bot", 5 a 32 caracteres.
function arrobaBotAceita(texto, extra = "") {
  const partes = semAcento(texto).replace(/^@/, "").replace(/[^A-Za-z0-9 _.-]/g, " ").trim().split(/[\s._-]+/).filter(Boolean);
  let base = partes.map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join("").replace(/[^A-Za-z0-9]/g, "");
  base = base.replace(/bot$/i, "");
  if (extra) base += extra;
  base = base.slice(0, 28) || "Meu";
  if (!/^[A-Za-z]/.test(base)) base = "Bot" + base;
  return base.charAt(0).toUpperCase() + base.slice(1) + "Bot";
}

// ZIP sem dependência externa: lê o índice central e descomprime o que for pequeno.
function lerZip(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) throw Error("ZIP inválido ou incompleto.");
  let fim = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { fim = i; break; }
  }
  if (fim < 0) throw Error("ZIP inválido ou incompleto.");
  const total = buf.readUInt16LE(fim + 10);
  let p = buf.readUInt32LE(fim + 16);
  if (!Number.isFinite(p) || p >= buf.length) throw Error("Índice do ZIP fora do arquivo.");
  const saida = [];
  for (let k = 0; k < total; k++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) break;
    const flags = buf.readUInt16LE(p + 8);
    const metodo = buf.readUInt16LE(p + 10);
    const comprimido = buf.readUInt32LE(p + 20);
    const tamanho = buf.readUInt32LE(p + 24);
    const nomeLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const comLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const nome = buf.toString("utf8", p + 46, p + 46 + nomeLen);
    p += 46 + nomeLen + extraLen + comLen;
    if (!nome || nome.endsWith("/")) continue;
    if (flags & 1) continue; // criptografado
    if (tamanho > 24 * 1024 * 1024 || comprimido > 24 * 1024 * 1024) continue;
    if (local + 30 > buf.length) continue;
    const inicio = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    if (inicio + comprimido > buf.length) continue;
    const dados = buf.subarray(inicio, inicio + comprimido);
    let bytes;
    try { bytes = metodo === 8 ? inflateRawSync(dados) : dados; } catch { continue; }
    if (!bytes || bytes.length > 24 * 1024 * 1024) continue;
    saida.push({ nome, bytes });
  }
  return saida;
}

const campoPerfil = (objeto, chaves) => {
  if (!objeto || typeof objeto !== "object") return "";
  for (const k of chaves) {
    const v = objeto[k];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
};

// Nome, @ e bio saem do arquivo do Tracker/extensão: perfil-estudio.json, JSON solto ou txt.
function dadosDoPerfilZip(entradas) {
  const ret = { nome: "", usuario: "", bio: "" };
  const textos = entradas
    .filter((e) => /\.(json|txt|md)$/i.test(e.nome) && e.bytes.length < 4 * 1024 * 1024)
    .sort((a, b) => (/perfil/i.test(a.nome) ? 0 : 1) - (/perfil/i.test(b.nome) ? 0 : 1));
  for (const t of textos) {
    const txt = t.bytes.toString("utf8");
    if (/\.json$/i.test(t.nome)) {
      let d;
      try { d = JSON.parse(txt); } catch { continue; }
      const p = d?.perfil && typeof d.perfil === "object" ? d.perfil : d;
      ret.nome = ret.nome || campoPerfil(p, ["nome", "nomeCompleto", "full_name", "fullName", "name", "displayName", "display_name"]);
      ret.usuario = ret.usuario || campoPerfil(p, ["usuario", "username", "user", "handle", "user_name"]).replace(/^@/, "");
      ret.bio = ret.bio || campoPerfil(p, ["bio", "biografia", "biography", "descricao", "description"]);
    } else {
      const linhas = txt.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 60);
      for (const l of linhas) {
        const m = l.match(/^(nome|name|perfil|usuario|usuário|username)\s*[:\-=]\s*(.+)$/i);
        if (!m) continue;
        if (/nome|name|perfil/i.test(m[1])) ret.nome = ret.nome || m[2].trim();
        else ret.usuario = ret.usuario || m[2].replace(/^@/, "").trim();
      }
      if (!ret.nome && linhas[0] && linhas[0].length < 80) ret.nome = ret.nome || linhas[0];
      if (!ret.usuario) {
        const u = txt.match(/@([A-Za-z0-9._]{2,30})/);
        if (u) ret.usuario = u[1];
      }
    }
    if (ret.nome && ret.usuario) break;
  }
  if (!ret.usuario) {
    const pasta = String(entradas[0]?.nome || "").split("/")[0] || "";
    if (/^[A-Za-z0-9._]{2,30}$/.test(pasta)) ret.usuario = pasta;
  }
  return ret;
}

// Sobe a foto do perfil pelo @BotFather (/setuserpic): é o único caminho para a foto de um bot.
async function subirFotoBotFather({ client, pai, arroba, caminho, esperarResposta, ultimoId }) {
  let base = await ultimoId();
  await client.sendMessage(pai, { message: "/setuserpic" });
  let r = await esperarResposta(base);
  if (!r) return { ok: false, resposta: "sem resposta ao /setuserpic" };
  base = r.id;
  await client.sendMessage(pai, { message: "@" + arroba });
  r = await esperarResposta(base);
  if (!r) return { ok: false, resposta: "sem resposta ao @ do bot" };
  base = r.id;
  await client.sendFile(pai, { file: caminho, caption: "", forceDocument: false });
  r = await esperarResposta(base, 30000);
  const texto = String(r?.message || "");
  return { ok: /success|sucesso|done|changed|pronto/i.test(texto), resposta: texto.slice(0, 160) };
}

// Presets de segurança (iguais ao painel de referência).
const PRESETS = {
  seguro: { preset: "seguro", action_min: 2, action_max: 4, copy_min: 5, copy_max: 10, download_min: 3, download_max: 6 },
  equilibrado: { preset: "equilibrado", action_min: 1, action_max: 2.5, copy_min: 2, copy_max: 5, download_min: 1.5, download_max: 3.5 },
  rapido: { preset: "rapido", action_min: 0.4, action_max: 1, copy_min: 1, copy_max: 2, download_min: 0.5, download_max: 1.5 },
};

function falha(mensagem, status = 400, codigo = "TG") {
  return Object.assign(new Error(mensagem), { status, codigo });
}

// O Telegram responde "A wait of N seconds is required" quando a conta estoura
// o limite de envios para um bot. Lemos o N para avisar em minutos.
function segundosDeFlood(e) {
  const m = /A wait of (\d+) seconds is required/i.exec(String(e?.message || ""));
  return m ? Number(m[1]) || 0 : 0;
}

function tipoDaMensagem(m) {
  const md = m.media;
  if (!md) return m.message ? "texto" : "";
  if (md instanceof Api.MessageMediaPhoto) return "foto";
  if (md instanceof Api.MessageMediaDocument) {
    const doc = md.document;
    if (!(doc instanceof Api.Document)) return "arquivo";
    const attrs = doc.attributes || [];
    const achou = (nome) => attrs.find((a) => a.className === nome);
    if (achou("DocumentAttributeSticker")) return "sticker";
    const video = achou("DocumentAttributeVideo");
    if (video) return video.roundMessage ? "gif" : "video";
    const audio = achou("DocumentAttributeAudio");
    if (audio) return audio.voice ? "voz" : "audio";
    if (/image|photo/i.test(doc.mimeType || "")) return "foto";
    return "arquivo";
  }
  return "";
}

function nomeDoArquivo(m, tipo, id) {
  const md = m.media;
  const doc = md instanceof Api.MessageMediaDocument ? md.document : null;
  const nome = doc instanceof Api.Document
    ? (doc.attributes || []).map((a) => a.fileName).find(Boolean)
    : "";
  if (nome) return nome;
  return `msg_${id}.${EXT[tipo] || "bin"}`;
}

function tamanhoDe(m) {
  const md = m.media;
  if (md instanceof Api.MessageMediaDocument && md.document instanceof Api.Document) return Number(md.document.size || 0);
  if (md instanceof Api.MessageMediaPhoto) return Number(md.photo?.sizes?.slice(-1)[0]?.size || 0);
  return 0;
}

// Atributos do documento original reaproveitados no upload (duração, tamanho,
// se é vídeo redondo, áudio/voz, nome do arquivo). Sem isso o destino recebe
// tudo como "arquivo" em vez de vídeo/áudio.
function atributosDoDocumento(m) {
  const md = m?.media;
  const doc = md instanceof Api.MessageMediaDocument ? md.document : null;
  if (!(doc instanceof Api.Document)) return { attrs: [], mime: "", nome: "" };
  const attrs = (doc.attributes || []).filter((a) => a
    && (a.className === "DocumentAttributeFilename"
      || a.className === "DocumentAttributeVideo"
      || a.className === "DocumentAttributeAudio"
      || a.className === "DocumentAttributeAnimated"
      || a.className === "DocumentAttributeSticker"
      || a.className === "DocumentAttributeImageSize"));
  const nome = attrs.map((a) => a.fileName).find(Boolean) || "";
  return { attrs, mime: doc.mimeType || "", nome };
}

// Troca links e @menções do texto original, como o painel promete.
function trocarTexto(texto, regra) {
  let t = String(texto || "");
  const links = regra?.links || regra?.substituirLinks;
  const mencoes = regra?.mencoes || regra?.substituirMencoes;
  if (links) t = t.replace(/https?:\/\/\S+/gi, links).replace(/(?<!\/)t\.me\/\S+/gi, links.replace(/^https?:\/\//i, ""));
  if (mencoes) t = t.replace(/@[a-zA-Z0-9_]{4,}/g, mencoes.startsWith("@") ? mencoes : "@" + mencoes);
  return t;
}

function preencher(modelo, dados) {
  return String(modelo || "").replace(/\{(nome|tipo|data|n|origem|destino)\}/gi, (_, k) => dados[k.toLowerCase()] ?? "");
}

function compactar(pasta, destino) {
  return new Promise((resolve, reject) => {
    const cmd = process.platform === "win32"
      ? ["powershell", ["-NoProfile", "-Command", `Compress-Archive -Path '${pasta.replace(/'/g, "''")}\\*' -DestinationPath '${destino.replace(/'/g, "''")}' -Force`]]
      : ["zip", ["-r", "-q", destino, "."]];
    execFile(cmd[0], cmd[1], { cwd: process.platform === "win32" ? undefined : pasta }, (e) => (e ? reject(e) : resolve(destino)));
  });
}

export class ClonadorTelegram {
  constructor(pasta) {
    this.pasta = path.join(pasta, "telegram");
    this.arq = path.join(this.pasta, "estado.json");
    this.estado = {
      sessao: "", apiId: 0, apiHash: "", conta: null, dialogs: {},
      regras: [], funis: [], eventos: [], jobs: [],
      delays: { ...PRESETS.equilibrado },
    };
    this.client = null;
    this.dialogs = null;
    this.logins = new Map();
    this.qr = null;
    this.jobs = new Map();
    this.ocupado = false;
    this.ultimoId = 0;
    this.copias = new Map();
    this.espelhoLigado = false;
    this.edicaoLigada = false;
  }

  async carregar() {
    await fs.mkdir(this.pasta, { recursive: true });
    try {
      const bruto = JSON.parse(await fs.readFile(this.arq, "utf8"));
      this.estado = { ...this.estado, ...bruto, delays: { ...PRESETS.equilibrado, ...(bruto.delays || {}) } };
    } catch {}
    return this;
  }

  async salvar() {
    const dados = { ...this.estado, eventos: this.estado.eventos.slice(0, 200) };
    await fs.writeFile(this.arq, JSON.stringify(dados, null, 2), "utf8");
  }

  registrar(tipo, texto) {
    this.estado.eventos.unshift({ id: ++this.ultimoId, quando: new Date().toISOString(), tipo, texto });
    this.estado.eventos = this.estado.eventos.slice(0, 200);
    this.salvar().catch(() => {});
  }

  // ---------- sessão ----------
  async conectar() {
    if (this.client && this.estado.sessao) return this.client;
    const { apiId, apiHash, sessao } = this.estado;
    if (!sessao || !apiId || !apiHash) return null;
    const client = new TelegramClient(new StringSession(sessao), Number(apiId), apiHash, { connectionRetries: 5 });
    await client.connect();
    if (!(await client.isUserAuthorized())) return null;
    this.client = client;
    this.ouvirEspelho();
    return client;
  }

  async status() {
    const conectado = !!(this.client && (await this.client.isUserAuthorized().catch(() => false)));
    return {
      ok: true,
      conectado,
      conta: conectado ? { ...this.estado.conta, regras: this.estado.regras.length } : null,
      regras: this.estado.regras.length,
      jobs: [...this.jobs.values()].filter((j) => j.situacao === "rodando").length,
      eventos: this.estado.eventos.slice(0, 40),
      dialogs: Object.keys(this.estado.dialogs).length,
      delays: this.estado.delays,
      presets: PRESETS,
      funis: this.estado.funis.length,
    };
  }

  async iniciarLogin({ telefone, apiId, apiHash }) {
    const numero = String(telefone || "").replace(/[^\d+]/g, "");
    if (numero.length < 8) throw falha("Informe o número com DDI, ex.: +5511934774580.");
    const { id, hash } = apiDe(apiId, apiHash);
    const client = new TelegramClient(new StringSession(""), id, hash, { connectionRetries: 5 });
    await client.connect();
    const { phoneCodeHash } = await client.sendCode({ apiId: id, apiHash: hash }, numero);
    const loginId = randomUUID();
    this.logins.set(loginId, { client, telefone: numero, phoneCodeHash, apiId: id, apiHash: hash });
    this.registrar("sistema", `código de login enviado para ${numero}.`);
    return { loginId };
  }

  async confirmarLogin({ loginId, codigo, senha }) {
    const l = this.logins.get(loginId);
    if (!l) throw falha("Pedido de login expirado. Peça o código de novo.", 410);
    try {
      await l.client.invoke(new Api.auth.SignIn({ phoneNumber: l.telefone, phoneCodeHash: l.phoneCodeHash, phoneCode: String(codigo || "").trim() }));
    } catch (e) {
      if (String(e.errorMessage || e.message).includes("SESSION_PASSWORD_NEEDED")) {
        if (!senha) throw falha("Essa conta tem senha de duas etapas.", 401, "SENHA");
        const pwd = await l.client.invoke(new Api.account.GetPassword());
        await l.client.invoke(new Api.auth.CheckPassword({ password: await computeCheck(pwd, String(senha)) }));
      } else {
        throw falha(/PHONE_CODE_(INVALID|EXPIRED)/.test(e.errorMessage || "") ? "Código incorreto ou expirado." : e.message, 401);
      }
    }
    return this.finalizarLogin(l);
  }

  async iniciarQr({ apiId, apiHash }) {
    const { id, hash } = apiDe(apiId, apiHash);
    if (this.qr?.promessa) return this.qr.estado;
    const client = new TelegramClient(new StringSession(""), id, hash, { connectionRetries: 5 });
    await client.connect();
    const estado = { link: "", svg: "", pronto: false, erro: "" };
    const promessa = (async () => {
      try {
        await client.signInUserWithQrCode({ apiId: id, apiHash: hash }, {
          qrCode: async ({ token }) => {
            estado.link = `tg://login?token=${Buffer.from(token).toString("base64url")}`;
            const qr = QRCode(0, "M");
            qr.addData(estado.link);
            qr.make();
            estado.svg = qr.createSvgTag({ cellSize: 6, margin: 3, scalable: true });
          },
          password: async () => { throw falha("Essa conta tem senha de duas etapas. Use o login por número.", 401, "SENHA"); },
          onError: (e) => { estado.erro = e.message; },
        });
        estado.pronto = true;
        await this.finalizarLogin({ client, telefone: "", apiId: id, apiHash: hash });
      } catch (e) {
        estado.erro = e.message;
      }
    })();
    this.qr = { estado, promessa };
    for (let i = 0; i < 20 && !estado.link; i++) await espera(200);
    return estado;
  }

  async estadoQr() {
    return this.qr?.estado || { link: "", svg: "", pronto: false, erro: "" };
  }

  async finalizarLogin({ client, telefone, apiId, apiHash }) {
    const me = await client.getMe();
    this.client = client;
    this.estado.sessao = client.session.save();
    this.estado.apiId = apiId;
    this.estado.apiHash = apiHash;
    this.estado.conta = {
      id: String(me.id),
      nome: [me.firstName, me.lastName].filter(Boolean).join(" ") || me.username || "Telegram",
      usuario: me.username || "",
      telefone: me.phone ? "+" + me.phone : telefone,
    };
    await this.salvar();
    this.registrar("sistema", `${this.estado.conta.nome} conectado ao Telegram.`);
    this.ouvirEspelho();
    this.dialogs = null;
    this.qr = null;
    this.logins.clear();
    return { ok: true, conta: this.estado.conta };
  }

  async sair() {
    try { await this.client?.disconnect(); } catch {}
    this.client = null;
    this.estado.sessao = "";
    this.estado.conta = null;
    this.estado.dialogs = {};
    this.dialogs = null;
    this.espelhoLigado = false;
    this.edicaoLigada = false;
    await this.salvar();
    return { ok: true };
  }

  // ---------- grupos, canais e bots ----------
  async listarDialogs(forcar = false) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    if (this.dialogs && !forcar) return this.dialogs;
    const lista = await client.getDialogs({ limit: 500 });
    const saida = [];
    for (const d of lista) {
      const e = d.entity;
      if (!e) continue;
      const ehCanal = e.className === "Channel";
      const ehGrupo = e.className === "Chat" || (ehCanal && e.megagroup);
      const ehBot = e.className === "User" && !!e.bot;
      if (!ehCanal && !ehGrupo && !ehBot) continue;
      if (e.deleted) continue;
      if (!ehBot && e.left) continue;
      const tipo = ehBot ? "bot" : ehCanal && !e.megagroup ? "canal" : "grupo";
      const papel = ehBot ? "bot" : e.creator ? "dono" : (e.adminRights ? "admin" : "membro");
      const chave = `${tipo}:${e.id}`;
      saida.push({
        chave,
        nome: d.title || e.title || d.name || "Sem nome",
        tipo,
        usuario: e.username ? "@" + e.username : "",
        membros: Number(e.participantsCount || 0),
        papel,
        protegido: !!(e.hasProtectedContent || e.noforwards),
        id: String(e.id),
        acesso: e.accessHash ? e.accessHash.toString() : "",
      });
    }
    saida.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    this.dialogs = saida;
    this.estado.dialogs = Object.fromEntries(saida.map((x) => [x.chave, x]));
    await this.salvar();
    return saida;
  }

  peer(chave) {
    const d = this.dialogs?.find((x) => x.chave === chave) || this.estado.dialogs?.[chave];
    if (!d) throw falha("Grupo não encontrado. Atualize a lista.", 404);
    if (d.tipo === "bot") return new Api.InputPeerUser({ userId: bigInt(d.id), accessHash: bigInt(d.acesso || "0") });
    // Supergrupo chega como Channel (com accessHash); grupo comum chega como Chat.
    // Sem essa distinção o envio morre com CHAT_ID_INVALID ao usar InputPeerChat.
    if (d.tipo === "canal" || (d.tipo === "grupo" && d.acesso && d.acesso !== "0")) {
      return new Api.InputPeerChannel({ channelId: bigInt(d.id), accessHash: bigInt(d.acesso || "0") });
    }
    return new Api.InputPeerChat({ chatId: bigInt(d.id) });
  }

  nomeDe(chave) {
    return this.dialogs?.find((x) => x.chave === chave)?.nome || this.estado.dialogs?.[chave]?.nome || chave;
  }

  // Origem com "Restringir salvamento": não aceita encaminhamento, só cópia própria.
  protegida(chave) {
    const d = this.dialogs?.find((x) => x.chave === chave) || this.estado.dialogs?.[chave];
    return !!d?.protegido;
  }

  tipoDe(chave) {
    return this.dialogs?.find((x) => x.chave === chave)?.tipo || this.estado.dialogs?.[chave]?.tipo || "";
  }

  async criarCanal({ titulo, sobre, tipo }) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    const nome = String(titulo || "").trim();
    if (!nome) throw falha("Informe o nome do canal ou grupo.");
    const megagrupo = tipo !== "canal";
    const criado = await client.invoke(new Api.channels.CreateChannel({
      title: nome.slice(0, 60),
      about: String(sobre || "").slice(0, 200),
      megagroup: megagrupo,
      broadcast: !megagrupo,
    }));
    const canal = criado.chats?.[0];
    this.dialogs = null;
    await this.listarDialogs(true).catch(() => {});
    this.registrar("sistema", `${megagrupo ? "Grupo" : "Canal"} "${nome}" criado.`);
    return { channel: { id: String(canal?.id || ""), title: nome, type: megagrupo ? "grupo" : "canal" } };
  }

  // ---------- grupo VIP do bot ----------
  // Cria o supergrupo, coloca o bot dentro, promove a administrador e, quando já
  // existe o código da plataforma, envia /vincular CÓDIGO dentro do grupo. A
  // entrega do fluxo exige isso; antes era tudo manual.
  async criarGrupoDoBot({ usuario, codigo = "", titulo = "", grupoId = "", sobre = "" } = {}) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    const arroba = String(usuario || "").replace(/^@/, "");
    if (!/^[A-Za-z][A-Za-z0-9_]{2,29}bot$/i.test(arroba)) throw falha("Informe o @ do bot que vai administrar o grupo.", 400, "USUARIO");
    const codigoLimpo = String(codigo || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 32);
    const passos = [];
    const marcar = (texto, ok = true) => passos.push({ quando: new Date().toISOString(), ok, texto });

    // O bot já existe (criado no BotFather); o Telegram precisa resolver o @.
    let bot = null;
    for (let i = 0; i < 3 && !bot; i++) {
      try { bot = await client.getInputEntity("@" + arroba); } catch { await espera(1500); }
    }
    if (!bot) throw falha("O Telegram ainda não reconhece @" + arroba + ". Abra o bot uma vez no seu Telegram e tente de novo.", 404, "BOT");

    // Grupo existente (segunda passada, só para enviar o /vincular).
    let canal = null, chave = "";
    if (grupoId) {
      const id = String(grupoId).replace(/\D/g, "");
      if (!this.dialogs?.length) await this.listarDialogs(true).catch(() => {});
      chave = (this.dialogs || []).find((d) => String(d.id) === id && d.tipo === "grupo")?.chave || "";
      if (!chave) { this.dialogs = null; await this.listarDialogs(true).catch(() => {}); chave = (this.dialogs || []).find((d) => String(d.id) === id && d.tipo === "grupo")?.chave || ""; }
      if (!chave) throw falha("Não achei esse grupo na sua conta. Atualize os canais e tente de novo.", 404, "GRUPO");
      canal = this.peer(chave);
    }

    if (!canal) {
      const nome = String(titulo || ("VIP • " + arroba)).replace(/\s+/g, " ").trim().slice(0, 60) || ("VIP • " + arroba);
      const criado = await client.invoke(new Api.channels.CreateChannel({
        title: nome,
        about: String(sobre || "Acesso liberado pelo bot. Conteúdo exclusivo do grupo VIP.").slice(0, 200),
        megagrupo: true,
        broadcast: false,
      }));
      canal = criado.chats?.[0];
      if (!canal) throw falha("O Telegram não devolveu o grupo criado. Tente de novo.", 502, "GRUPO");
      marcar(`Grupo "${nome}" criado.`);
      this.registrar("sistema", `grupo VIP "${nome}" criado para @${arroba}.`);
    }

    // Administrador (idempotente: se já for admin, o Telegram só confirma).
    // O bot NÃO entra por inviteToChannel (o Telegram responde 400 USER_BOT):
    // promover a administrador é o que coloca o bot no grupo.
    const promover = () => client.invoke(new Api.channels.EditAdmin({
      channel: canal,
      userId: bot,
      rank: "Admin",
      adminRights: new Api.ChatAdminRights({
        changeInfo: true, postMessages: true, editMessages: true, deleteMessages: true,
        banUsers: true, inviteUsers: true, pinMessages: true, manageTopics: true,
        addAdmins: false, anonymous: false, manageCall: false, other: false,
      }),
    }));
    try {
      await promover();
      marcar(`Bot @${arroba} é administrador do grupo.`);
    } catch (e) {
      if (/already|ADMIN/i.test(e.message || "")) { marcar(`Bot @${arroba} já é administrador do grupo.`); }
      else {
        // caminho antigo: entra como membro e tenta de novo
        try { await client.invoke(new Api.channels.InviteToChannel({ channel: canal, users: [bot] })); } catch {}
        try { await promover(); marcar(`Bot @${arroba} é administrador do grupo.`); }
        catch (e2) { marcar("Não consegui promover o bot: " + (e2.message || "erro"), false); }
      }
    }

    // Link do grupo (privado precisa de convite).
    let link = "";
    try { const convite = await client.invoke(new Api.messages.ExportChatInvite({ peer: canal })); link = convite?.link || ""; } catch {}

    // /vincular: é assim que a plataforma aprende qual é o grupo VIP do bot.
    let vinculado = false;
    if (codigoLimpo) {
      try {
        await client.sendMessage(canal, { message: "/vincular " + codigoLimpo });
        vinculado = true;
        marcar("Comando /vincular " + codigoLimpo + " enviado dentro do grupo.");
        this.registrar("sistema", `grupo de @${arroba} vinculado à plataforma (/vincular).`);
      } catch (e) {
        marcar("O grupo ficou pronto, mas o /vincular não saiu: " + (e.message || "erro"), false);
      }
    }

    this.dialogs = null;
    await this.listarDialogs(true).catch(() => {});
    const id = String(canal?.id || canal?.channelId || "");
    const entrada = (this.dialogs || []).find((d) => String(d.id) === id && d.tipo === "grupo");
    return {
      ok: true,
      vinculado,
      grupo: { id, titulo: entrada?.nome || canal?.title || "", chave: entrada?.chave || chave || ("grupo:" + id), link },
      passos,
    };
  }

  // ---------- análise ----------
  async analisar({ chave, limite = 200, tipos = TIPOS }) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    const peer = this.peer(chave);
    const quer = new Set((tipos || []).map((t) => ANALISE[t] || t).filter(Boolean));
    if (!quer.size) for (const t of TIPOS) quer.add(t);
    const itens = [];
    let offsetId = 0, lidas = 0;
    const alvo = Math.max(1, Math.min(Number(limite) || 200, 5000));
    while (itens.length < alvo) {
      const lote = await client.getMessages(peer, { limit: Math.min(100, alvo), offsetId });
      if (!lote.length) break;
      for (const m of lote) {
        offsetId = m.id;
        lidas++;
        const tipo = tipoDaMensagem(m);
        if (!tipo || !quer.has(tipo)) continue;
        itens.push({
          id: m.id,
          tipo,
          rotulo: ROTULO[tipo] || tipo,
          nome: nomeDoArquivo(m, tipo, m.id),
          bytes: tamanhoDe(m),
          // mensagem marcada como "não encaminhável" (veio de canal protegido)
          protegido: !!m.noforwards,
          // inteira (o limite do Telegram é 4096): a prévia mostra como vai ficar
          legenda: (m.message || "").slice(0, 4096),
          data: new Date(Number(m.date) * 1000).toISOString(),
        });
      }
      if (lote.length < 100) break;
    }
    this.registrar("sistema", `análise de multimédia em ${this.nomeDe(chave)}: ${itens.length} itens em ${lidas} msgs.`);
    return { itens, lidas, scanned: lidas, chatTitulo: this.nomeDe(chave), chatTitle: this.nomeDe(chave) };
  }

  // Miniatura que o Telegram já guarda junto da mídia (não baixa o arquivo
  // inteiro). Conteúdo com "Restringir salvamento" fica sem miniatura.
  async miniatura({ chave, id }) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    if (this.protegida(chave)) throw falha("Origem protegida: sem miniatura.", 403, "PROTEGIDA");
    const [m] = await client.getMessages(this.peer(chave), { ids: [Number(id)] });
    if (!m) throw falha("Mensagem não encontrada.", 404, "SEM_MENSAGEM");
    if (m.noforwards) throw falha("Origem protegida: sem miniatura.", 403, "PROTEGIDA");
    const tamanhos = m.media?.photo?.sizes || m.media?.document?.thumbs || [];
    const tipos = tamanhos.filter((t) => ["PhotoSize", "PhotoCachedSize", "PhotoSizeProgressive"].includes(t.className)).map((t) => t.type);
    const escolhido = ["m", "x", "s"].find((t) => tipos.includes(t)) || tipos[0];
    const bytes = escolhido ? await client.downloadMedia(m, { thumb: escolhido }) : null;
    if (!bytes?.length) throw falha("Mídia sem miniatura.", 404, "SEM_MINIATURA");
    return { bytes, mime: bytes.toString("latin1", 8, 12) === "WEBP" ? "image/webp" : "image/jpeg" };
  }

  // ---------- envio ----------
  // Cria a fila de envio. A tela (telegram-clonador.mjs) já manda a lista na ordem da prévia; aqui só removemos duplicados (não repetir vídeo/mídia) e, se vier a marcação, ordenamos por tamanho: menores primeiro.
  // Cria a fila de envio. A tela (telegram-clonador.mjs) já manda a lista na ordem da prévia; aqui removemos duplicados (não repetir vídeo/mídia) e, se pedido, ordenamos por tamanho: menores primeiro.
  async criarJob(corpo) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    const destinos = (corpo.destinos || []).filter(Boolean);
    if (!destinos.length) throw falha("Escolha pelo menos um grupo de destino.");
    let ids = (corpo.ids || []).map(Number).filter(Boolean);
    ids = ids.filter((id, i) => ids.indexOf(id) === i); // nunca repetir a mesma mídia
    const tipos = corpo.tipos || TIPOS;
    if (!ids.length && corpo.todas) {
      const r = await this.analisar({ chave: corpo.origem, limite: corpo.limite || 5000, tipos });
      ids = r.itens.map((i) => i.id);
    }
    if (!ids.length) throw falha("Nenhuma mídia selecionada.");
    // Ordem por tamanho: carrega os itens para medir. Padrão: menores primeiro (sobe rápido, pesado por último).
    const ordenar = corpo.ordenarPorTamanho !== false;
    if (ordenar) {
      const r = await this.analisar({ chave: corpo.origem, limite: Math.max(ids.length, 5000), tipos });
      const tam = new Map(r.itens.map((i) => [i.id, Number(i.bytes) || 0]));
      ids = ids.slice().sort((a, b) => {
        const ta = tam.has(a) ? tam.get(a) : Number.POSITIVE_INFINITY;
        const tb = tam.has(b) ? tam.get(b) : Number.POSITIVE_INFINITY;
        return ta - tb || a - b;
      });
    }
    const job = {
      id: randomUUID(),
      tipo: "envio",
      situacao: "rodando",
      origem: corpo.origem,
      nomeOrigem: this.nomeDe(corpo.origem),
      destinos,
      ids,
      total: ids.length * destinos.length,
      feito: 0,
      erros: 0,
      atual: "preparando fila...",
      criadoEm: new Date().toISOString(),
      log: [],
      parar: false,
      mensagens: (corpo.mensagens || []).map((m) => String(m || "")).filter((m) => m.trim()),
      cabecalho: String(corpo.cabecalho || ""),
      rodape: String(corpo.rodape || ""),
      botao: corpo.botao?.texto && corpo.botao?.url ? { texto: String(corpo.botao.texto), url: String(corpo.botao.url) } : null,
      pausa: Math.max(0.5, Number(corpo.pausa) || this.estado.delays.copy_min || 3),
      legenda: corpo.legenda || (corpo.removerLegenda ? "nenhuma" : "original"),
      silencioso: !!corpo.silencioso,
      // "auto" (padrão), "copia" (origem protegida) ou "encaminhar" (força forward)
      modo: ["copia", "encaminhar"].includes(corpo.modo) ? corpo.modo : "auto",
      tipos,
      delays: { ...this.estado.delays },
    };
    this.jobs.set(job.id, job);
    this.estado.jobs = [{ id: job.id, tipo: job.tipo, criadoEm: job.criadoEm, total: job.total }, ...this.estado.jobs].slice(0, 30);
    this.registrar("sistema", `envio iniciado: ${job.ids.length} mídias → ${destinos.length} destino(s) (menores primeiro, sem repetir).`);
    this.rodarJob(job).catch((e) => {
      job.situacao = "erro";
      job.erro = e.message;
      this.registrar("erro", e.message);
    });
    return this.verJob(job.id);
  }
  // Canal com "Restringir salvamento" recusa `forwardMessages` com
  // CHAT_FORWARDS_RESTRICTED. Quem enxerga o canal ainda pode baixar a mídia e
  // publicar de novo no destino: este caminho baixa para um arquivo temporário e
  // sobe como mídia própria, mantendo legenda, botão e formato.
  async copiarMensagem(origem, destinoChave, { legenda = "", botao = null, silencioso = false } = {}) {
    const client = this.client;
    const peer = this.peer(destinoChave);
    const tipo = tipoDaMensagem(origem);
    const texto = String(legenda || origem.message || "").trim();
    const botoes = botao ? [[{ text: botao.texto, url: botao.url }]] : undefined;
    if (!tipo || tipo === "texto") {
      return client.sendMessage(peer, { message: texto || "\u200b", silent: silencioso, ...(botoes ? { buttons: botoes } : {}) });
    }
    const tmp = path.join(this.pasta, "tmp");
    await fs.mkdir(tmp, { recursive: true });
    const arquivo = path.join(tmp, `${randomUUID()}.${EXT[tipo] || "bin"}`);
    try {
      await client.downloadMedia(origem, { outputFile: arquivo });
      const st = await fs.stat(arquivo).catch(() => null);
      if (!st?.size) throw falha("não consegui baixar a mídia para copiar");
      const { attrs } = atributosDoDocumento(origem);
      const enviado = await client.sendFile(peer, {
        file: arquivo,
        caption: texto,
        attributes: attrs,
        forceDocument: tipo === "arquivo",
        supportsStreaming: tipo === "video" || tipo === "gif",
        silent: silencioso,
        ...(botoes ? { buttons: botoes } : {}),
      });
      const alvo = Array.isArray(enviado) ? enviado[0] : enviado;
      if (alvo && botoes && !alvo.buttons) {
        await client.editMessage(peer, { message: alvo.id, text: texto || "\u200b", buttons: botoes }).catch(() => {});
      }
      return alvo;
    } finally {
      fs.unlink(arquivo).catch(() => {});
    }
  }

  async rodarJob(job) {
    const client = this.client || await this.conectar();
    if (!client) { job.situacao = "erro"; job.erro = "Conecte sua conta do Telegram primeiro."; return; }
    this.client = client;
    let n = 0;
    const faixa = [job.delays?.copy_min ?? 2, job.delays?.copy_max ?? 5];
    const comPrazo = (p, ms, msg) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(falha(msg, 504, "TIMEOUT")), ms))]);
    const vistos = new Set(); // nunca repetir a mesma mídia dentro do job
    for (const destino of job.destinos) {
      for (const id of job.ids) {
        if (job.parar) { job.situacao = "parado"; break; }
        if (vistos.has(id)) { job.log.unshift({ quando: new Date().toISOString(), ok: true, texto: `msg ${id} pulada (já enviada antes)` }); job.feito++; continue; }
        job.atual = `${this.nomeDe(destino)} · msg ${id}`;
        try {
          const [origem] = await comPrazo(client.getMessages(this.peer(job.origem), { ids: [id] }), 30000, "Tempo esgotado ao buscar a mídia no Telegram.");
          if (!origem) throw falha("mensagem não encontrada");
          const tipo = tipoDaMensagem(origem);
          const texto = job.legenda === "nenhuma" ? "" : (origem.message || "");
          const modelo = job.mensagens.length ? job.mensagens[n % job.mensagens.length] : "";
          const legenda = [
            job.cabecalho,
            modelo ? preencher(modelo, { nome: this.nomeDe(job.origem), tipo: ROTULO[tipo] || "", data: new Date().toLocaleDateString("pt-BR"), n: n + 1, origem: this.nomeDe(job.origem), destino: this.nomeDe(destino) }) : "",
            texto,
            job.rodape,
          ].map((t) => (t || "").trim()).filter(Boolean).join("\n\n");
          const enviado = await (async () => {
            // Origem protegida (noforwards), mensagem marcada como não encaminhável, ou modo "cópia" pedido pela tela: nem tenta encaminhar, vai direto para a cópia própria.
            if (job.modo === "copia" || job.modo === "auto" && (origem.noforwards || this.protegida(job.origem))) {
              return { r: await comPrazo(this.copiarMensagem(origem, destino, { legenda, botao: job.botao, silencioso: job.silencioso }), 180000, "Tempo esgotado ao enviar a mídia (cópia)."), copia: true };
            }
            try {
              return { r: await comPrazo(client.forwardMessages(this.peer(destino), { messages: [origem], dropAuthor: true, silent: job.silencioso }), 60000, "Tempo esgotado ao encaminhar."), copia: false };
            } catch (e) {
              if (!RESTRITO.test(e.message || "")) throw e;
              // rede de segurança: o Telegram recusou o encaminhamento na hora
              return { r: await comPrazo(this.copiarMensagem(origem, destino, { legenda, botao: job.botao, silencioso: job.silencioso }), 180000, "Tempo esgotado ao enviar a mídia (cópia)."), copia: true };
            }
          })();
          const alvo = Array.isArray(enviado.r) ? enviado.r[0] : enviado.r;
          // "Só a minha mensagem" sem mensagem escrita: a legenda original tem de sair
          const limpar = job.legenda === "nenhuma" && !!origem.message;
          if (alvo && (legenda || job.botao || limpar) && !enviado.copia) {
            await client.editMessage(this.peer(destino), {
              message: alvo.id,
              text: legenda || "\u200b",
              ...(job.botao ? { buttons: [[{ text: job.botao.texto, url: job.botao.url }]] } : {}),
            }).catch(() => {});
          }
          if (enviado.copia) job.copiados = (job.copiados || 0) + 1;
          vistos.add(id);
          job.log.unshift({ quando: new Date().toISOString(), ok: true, texto: `${this.nomeDe(destino)} · msg ${id} enviada${enviado.copia ? " (cópia própria: origem protegida)" : ""}` });
        } catch (e) {
          job.erros++;
          const msg = e?.message || String(e);
          job.log.unshift({ quando: new Date().toISOString(), ok: false, texto: `${this.nomeDe(destino)} · msg ${id}: ${msg}` });
          this.registrar("erro", `${this.nomeDe(destino)} · msg ${id}: ${msg}`);
          // flood wait: respeita a espera do Telegram em vez de martelar
          const seg = Number((msg.match(/(\d+)\s*s/i) || [])[1] || 0);
          if (/FLOOD|wait/i.test(msg) && seg > 0 && seg <= 120) await espera((seg + 1) * 1000);
        }
        job.log = job.log.slice(0, 120);
        job.feito++;
        n++;
        if (job.feito < job.total && !job.parar) {
          await espera(Math.max(job.pausa * 1000, aleatorio(faixa)));
        }
      }
      if (job.parar) break;
    }
    if (job.situacao === "rodando") job.situacao = job.erros && job.erros >= job.total ? "erro" : "concluido";
    job.atual = job.situacao === "concluido" ? "concluído" : (job.situacao === "parado" ? "parado" : "erro");
    this.registrar("sistema", `envio ${job.id.slice(0, 6)} ${job.situacao}: ${job.feito}/${job.total}, ${job.erros} erro(s).`);
  }
  verJob(id) {
    const j = this.jobs.get(id);
    if (!j) throw falha("Envio não encontrado.", 404);
    const { parar, ...resto } = j;
    return resto;
  }

  pararJob(id) {
    const j = this.jobs.get(id);
    if (!j) throw falha("Envio não encontrado.", 404);
    j.parar = true;
    return this.verJob(id);
  }

  listaJobs() {
    return [...this.jobs.values()].map((j) => this.verJob(j.id));
  }

  // ---------- transferência de multimédia (ZIP) ----------
  async exportarMidias({ chave, ids = [], limite = 500, tipos = TIPOS }) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    let alvos = (ids || []).map(Number).filter(Boolean);
    if (!alvos.length) {
      const r = await this.analisar({ chave, limite, tipos });
      alvos = r.itens.map((i) => i.id);
    }
    if (!alvos.length) throw falha("Nenhuma mídia encontrada nesse canal.");
    const job = {
      id: randomUUID(), tipo: "zip", situacao: "rodando", origem: chave,
      nomeOrigem: this.nomeDe(chave), total: alvos.length, feito: 0, erros: 0,
      atual: "", bytes: 0, criadoEm: new Date().toISOString(), log: [], parar: false,
      delays: { ...this.estado.delays },
    };
    this.jobs.set(job.id, job);
    this.estado.jobs = [{ id: job.id, tipo: job.tipo, criadoEm: job.criadoEm, total: job.total }, ...this.estado.jobs].slice(0, 30);
    this.registrar("sistema", `download de ${alvos.length} mídia(s) iniciado em ${this.nomeDe(chave)}.`);
    this.rodarExportacao(job, alvos).catch((e) => {
      job.situacao = "erro"; job.erro = e.message;
      this.registrar("erro", `download: ${e.message}`);
    });
    return this.verJob(job.id);
  }

  async rodarExportacao(job, ids) {
    const client = this.client;
    const pasta = path.join(this.pasta, "exportacoes", job.id);
    await fs.mkdir(pasta, { recursive: true });
    const faixa = [job.delays?.download_min ?? 1.5, job.delays?.download_max ?? 3.5];
    const baixados = [];
    for (const id of ids) {
      if (job.parar) { job.situacao = "parado"; break; }
      job.atual = `baixando msg ${id}`;
      try {
        const [m] = await client.getMessages(this.peer(job.origem), { ids: [id] });
        if (!m) throw falha("mensagem não encontrada");
        const tipo = tipoDaMensagem(m);
        const nome = `${id}-${nomeDoArquivo(m, tipo, id).replace(/[\\/:*?"<>|]+/g, "_")}`;
        const destino = path.join(pasta, nome);
        await client.downloadMedia(m, { outputFile: destino });
        const st = await fs.stat(destino).catch(() => null);
        job.bytes += st?.size || 0;
        baixados.push(nome);
        job.log.unshift({ quando: new Date().toISOString(), ok: true, texto: `${nome} (${Math.round((st?.size || 0) / 1024)} KB)` });
      } catch (e) {
        job.erros++;
        job.log.unshift({ quando: new Date().toISOString(), ok: false, texto: `msg ${id}: ${e.message}` });
      }
      job.feito++;
      job.log = job.log.slice(0, 120);
      if (job.feito < job.total) await espera(aleatorio(faixa));
    }
    if (baixados.length) {
      job.atual = "compactando ZIP…";
      const nomeZip = `${this.nomeDe(job.origem).replace(/[\\/:*?"<>|]+/g, "_").slice(0, 40) || "midias"}-${job.id.slice(0, 6)}.zip`;
      const zip = path.join(this.pasta, "exportacoes", nomeZip);
      try {
        await compactar(pasta, zip);
        const st = await fs.stat(zip);
        job.arquivo = nomeZip;
        job.zipBytes = st.size;
      } catch (e) {
        job.erro = "Não consegui compactar: " + e.message;
      }
      await fs.rm(pasta, { recursive: true, force: true }).catch(() => {});
    }
    if (job.situacao === "rodando") job.situacao = job.erros && !baixados.length ? "erro" : "concluido";
    this.registrar("sistema", `download ${job.situacao}: ${job.feito}/${job.total}, ${job.erros} erro(s)${job.arquivo ? " · " + job.arquivo : ""}.`);
  }

  caminhoFunil(id) {
    const limpo = String(id || "").replace(/[^a-zA-Z0-9-]/g, "");
    if (!limpo) throw falha("Funil inválido.");
    return path.join(this.pasta, "funis", limpo + ".json");
  }

  // Mídias baixadas durante o percorrer (uma pasta por programa, nome = id da mensagem).
  pastaMidiasFunil() {
    return path.join(this.pasta, "funis", "midias");
  }

  caminhoFunilMidia(nome) {
    const limpo = path.basename(String(nome || "")).replace(/[^a-zA-Z0-9._-]/g, "");
    if (!limpo || !/\.(jpe?g|png|webp|mp4|webm|mp3|ogg|m4a|aac|bin)$/i.test(limpo)) throw falha("Mídia do funil inválida.", 400, "MIDIA");
    return path.join(this.pastaMidiasFunil(), limpo);
  }

  // Funil salvo, já com os arquivos que existem na pasta ligados em cada mensagem.
  // Conserta funil antigo (gravado antes de o download terminar) sem percorrer de novo.
  async funilDoDisco(id) {
    const limpo = String(id || "").replace(/[^a-zA-Z0-9-]/g, "");
    if (!limpo) throw falha("Funil inválido.", 400, "FUNIL");
    let funil;
    try { funil = JSON.parse(await fs.readFile(this.caminhoFunil(limpo), "utf8")); }
    catch { throw falha("Funil não encontrado.", 404, "FUNIL"); }
    const EXT = { foto: "jpg", video: "mp4", gif: "mp4", audio: "mp3", voz: "ogg", sticker: "webp" };
    let mudou = false;
    const completar = async (lista) => {
      for (const m of lista || []) {
        if (!m.midia || (m.arquivos || []).length) continue;
        const nome = `${m.msgId}.${EXT[m.midia] || "bin"}`;
        const st = await fs.stat(path.join(this.pastaMidiasFunil(), nome)).catch(() => null);
        if (st && st.size > 200) { m.arquivos = [nome]; mudou = true; }
      }
    };
    await completar(funil.raiz);
    for (const r of funil.ramos || []) await completar(r.respostas);
    const todas = [...(funil.raiz || []), ...(funil.ramos || []).flatMap((r) => r.respostas || [])];
    const midias = todas.filter((m) => (m.arquivos || []).length).length;
    if (mudou) { funil.midias = midias; if (funil.resumo) funil.resumo.midias = midias; await fs.writeFile(this.caminhoFunil(limpo), JSON.stringify(funil, null, 1), "utf8").catch(() => {}); }
    return funil;
  }

  // Lixeira: apaga um funil salvo (índice + JSON).
  async apagarFunil(id) {
    const limpo = String(id || "").replace(/[^a-zA-Z0-9-]/g, "");
    if (!limpo) throw falha("Funil inválido.");
    const antes = this.estado.funis.length;
    this.estado.funis = this.estado.funis.filter((f) => f.id !== limpo);
    if (this.estado.funis.length === antes) throw falha("Funil não encontrado.", 404);
    await fs.rm(this.caminhoFunil(limpo), { force: true }).catch(() => {});
    await this.salvar();
    this.registrar("sistema", `funil ${limpo.slice(0, 8)} apagado.`);
    return { ok: true, funis: this.estado.funis };
  }

  // ---------- perfil do bot: ZIP do Instagram, foto e nome ----------
  pastaPerfis() {
    return path.join(this.pasta, "perfis");
  }

  caminhoPerfil(arquivo) {
    const limpo = path.basename(String(arquivo || "")).replace(/[^a-zA-Z0-9._-]/g, "");
    if (!limpo || !/\.(jpe?g|png|webp)$/i.test(limpo)) throw falha("Foto do perfil inválida.", 400, "FOTO");
    return path.join(this.pastaPerfis(), limpo);
  }

  async guardarFoto(bytes, ext = ".jpg") {
    const tipos = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
    const e = tipos[String(ext).toLowerCase()] ? String(ext).toLowerCase() : ".jpg";
    if (!bytes || !bytes.length) return null;
    await fs.mkdir(this.pastaPerfis(), { recursive: true });
    const arquivo = randomUUID() + e;
    await fs.writeFile(path.join(this.pastaPerfis(), arquivo), bytes);
    return { id: arquivo.replace(/\.[a-z]+$/, ""), arquivo, tipo: tipos[e], bytes: bytes.length, url: "/api/tg/perfis/" + arquivo };
  }

  // Aceita o id/arquivo salvo, caminho absoluto ou data URL vindo do navegador.
  async caminhoDaFoto(foto) {
    const v = typeof foto === "string" ? foto : String(foto?.arquivo || "");
    if (!v) return "";
    const dados = v.match(/^data:image\/([a-z+]+);base64,(.+)$/i);
    if (dados) {
      const ext = { png: ".png", webp: ".webp", jpeg: ".jpg", jpg: ".jpg" }[dados[1].toLowerCase()] || ".jpg";
      const salvo = await this.guardarFoto(Buffer.from(dados[2], "base64"), ext);
      return salvo ? this.caminhoPerfil(salvo.arquivo) : "";
    }
    const alvo = path.isAbsolute(v) ? v : path.join(this.pastaPerfis(), path.basename(v));
    try {
      const st = await fs.stat(alvo);
      if (!st.size) throw Error("vazia");
    } catch {
      throw falha("Foto do perfil não encontrada. Jogue o ZIP de novo.", 404, "FOTO");
    }
    return alvo;
  }

  // ZIP do Tracker/extensão: devolve { nome, usuario, bio, foto } prontos para o bot.
  async perfilDoZip({ zip, nome = "", usuario = "", bio = "" } = {}) {
    const bruto = String(zip || "").replace(/^data:[^,]*,/, "");
    if (!bruto) throw falha("Envie o ZIP do perfil.", 400, "ZIP");
    const buf = Buffer.from(bruto, "base64");
    if (!buf.length) throw falha("O ZIP chegou vazio.", 400, "ZIP");
    if (buf.length > 120 * 1024 * 1024) throw falha("ZIP grande demais (máx. 120 MB).", 413, "ZIP");
    let entradas = [];
    try { entradas = lerZip(buf); } catch (e) { throw falha("Não consegui abrir o ZIP: " + e.message, 400, "ZIP"); }
    if (!entradas.length) throw falha("O ZIP não tem arquivos legíveis. Se ele for ZIP64, extraia e mande a pasta.", 400, "ZIP");
    const dados = dadosDoPerfilZip(entradas);
    const imagens = entradas
      .filter((e) => /\.(jpe?g|png|webp)$/i.test(e.nome) && e.bytes.length > 1500 && e.bytes.length < 12 * 1024 * 1024)
      .sort((a, b) => b.bytes.length - a.bytes.length);
    const escolhida = imagens.find((e) => /profile_pic|perfil|avatar|foto/i.test(e.nome)) || imagens[0];
    const foto = escolhida ? await this.guardarFoto(escolhida.bytes, path.extname(escolhida.nome)) : null;
    const perfil = {
      nome: String(nome || dados.nome || "").trim(),
      usuario: String(usuario || dados.usuario || "").replace(/^@/, ""),
      bio: String(bio || dados.bio || "").replace(/\s+/g, " ").trim(),
      foto,
      fonte: "zip",
      arquivo: escolhida?.nome || "",
      entradas: entradas.length,
    };
    this.estado.perfis = [{ nome: perfil.nome, usuario: perfil.usuario, foto: foto?.arquivo || "", origem: "zip", quando: new Date().toISOString() }, ...(this.estado.perfis || [])].slice(0, 30);
    await this.salvar();
    this.registrar("sistema", `perfil lido do ZIP: ${perfil.nome || "sem nome"}${perfil.foto ? " + foto" : ""}.`);
    return perfil;
  }

  // Puxa nome, bio e foto de um bot das conversas (o que vai ser copiado).
  async perfilDoBot({ chave } = {}) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    if (!chave) throw falha("Escolha o bot de onde copiar o perfil.", 400, "CHAVE");
    const lista = await this.listarDialogs();
    const alvo = lista.find((x) => x.chave === chave);
    if (!alvo) throw falha("Bot não encontrado na lista. Atualize os canais.", 404, "BOT");
    let entidade = null;
    try { entidade = await client.getEntity(this.peer(chave)); } catch {}
    const bytes = await client.downloadProfilePhoto(entidade || this.peer(chave), { big: true }).catch(() => null);
    const foto = bytes && bytes.length > 1500 ? await this.guardarFoto(Buffer.from(bytes), ".jpg") : null;
    const perfil = {
      nome: String(entidade?.firstName || alvo.nome || "").replace(/\s+/g, " ").trim() || alvo.nome,
      sobrenome: entidade?.lastName || "",
      usuario: String(alvo.usuario || entidade?.username || "").replace(/^@/, ""),
      bio: String(entidade?.about || "").trim(),
      foto,
      fonte: "bot",
      origem: chave,
    };
    this.estado.perfis = [{ nome: perfil.nome, usuario: perfil.usuario, foto: foto?.arquivo || "", origem: chave, quando: new Date().toISOString() }, ...(this.estado.perfis || [])].slice(0, 30);
    await this.salvar();
    return perfil;
  }

  // Troca só a foto de um bot já criado (o Bot API não tem esse método).
  async trocarFotoBot({ usuario, foto } = {}) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    const arroba = String(usuario || "").replace(/^@/, "");
    if (!/^[A-Za-z][A-Za-z0-9_]{2,29}bot$/i.test(arroba)) throw falha("Informe o @ do bot.", 400, "USUARIO");
    const caminho = await this.caminhoDaFoto(foto);
    if (!caminho) throw falha("Envie a foto do perfil.", 400, "FOTO");
    const pai = await client.getInputEntity("BotFather");
    const ultimoId = async () => (await client.getMessages(pai, { limit: 1 }))[0]?.id || 0;
    const esperarResposta = async (desde, limiteMs = 15000) => {
      const inicio = Date.now();
      while (Date.now() - inicio < limiteMs) {
        const msgs = await client.getMessages(pai, { limit: 8 });
        const novas = msgs.filter((m) => m.id > desde && !m.out).sort((a, b) => a.id - b.id);
        if (novas.length) return novas[novas.length - 1];
        await espera(1100);
      }
      return null;
    };
    const r = await subirFotoBotFather({ client, pai, arroba, caminho, esperarResposta, ultimoId });
    this.registrar("sistema", r.ok ? `foto de @${arroba} atualizada.` : `foto de @${arroba} não subiu: ${r.resposta}`);
    if (!r.ok) throw falha("O @BotFather não aceitou a foto: " + (r.resposta || "sem resposta"), 502, "FOTO");
    return { ok: true, foto: true };
  }

  // Lixeira do monitor: limpa a telemetria (eventos/logs).
  async limparEventos() {
    const total = this.estado.eventos.length;
    this.estado.eventos = [];
    await this.salvar();
    return { ok: true, apagados: total };
  }

  caminhoExportacao(nome) {
    const limpo = path.basename(String(nome || ""));
    if (!/\.zip$/i.test(limpo)) throw falha("Arquivo inválido.", 400);
    const alvo = path.join(this.pasta, "exportacoes", limpo);
    return alvo;
  }

  // ---------- extração de membros ----------
  async extrairMembros({ chave, rajada = 1000, continuar }) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    const limite = Math.max(100, Math.min(Number(rajada) || 1000, 20000));
    const job = {
      id: randomUUID(), tipo: "membros", situacao: "rodando", origem: chave,
      nomeOrigem: this.nomeDe(chave), total: limite, feito: 0, erros: 0, atual: "",
      criadoEm: new Date().toISOString(), log: [], parar: false,
      delays: { ...this.estado.delays },
    };
    this.jobs.set(job.id, job);
    this.registrar("sistema", `extração de membros iniciada em ${this.nomeDe(chave)}.`);
    this.rodarMembros(job, limite, continuar).catch((e) => {
      job.situacao = "erro"; job.erro = e.message;
      this.registrar("erro", `membros: ${e.message}`);
    });
    return this.verJob(job.id);
  }

  async rodarMembros(job, limite, continuar) {
    const client = this.client;
    const entity = await client.getEntity(this.peer(job.origem));
    const linhas = [["id", "nome", "usuario", "telefone"].join(",")];
    let n = 0;
    try {
      for await (const u of client.iterParticipants(entity, { limit: limite })) {
        if (job.parar) { job.situacao = "parado"; break; }
        const nome = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username || "";
        linhas.push([u.id, JSON.stringify(nome), u.username ? "@" + u.username : "", u.phone ? "+" + u.phone : ""].join(","));
        n++;
        job.feito = n;
        job.atual = nome;
        if (n % 200 === 0) job.log.unshift({ quando: new Date().toISOString(), ok: true, texto: `${n} membros lidos` });
      }
    } catch (e) {
      job.erros++;
      job.log.unshift({ quando: new Date().toISOString(), ok: false, texto: e.message });
      if (/CHAT_ADMIN_REQUIRED|CHANNEL_PRIVATE|PARTICIPANT/.test(e.message)) job.aviso = "A lista de membros está oculta — o Telegram só libera para admin.";
    }
    const nomeCsv = `membros-${this.nomeDe(job.origem).replace(/[\\/:*?"<>|]+/g, "_").slice(0, 30) || "grupo"}-${job.id.slice(0, 6)}.csv`;
    await fs.mkdir(path.join(this.pasta, "exportacoes"), { recursive: true });
    await fs.writeFile(path.join(this.pasta, "exportacoes", nomeCsv), linhas.join("\n"), "utf8");
    job.arquivo = nomeCsv;
    job.total = Math.max(n, 1);
    if (job.situacao === "rodando") job.situacao = "concluido";
    this.registrar("sistema", `extração de membros: ${n} contatos de ${this.nomeDe(job.origem)}.`);
  }

  // ---------- funis de bots ----------
  async listarBots() {
    const lista = await this.listarDialogs();
    return lista.filter((d) => d.tipo === "bot");
  }

  async capturarFunil({ chave, limite = 200 }) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    const peer = this.peer(chave);
    const msgs = await client.getMessages(peer, { limit: Math.max(10, Math.min(Number(limite) || 200, 1000)) });
    const passos = [];
    for (const m of msgs) {
      const botoes = [];
      if (m.replyMarkup instanceof Api.ReplyInlineMarkup) {
        for (const linha of m.replyMarkup.rows || []) {
          for (const b of linha.buttons || []) {
            botoes.push({ texto: b.text || "", url: b.url || "", dados: b.data ? Buffer.from(b.data).toString("base64") : "" });
          }
        }
      }
      const tipo = tipoDaMensagem(m);
      if (!m.message && !botoes.length && !tipo) continue;
      passos.push({ id: m.id, texto: (m.message || "").slice(0, 500), tipo, deBot: !m.out, botoes, data: new Date(Number(m.date) * 1000).toISOString() });
    }
    const funil = {
      id: randomUUID(),
      bot: this.nomeDe(chave),
      chave,
      passos: passos.length,
      criadoEm: new Date().toISOString(),
      conteudo: passos,
    };
    this.estado.funis.unshift({ ...funil, conteudo: undefined });
    this.estado.funis = this.estado.funis.slice(0, 40);
    await fs.mkdir(path.join(this.pasta, "funis"), { recursive: true });
    await fs.writeFile(path.join(this.pasta, "funis", `${funil.id}.json`), JSON.stringify(funil, null, 1), "utf8");
    await this.salvar();
    this.registrar("sistema", `funil de ${funil.bot} capturado: ${passos.length} passos.`);
    return { funil: { ...funil, conteudo: undefined } };
  }

  // ---------- percorrer funil (clica cada botão e guarda a resposta) ----------
  // Abre a conversa do bot, manda /start e vai clicando cada botão de cada
  // mensagem. Para percorrer o próximo botão do mesmo menu, volta ao começo
  // com outro /start. Devolve raiz + ramos: cada ramo é um caminho de botões
  // com as respostas daquele caminho (plano 1, plano 2, plano 3...).
  // Dispara o percurso como tarefa de fundo (a tela acompanha pelo job).
  async iniciarPercorrerFunil(corpo = {}) {
    const chave = String(corpo.chave || "");
    if (!chave) throw falha("Escolha um bot para percorrer.");
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    if (this.tipoDe(chave) !== "bot") throw falha("Só dá para percorrer o funil de uma conversa de bot.", 400, "NAO_BOT");
    if ([...this.jobs.values()].some((j) => j.tipo === "funil" && j.situacao === "rodando")) {
      throw falha("Já existe um funil sendo percorrido. Espere terminar.", 409, "OCUPADO");
    }
    const job = {
      id: randomUUID(), tipo: "funil", situacao: "rodando", origem: chave,
      nomeOrigem: this.nomeDe(chave), total: 0, feito: 0, erros: 0, atual: "abrindo o bot",
      criadoEm: new Date().toISOString(), log: [], parar: false,
      delays: { ...this.estado.delays },
    };
    this.jobs.set(job.id, job);
    this.registrar("sistema", `percorrendo os botões do funil de ${this.nomeDe(chave)}…`);
    this.percorrerFunil({
      chave,
      profundidade: corpo.profundidade,
      cliques: corpo.cliques,
      pausa: corpo.pausa,
      job,
    }).then((r) => {
      job.funil = r.funil;
      job.atual = "concluído";
    }).catch((e) => {
      job.situacao = "erro";
      job.erro = e.message;
      this.registrar("erro", `funil de ${job.nomeOrigem}: ${e.message}`);
    }).finally(() => {
      if (job.situacao === "rodando") job.situacao = "concluido";
    });
    return this.verJob(job.id);
  }

  async percorrerFunil({ chave, profundidade = 3, cliques = 30, pausa = 1.6, job = null } = {}) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    if (this.tipoDe(chave) !== "bot") throw falha("Só dá para percorrer o funil de uma conversa de bot.", 400, "NAO_BOT");
    const peer = this.peer(chave);
    const profMax = Math.max(1, Math.min(Number(profundidade) || 3, 5));
    const teto = Math.max(4, Math.min(Number(cliques) || 30, 120));
    const pausaMs = Math.max(600, Math.min(Number(pausa) || 1.6, 6) * 1000);
    const limite = Date.now() + (job ? 360000 : 170000);
    let enviados = 0, clicados = 0, ultimo = 0;
    let raizCache = null;
    const mexidos = new Set();
    const raizViva = () => !!raizCache && !mexidos.has(raizCache.msgId);
    const ramos = [];
    const refs = new Map();
    const arquivosPorMsg = new Map();
    const marcar = (texto) => {
      if (!job) return;
      job.atual = texto;
      job.feito = clicados;
      job.total = teto;
    };

    const item = (m) => {
      const botoes = [];
      if (m.replyMarkup instanceof Api.ReplyInlineMarkup) {
        for (const linha of m.replyMarkup.rows || []) {
          for (const b of linha.buttons || []) {
            botoes.push({ texto: b.text || "", url: b.url || "", dados: b.data ? Buffer.from(b.data).toString("base64") : "" });
          }
        }
      }
      const tipo = tipoDaMensagem(m);
      refs.set(m.id, m);
      return { msgId: m.id, texto: String(m.message || "").slice(0, 800), midia: tipo === "texto" ? "" : tipo, botoes, arquivos: arquivosPorMsg.get(m.id) || [] };
    };
    // Baixa a mídia de cada mensagem capturada (foto/vídeo/áudio) para o fluxo ficar completo.
    const baixarMidias = async (itens) => {
      for (const i of itens) {
        if (!i.midia || (i.arquivos && i.arquivos.length) || arquivosPorMsg.has(i.msgId)) continue;
        const m = refs.get(i.msgId);
        if (!m || !m.media) continue;
        const ext = { foto: "jpg", video: "mp4", gif: "mp4", audio: "mp3", voz: "ogg", sticker: "webp" }[i.midia] || "bin";
        try {
          await fs.mkdir(this.pastaMidiasFunil(), { recursive: true });
          const destino = path.join(this.pastaMidiasFunil(), `${m.id}.${ext}`);
          await client.downloadMedia(m, { outputFile: destino });
          const st = await fs.stat(destino).catch(() => null);
          if (st && st.size > 200) arquivosPorMsg.set(i.msgId, [path.basename(destino)]);
        } catch {}
      }
      return itens;
    };
    const daConversa = (msgs) => msgs.filter((m) => !m.out).map(item).filter((i) => i.texto || i.midia || i.botoes.length);

    const lerNovas = async (desde, esperaMax = 7000) => {
      const inicio = Date.now();
      let achadas = [];
      while (Date.now() - inicio < esperaMax) {
        const lote = await client.getMessages(peer, { limit: 12 });
        achadas = lote.filter((m) => m.id > desde && !m.out).sort((a, b) => a.id - b.id);
        if (achadas.length) break;
        await espera(700);
      }
      if (achadas.length) {
        const calma = Date.now() + 900;
        while (Date.now() < calma) {
          await espera(450);
          const lote = await client.getMessages(peer, { limit: 12 });
          const vistos = new Set(achadas.map((m) => m.id));
          for (const m of lote.filter((x) => x.id > desde && !x.out).sort((a, b) => a.id - b.id)) if (!vistos.has(m.id)) achadas.push(m);
        }
      }
      if (achadas.length) ultimo = Math.max(ultimo, achadas[achadas.length - 1].id);
      if (achadas.length) await baixarMidias(achadas.map(item));
      return achadas;
    };

    const iniciar = async () => {
      await espera(pausaMs);
      marcar("abrindo o bot (/start)");
      let env;
      try {
        env = await client.sendMessage(peer, { message: "/start" });
      } catch (e) {
        const seg = segundosDeFlood(e);
        if (seg) throw falha("O Telegram pediu pausa de " + Math.max(1, Math.ceil(seg / 60)) + " min antes de reabrir este bot (proteção anti-flood). O funil que já está salvo continua válido — tente percorrer de novo depois desse tempo.", 429, "FLOOD_WAIT");
        throw e;
      }
      enviados++;
      ultimo = Math.max(ultimo, env.id);
      const itens = daConversa(await lerNovas(env.id));
      const alvo = botoesDe(itens);
      if (alvo) raizCache = { itens, msgId: alvo.msg.msgId };
      return itens;
    };

    const botoesDe = (itens) => {
      for (let i = itens.length - 1; i >= 0; i--) {
        const clicaveis = itens[i].botoes.map((x, indice) => ({ ...x, indice })).filter((x) => x.dados && !x.url);
        if (clicaveis.length) return { msg: itens[i], clicaveis };
      }
      return null;
    };

    const clicar = async (alvo, k, conta = true) => {
      const b = alvo.clicaveis[k];
      marcar("clicando em " + b.texto.slice(0, 40));
      let resposta = null;
      try {
        resposta = await client.invoke(new Api.messages.GetBotCallbackAnswer({
          peer,
          msgId: alvo.msg.msgId,
          data: Buffer.from(b.dados, "base64"),
        }));
      } catch (e) {
        const seg = segundosDeFlood(e);
        if (seg) throw falha("O Telegram pediu pausa de " + Math.max(1, Math.ceil(seg / 60)) + " min antes de continuar este bot (proteção anti-flood). O que já foi percorrido está salvo.", 429, "FLOOD_WAIT");
        throw e;
      }
      if (resposta && resposta.message) mexidos.add(alvo.msg.msgId);
      if (conta) clicados++;
      await espera(pausaMs);
      let itens = daConversa(await lerNovas(ultimo));
      if (!itens.length) {
        // Alguns bots editam a própria mensagem em vez de mandar outra.
        const [atual] = await client.getMessages(peer, { ids: [alvo.msg.msgId] });
        if (atual && !atual.out) {
          const agora = item(atual);
          if (agora.texto !== alvo.msg.texto) {
            mexidos.add(alvo.msg.msgId);
            ultimo = Math.max(ultimo, atual.id);
            itens = [agora];
          }
        }
      }
      return itens;
    };

    const irPara = async (caminho) => {
      let itens = raizViva() ? raizCache.itens : await iniciar();
      for (const passo of caminho) {
        const alvo = botoesDe(itens);
        if (!alvo || !alvo.clicaveis[passo.clique]) return null;
        itens = await clicar(alvo, passo.clique, false);
      }
      return itens;
    };

    const parar = () => clicados >= teto || enviados >= teto + 4 || Date.now() > limite;
    const montar = async (extra = {}) => {
      // Mensagem que veio como edição (ou fora do lote lido) não passou pelo
      // download na hora certa: se o arquivo já está na pasta, liga ele aqui.
      const completar = async (lista) => {
        for (const m of lista || []) {
          if (!m.midia || (m.arquivos || []).length) continue;
          const ext = { foto: "jpg", video: "mp4", gif: "mp4", audio: "mp3", voz: "ogg", sticker: "webp" }[m.midia] || "bin";
          const nome = `${m.msgId}.${ext}`;
          const st = await fs.stat(path.join(this.pastaMidiasFunil(), nome)).catch(() => null);
          if (st && st.size > 200) m.arquivos = [nome];
        }
      };
      await completar(raiz);
      for (const r of ramos) await completar(r.respostas);
      const total = raiz.length + ramos.reduce((n, r) => n + r.respostas.length, 0);
      const comMidia = [...raiz, ...ramos.flatMap((r) => r.respostas || [])].filter((m) => (m.arquivos || []).length).length;
      const funil = {
        id: randomUUID(),
        bot: this.nomeDe(chave),
        chave,
        percorrido: true,
        passos: total,
        midias: comMidia,
        raiz,
        ramos,
        resumo: { ramos: ramos.length, cliques: clicados, mensagens: total, midias: comMidia, profundidade: profMax, iniciados: enviados },
        criadoEm: new Date().toISOString(),
        ...extra,
      };
      this.estado.funis.unshift({ id: funil.id, bot: funil.bot, chave, passos: total, midias: comMidia, percorrido: true, ramos: ramos.length, parcial: !!extra.parcial, criadoEm: funil.criadoEm });
      this.estado.funis = this.estado.funis.slice(0, 40);
      await fs.mkdir(path.join(this.pasta, "funis"), { recursive: true });
      await fs.writeFile(path.join(this.pasta, "funis", `${funil.id}.json`), JSON.stringify(funil, null, 1), "utf8");
      await this.salvar();
      this.registrar("sistema", `funil de ${funil.bot} percorrido: ${ramos.length} caminhos, ${total} mensagens, ${clicados} cliques${extra.parcial ? " (parcial)" : ""}.`);
      if (job) { job.ramos = ramos.length; job.mensagens = total; job.funil = funil; }
      return { ok: true, funil };
    };

    const raiz = await iniciar();
    if (!raiz.length) throw falha("O bot não respondeu ao /start. Abra a conversa, mande /start e tente de novo.", 504, "SEM_RESPOSTA");
    const fila = [{ caminho: [], prof: 0, itens: raiz }];
    try {
      while (fila.length && !parar()) {
        const no = fila.shift();
        const itens = no.itens || (await irPara(no.caminho));
        if (!itens) continue;
        const alvo = botoesDe(itens);
        if (!alvo) continue;
        for (let k = 0; k < alvo.clicaveis.length; k++) {
          if (parar()) break;
          const base = k === 0 ? itens : await irPara(no.caminho);
          const a = base && botoesDe(base);
          if (!a || !a.clicaveis[k]) continue;
          const respostas = await clicar(a, k);
          const passo = {
            mensagem: a.msg.texto.slice(0, 240),
            indice: a.clicaveis[k].indice,
            texto: a.clicaveis[k].texto,
            clique: k,
          };
          const caminho = [...no.caminho, passo];
          ramos.push({ caminho, respostas, estado: respostas.length ? "concluído" : "sem resposta visível" });
          if (job) job.ramos = ramos.length;
          if (no.prof + 1 < profMax && respostas.length && botoesDe(respostas)) {
            fila.push({ caminho, prof: no.prof + 1, itens: null });
          }
        }
      }
    } catch (e) {
      // Interrompeu no meio (flood, conexão): guarda o que já foi percorrido
      // para o dono não perder o trabalho e poder continuar depois.
      const seg = segundosDeFlood(e);
      const aviso = seg
        ? "O Telegram pediu pausa de " + Math.max(1, Math.ceil(seg / 60)) + " min (proteção anti-flood) antes de reabrir este bot."
        : e.message;
      if (ramos.length) {
        await montar({ parcial: true, aviso }).catch(() => {});
        throw falha(aviso + " O que já foi percorrido ficou salvo (" + ramos.length + " caminhos).", e.status || 502, e.codigo || "PARCIAL");
      }
      throw falha(aviso, e.status || 502, e.codigo || "TG");
    }

    return montar();
  }

  // ---------- criação de bot no @BotFather ----------
  // Conversa com o BotFather usando a conta já conectada: /newbot, nome, @usuário e,
  // se o @ estiver em uso, varia o fim (letra, número) até passar. Depois sobe a foto
  // do perfil e aplica nome, descrição e "sobre" pelo Bot API.
  async criarBotBotFather({ nome, usuario, descricao = "", sobre = "", foto = "", origem = "", tentativas = 8 }) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    const nomePedido = nomeBotAceito(nome);
    if (nomePedido.replace(/\s+/g, "").length < 3) throw falha("O nome do bot precisa ter pelo menos 3 letras.");
    const arrobaPedido = arrobaBotAceita(usuario || nome);
    const pai = await client.getInputEntity("BotFather");
    const passos = [];
    const marcar = (texto, ok = true) => passos.push({ quando: new Date().toISOString(), ok, texto });

    const ultimoId = async () => {
      const m = await client.getMessages(pai, { limit: 1 });
      return m[0]?.id || 0;
    };
    const esperarResposta = async (desde, limiteMs = 15000) => {
      const inicio = Date.now();
      while (Date.now() - inicio < limiteMs) {
        const msgs = await client.getMessages(pai, { limit: 8 });
        const novas = msgs.filter((m) => m.id > desde && !m.out).sort((a, b) => a.id - b.id);
        if (novas.length) return novas[novas.length - 1];
        await espera(1100);
      }
      return null;
    };

    // O pedido primeiro; se o par nome/@ não passar, entra letra e depois número no fim.
    const sufixos = ["", ..."abcdefghijklmnopqrstuvwxyz".split(""), ..."123456789".split(""), "aa", "ab", "ac", "ad", "ae"];
    const raizArroba = arrobaPedido.replace(/bot$/i, "");
    const raizNome = nomePedido.slice(0, 56);
    let arroba = "";
    let nomeBot = "";
    let token = "";
    let ultimaRecusa = "";

    for (let i = 0; i < Math.min(sufixos.length, Math.max(1, Number(tentativas) || 8)) && !token; i++) {
      const extra = sufixos[i];
      const candidatoArroba = raizArroba.slice(0, 28) + extra + "Bot";
      const candidatoNome = nomeBotAceito(raizNome, extra);
      if (!/^[A-Za-z][A-Za-z0-9_]{2,29}bot$/i.test(candidatoArroba)) continue;

      await client.sendMessage(pai, { message: "/cancel" }).catch(() => {});
      await espera(700);
      let base = await ultimoId();
      await client.sendMessage(pai, { message: "/newbot" });
      const r1 = await esperarResposta(base);
      if (!r1) throw falha("O @BotFather não respondeu ao /newbot. Tente de novo em alguns segundos.", 504, "SEM_RESPOSTA");
      if (/too many|flood/i.test(r1.message || "")) throw falha("O Telegram pediu para esperar antes de criar outro bot.", 429, "FLOOD");
      marcar("BotFather pediu o nome do bot.");
      base = r1.id;

      await client.sendMessage(pai, { message: candidatoNome });
      const r2 = await esperarResposta(base);
      if (!r2) throw falha("O @BotFather não respondeu ao nome do bot.", 504, "SEM_RESPOSTA");
      base = r2.id;
      if (!/username|usuario|usuário|@/i.test(r2.message || "")) {
        ultimaRecusa = String(r2.message || "").split("\n").filter((l) => l.trim()).slice(-1)[0] || "nome recusado";
        marcar("Nome “" + candidatoNome + "” recusado — tento com " + (sufixos[i + 1] || "outra variação") + ".", false);
        continue;
      }
      marcar("Nome aceito: " + candidatoNome + ".");

      await client.sendMessage(pai, { message: candidatoArroba });
      const r3 = await esperarResposta(base, 22000);
      if (!r3) throw falha("O @BotFather não respondeu ao @ do bot.", 504, "SEM_RESPOSTA");
      const achado = (String(r3.message || "").match(/\b(\d{6,12}:[A-Za-z0-9_-]{30,})\b/) || [])[1];
      if (!achado) {
        const recado = String(r3.message || "").replace(/\s+/g, " ").slice(0, 220);
        const tomado = /already taken|já.*(usado|existe)|occupied|invalid/i.test(recado);
        if (!tomado) throw falha("BotFather respondeu: " + recado, 409, "BOTFATHER");
        ultimaRecusa = "@" + candidatoArroba + " já existe";
        marcar("@" + candidatoArroba + " em uso — tento " + (sufixos[i + 1] ? "com “" + sufixos[i + 1] + "”" : "outra variação") + ".", false);
        continue;
      }
      token = achado;
      arroba = candidatoArroba;
      nomeBot = candidatoNome;
    }
    if (!token) {
      throw falha("O @BotFather recusou todas as variações do nome e do @." + (ultimaRecusa ? " Último aviso: " + ultimaRecusa : ""), 409, "USUARIO");
    }
    marcar("Bot criado: @" + arroba + ".");
    this.registrar("sistema", `bot criado no @BotFather: @${arroba} (${nomeBot}).`);

    // Foto: o Bot API não troca a foto de bot; é pelo @BotFather (/setuserpic).
    let fotoOk = null;
    let fotoAviso = "";
    if (foto) {
      try {
        const caminho = await this.caminhoDaFoto(foto);
        if (caminho) {
          const envio = await subirFotoBotFather({ client, pai, arroba, caminho, esperarResposta, ultimoId });
          fotoOk = envio.ok;
          fotoAviso = envio.ok ? "" : envio.resposta;
        }
      } catch (e) {
        fotoOk = false;
        fotoAviso = e.message;
      }
      marcar(fotoOk ? "Foto de perfil aplicada." : "Bot criado; a foto não subiu: " + (fotoAviso || "sem resposta"), !!fotoOk);
    }

    // Nome, descrição e sobre pelo Bot API (mais confiável que refazer a conversa).
    const config = [];
    const api = (metodo, campo, valor) => {
      if (!valor) return null;
      const url = `https://api.telegram.org/bot${token}/${metodo}?${campo}=${encodeURIComponent(String(valor).slice(0, 500))}`;
      return fetch(url).then((r) => r.json()).catch(() => null);
    };
    if (nomeBot) config.push(api("setMyName", "name", nomeBot));
    if (descricao) config.push(api("setMyDescription", "description", descricao));
    if (sobre) config.push(api("setMyShortDescription", "short_description", sobre));
    const respostas = (await Promise.all(config)).filter(Boolean);
    if (respostas.length) marcar(respostas.every((r) => r.ok) ? "Nome e descrição aplicados." : "Bot criado. Alguns textos não foram aplicados.", respostas.every((r) => r.ok));

    const bot = {
      id: randomUUID(),
      nome: nomeBot,
      usuario: arroba,
      token,
      link: "https://t.me/" + arroba,
      foto: fotoOk === true,
      origem: String(origem || ""),
      criadoEm: new Date().toISOString(),
    };
    this.estado.botsCriados = [bot, ...(this.estado.botsCriados || [])].slice(0, 50);
    await this.salvar();
    this.dialogs = null;
    await this.listarDialogs(true).catch(() => {});
    return { ok: true, bot, passos, foto: fotoOk };
  }

  listaBotsCriados() {
    return this.estado.botsCriados || [];
  }

  // Últimas mensagens trocadas com o @BotFather (para conferir o que ele respondeu).
  async conversaBotFather(limite = 20) {
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    const pai = await client.getInputEntity("BotFather");
    const msgs = await client.getMessages(pai, { limit: Math.min(50, Math.max(1, Number(limite) || 20)) });
    return msgs.slice().reverse().map((m) => ({
      id: m.id,
      meu: !!m.out,
      quando: m.date ? new Date(m.date * 1000).toISOString() : "",
      texto: String(m.message || "").slice(0, 800),
    }));
  }

  // ---------- delays de segurança ----------
  async definirDelays(corpo) {
    const preset = String(corpo.preset || "").toLowerCase();
    const base = PRESETS[preset] || this.estado.delays;
    const num = (v, alt) => (Number.isFinite(Number(v)) ? Number(v) : alt);
    this.estado.delays = {
      preset: PRESETS[preset] ? preset : (base.preset || "equilibrado"),
      action_min: num(corpo.action_min, base.action_min),
      action_max: num(corpo.action_max, base.action_max),
      copy_min: num(corpo.copy_min, base.copy_min),
      copy_max: num(corpo.copy_max, base.copy_max),
      download_min: num(corpo.download_min, base.download_min),
      download_max: num(corpo.download_max, base.download_max),
    };
    await this.salvar();
    this.registrar("sistema", `delays de segurança: ${this.estado.delays.preset} (cópias ${this.estado.delays.copy_min}–${this.estado.delays.copy_max}s).`);
    return this.estado.delays;
  }

  // ---------- espelho 24/7 ----------
  async salvarRegra(corpo) {
    const regra = {
      id: corpo.id || randomUUID(),
      nome: String(corpo.nome || "regra").slice(0, 60),
      origens: (corpo.origens || corpo.fontes || []).filter(Boolean),
      destinos: (corpo.destinos || []).filter(Boolean),
      cabecalho: String(corpo.cabecalho || ""),
      rodape: String(corpo.rodape || ""),
      pausa: Math.max(0.5, Number(corpo.pausa) || 1.5),
      tipos: (corpo.tipos || TIPOS).map((t) => ANALISE[t] || t).filter(Boolean),
      links: String(corpo.links || corpo.substituir_links || corpo.substituirLinks || ""),
      mencoes: String(corpo.mencoes || corpo.substituir_mencoes || corpo.substituirMencoes || ""),
      semLegenda: !!(corpo.semLegenda ?? corpo.remover_legenda ?? corpo.removerLegenda),
      sincronizar: !!corpo.sincronizar,
      silencioso: !!corpo.silencioso,
      ativo: corpo.ativo !== false,
      criadoEm: new Date().toISOString(),
      copiados: 0,
      falhas: 0,
    };
    if (!regra.origens.length || !regra.destinos.length) throw falha("Preencha o nome e escolha pelo menos 1 origem e 1 destino.");
    const i = this.estado.regras.findIndex((r) => r.id === regra.id);
    if (i >= 0) this.estado.regras[i] = { ...this.estado.regras[i], ...regra };
    else this.estado.regras.unshift(regra);
    await this.salvar();
    this.ouvirEspelho();
    this.registrar("sistema", `regra "${regra.nome}" salva e ativa (${regra.origens.length} → ${regra.destinos.length}).`);
    return regra;
  }

  async removerRegra(id) {
    this.estado.regras = this.estado.regras.filter((r) => r.id !== id);
    await this.salvar();
    return { ok: true };
  }

  async testarRegra(id) {
    const regra = this.estado.regras.find((r) => r.id === id);
    if (!regra) throw falha("Regra não encontrada.", 404);
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    let enviados = 0;
    for (const origem of regra.origens) {
      const r = await this.analisar({ chave: origem, limite: 20, tipos: regra.tipos });
      const um = r.itens[0];
      if (!um) continue;
      for (const destino of regra.destinos) {
        try {
          await this.copiarUma(regra, origem, um.id, destino);
          enviados++;
        } catch (e) {
          this.registrar("erro", `teste ${regra.nome}: ${e.message}`);
        }
      }
    }
    return { ok: true, sent: enviados };
  }

  async resetarFalhas(id) {
    const regra = this.estado.regras.find((r) => r.id === id);
    if (!regra) throw falha("Regra não encontrada.", 404);
    regra.falhas = 0;
    await this.salvar();
    return { ok: true };
  }

  ouvirEspelho() {
    if (!this.client || this.espelhoLigado) return;
    this.espelhoLigado = true;
    this.client.addEventHandler((evento) => {
      this.espelhar(evento.message).catch((e) => this.registrar("erro", "espelho: " + e.message));
    }, new NewMessage({}));
    this.client.addEventHandler((evento) => {
      this.sincronizarEdicao(evento.message).catch(() => {});
    }, new EditedMessage({}));
  }

  chaveDaMensagem(m) {
    const peer = m.peerId;
    if (peer instanceof Api.PeerChannel) return `canal:${peer.channelId}`;
    if (peer instanceof Api.PeerChat) return `grupo:${peer.chatId}`;
    return "";
  }

  async copiarUma(regra, origemChave, id, destinoChave) {
    const client = this.client;
    const [origem] = await client.getMessages(this.peer(origemChave), { ids: [id] });
    if (!origem) throw falha("mensagem não encontrada");
    const tipo = tipoDaMensagem(origem);
    const texto = regra.semLegenda ? "" : trocarTexto(origem.message || "", regra);
    const partes = [regra.cabecalho, texto, regra.rodape].map((t) => (t || "").trim()).filter(Boolean);
    let alvo;
    if (this.protegida(origemChave) || origem.noforwards) {
      // Canal protegido ou mensagem marcada como não encaminhável: cópia própria.
      alvo = await this.copiarMensagem(origem, destinoChave, { legenda: partes.join("\n\n"), silencioso: regra.silencioso });
    } else try {
      const enviado = await client.forwardMessages(this.peer(destinoChave), { messages: [origem], dropAuthor: true, silent: regra.silencioso });
      alvo = Array.isArray(enviado) ? enviado[0] : enviado;
      if (alvo && partes.length) await client.editMessage(this.peer(destinoChave), { message: alvo.id, text: partes.join("\n\n") }).catch(() => {});
    } catch (e) {
      if (!RESTRITO.test(e.message || "")) throw e;
      alvo = await this.copiarMensagem(origem, destinoChave, { legenda: partes.join("\n\n"), silencioso: regra.silencioso });
    }
    if (alvo && regra.sincronizar) {
      this.copias.set(`${regra.id}:${origemChave}:${id}`, { destino: destinoChave, id: alvo.id, regra: regra.id, origem: origemChave, msg: id });
    }
    regra.copiados = Number(regra.copiados || 0) + 1;
    this.registrar("copia", `espelho ${regra.nome}: ${this.nomeDe(origemChave)} → ${this.nomeDe(destinoChave)} (${ROTULO[tipo] || tipo})`);
    return alvo;
  }

  async espelhar(m) {
    if (!m || m.out || m.editDate) return;
    const chave = this.chaveDaMensagem(m);
    if (!chave) return;
    const tipo = tipoDaMensagem(m);
    for (const regra of this.estado.regras.filter((r) => r.ativo && r.origens.includes(chave))) {
      if (!tipo || !regra.tipos.includes(tipo)) continue;
      for (const destino of regra.destinos) {
        try {
          await this.copiarUma(regra, chave, m.id, destino);
        } catch (e) {
          regra.falhas = Number(regra.falhas || 0) + 1;
          this.registrar("erro", `espelho ${regra.nome} → ${this.nomeDe(destino)}: ${e.message}`);
        }
        await espera(regra.pausa * 1000);
      }
      await this.salvar();
    }
  }

  async sincronizarEdicao(m) {
    if (!m) return;
    const chave = this.chaveDaMensagem(m);
    if (!chave) return;
    for (const regra of this.estado.regras.filter((r) => r.ativo && r.sincronizar && r.origens.includes(chave))) {
      const copia = this.copias.get(`${regra.id}:${chave}:${m.id}`);
      if (!copia) continue;
      const texto = regra.semLegenda ? "" : trocarTexto(m.message || "", regra);
      const partes = [regra.cabecalho, texto, regra.rodape].map((t) => (t || "").trim()).filter(Boolean);
      await this.client.editMessage(this.peer(copia.destino), { message: copia.id, text: partes.join("\n\n") || "\u200b" }).catch(() => {});
    }
  }

  async historicoRegra(id, { limite, quantos, desde } = {}) {
    const regra = this.estado.regras.find((r) => r.id === id);
    if (!regra) throw falha("Regra não encontrada.", 404);
    const client = await this.conectar();
    if (!client) throw falha("Conecte sua conta do Telegram primeiro.", 401, "SEM_CONTA");
    const total = Math.max(1, Math.min(Number(limite || quantos) || 100, 3000));
    const porOrigem = Math.ceil(total / regra.origens.length);
    const corte = desde ? Number(desde) : 0;
    const itens = [];
    for (const origem of regra.origens) {
      const r = await this.analisar({ chave: origem, limite: porOrigem, tipos: regra.tipos });
      for (const it of r.itens) {
        if (corte && new Date(it.data).getTime() / 1000 < corte) continue;
        itens.push({ origem, id: it.id });
      }
    }
    if (!itens.length) return { ok: true, enviados: 0, erros: 0, job: null };
    const job = {
      id: randomUUID(), tipo: "envio", situacao: "rodando", origem: itens[0].origem,
      nomeOrigem: this.nomeDe(itens[0].origem), destinos: regra.destinos,
      ids: itens.map((i) => i.id), total: itens.length * regra.destinos.length,
      feito: 0, erros: 0, atual: "", criadoEm: new Date().toISOString(), log: [], parar: false,
      mensagens: [], cabecalho: regra.cabecalho, rodape: regra.rodape, botao: null,
      pausa: regra.pausa, legenda: regra.semLegenda ? "nenhuma" : "original",
      silencioso: regra.silencioso, tipos: regra.tipos, delays: { ...this.estado.delays },
      regra: regra.id,
    };
    this.jobs.set(job.id, job);
    this.registrar("sistema", `cópia de histórico da regra "${regra.nome}": ${itens.length} mídias.`);
    this.rodarJob(job).catch((e) => {
      job.situacao = "erro"; job.erro = e.message;
    });
    return { ok: true, job: this.verJob(job.id) };
  }
}

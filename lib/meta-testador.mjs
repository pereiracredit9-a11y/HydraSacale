// Convite de testador do app feito pelo servidor, com a sessão do administrador.
// É isso que permite convidar as contas criadas por QUALQUER usuário: o cookie do
// Facebook do dono do app fica cifrado aqui (AES-256-GCM) e nunca volta para a tela.
// O endpoint é o mesmo que o Gerenciador de Apps usa na tela de Funções.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const ORIGEM = 'https://developers.facebook.com';
const ARQUIVO_CHAVE = 'meta.chave';
const ARQUIVO = 'meta-testador.json';
const DIR_PADRAO = 'dados';
const HANDLE = /^[a-z0-9._]{1,30}$/;
const APP = /^\d{6,32}$/;

const falha = (mensagem, status = 400) => Object.assign(Error(mensagem), { status });

async function chaveLocal(dir) {
  const arquivo = path.join(dir, ARQUIVO_CHAVE);
  try {
    const bruto = await fs.readFile(arquivo);
    if (bruto.length === 32) return bruto;
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  const nova = crypto.randomBytes(32);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(arquivo, nova, { mode: 0o600 });
  return nova;
}

async function cifrar(valor, dir) {
  if (!valor) return '';
  const chave = await chaveLocal(dir);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', chave, iv);
  const dados = Buffer.concat([cipher.update(String(valor), 'utf8'), cipher.final()]);
  return `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${dados.toString('base64')}`;
}

async function decifrar(pacote, dir) {
  const partes = String(pacote || '').split(':');
  if (partes.length !== 4 || partes[0] !== 'v1') return '';
  try {
    const chave = await chaveLocal(dir);
    const decipher = crypto.createDecipheriv('aes-256-gcm', chave, Buffer.from(partes[1], 'base64'));
    decipher.setAuthTag(Buffer.from(partes[2], 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(partes[3], 'base64')), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

// O cookie colado pode vir como "Cookie: a=b; c=d", com quebras de linha ou em várias
// linhas do DevTools. Só os pares k=v importam.
export function cookieLimpo(bruto) {
  const texto = String(bruto || '')
    .replace(/^\s*cookie\s*:\s*/i, '')
    .replace(/[\r\n]+/g, '; ')
    .replace(/;\s*;/g, ';');
  const pares = [];
  for (const parte of texto.split(';')) {
    const corte = parte.indexOf('=');
    if (corte < 1) continue;
    const nome = parte.slice(0, corte).trim();
    const valor = parte.slice(corte + 1).trim();
    if (!/^[A-Za-z_][\w.-]{0,64}$/.test(nome) || !valor || /\s/.test(valor)) continue;
    pares.push(`${nome}=${valor}`);
  }
  return pares.join('; ');
}

export function tokenDaPagina(html) {
  const achados = [
    /name="fb_dtsg"[^>]*value="([^"]+)"/i,
    /"DTSGInitData"[^}]*?"token":"([^"]+)"/i,
    /"fb_dtsg":"([^"]+)"/i,
  ];
  for (const re of achados) {
    const m = re.exec(String(html || ''));
    if (m && m[1]) return m[1];
  }
  return '';
}

export const jazoest = (dtsg) => '2' + [...String(dtsg || '')].reduce((soma, letra) => soma + letra.charCodeAt(0), 0);

export class MetaTestador {
  constructor({dir = DIR_PADRAO, fetcher = fetch, appId = process.env.IG_APP_ID || process.env.META_APP_ID || ''} = {}) {
    this.dir = dir;
    this.fetcher = fetcher;
    this.appIdPadrao = APP.test(String(appId || '').trim()) ? String(appId).trim() : '';
  }

  arquivo(nome) {
    return path.join(this.dir, nome);
  }

  async ler() {
    try {
      const bruto = JSON.parse(await fs.readFile(this.arquivo(ARQUIVO), 'utf8'));
      const cookies = await decifrar(bruto.cookies, this.dir);
      if (!cookies) return null;
      return {cookies, appId: bruto.appId || '', em: bruto.em || 0, validoEm: bruto.validoEm || 0};
    } catch (e) {
      if (e.code === 'ENOENT') return null;
      return null;
    }
  }

  async gravar(dados) {
    await fs.mkdir(this.dir, {recursive: true});
    await fs.writeFile(this.arquivo(ARQUIVO), JSON.stringify(dados), {mode: 0o600});
  }

  async status() {
    const atual = await this.ler();
    const appId = this.appIdPadrao || atual?.appId || '';
    return {
      conectado: !!atual,
      appId,
      em: atual?.em || 0,
      validoEm: atual?.validoEm || 0,
      // A tela nunca recebe o cookie: só a confirmação de que existe.
      podeConvidar: !!atual && APP.test(appId),
    };
  }

  async salvar({cookies, appId} = {}) {
    const limpo = cookieLimpo(cookies);
    if (!/(?:^|;\s*)c_user=/.test(limpo) || !/(?:^|;\s*)xs=/.test(limpo)) {
      throw falha('O cookie precisa ter c_user e xs, copiados de developers.facebook.com logado como administrador do app.');
    }
    const app = APP.test(String(appId || '').trim()) ? String(appId).trim() : this.appIdPadrao;
    if (!APP.test(app)) throw falha('Informe o App ID do Instagram (IG_APP_ID).');
    await this.gravar({cookies: await cifrar(limpo, this.dir), appId: app, em: Date.now(), validoEm: 0});
    return this.status();
  }

  async limpar() {
    await fs.rm(this.arquivo(ARQUIVO), {force: true});
    return this.status();
  }

  async paginaDeFuncoes() {
    const atual = await this.ler();
    if (!atual) throw falha('Nenhuma sessão do Facebook salva: cole o cookie do administrador do app.', 409);
    const appId = this.appIdPadrao || atual.appId;
    if (!APP.test(appId)) throw falha('App ID do Instagram ausente: defina IG_APP_ID no servidor.', 409);
    let r;
    try {
      r = await this.fetcher(`${ORIGEM}/apps/${appId}/roles/`, {
        headers: {cookie: atual.cookies, 'accept-language': 'pt-BR,pt;q=0.9'},
        redirect: 'follow',
        signal: AbortSignal.timeout(20000),
      });
    } catch (e) {
      throw falha(`Não consegui falar com o Facebook: ${String(e?.message || e).slice(0, 120)}`, 502);
    }
    const html = await r.text().catch(() => '');
    const noLogin = /\/login\/?(?:\?|$)|login\.facebook\.com/i.test(String(r.url || ''));
    if (noLogin && !tokenDaPagina(html)) {
      throw falha('A sessão do Facebook expirou: copie o cookie de developers.facebook.com de novo.', 409);
    }
    const dtsg = tokenDaPagina(html);
    if (!dtsg) throw falha('O Facebook não devolveu o token da sessão: confirme que este usuário é administrador do app.', 409);
    return {appId, cookies: atual.cookies, dtsg};
  }

  async testar() {
    const {appId, dtsg} = await this.paginaDeFuncoes();
    const atual = await this.ler();
    await this.gravar({...atual, cookies: await cifrar(atual.cookies, this.dir), appId, em: atual.em, validoEm: Date.now()});
    return {ok: true, appId, nota: 'Sessão do Facebook válida para convidar testadores.'};
  }

  async convidar(username) {
    const handle = String(username || '').trim().replace(/^@/, '').toLowerCase();
    if (!HANDLE.test(handle)) throw falha(`@ inválido para convite: "${handle}".`);
    const {appId, cookies, dtsg} = await this.paginaDeFuncoes();
    const corpo = new URLSearchParams();
    corpo.set('fb_dtsg', dtsg);
    corpo.set('jazoest', jazoest(dtsg));
    corpo.set('role', 'instagram testers');
    corpo.set('user_id_or_vanitys[0]', handle);
    let r;
    try {
      r = await this.fetcher(`${ORIGEM}/apps/${appId}/async/instagram/roles/add/`, {
        method: 'POST',
        headers: {
          cookie: cookies,
          'content-type': 'application/x-www-form-urlencoded',
          'x-requested-with': 'XMLHttpRequest',
          'accept-language': 'pt-BR,pt;q=0.9',
        },
        body: corpo.toString(),
        redirect: 'follow',
        signal: AbortSignal.timeout(20000),
      });
    } catch (e) {
      throw falha(`Não consegui enviar o convite: ${String(e?.message || e).slice(0, 120)}`, 502);
    }
    const texto = await r.text().catch(() => '');
    let dados = null;
    try { dados = JSON.parse(texto); } catch { dados = null; }
    const sucesso = dados ? (dados.success === true || dados.payload?.success === true) : /"success"\s*:\s*true/.test(texto);
    if (!sucesso) {
      const motivo = dados && (dados.error || dados.payload?.error || dados.message || dados.payload?.message);
      throw falha(`O Facebook recusou o convite de @${handle}: ${motivo ? String(motivo) : String(texto).slice(0, 160) || `HTTP ${r.status}`}`, 409);
    }
    return {ok: true, handle, appId, nota: `Convite de testador enviado para @${handle}.`};
  }
}

export const META_TESTADOR = {ORIGEM, ARQUIVO, HANDLE};

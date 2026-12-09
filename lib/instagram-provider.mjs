import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { InstagramPublisher, corpoContainer } from './instagram-publisher.mjs';
import { agoraNoFuso } from '../public/js/agenda.mjs';
import { RESTRITA } from './campaign-repor.mjs';
import { avaliarRitmo, diaNaZona } from './ritmo-conta.mjs';
import { localParaUtc } from './contexto-agenda.mjs';
import { parseMetaJson } from './instagram-login.mjs';
import { instagramJpeg } from './instagram-media.mjs';

const GRAPH = 'https://graph.instagram.com/v25.0';
const norm = text => String(text || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}
// Tolerância a erro de digitação: só palavras com 5+ letras (1 erro) ou 9+ (2 erros), para não liberar palavras curtas diferentes.
const typoMatch = (word, term) => word === term || (term.length >= 5 && Math.abs(word.length - term.length) <= 2 && distance(word, term) <= (term.length >= 9 ? 2 : 1));
// Botões de link viram web_url do template de botões do Instagram (1–3 botões, texto até 640 caracteres).
// Quando o link já está no fim do texto (legado), ele sai do texto para não aparecer duas vezes.
function dmTemplate(rule) {
  const buttons = (rule.buttons || []).filter(b => b?.url && /^https:\/\/\S+$/.test(b.url)).slice(0, 3);
  let text = String(rule.dmMessage || '');
  if (!buttons.length) return null;
  for (const b of buttons) if (text.endsWith(`\n\n${b.url}`)) text = text.slice(0, -(b.url.length + 2));
  if (!text.trim() || [...text].length > 640) return null;
  return { text, buttons: buttons.map(b => ({ type: 'web_url', url: b.url, title: String(b.title || 'Abrir link').slice(0, 20) })) };
}
const buttonMessage = (text, buttons) => ({ attachment: { type: 'template', payload: { template_type: 'button', text: [...text].slice(0, 640).join(''), buttons } } });
// Novas tentativas automáticas de uma publicação que falhou antes do envio final: +10 min, depois +20 min.
export const TENTATIVAS_MAX = 3, ESPERA_TENTATIVA_MIN = 10, JANELA_TENTATIVA_H = 24;
// "YYYY-MM-DDTHH:MM" no fuso informado.
export function localEm(ms, fuso = 'America/Sao_Paulo') {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
// Repetir é seguro só se o pedido final (media_publish) nunca foi feito: sem ID publicado e fora da fase "sending".
export const podeRepetir = (p) => p?.status === 'failed' && p.phase !== 'sending' && !p.mediaId;
const envioIncerto = p => p?.status === 'failed' && p.phase === 'sending' && !!p.containerId && !p.mediaId;
// Volta a publicação para a fila como se fosse nova (contêiner antigo descartado).
function reabrir(p) { p.status = 'scheduled'; delete p.containerId; p.children = []; delete p.phase; p.lockUntil = 0; delete p.warning; delete p.processandoDesde; delete p.sendingAt; }
// Agenda a próxima tentativa automática, se ainda couber. Devolve true quando agendou.
export function agendarTentativa(p, motivo, agora) {
  const tz = p.body?.timezone || 'America/Sao_Paulo', n = (p.tentativas || 0) + 1;
  p.original ||= p.body?.publishNow ? localEm(Date.parse(p.createdAt || '') || agora, tz) : String(p.body?.scheduledFor || '').slice(0, 16);
  if (!(p.phase !== 'sending' && !p.mediaId) || n >= TENTATIVAS_MAX || p.original < localEm(agora - JANELA_TENTATIVA_H * 3600000, tz)) return false;
  const quando = localEm(agora + ESPERA_TENTATIVA_MIN * n * 60000, tz);
  reabrir(p); p.tentativas = n; p.body = { ...p.body, publishNow: false, scheduledFor: quando + ':00', timezone: tz };
  p.error = `Tentativa ${n} falhou: ${motivo} Nova tentativa automática às ${quando.slice(11)}.`;
  return true;
}
const fail = (message, status = 400, code = 'instagram_error') =>Object.assign(new Error(message), { status, code, provider: 'instagram' });
const enc = value => encodeURIComponent(String(value));
const one = data => Array.isArray(data?.data) ? data.data[0] : data;
const mediaFields = 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count,children{id,media_type,media_url,thumbnail_url}';
export const OFFICIAL_MEDIA_BUCKET = 'estudio-oficial-midia';

// Implements the same workspace contract as Zernio. Credentials are resolved again
// for each Graph request; tokens never enter the workspace snapshot or browser.
export class InstagramProvider {
  constructor({ account, connectionId, owner, service, estudio, storage, checkpoint = async () => {}, request = fetch, now = Date.now, criadoEm = null }) {
    Object.assign(this, { account, connectionId, owner, service, estudio, storage, checkpoint, request, now, criadoEm });
    this.pages = new Map(); this.readCache = new Map(); this.pending = Promise.resolve();
    this.publisher = new InstagramPublisher({ timeoutMs: 10000, request: async (url, init) => {
      const { token } = await this.credentials();
      return this.request(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
    } });
  }
  async credentials(permission) {
    const row = await this.service.store.get(this.owner, this.connectionId);
    if (!row || row.status !== 'connected' || !Number.isFinite(Date.parse(row.expires_at)) || Date.parse(row.expires_at) <= this.now()) throw fail('Reconecte esta conta do Instagram em Ajustes.', 401, 'reconnect_required');
    if (permission && !(row.permissions || []).includes(permission)) throw fail('Autorize a permissão desta operação ao reconectar o Instagram.', 403, 'permission_denied');
    this.igUserId = row.instagram_user_id;
    return { row, token: this.service.token(row) };
  }
  async graph(path, { method = 'GET', body, permission } = {}) {
    const { token } = await this.credentials(permission);
    if (method !== 'GET') { this.readCache.clear(); return this.fetchGraph(path, method, body, token); }
    const previous = this.readCache.get(path);
    if (previous && previous.until > this.now()) return previous.promise;
    const promise = this.fetchGraph(path, method, body, token).catch(e => { this.readCache.delete(path); throw e; });
    this.readCache.set(path, { until: this.now() + 10000, promise });
    if (this.readCache.size > 500) this.readCache.delete(this.readCache.keys().next().value);
    return promise;
  }
  async fetchGraph(path, method, body, token) {
    let response, data;
    try {
      response = await this.request(`${GRAPH}/${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), redirect: 'error', signal: AbortSignal.timeout(method === 'GET' ? 8000 : 25000) });
      data = typeof response.text === 'function' ? parseMetaJson(await response.text()) : await response.json();
    } catch { throw fail('O Instagram não respondeu. Tente novamente.', 503); }
    if (!response.ok || data?.error) {
      const e = data?.error || {};
      if (e.code === 190) throw fail('Reconecte esta conta do Instagram em Ajustes.', 401, 'reconnect_required');
      throw fail(e.error_user_msg || 'O Instagram recusou esta operação. Confira as permissões e o registro da conexão.', [4, 17, 32, 613].includes(e.code) ? 429 : response.status || 422);
    }
    return data;
  }
  async accountId(id) { if (id && String(id) !== String(this.account._id)) throw fail('Esta conta não pertence ao contexto selecionado.', 404); return (await this.credentials()).row.instagram_user_id; }
  async state() { return (await this.estudio.config()).officialState || { posts: {}, automations: {}, deliveries: {}, logs: [], reads: {}, gates: {} }; }
  async save(state) { await this.estudio.gravarConfig({ ...await this.estudio.config(), officialState: state }); await this.checkpoint(); }
  async serial(fn) { const run = this.pending.then(fn, fn); this.pending = run.catch(() => {}); return run; }
  async contas() { await this.credentials(); return [this.account]; }
  async perfis() { return [{ _id: this.connectionId, name: 'Instagram · API oficial' }]; }
  async urlConectar() { return this.service.start({ id: this.owner }); }
  async saudeContas() { const { row } = await this.credentials(); return { resumo: { healthy: 1 }, contas: [{ ...this.account, accountId: this.account._id, status: 'healthy', tokenExpiresAt: row.expires_at }] }; }

  async bucket() {
    if (!this.storage) throw fail('O armazenamento de mídia do Instagram não está configurado.', 503);
    if (!this.bucketReady) {
      const existing = await this.storage.getBucket(OFFICIAL_MEDIA_BUCKET);
      if (existing.error) {
        if (![400,404].includes(Number(existing.error.statusCode || existing.error.status)) && !/not.?found|does not exist/i.test(existing.error.message || '')) throw fail('Não foi possível consultar o armazenamento de mídia. Confira o acesso do servidor ao Storage.', 503, 'media_storage_unavailable');
        let created = await this.storage.createBucket(OFFICIAL_MEDIA_BUCKET, { public: false, fileSizeLimit: 419430400 });
        // O bucket respeita o limite global do projeto, que pode ser menor que 400 MB.
        if (created.error && /maximum allowed size|exceed.*(?:size|limit)|size.*exceed/i.test(created.error.message || '')) created = await this.storage.createBucket(OFFICIAL_MEDIA_BUCKET, { public: false });
        if (created.error && !/already exists|duplicate/i.test(created.error.message || '')) throw fail('Não foi possível preparar o armazenamento de mídia. Confira o limite e o acesso do servidor ao Storage.', 503, 'media_storage_unavailable');
      }
      this.bucketReady = true;
    }
    return this.storage.from(OFFICIAL_MEDIA_BUCKET);
  }
  async prepararUpload(filename, contentType, size) {
    if (!/^(image\/(jpeg|png)|video\/(mp4|quicktime)|audio\/(wav|mpeg|mp4))$/.test(contentType) || !(size > 0 && size <= 419430400)) throw fail('Formato ou tamanho de mídia inválido.');
    if (contentType === 'image/png') filename = filename.replace(/\.[^.]+$/, '') + '.jpg';
    const bucket = await this.bucket(), path = `${this.owner}/${this.connectionId}/${randomUUID()}-${String(filename).replace(/[^a-zA-Z0-9_.-]/g, '_').slice(-100)}`;
    const upload = await bucket.createSignedUploadUrl(path);
    if (upload.error) throw fail('Não foi possível preparar o envio de mídia.', 503, 'media_storage_unavailable');
    return { uploadUrl: upload.data.signedUrl, mediaPath: path, provider: 'instagram', contentType: contentType === 'image/png' ? 'image/jpeg' : contentType };
  }
  async confirmarUpload(path) {
    // Mídia subida uma vez para uma campanha serve a todas as contas do MESMO dono (pasta dono/conexão/arquivo).
    const prefix = `${this.owner}/`, resto = typeof path === 'string' && path.startsWith(prefix) ? path.slice(prefix.length).split('/') : [];
    if (resto.length !== 2 || !resto.every(p => /^[a-zA-Z0-9_.-]+$/.test(p) && p !== '.' && p !== '..')) throw fail('Mídia não pertence a esta conta.', 403);
    const view = await (await this.bucket()).createSignedUrl(path, 7 * 86400);
    if (view.error || !view.data?.signedUrl) throw fail('O upload ainda não foi confirmado no armazenamento. Tente enviar a mídia novamente.', 503, 'media_upload_unconfirmed');
    return { publicUrl: view.data.signedUrl };
  }
  async subirArquivo(path, filename, contentType) {
    await this.credentials();
    let bytes;
    if (contentType === 'image/png' || contentType === 'image/webp') {
      bytes = await instagramJpeg(path); filename = filename.replace(/\.[^.]+$/, '') + '.jpg'; contentType = 'image/jpeg';
    } else bytes = await fs.readFile(path);
    const upload = await this.prepararUpload(filename, contentType, bytes.length);
    const response = await this.request(upload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: bytes, signal: AbortSignal.timeout(25000) });
    if (!response.ok) throw fail('O armazenamento recusou o envio da mídia.', 503);
    return (await this.confirmarUpload(upload.mediaPath)).publicUrl;
  }
  async renewMedia(url) {
    if (!url) return url;
    const u = new URL(url), base = new URL(this.service.settings.dataUrl);
    // Depois de uma transferência de contas, a mídia antiga continua na pasta do dono anterior.
    const anteriores = (await this.estudio?.config?.())?.donosAnteriores || [];
    const sign = `/storage/v1/object/sign/${OFFICIAL_MEDIA_BUCKET}/`;
    const pasta = [this.owner, ...anteriores].map(dono => `${dono}/${this.connectionId}/`).find(p => u.pathname.startsWith(sign + p));
    if (u.origin !== base.origin || !pasta) return url;
    const path = decodeURIComponent(u.pathname.split(sign)[1]);
    if (!path.startsWith(pasta) || path.split('/').some(p => p === '..' || p === '.')) throw fail('Caminho da mídia inválido.');
    const { data, error } = await (await this.bucket()).createSignedUrl(path, 7 * 86400);
    if (error) throw fail('Não foi possível renovar o acesso à mídia agendada.', 503);
    return data.signedUrl;
  }
  postView(post) { return { ...post, platforms: [{ platform: 'instagram', accountId: this.account._id, status: post.status, platformPostId: post.mediaId || null, platformPostUrl: post.permalink || null, errorMessage: post.error || null }] }; }
  async criarPost(body, key) {
    await this.credentials('instagram_business_content_publish');
    if (body.platforms?.some(p => p.platform !== 'instagram' || p.accountId !== this.account._id)) throw fail('Escolha a conta Instagram deste contexto.');
    if (!body.mediaItems?.length) throw fail('Escolha a mídia da publicação.');
    const state = await this.state();
    const existing = Object.values(state.posts).find(p => p.key === key);
    if (existing) return { post: this.postView(existing) };
    const post = { _id: 'ig-' + randomUUID(), body, key, status: 'scheduled', createdAt: new Date(this.now()).toISOString() };
    state.posts[post._id] = post; await this.save(state);
    return { post: this.postView(body.publishNow ? await this.publish(post._id) : post) };
  }
  async publish(id) {
    const state = await this.state(), post = state.posts[id];
    if (!post) throw fail('Publicação não encontrada.', 404);
    if (!['scheduled', 'publishing'].includes(post.status)) return post;
    const { row, token } = await this.credentials('instagram_business_content_publish');
    if (post.lockUntil > this.now()) return post;
    post.status = 'publishing'; post.lockUntil = this.now() + 120000; post.tentadoEm = this.now();
    await this.save(state); // durable CAS reservation before any external side effect
    try {
      const opts = post.body.platforms[0]?.platformSpecificData || {}, story = opts.contentType === 'story';
      const items = post.body.mediaItems, type = story ? 'story' : items.length > 1 ? 'carrossel' : items[0].type === 'video' ? 'reel' : 'foto';
      const call = (path, body) => this.publisher.chamar(path, token, body ? { metodo: 'POST', corpo: body } : {});
      post.children ||= [];
      if (!post.containerId && type === 'carrossel') {
        // One creation per tick keeps work inside the serverless time budget.
        if (post.children.length < items.length) {
          const url = await this.renewMedia(items[post.children.length].url);
          const child = await call(`${row.instagram_user_id}/media`, corpoContainer({ tipo: 'carrossel', url, itemDeCarrossel: true }));
          if (!child.id) throw fail('O Instagram não confirmou o contêiner da mídia.', 502);
          post.children.push(String(child.id)); post.lockUntil = 0; await this.save(state); return post;
        }
        for (const d of await Promise.all(post.children.map(child => call(`${enc(child)}?fields=status_code,status`)))) {
          if (['ERROR', 'EXPIRED'].includes(d.status_code)) throw fail('O Instagram não processou uma mídia do carrossel.', 422);
          if (d.status_code !== 'FINISHED') { post.lockUntil = 0; await this.save(state); return post; }
        }
      }
      if (!post.containerId) {
        post.phase = 'creating'; await this.save(state);
        const body = type === 'carrossel' ? { media_type: 'CAROUSEL', children: post.children.join(','), caption: post.body.content || '' } : corpoContainer({ tipo: type, url: await this.renewMedia(items[0].url), legenda: post.body.content || '', compartilharNoFeed: opts.shareToFeed !== false, capa: await this.renewMedia(items[0].instagramThumbnail || ''), trialParams: opts.trialParams });
        const container = await call(`${row.instagram_user_id}/media`, body);
        if (!container.id) throw fail('O Instagram não confirmou o contêiner da publicação.', 502);
        post.containerId = String(container.id); post.phase = 'processing'; await this.save(state);
        if (type === 'carrossel') { post.lockUntil = 0; await this.save(state); return post; }
      }
      const status = await call(`${enc(post.containerId)}?fields=status_code,status`);
      if (['ERROR', 'EXPIRED'].includes(status.status_code)) throw fail('O Instagram não conseguiu processar esta publicação.', 422);
      // Vídeo preso no processamento da Meta: depois de 30 min conta como falha antes do envio (a nova tentativa é segura).
      if (post.phase !== 'sending' && !['FINISHED', 'PUBLISHED'].includes(status.status_code)) { post.processandoDesde ||= this.now(); if (this.now() - post.processandoDesde > 30 * 60000) throw fail('O Instagram não terminou de processar o vídeo em 30 minutos.', 422); }
      if (post.phase === 'sending') {
        // A previous call may have reached Meta before its HTTP response was lost.
        // Never send media_publish again for an uncertain attempt.
        if (status.status_code === 'PUBLISHED') { post.status = 'published'; post.publishedAt ||= new Date(this.now()).toISOString(); }
        else post.warning = 'Envio em confirmação. Confira o perfil antes de tentar novamente.';
      } else if (status.status_code === 'FINISHED') {
        post.phase = 'sending'; post.sendingAt = this.now(); await this.save(state);
        const published = await call(`${row.instagram_user_id}/media_publish`, { creation_id: post.containerId });
        if (!published.id) throw fail('O Instagram não confirmou o ID publicado. Confira o perfil.', 502);
        post.mediaId = String(published.id); post.status = 'published'; post.publishedAt = new Date(this.now()).toISOString();
        await this.save(state); // persist published identity before querying optional metadata
        try { post.permalink = (await call(`${enc(post.mediaId)}?fields=permalink`)).permalink || ''; } catch {}
      }
    } catch (e) {
      console.warn('[instagram-publicar]', this.account._id, id, 'fase=' + (post.phase || 'inicio'), 'http=' + (e.status || '?'), String(e.message || e).slice(0, 240));
      // Falha antes do envio final: tenta de novo sozinho (até TENTATIVAS_MAX). Falha durante o envio nunca é repetida.
      const forcar = !!(await this.estudio?.config?.().catch(() => null))?.forcarFalhas;
      // Conta restrita pela Meta: tentar de novo sozinho só piora. Falha na hora, com o que fazer.
      const restrita = RESTRITA.test(String(e.message || ''));
      if (restrita) e.message = `A Meta restringiu esta conta (${e.message}) Nada sai até liberar: no app do Instagram, abra Configurações > Status da conta.`;
      if (restrita || !forcar || !agendarTentativa(post, e.message, this.now())) { const n = (post.tentativas || 0) + 1; if (post.tentativas) post.tentativas = n; post.status = 'failed'; post.error = e.message + (n > 1 ? ` (depois de ${n} tentativas)` : ''); }
    }
    post.lockUntil = 0;
    await this.save(state);
    const comment = post.body.platforms[0]?.platformSpecificData?.firstComment;
    if (post.status === 'published' && post.mediaId && comment && !post.firstCommentAttempted) {
      post.firstCommentAttempted = true; await this.save(state);
      try { await this.graph(`${post.mediaId}/comments`, { method: 'POST', body: { message: comment }, permission: 'instagram_business_manage_comments' }); post.firstCommentSent = true; }
      catch (e) { post.warning = 'Publicado; primeiro comentário pendente: ' + e.message; }
      await this.save(state);
    }
    return post;
  }
  async lerPost(id) {
    let state = await this.state(), post = state.posts[id];
    if (!post) throw fail('Publicação não encontrada.', 404);
    if (podeRepetir(post) && !post.tentativas && !RESTRITA.test(post.error || '') && (await this.estudio?.config?.().catch(() => null))?.forcarFalhas && agendarTentativa(post, post.error || 'falha anterior.', this.now())) await this.save(state);
    if (envioIncerto(post) && !(this.now() - (post.conferidoEm || 0) < 10 * 60000)) {
      const forcar = !!(await this.estudio?.config?.().catch(() => null))?.forcarFalhas, r = await this.conferirEnvio(post, forcar);
      await this.save(state); if (r === 'reenviar') post = await this.publish(id);
    }
    if (post.status === 'publishing' || post.status === 'scheduled' && (post.body.publishNow || post.body.scheduledFor?.slice(0, 16) <= agoraNoFuso(post.body.timezone || 'America/Sao_Paulo'))) post = await this.publish(id);
    return { post: this.postView(post) };
  }
  async processarPendentes() {
    const state = await this.state(), agora = this.now();
    // Um post por chamada, em rodízio: quem nunca foi tentado vai primeiro. Antes, um envio preso em confirmação era
    // sempre o escolhido e os horários seguintes da conta ficavam parados sem envio.
    const next = Object.values(state.posts).filter(p => !(p.lockUntil > agora) && (p.status === 'publishing' || p.status === 'scheduled' && (p.body.publishNow || p.body.scheduledFor?.slice(0, 16) <= agoraNoFuso(p.body.timezone || 'America/Sao_Paulo'))))
      .sort((a, b) => (a.tentadoEm || 0) - (b.tentadoEm || 0) || String(a.body.scheduledFor || '').localeCompare(String(b.body.scheduledFor || '')))[0];
    if (next) {
      // Ritmo seguro só vale para o que o agendador mandou; "publicar agora" é decisão explícita do dono.
      if (next.status === 'scheduled' && !next.body.publishNow) {
        const trava = await this.travaDeRitmo(state, agora, next);
        if (trava) {
          next.lockUntil = trava.adiarAte;
          await this.save(state);
          console.log('[instagram-ritmo]', this.account._id, trava.motivo);
          return { idle: true, ritmo: trava.motivo, adiarAte: trava.adiarAte };
        }
      }
      return this.lerPost(next._id);
    }
    return { idle: true };
  }
  // Conta nova que publica como veterana é a que mais cai. Devolve null quando pode publicar.
  async travaDeRitmo(state, agora, post) {
    if (!state.iniciadaEm) { state.iniciadaEm = agora; await this.save(state); }
    const row = await this.service.store.get(this.owner, this.connectionId).catch(() => null);
    const posts = Object.values(state.posts || {});
    const fuso = post?.body?.timezone || 'America/Sao_Paulo';
    const hoje = diaNaZona(agora, fuso);
    const publicados = posts.filter((p) => p.status === 'published' && Number.isFinite(Date.parse(p.publishedAt || '')));
    const publicadosHoje = publicados.filter((p) => diaNaZona(Date.parse(p.publishedAt), fuso) === hoje).length;
    const ultimoEm = Math.max(0, ...publicados.map((p) => Date.parse(p.publishedAt)));
    const emitida = Date.parse(row?.token_issued_at || row?.tokenIssuedAt || ''), base = Number.isFinite(emitida) ? emitida : Date.parse(this.criadoEm || '');
    const primeira = Math.min(agora, ...[state.iniciadaEm, base, ...publicados.map((p) => Date.parse(p.publishedAt))].filter(Number.isFinite));
    const restritaEm = Math.max(0, ...posts.filter((p) => p.status === 'failed' && RESTRITA.test(String(p.error || '')))
      .map((p) => Number(p.tentadoEm) || Date.parse(p.publishedAt || p.createdAt || '') || 0).filter(Number.isFinite));
    // Liberação do dono para o dia: vale só até o horário gravado no config da conta.
    const cfg = await this.estudio?.config?.().catch(() => null);
    const ate = Date.parse(cfg?.ritmoLiberado?.ate || '');
    const vigente = Number.isFinite(ate) && agora < ate;
    const limiteForcado = vigente ? Math.max(1, Number(cfg.ritmoLiberado.limite) || 5) : null;
    const ignorarRestricaoAte = vigente ? Date.parse(cfg.ritmoLiberado.ignorarRestricaoAte || '') || 0 : 0;
    const ritmo = avaliarRitmo({ idadeMs: agora - primeira, publicadosHoje, ultimoEm, restritaEm, agora, fuso, limiteForcado, ignorarRestricaoAte });
    if (ritmo.pode) return null;
    return { ...ritmo, adiarAte: Math.max(ritmo.adiarAte, agora + 60000) };
  }
  // "Pode ter chegado": antes de qualquer reenvio, pergunta ao Instagram. Contêiner PUBLISHED ou a mesma legenda no
  // perfil naquele horário = já saiu. Contêiner FINISHED = pronto e não publicado: reenviar o MESMO contêiner não duplica.
  async conferirEnvio(post, podeReenviar) {
    const quando = post.sendingAt || localParaUtc(post.body.scheduledFor, post.body.timezone) || Date.parse(post.createdAt || '') || 0;
    if (post.sendingAt && this.now() - post.sendingAt < 5 * 60000) return null;
    post.conferidoEm = this.now();
    const saiu = (media) => { post.status = 'published'; post.publishedAt = new Date(Date.parse(media?.timestamp || '') || quando).toISOString(); if (media?.id) { post.mediaId = String(media.id); post.permalink = media.permalink || ''; } delete post.error; delete post.warning; return 'publicado'; };
    try {
      const { row, token } = await this.credentials('instagram_business_content_publish');
      const call = path => this.publisher.chamar(path, token);
      const status = (await call(`${enc(post.containerId)}?fields=status_code,status`)).status_code;
      if (status === 'PUBLISHED') return saiu();
      const opts = post.body.platforms?.[0]?.platformSpecificData || {};
      if (opts.contentType !== 'story') {
        const legenda = String(post.body.content || '').slice(0, 2200).trim();
        const lista = (await call(`${row.instagram_user_id}/media?fields=id,caption,timestamp,permalink&limit=25`)).data || [];
        const igual = lista.find(m => { const t = Date.parse(m.timestamp || ''); return String(m.caption || '').trim() === legenda && t >= quando - 2 * 60000 && t < quando + 55 * 60000; });
        if (igual) return saiu(igual);
      }
      if (!podeReenviar || post.reenvios) return null;
      if (status === 'FINISHED') { post.reenvios = 1; post.status = 'publishing'; post.phase = 'processing'; post.lockUntil = 0; delete post.error; delete post.sendingAt; return 'reenviar'; }
      if (status === 'ERROR' || status === 'EXPIRED') { post.reenvios = 1; reabrir(post); delete post.error; return 'refazer'; }
    } catch (e) { console.warn('[instagram-conferir]', this.account._id, post._id, String(e.message || e).slice(0, 200)); }
    return null;
  }
  async atualizarPost(id, body) { const state = await this.state(), p = state.posts[id];
    if (envioIncerto(p)) {
      const r = await this.conferirEnvio(p, true); await this.save(state);
      if (r === 'publicado') return { post: this.postView(p) };
      if (r === 'reenviar') { p.body = body; await this.save(state); return { post: this.postView(body.publishNow ? await this.publish(id) : p) }; }
    }
    if (!p || !(p.status === 'scheduled' || podeRepetir(p))) throw fail(p?.status === 'failed' ? 'Esta publicação pode ter chegado ao Instagram. Confira o perfil antes de tentar de novo.' : 'Somente publicações ainda agendadas podem ser alteradas.', 409); if (p.status === 'failed') { reabrir(p); delete p.error; p.tentativas = 0; delete p.original; } p.body = body; await this.save(state); return { post: this.postView(body.publishNow ? await this.publish(id) : p) }; }
  async apagarPost(id) { const state = await this.state(), p = state.posts[id]; if (!p) throw fail('Publicação não encontrada.', 404); if (!(p.status === 'scheduled' || podeRepetir(p))) throw fail('A publicação já foi enviada ao Instagram. Confira o perfil antes de qualquer nova tentativa.', 409); p.status = 'cancelled'; await this.save(state); return { success: true }; }
  media(p) { return { ...p, _id: p.id, platformPostId: p.id, accountId: this.account._id, status: 'published', mediaType: p.media_type, mediaProductType: p.media_product_type, mediaUrl: p.media_url, thumbnailUrl: p.thumbnail_url, createdTime: p.timestamp, mediaItems: (p.children?.data || [p]).map(m => ({ type: m.media_type === 'VIDEO' ? 'video' : 'image', url: m.media_url, thumbnailUrl: m.thumbnail_url })), analytics: { likes: p.like_count, comments: p.comments_count, ...Object.fromEntries((p.insights?.data || []).map(m => [m.name, m.total_value?.value ?? m.values?.at(-1)?.value ?? null])) } }; }
  async postsPublicados({ accountId, limite = 50, pagina = 1, cursor, withInsights = false } = {}) {
    const id = await this.accountId(accountId);
    const pageKey = page => `${limite}:${withInsights}:${page}`;
    if (pagina > 1 && !cursor) {
      if (!this.pages.has(pageKey(pagina))) await this.postsPublicados({ accountId, limite, pagina: pagina - 1, withInsights });
      cursor = this.pages.get(pageKey(pagina));
      if (!cursor) return { posts: [], temMais: false, cursor: null };
    }
    const d = await this.graph(`${id}/media?${new URLSearchParams({ fields: mediaFields + (withInsights ? ',insights.metric(views){name,values}' : ''), limit: String(Math.min(limite, 100)), ...(cursor ? { after: cursor } : {}) })}`, { ...(withInsights ? { permission: 'instagram_business_manage_insights' } : {}) });
    const next = d.paging?.next ? d.paging?.cursors?.after : null; this.pages.set(pageKey(pagina + 1), next);
    return { posts: (d.data || []).map(p => this.media(p)), temMais: !!next, cursor: next };
  }
  async storiesPublicados(accountId,{withInsights=false}={}) {
    const id=await this.accountId(accountId),result=await this.graph(id+'/stories?fields='+mediaFields),posts=(result.data||[]).map(p=>({...this.media(p),story:true}));
    if(withInsights){const start=Date.now();for(let i=0;i<posts.length&&Date.now()-start<12000;i+=4)await Promise.all(posts.slice(i,i+4).map(async p=>{try{p.analytics={...p.analytics,...await this.insights(p.id,'views,reach')};}catch(e){p.analyticsUnavailable=e.message;p.analytics={...p.analytics,views:null};}}));for(const p of posts)if(!Number.isFinite(p.analytics.views))p.analytics.views=null;}
    return posts;
  }
  async ownedMedia(id) {
    const d = one(await this.graph(`${enc(id)}?fields=${mediaFields},owner`)), own = String((await this.credentials()).row.instagram_user_id), owner = String(d?.owner?.id || d?.owner || '');
    if (!d || String(d.id) !== String(id)) throw fail('O Instagram não confirmou a identidade da mídia.', 502);
    if (owner !== own) {
      const me = one(await this.graph('me?fields=id,user_id'));
      const identities = [me?.id, me?.user_id].filter(Boolean).map(String);
      if (!identities.includes(own) || !identities.includes(owner)) throw fail('A mídia não pertence à conta selecionada.', 404);
    }
    return d;
  }
  async midiaPublicada(id, accountId, indice = 0) { await this.accountId(accountId); const p = await this.ownedMedia(id); return (p.children?.data || [p])[indice]?.media_url || null; }
  async sincronizarPublicacoes(accountId) { return this.postsPublicados({ accountId }); }
  async verificarPublicacao(accountId, url) { const r = await this.postsPublicados({ accountId }); return { post: r.posts.find(p => p.permalink?.replace(/\/$/, '') === String(url).replace(/\/$/, '')) || null }; }
  async postsComComentarios(opts) { const r = await this.postsPublicados(opts); return { posts: r.posts, temMais: r.temMais, cursor: r.cursor }; }
  comment(c) { const username = c.from?.username || c.username; return { id: c.id, message: c.text, createdTime: c.timestamp, from: { id: c.from?.id, name: username, username, isOwner: String(c.from?.id) === String(this.igUserId || this.account._id) || !!username && username.toLowerCase() === this.account.username.toLowerCase() }, likeCount: c.like_count, canReply: true, canDelete: true, canHide: true, isHidden: !!c.hidden, replies: (c.replies?.data || []).map(r => this.comment(r)) }; }
  async comentarios(postId, accountId, { cursor } = {}) { await this.accountId(accountId); await this.ownedMedia(postId); const d = await this.graph(`${enc(postId)}/comments?${new URLSearchParams({ fields: 'id,text,timestamp,username,from,like_count,hidden,replies{id,text,timestamp,from,username}', limit: '50', ...(cursor ? { after: cursor } : {}) })}`, { permission: 'instagram_business_manage_comments' }); return { comentarios: (d.data || []).map(c => this.comment(c)), temMais: !!d.paging?.next, cursor: d.paging?.next ? d.paging.cursors?.after : null }; }
  async ownedComment(postId, id) { await this.ownedMedia(postId); const d = await this.graph(`${enc(id)}?fields=id,media`); if (String(d.media?.id) !== String(postId)) throw fail('Comentário não pertence a esta publicação.', 404); }
  async responderComentario(postId, { accountId, mensagem, commentId }) { await this.accountId(accountId); await this.ownedMedia(postId); if (commentId) await this.ownedComment(postId, commentId); return this.graph(`${enc(commentId || postId)}/${commentId ? 'replies' : 'comments'}`, { method: 'POST', body: { message: mensagem }, permission: 'instagram_business_manage_comments' }); }
  async apagarComentario(postId, accountId, id) { await this.accountId(accountId); await this.ownedComment(postId, id); return this.graph(enc(id), { method: 'DELETE', permission: 'instagram_business_manage_comments' }); }
  async ocultarComentario(postId, id, accountId, hide = true) { await this.accountId(accountId); await this.ownedComment(postId, id); await this.graph(enc(id), { method: 'POST', body: { hide }, permission: 'instagram_business_manage_comments' }); return { hidden: hide }; }

  async conversation(id) {
    const c = one(await this.graph(`${enc(id)}?fields=id,participants,updated_time`, { permission: 'instagram_business_manage_messages' }));
    const own = String((await this.credentials()).row.instagram_user_id), participants = c.participants?.data || [];
    if (!participants.some(p => String(p.id) === own || p.username === this.account.username)) throw fail('Conversa não pertence a esta conta.', 404);
    const peer = participants.find(p => String(p.id) !== own && p.username !== this.account.username);
    if (!peer) throw fail('Participante da conversa não identificado.', 404);
    return { ...c, peer, selfId: participants.find(p => String(p.id) === own || p.username === this.account.username)?.id };
  }
  async conversas({ accountId, limite = 50, cursor } = {}) {
    const id = await this.accountId(accountId), state = await this.state();
    const d = await this.graph(`${id}/conversations?${new URLSearchParams({ platform: 'instagram', fields: 'id,participants,updated_time,messages.limit(1){id,message,from,created_time}', limit: String(Math.min(limite, 100)), ...(cursor ? { after: cursor } : {}) })}`, { permission: 'instagram_business_manage_messages' });
    const conversas = (d.data || []).map(c => {
      const peer = c.participants?.data?.find(p => String(p.id) !== String(id) && p.username !== this.account.username) || {};
      const m = c.messages?.data?.[0], selfId = c.participants?.data?.find(p => String(p.id) === String(id) || p.username === this.account.username)?.id, mine = m && [String(id), String(selfId)].includes(String(m.from?.id));
      return { id: c.id, accountId: this.account._id, platform: 'instagram', participant: { id: peer.id, username: peer.username, name: peer.name || peer.username }, lastMessageAt: c.updated_time, lastMessage: m ? { text: m.message, fromMe: mine, createdAt: m.created_time } : null, unreadCount: !mine && c.updated_time > (state.reads?.[c.id] || '') ? 1 : 0 };
    });
    return { conversas, temMais: !!d.paging?.next, cursor: d.paging?.next ? d.paging.cursors?.after : null };
  }
  async detalheConversa(id, accountId) { await this.accountId(accountId); const c = await this.conversation(id); return { id, participant: { id: c.peer.id, username: c.peer.username, name: c.peer.name || c.peer.username }, updatedTime: c.updated_time }; }
  async mensagensDaConversa(id, { accountId, limite = 50, cursor } = {}) {
    await this.accountId(accountId); const c = await this.conversation(id), own = (await this.credentials()).row.instagram_user_id;
    const d = await this.graph(`${enc(id)}/messages?${new URLSearchParams({ fields: 'id,message,from,to,created_time,attachments,shares', limit: String(Math.min(limite, 100)), ...(cursor ? { after: cursor } : {}) })}`, { permission: 'instagram_business_manage_messages' });
    return { mensagens: (d.data || []).map(m => ({ id: m.id, text: m.message || '', fromMe: [String(own), String(c.selfId)].includes(String(m.from?.id)), createdAt: m.created_time, attachments: (m.attachments?.data || []).map(a => ({ type: a.mime_type?.split('/')[0] || (a.image_data ? 'image' : a.video_data ? 'video' : 'file'), url: a.image_data?.url || a.video_data?.url || a.file_url || a.url })) })), participante: { id: c.peer.id, username: c.peer.username, name: c.peer.name || c.peer.username }, cursor: d.paging?.next ? d.paging.cursors?.after : null };
  }
  async marcarConversaLida(id, accountId) { await this.accountId(accountId); await this.conversation(id); const state = await this.state(); state.reads ||= {}; state.reads[id] = new Date(this.now()).toISOString(); await this.save(state); return { success: true, local: true }; }
  async send(recipient, message) { const id = (await this.credentials('instagram_business_manage_messages')).row.instagram_user_id; return this.graph(`${id}/messages`, { method: 'POST', body: { recipient, message }, permission: 'instagram_business_manage_messages' }); }
  async responderDirect(id, accountId, text, attachment = null, { tipo = 'image', chaveUnica } = {}) {
    await this.accountId(accountId); const c = await this.conversation(id);
    if (Buffer.byteLength(text || '', 'utf8') > 1000) throw fail('O texto da mensagem deve ter até 1000 bytes.');
    return this.serial(async () => {
      const state = await this.state(), key = chaveUnica ? 'manual:' + chaveUnica : null;
      if (key && state.deliveries[key]) throw fail('Este envio já foi iniciado. Confira a conversa antes de reenviar.', 409);
      if (key) { state.deliveries[key] = 'sending'; await this.save(state); }
      let result;
      if (text) result = await this.send({ id: c.peer.id }, { text });
      if (attachment) result = await this.send({ id: c.peer.id }, { attachment: { type: tipo, payload: { url: await this.renewMedia(attachment) } } });
      if (key) { state.deliveries[key] = 'sent'; await this.save(state); }
      return { ...result, success: true };
    });
  }
  async reagirMensagem(id, message, accountId, emoji, remover = false) { await this.accountId(accountId); const c = await this.conversation(id), own = (await this.credentials()).row.instagram_user_id; return this.graph(`${own}/messages`, { method: 'POST', body: { recipient: { id: c.peer.id }, sender_action: remover ? 'unreact' : 'react', payload: { message_id: message, reaction: emoji } }, permission: 'instagram_business_manage_messages' }); }
  async subirAudio(bytes) { const upload = await this.prepararUpload('mensagem.wav', 'audio/wav', bytes.length); const r = await this.request(upload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'audio/wav' }, body: bytes }); if (!r.ok) throw fail('Falha ao enviar o áudio.', 503); return (await this.confirmarUpload(upload.mediaPath)).publicUrl; }
  async anexoMensagem(id, message, indice, accountId) { const d = await this.mensagensDaConversa(id, { accountId }); return d.mensagens.find(m => m.id === message)?.attachments?.[indice]?.url || null; }

  async insights(id, metrics, extra = {}) {
    const d = await this.graph(`${enc(id)}/insights?${new URLSearchParams({ metric: metrics, ...extra })}`, { permission: 'instagram_business_manage_insights' });
    return Object.fromEntries((d.data || []).map(m => [m.name, m.total_value?.value ?? m.values?.at(-1)?.value ?? null]));
  }
  async numeros({ accountId, postId, limite = 25, pagina = 1, desde, ate, rapido = false } = {}) {
    await this.accountId(accountId);
    let page;
    if (postId) page = { posts: [this.media(await this.ownedMedia(postId))], temMais: false };
    else {
      try { page = await this.postsPublicados({ accountId, limite: Math.min(limite, 100), pagina, withInsights: rapido }); }
      catch (e) { if (!rapido) throw e; page = await this.postsPublicados({ accountId, limite: Math.min(limite, 100), pagina }); }
    }
    let posts = page.posts;
    posts = posts.filter(p => (!desde || p.timestamp?.slice(0, 10) >= desde) && (!ate || p.timestamp?.slice(0, 10) <= ate));
    // Per-media metrics differ by format. Missing insights remain null, never invented as zero.
    const started = Date.now();
    for (let i = 0; !rapido && i < posts.length && Date.now() - started < 20000; i += 4) await Promise.all(posts.slice(i, i + 4).map(async p => {
      try { const metrics = await this.insights(p.id, 'views,reach,likes,comments,saved,shares'); p.analytics = { ...p.analytics, ...metrics, saves: metrics.saved }; }
      catch (e) { try{const views=await this.insights(p.id,'views');p.analytics={...p.analytics,...views,reach:null,saves:null,shares:null};}catch{p.analytics = { ...p.analytics, views: null, reach: null, saves: null, shares: null };p.analyticsUnavailable=e.message;} }
    }));
    for (const p of posts) for (const metric of ['views', 'reach', 'saves', 'shares']) if (!Number.isFinite(p.analytics[metric])) p.analytics[metric] = null;
    return { posts, pagination: { hasMore: page.temMais, nextCursor: page.cursor || null } };
  }
  async seguidores(accountId, desde) {
    const id = await this.accountId(accountId), d = one(await this.graph(`${id}?fields=followers_count`));
    if (!Number.isFinite(d.followers_count)) throw fail('O Instagram não disponibilizou o total de seguidores.', 422, 'metric_unavailable');
    return this.serial(async () => {
      const state = await this.state(), date = new Date(this.now()).toISOString().slice(0, 10);
      state.followers ||= []; const today = state.followers.find(r => r.date === date);
      if (today) today.value = d.followers_count; else state.followers.push({ date, value: d.followers_count });
      state.followers = state.followers.slice(-90); await this.save(state);
      const history = state.followers.filter(r => !desde || r.date >= desde), baseline = history.find(r => r.date !== date);
      return { accountId: this.account._id, currentFollowers: d.followers_count, growth: baseline ? d.followers_count - baseline.value : null, history };
    });
  }
  async painel({ desde, ate } = {}) {
    const id = await this.accountId(), since = desde ? Math.floor(Date.parse(desde) / 1000) : undefined, until = ate ? Math.floor(Date.parse(ate) / 1000) + 86400 : undefined;
    const metrics = await this.insights(id, 'views,reach,likes,comments,saves,shares,total_interactions', { period: 'day', metric_type: 'total_value', ...(since ? { since: String(since) } : {}), ...(until ? { until: String(until) } : {}) });
    return { totals: { ...metrics, engagement: metrics.total_interactions }, previousTotals: null, daily: [] };
  }
  async metricasDiarias({ desde, accountId } = {}) {
    const id = await this.accountId(accountId), d = await this.graph(`${id}/insights?${new URLSearchParams({ metric: 'reach', period: 'day', ...(desde ? { since: String(Math.floor(Date.parse(desde) / 1000)) } : {}) })}`, { permission: 'instagram_business_manage_insights' });
    return (d.data?.find(x => x.name === 'reach')?.values || []).map(v => ({ date: v.end_time?.slice(0, 10), reach: v.value }));
  }
  async historicoSeguidores(accountId, desde, ate) { await this.accountId(accountId); const history = ((await this.state()).followers || []).filter(r => (!desde || r.date >= desde) && (!ate || r.date <= ate)); return { metrics: { follower_count: { values: history } }, partial: true }; }
  async seguidoresOnline(accountId) { const id = await this.accountId(accountId), d = await this.graph(`${id}/insights?metric=online_followers&period=lifetime`, { permission: 'instagram_business_manage_insights' }); return (d.data?.[0]?.values || []).map(v => ({ endTime: v.end_time, hours: v.value })); }
  async publico(accountId) { const id = await this.accountId(accountId), result = {}; for (const breakdown of ['age', 'city', 'country', 'gender']) { const d = await this.graph(`${id}/insights?${new URLSearchParams({ metric: 'follower_demographics', period: 'lifetime', metric_type: 'total_value', timeframe: 'this_month', breakdown })}`, { permission: 'instagram_business_manage_insights' }); result[breakdown] = (d.data?.[0]?.total_value?.breakdowns || []).flatMap(b => (b.results || []).map(r => ({ key: r.dimension_values?.join(' '), value: r.value }))); } return result; }
  async melhorHorario(plataforma, accountId) { const { posts } = await this.numeros({ accountId }); const slots = new Map(); for (const p of posts) { const date = new Date(p.timestamp); if (Number.isNaN(+date)) continue; const key = ((date.getUTCDay() + 6) % 7) + ':' + date.getUTCHours(), s = slots.get(key) || { day_of_week: (date.getUTCDay() + 6) % 7, hour: date.getUTCHours(), post_count: 0, avg_engagement: 0 }; s.post_count++; s.avg_engagement += (p.analytics.likes || 0) + (p.analytics.comments || 0); slots.set(key, s); } return [...slots.values()].map(s => ({ ...s, avg_engagement: s.avg_engagement / s.post_count })); }
  async frequencia(accountId) {
    const { posts } = await this.numeros({ accountId }), weeks = new Map();
    for (const p of posts) { const d = new Date(p.timestamp); if (Number.isNaN(+d)) continue; d.setUTCDate(d.getUTCDate() - d.getUTCDay()); const key = d.toISOString().slice(0, 10), row = weeks.get(key) || { posts: 0, engagement: 0 }; row.posts++; row.engagement += (p.analytics.likes || 0) + (p.analytics.comments || 0); weeks.set(key, row); }
    const groups = new Map();
    for (const week of weeks.values()) { const group = groups.get(week.posts) || { posts_per_week: week.posts, weeks_count: 0, total: 0 }; group.weeks_count++; group.total += week.engagement; groups.set(week.posts, group); }
    return [...groups.values()].map(g => ({ posts_per_week: g.posts_per_week, weeks_count: g.weeks_count, avg_engagement: g.total / (g.weeks_count * g.posts_per_week) }));
  }
  // Coleta periódica (chamada pelo cron; no máximo 1x por hora): engajamento (curtidas + comentários) dos posts recentes
  // e total de seguidores do dia. Sem essas observações reais a curva fica indisponível, nunca inventada.
  async observar() {
    const state = await this.state(), now = this.now();
    if (state.lastObservation && now - state.lastObservation < 3600_000) return { skipped: true };
    const id = await this.accountId(), d = await this.graph(`${id}/media?fields=id,timestamp,like_count,comments_count&limit=30`);
    state.snapshots ||= {};
    for (const m of d.data || []) {
      const born = Date.parse(m.timestamp); if (!Number.isFinite(born) || now - born > 10 * 86400_000) continue;
      const list = state.snapshots[m.id] ||= { born, points: [] };
      list.points.push({ age: now - born, value: (m.like_count || 0) + (m.comments_count || 0) }); list.points = list.points.slice(-40);
    }
    for (const key of Object.keys(state.snapshots)) if (now - state.snapshots[key].born > 14 * 86400_000) delete state.snapshots[key];
    state.lastObservation = now; await this.save(state);
    await this.seguidores().catch(() => {}); // registra o ponto diário do histórico de seguidores
    return { observed: Object.keys(state.snapshots).length };
  }
  async vidaDosPosts(accountId) {
    await this.accountId(accountId);
    const H = 3600_000, ratios = [];
    for (const { points } of Object.values((await this.state()).snapshots || {})) {
      const early = points.filter(p => Math.abs(p.age - 6 * H) <= 1.5 * H).sort((a, b) => Math.abs(a.age - 6 * H) - Math.abs(b.age - 6 * H))[0];
      const final = points.filter(p => p.age >= 48 * H).at(-1);
      if (early && final && final.value > 0) ratios.push(Math.min(100, early.value / final.value * 100));
    }
    if (!ratios.length) throw fail('A curva depende de observações coletadas após a conexão; ainda não há posts suficientes.', 422, 'metric_unavailable');
    return [{ bucket_order: 0, post_count: ratios.length, avg_pct_of_final: ratios.reduce((a, b) => a + b, 0) / ratios.length }];
  }

  async criarAutomacao(body) {
    await this.accountId(body.accountId); await this.credentials('instagram_business_manage_messages');
    if (!['comment', 'story_reply', 'story_mention', 'live_comment'].includes(body.trigger || 'comment')) throw fail('Gatilho de automação inválido.');
    if (!body.dmMessage?.trim() || Buffer.byteLength(body.dmMessage, 'utf8') > 1000) throw fail('A mensagem deve ter até 1000 bytes.');
    if (body.postId) {
      if (String(body.postId).startsWith('ig-')) { if (!(await this.state()).posts[body.postId]) throw fail('Publicação não pertence à conta.', 404); }
      else await this.ownedMedia(body.postId);
    }
    const state = await this.state(), id = 'iga-' + randomUUID();
    const automation = { ...body, id, accountId: this.account._id, isActive: true, createdAt: new Date(this.now()).toISOString(), stats: { triggered: 0, dmsSent: 0, dmsFailed: 0 } };
    state.automations[id] = automation; await this.save(state); return { automation };
  }
  async listarAutomacoes() { return Object.values((await this.state()).automations); }
  async editarAutomacao(id, body) {
    const state = await this.state(), a = state.automations[id]; if (!a) throw fail('Automação não encontrada.', 404);
    if (body.postIds) {
      if (!Array.isArray(body.postIds) || body.postIds.length > 100) throw fail('Lista de publicações inválida.');
      for (const postId of body.postIds) { if (String(postId).startsWith('ig-')) { if (!state.posts[postId]) throw fail('Publicação não pertence à conta.', 404); } else await this.ownedMedia(postId); }
    }
    const allowed = ['name', 'keywords', 'dmMessage', 'buttons', 'audience', 'followGate', 'commentReply', 'publicReplyPolicy', 'isActive', 'matchMode', 'postIds'];
    for (const key of allowed) if (key in body) a[key] = body[key]; await this.save(state); return { automation: a };
  }
  async apagarAutomacao(id) { const state = await this.state(); if (!state.automations[id]) throw fail('Automação não encontrada.', 404); delete state.automations[id]; await this.save(state); return { success: true }; }
  async registroAutomacao(id, { limite = 50, pular = 0 } = {}) { const state = await this.state(); if (!state.automations[id]) throw fail('Automação não encontrada.', 404); const rows = state.logs.filter(l => l.automationId === id); return { logs: rows.slice(pular, pular + limite), total: rows.length, temMais: rows.length > pular + limite }; }

  async conectarEventos() {
    const id = await this.accountId(), d = await this.graph(`${id}/subscribed_apps?fields=id,subscribed_fields`);
    const app = (d.data || []).find(a => [this.service.settings.appId, '1601077384685536'].includes(String(a.id)));
    if (app && !Array.isArray(app.subscribed_fields)) throw fail('Não foi possível conferir os campos de eventos existentes. A configuração anterior foi preservada.', 503);
    const fields = [...new Set([...(app?.subscribed_fields || []), 'comments', 'live_comments', 'messages', 'messaging_postbacks', 'messaging_seen', 'messaging_reactions'])];
    await this.graph(`${id}/subscribed_apps`, { method: 'POST', body: { subscribed_fields: fields.join(',') } });
    return { ok: true, provider: 'instagram', webhook: '/api/instagram/webhook', status: 'subscribed' };
  }
  matches(rule, event, state) {
    if (rule.isActive === false || (rule.trigger || 'comment') !== event.trigger) return false;
    const targets = [...new Set([rule.postId, ...(rule.postIds || [])].filter(Boolean))].map(id => state.posts[id]?.mediaId || id);
    if (targets.length && !targets.some(id => String(id) === String(event.mediaId))) return false;
    const words = norm(event.text).match(/[\p{L}\p{N}_]+/gu) || [];
    return !rule.keywords?.length || rule.keywords.some(k => {
      const term = norm(k).match(/[\p{L}\p{N}_]+/gu)?.join(' ');
      if (!term) return false;
      if (rule.matchMode === 'contains') return norm(event.text).includes(norm(k));
      if (` ${words.join(' ')} `.includes(` ${term} `)) return true;
      return rule.typoTolerance === true && !term.includes(' ') && words.some(w => typoMatch(w, term));
    });
  }
  // Envia o template de botões; se o Instagram recusar o formato (HTTP 4xx definitivo), reenvia só o texto.
  // Falhas de rede/timeout (503) nunca são reenviadas: o envio pode ter chegado.
  async sendWithButtons(recipient, plain, template) {
    if (!template) return this.send(recipient, { text: plain });
    try { return await this.send(recipient, buttonMessage(template.text, template.buttons)); }
    catch (e) { if (![400, 422].includes(e.status)) throw e; return this.send(recipient, { text: plain }); }
  }
  async receberWebhook(entry) {
    if (String(entry.id) !== String(await this.accountId())) throw fail('Evento não pertence a esta conta.', 404);
    const events = [];
    for (const change of entry.changes || []) {
      const v = change.value;
      if (!['comments', 'live_comments'].includes(change.field) || !v?.id || !v.from?.id || v.verb === 'remove') continue;
      events.push({ id: String(v.id), trigger: change.field === 'live_comments' ? 'live_comment' : 'comment', commentId: v.id, mediaId: v.media?.id, sender: String(v.from.id), text: v.text || '' });
    }
    const reads = [];
    for (const event of entry.messaging || []) {
      if (event.read?.mid && event.sender?.id && String(event.sender.id) !== String(entry.id)) { reads.push({ mid: String(event.read.mid), sender: String(event.sender.id) }); continue; }
      if (!event.sender?.id || String(event.sender.id) === String(entry.id) || event.message?.is_echo) continue;
      const message = event.message;
      if (!message?.mid && !event.postback?.mid) continue;
      events.push({ id: message?.mid || event.postback.mid, trigger: message?.reply_to?.story ? 'story_reply' : message?.attachments?.some(a => a.type === 'story_mention') ? 'story_mention' : 'message', sender: String(event.sender.id), text: message?.text || event.postback?.title || '', payload: message?.quick_reply?.payload || event.postback?.payload });
    }
    return this.serial(async () => {
      let handled = 0;
      if (reads.length) { // confirmação de leitura real (messaging_seen); entrega não é informada pela API
        const state = await this.state(); let changed = false;
        for (const r of reads) {
          const log = state.logs.find(l => l.messageId === r.mid && l.recipient === r.sender && !l.readAt), rule = log && state.automations[log.automationId];
          if (!log || !rule) continue;
          log.readAt = new Date(this.now()).toISOString(); rule.stats ||= {}; rule.stats.dmsRead = (rule.stats.dmsRead || 0) + 1; changed = true;
        }
        if (changed) await this.save(state);
      }
      for (const event of events) {
        if (event.sender === String(entry.id)) continue;
        const state = await this.state(), key = `${event.trigger}:${event.id}`;
        if (state.deliveries[key]) continue;
        const confirms = g => { const label = norm(state.automations[g.ruleId]?.followGate?.buttonLabel).trim(), said = norm(event.text).trim(); return event.payload === `follow:${g.ruleId}` || /^(ja sigo|sigo)$/.test(said) || (!!label && said === label); };
        const gate = Object.values(state.gates || {}).find(g => g.sender === event.sender && state.automations[g.ruleId] && confirms(g));
        const rule = gate ? state.automations[gate.ruleId] : Object.values(state.automations).find(a => this.matches(a, event, state));
        if (!rule || rule.isActive === false) continue;
        state.deliveries[key] = { status: 'sending', at: new Date(this.now()).toISOString() };
        rule.stats ||= { triggered: 0, dmsSent: 0, dmsFailed: 0 }; rule.stats.triggered++;
        await this.save(state); // atomic workspace reservation prevents duplicate deliveries
        const log = { id: randomUUID(), automationId: rule.id, createdAt: new Date(this.now()).toISOString(), trigger: event.trigger, status: 'sending' };
        try {
          let message = rule.dmMessage, template = dmTemplate(rule), gateRequired = rule.audience?.followerStatus === 'follower' && !gate, askAgain = false;
          const followButton = [{ type: 'postback', title: String(rule.followGate?.buttonLabel || 'Já sigo').slice(0, 20), payload: `follow:${rule.id}` }];
          if (gate) {
            const person = one(await this.graph(`${enc(event.sender)}?fields=is_user_follow_business`, { permission: 'instagram_business_manage_messages' }));
            if (person.is_user_follow_business !== true) { askAgain = true; message = rule.followGate?.notFollowingMessage || 'Ainda não achei seu follow. Siga o perfil e toque no botão de novo.'; }
            else { delete state.gates[`${rule.id}:${event.sender}`]; rule.stats.followGatePassed = (rule.stats.followGatePassed || 0) + 1; }
          }
          if (gateRequired) {
            message = rule.followGate?.message || 'Siga o perfil para receber o link e toque no botão abaixo.';
            state.gates ||= {}; state.gates[`${rule.id}:${event.sender}`] = { sender: event.sender, ruleId: rule.id, at: this.now() };
            rule.stats.followGateSent = (rule.stats.followGateSent || 0) + 1;
          }
          if (gateRequired || askAgain) template = { text: message, buttons: followButton };
          const recipient = event.commentId ? { comment_id: event.commentId } : { id: event.sender };
          const sent = await this.sendWithButtons(recipient, message, template); // message é o texto de reserva
          log.status = 'sent'; log.messageId = sent.message_id; log.recipient = event.sender; rule.stats.dmsSent++;
          if (!gateRequired && rule.commentReply && event.commentId) {
            try { await this.graph(`${enc(event.commentId)}/replies`, { method: 'POST', body: { message: rule.commentReply }, permission: 'instagram_business_manage_comments' }); }
            catch { log.publicReplyPending = true; }
          }
          state.deliveries[key].status = 'sent'; handled++;
        } catch (e) { rule.stats.dmsFailed++; log.status = 'failed'; log.error = e.message; state.deliveries[key].status = 'failed'; }
        state.logs.unshift(log); state.logs = state.logs.slice(0, 2000);
        await this.save(state);
      }
      return { handled };
    });
  }
}

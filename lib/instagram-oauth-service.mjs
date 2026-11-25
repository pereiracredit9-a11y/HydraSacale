import { createHash, randomBytes } from 'node:crypto';
import { InstagramLogin } from './instagram-login.mjs';
import { cifrarSessaoMeta, decifrarSessaoMeta } from './meta-session.mjs';
import { InstagramPublisher } from './instagram-publisher.mjs';

export const INSTAGRAM_CLIENT_ID = '1485550329561610';
export const META_PARENT_APP_ID = '1601077384685536';
export const INSTAGRAM_REDIRECT_URI = 'https://fxsndzcxnqiymbwxikat.supabase.co/functions/v1/meta-oauth-callback';
export const INSTAGRAM_SCOPES = ['instagram_business_basic', 'instagram_business_manage_messages', 'instagram_business_manage_comments', 'instagram_business_content_publish', 'instagram_business_manage_insights'];
const hash = value => createHash('sha256').update(value).digest('hex');
const fail = code => Object.assign(new Error(code), { code });

export function oauthSettings(env = process.env) {
  // Não inferir Instagram App Secret a partir de META_APP_SECRET de Facebook.
  const dataUrl = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || '';
  const settings = {
    appId: INSTAGRAM_CLIENT_ID, redirectUri: String(env.INSTAGRAM_REDIRECT_URI || INSTAGRAM_REDIRECT_URI).trim(),
    appSecret: env.IG_APP_SECRET || '', encryptionKey: env.INSTAGRAM_TOKEN_ENCRYPTION_KEY || '',
    dataUrl, serviceKey: env.ESTUDIO_SUPABASE_SERVICE_ROLE_KEY || '',
    siteUrl: env.SITE_URL || 'http://127.0.0.1:4747',
    callbackReady: env.INSTAGRAM_CALLBACK_VERIFIED === 'true',
  };
  const missing = [];
  // Configuração exclusiva do servidor; não aceitar destinos arbitrários no OAuth.
  if (!/^https:\/\/[a-z]{20}\.supabase\.co\/functions\/v1\/meta-oauth-callback$/.test(settings.redirectUri)) missing.push('INSTAGRAM_REDIRECT_URI');
  if (!settings.appSecret) missing.push('IG_APP_SECRET');
  if (settings.encryptionKey.length < 32) missing.push('INSTAGRAM_TOKEN_ENCRYPTION_KEY');
  if (!settings.dataUrl) missing.push('SUPABASE_URL');
  if (!settings.serviceKey) missing.push('ESTUDIO_SUPABASE_SERVICE_ROLE_KEY');
  if (!settings.callbackReady) missing.push('INSTAGRAM_CALLBACK_VERIFIED');
  return { ...settings, configured: !missing.length, missing };
}

export class InstagramOAuthService {
  constructor({ settings, store, request = fetch, now = Date.now, random = () => randomBytes(32).toString('base64url') }) {
    Object.assign(this, { settings, store, request, now, random });
    this.login = new InstagramLogin({ appId: settings.appId, appSecret: settings.appSecret, redirectUri: settings.redirectUri, request });
  }
  returnUrl() {
    const url = new URL(this.settings.siteUrl);
    if (url.username || url.password || (url.protocol !== 'https:' && !['http://127.0.0.1:4747', 'http://localhost:4747'].includes(url.origin))) throw fail('configuration');
    url.pathname = '/'; url.search = ''; url.hash = 'ajustes';
    return url.toString();
  }
  async start(user) {
    if (!user?.id) throw fail('session_expired');
    const state = `eh1.${this.random()}`;
    await this.store.putState({ state_hash: hash(state), usuario_id: user.id, return_url: this.returnUrl(), expires_at: new Date(this.now() + 600000).toISOString() });
    const url = new URL(this.login.authorizationUrl(state));
    url.searchParams.set('scope', INSTAGRAM_SCOPES.join(','));
    return url.toString();
  }
  async graph(path, token, method = 'GET', body) {
    let response;
    try {
      response = await this.request(`https://graph.instagram.com/v25.0/${path}`, {
        method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
        ...(body ? { body: new URLSearchParams(body).toString() } : {}), redirect: 'error', signal: AbortSignal.timeout(20000),
      });
      const data = await response.json();
      if (!response.ok || data.error) throw fail(data.error?.code === 190 ? 'revoked' : 'graph');
      return data;
    } catch (e) { throw fail(e.code === 'revoked' ? 'revoked' : 'graph'); }
  }
  async finish(params) {
    const state = params.get('state') || '';
    if (!/^eh1\.[A-Za-z0-9_-]{43}$/.test(state)) throw fail('state_invalid');
    const attempt = await this.store.consumeState(hash(state));
    if (!attempt) throw fail('state_invalid');
    // Retorno persistido e conferido contra a configuração do servidor.
    if (attempt.return_url !== this.returnUrl()) throw fail('state_invalid');
    let reason;
    try {
      if (params.has('error')) throw fail('permission_denied');
      const code = params.get('code');
      if (!code || code.length > 4096) throw fail('missing_code');
      const short = await this.login.exchangeCode(code.replace(/#_$/, ''));
      const long = await this.login.exchangeLongLived(short.accessToken);
      const profile = await this.login.getProfile(long.accessToken);
      // OAuth retorna o ID vinculado ao app; /me.user_id identifica a conta profissional.
      // Compare o mesmo namespace e mantenha o ID profissional para dados e webhooks.
      if (String(profile.id ?? profile.user_id) !== short.userId) throw fail('PROFILE_ID_MISMATCH');
      // A resposta oficial da troca de código informa as permissões concedidas.
      const permissions = short.permissions || [];
      if (INSTAGRAM_SCOPES.some(p => !permissions.includes(p))) throw fail('permission_denied');
      const row = {
        usuario_id: attempt.usuario_id, instagram_user_id: profile.user_id,
        username: profile.username, name: profile.name || null, profile_picture_url: profile.profile_picture_url || null,
        account_type: profile.account_type, permissions,
        token_ciphertext: cifrarSessaoMeta({ owner: attempt.usuario_id, account: profile.user_id, token: long.accessToken }, this.settings.encryptionKey),
        token_issued_at: new Date(this.now()).toISOString(), expires_at: new Date(this.now() + long.expiresIn * 1000).toISOString(),
        status: 'connected', updated_at: new Date(this.now()).toISOString(), webhook_status: 'pending',
      };
      const saved = await this.store.save(row);
      // Conferir primeiro a assinatura atual: não remover campos já usados pelo outro sistema.
      try {
        const subscriptions = await this.graph(`${profile.user_id}/subscribed_apps`, long.accessToken);
        if (!Array.isArray(subscriptions.data)) throw fail('subscription_lookup');
        const existing = subscriptions.data.find(app => [this.settings.appId, META_PARENT_APP_ID].includes(String(app.id)));
        if (existing && !Array.isArray(existing.subscribed_fields)) throw fail('subscription_lookup');
        const current = existing?.subscribed_fields || [];
        const needed = ['messages', 'messaging_postbacks', 'comments'];
        let subscribed = needed.every(field => current.includes(field));
        if (!subscribed) {
          const fields = [...new Set([...current, ...needed])];
          const result = await this.graph(`${profile.user_id}/subscribed_apps`, long.accessToken, 'POST', { subscribed_fields: fields.join(',') });
          subscribed = result.success === true;
        }
        await this.store.update(attempt.usuario_id, saved.id, { webhook_status: subscribed ? 'subscribed' : 'pending' });
      } catch { /* A conexão continua disponível; assinatura pendente aparece no status. */ }
    } catch (error) {
      console.error('[instagram-oauth]', error.code, error.status || '', error.detail || '');
      reason = ({ ACCOUNT_NOT_PROFESSIONAL: 'account_type', CODE_EXCHANGE_FAILED: 'token_exchange', LONG_TOKEN_EXCHANGE_FAILED: 'token_exchange', PROFILE_LOOKUP_FAILED: 'profile', PROFILE_ID_MISMATCH: 'authorization', INVALID_CODE_RESPONSE: 'token_exchange', INVALID_LONG_TOKEN_RESPONSE: 'token_exchange', INVALID_TOKEN_EXPIRY: 'token_exchange', INVALID_PROFILE_RESPONSE: 'profile' })[error.code]
        || (['permission_denied','missing_code','authorization','storage'].includes(error.code) ? error.code : 'authorization');
    }
    const target = new URL(attempt.return_url);
    target.searchParams.set('instagram', reason ? 'error' : 'connected');
    if (reason) target.searchParams.set('reason', reason);
    return target.toString();
  }
  async list(owner) {
    const fields = ['id','instagram_user_id','username','name','profile_picture_url','account_type','permissions','expires_at','webhook_status'];
    return (await this.store.list(owner)).map(row => ({
      ...Object.fromEntries(fields.map(field => [field, row[field]])),
      status: Date.parse(row.expires_at) <= this.now() ? 'reconnect_required' : row.status,
    }));
  }
  token(row) {
    const payload = decifrarSessaoMeta(row.token_ciphertext, this.settings.encryptionKey);
    if (!payload?.token || payload.owner !== row.usuario_id || payload.account !== row.instagram_user_id) throw fail('credentials');
    return payload.token;
  }
  // Publica direto na conta conectada (Reel, foto, Story ou carrossel). O token nunca sai do servidor.
  async publish(owner, id, dados) {
    const row = await this.store.get(owner, id);
    if (!row || row.status !== 'connected') throw fail('not_found');
    if (Date.parse(row.expires_at) <= this.now()) throw fail('reconnect_required');
    if (!(row.permissions || []).includes('instagram_business_content_publish')) throw Object.assign(fail('permission_denied'), { status: 403, message: 'Esta conexão não tem a permissão de publicar. Conecte a conta de novo e aceite todas as permissões.' });
    const publisher = this.publisher || new InstagramPublisher({ request: this.request });
    return publisher.publicar({ token: this.token(row), igUserId: row.instagram_user_id, ...dados });
  }
  async disconnect(owner, id) {
    const row = await this.store.get(owner, id);
    if (!row) throw fail('not_found');
    let token;
    try { token = this.token(row); } catch {}
    // Interrompe primeiro todo uso local, mesmo se a Meta estiver indisponível.
    await this.store.update(owner, id, { token_ciphertext: null, status: 'disconnected', webhook_status: 'disconnected' });
    let revoked = false;
    try { if (token) revoked = (await this.graph(`${row.instagram_user_id}/permissions`, token, 'DELETE')).success === true; } catch {}
    return { ok: true, revoked };
  }
  // Relê o perfil ao vivo (@, nome e foto) depois que a conta foi alterada no Instagram; a faixa "Suas contas" passa a mostrar o novo.
  async sync(owner, id) {
    const row = await this.store.get(owner, id);
    if (!row || row.status !== 'connected') throw fail('not_found');
    let profile;
    try { profile = await this.login.getProfile(this.token(row)); } catch { throw fail('sync_failed'); }
    const antes = { username: row.username, foto: row.profile_picture_url };   // antes de gravar: alguns armazenamentos devolvem o mesmo objeto
    const mudou = { username: profile.username || row.username, name: profile.name ?? row.name ?? null, profile_picture_url: profile.profile_picture_url || row.profile_picture_url || null };
    await this.store.update(owner, id, mudou);
    return { ok: true, username: mudou.username, changed: mudou.username !== antes.username || mudou.profile_picture_url !== antes.foto };
  }
  // Todas as conexões conectadas do usuário, uma a uma: uma que falha não impede as outras.
  async syncAll(owner) {
    const linhas = (await this.store.list(owner)).filter(r => r.status === 'connected'), saida = { ok: true, total: linhas.length, atualizadas: 0, falhas: 0 };
    for (const r of linhas) { try { const x = await this.sync(owner, r.id); if (x.changed) saida.atualizadas++; } catch { saida.falhas++; } }
    return saida;
  }
  async refresh(owner, id) {
    const row = await this.store.get(owner, id);
    if (!row || row.status !== 'connected') throw fail('not_found');
    const expectedToken = row.token_ciphertext;
    if (Date.parse(row.expires_at) <= this.now()) {
      await this.store.update(owner, id, { status: 'reconnect_required', token_ciphertext: null }, expectedToken);
      throw fail('reconnect_required');
    }
    if (this.now() - Date.parse(row.token_issued_at) < 86400000) return { ok: true, skipped: 'token_too_recent' };
    try {
      const url = new URL('https://graph.instagram.com/refresh_access_token');
      url.search = new URLSearchParams({ grant_type: 'ig_refresh_token', access_token: this.token(row) }).toString();
      const response = await this.request(url, { redirect: 'error', signal: AbortSignal.timeout(20000) });
      const data = await response.json();
      if (!response.ok || !data.access_token || !Number.isFinite(Number(data.expires_in)) || Number(data.expires_in) <= 0) throw fail(data.error?.code === 190 ? 'revoked' : 'refresh');
      await this.store.update(owner, id, {
        token_ciphertext: cifrarSessaoMeta({ owner, account: row.instagram_user_id, token: data.access_token }, this.settings.encryptionKey),
        token_issued_at: new Date(this.now()).toISOString(), expires_at: new Date(this.now() + Number(data.expires_in) * 1000).toISOString(),
      }, expectedToken);
      return { ok: true };
    } catch (e) {
      if (e.code === 'revoked' || e.code === 'credentials') await this.store.update(owner, id, { status: 'reconnect_required', token_ciphertext: null }, expectedToken);
      throw fail('refresh_failed');
    }
  }
  async refreshDue() {
    const rows = await this.store.due();
    let refreshed = 0, failed = 0;
    for (const row of rows) { try { await this.refresh(row.usuario_id, row.id); refreshed++; } catch { failed++; } }
    return { refreshed, failed };
  }
}

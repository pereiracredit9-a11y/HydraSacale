import { createClient } from '@supabase/supabase-js';
import { usuarioDaRequisicao } from './auth.mjs';
import { InstagramStore } from './instagram-store.mjs';
import { InstagramOAuthService, oauthSettings } from './instagram-oauth-service.mjs';

const json = (res, status, data) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
};

const lerCorpo = (req, max = 20_000) => new Promise((ok, erro) => { let n = 0; const partes = []; req.on('data', (c) => { n += c.length; if (n > max) { erro(Object.assign(new Error('grande'), { code: 'body_too_large' })); req.destroy(); } else partes.push(c); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(partes).toString('utf8') || '{}')); } catch { erro(Object.assign(new Error('json'), { code: 'body_invalid' })); } }); req.on('error', erro); });
const ERROS_PUBLICACAO = new Set(['url_invalida', 'tipo_invalido', 'midia_invalida', 'conta_invalida', 'limite', 'reconexao', 'instagram_recusou', 'processamento', 'demorou', 'instagram_indisponivel', 'permission_denied']);

export function createInstagramAccountRoutes({ env = process.env, authenticate = usuarioDaRequisicao, service, settings = oauthSettings(env) } = {}) {
  if (!service && settings.serviceKey && settings.dataUrl) {
    const client = createClient(settings.dataUrl, settings.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    service = new InstagramOAuthService({ settings, store: new InstagramStore(client) });
  }
  return async (req, res, url) => {
    if (!url.pathname.startsWith('/api/instagram/')) return false;
    const action = url.pathname.slice('/api/instagram/'.length);
    if (!['auth','status','disconnect','refresh','sync','callback','publicar'].includes(action)) return false;
    const user = await authenticate(req);
    if (action === 'status' && req.method === 'GET') {
      let connections = [], storageAvailable = false;
      if (user && service) {
        try { connections = await service.list(user.id); storageAvailable = true; }
        catch { /* Configuração SQL pendente: nunca exibir erro interno do banco. */ }
      }
      const missing = [...settings.missing];
      if (user && service && !storageAvailable) missing.push('supabase/migracao-003-instagram-oauth.sql');
      json(res, 200, {
        configured: settings.configured && storageAvailable, missing,
        authenticated: !!user, connected: connections.some(c => c.status === 'connected'), connections,
        redirect_uri: settings.redirectUri, client_id: settings.appId,
        state: !user ? 'session_expired' : connections.some(c => c.status === 'reconnect_required') ? 'reconnect_required' : connections.length ? 'connected' : 'disconnected',
      });
      return true;
    }
    if (action === 'callback') {
      // O callback cadastrado está no Supabase, não neste servidor local.
      json(res, 409, { error: 'instagram_callback_is_on_supabase' }); return true;
    }
    if (!user) { json(res, 401, { error: 'session_expired' }); return true; }
    if (!settings.configured || !service) { json(res, 503, { error: 'instagram_not_configured', missing: settings.missing }); return true; }
    try {
      if (action === 'auth' && req.method === 'GET') {
        res.writeHead(302, { Location: await service.start(user), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }); res.end(); return true;
      }
      if (action === 'auth' && req.method === 'POST') {
        json(res, 200, { url: await service.start(user) }); return true;
      }
      if (action === 'sync' && req.method === 'POST' && !url.searchParams.get('connection')) { json(res, 200, await service.syncAll(user.id)); return true; }   // sem id: sincroniza todas
      if (['disconnect','refresh','sync'].includes(action) && req.method === 'POST') {
        // Identificador opaco, obrigatório: jamais desconectar outra conta por fallback.
        const id = url.searchParams.get('connection');
        if (!/^[a-f0-9-]{36}$/i.test(id || '')) { json(res, 400, { error: 'connection_invalid' }); return true; }
        json(res, 200, await service[action](user.id, id)); return true;
      }
      if (action === 'publicar' && req.method === 'POST') {
        const id = url.searchParams.get('connection');
        if (!/^[a-f0-9-]{36}$/i.test(id || '')) { json(res, 400, { error: 'connection_invalid' }); return true; }
        const b = await lerCorpo(req);
        json(res, 200, await service.publish(user.id, id, { tipo: String(b.tipo || ''), urls: Array.isArray(b.urls) ? b.urls.slice(0, 10) : [b.url], legenda: String(b.legenda || ''), compartilharNoFeed: b.compartilharNoFeed !== false, capa: String(b.capa || ''), textoAlt: String(b.textoAlt || '') })); return true;
      }
      json(res, 405, { error: 'method_not_allowed' });
    } catch (e) {
      if (ERROS_PUBLICACAO.has(e.code) && e.status) { json(res, e.status, { error: e.code, message: e.message }); return true; }
      if (e.code === 'body_too_large' || e.code === 'body_invalid') { json(res, 400, { error: e.code }); return true; }
      const reason = ['not_found','reconnect_required','session_expired','refresh_failed'].includes(e.code) ? e.code : 'instagram_unavailable';
      json(res, e.code === 'not_found' ? 404 : 503, { error: reason });
    }
    return true;
  };
}

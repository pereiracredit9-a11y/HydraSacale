// NÃO publicar por cima de uma função existente antes de inspecionar e mesclar seu roteamento.
// No callback compartilhado, invoque handleEscallehotCallback SOMENTE para state com prefixo eh1.
import { createClient } from 'npm:@supabase/supabase-js@2.79.0';
import { InstagramOAuthService, oauthSettings } from '../../../lib/instagram-oauth-service.mjs';
import { InstagramStore } from '../../../lib/instagram-store.mjs';

export async function handleEscallehotCallback(req: Request): Promise<Response | null> {
  const url = new URL(req.url);
  if (req.method !== 'GET' || !url.searchParams.get('state')?.startsWith('eh1.')) return null;
  const env = Deno.env.toObject();
  // Em fxsnd..., SUPABASE_URL automático identifica o host do callback, não o banco do Estúdio.
  const settings = oauthSettings({ ...env, SUPABASE_URL: env.ESTUDIO_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_URL: '' });
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
  if (!settings.configured) return new Response('Instagram OAuth não configurado.', { status: 503, headers });
  const client = createClient(settings.dataUrl, settings.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const service = new InstagramOAuthService({ settings, store: new InstagramStore(client) });
  try { return new Response(null, { status: 303, headers: { ...headers, Location: await service.finish(url.searchParams) } }); }
  catch { return new Response('Autorização inválida ou expirada. Volte ao Estúdio e inicie novamente.', { status: 400, headers }); }
}


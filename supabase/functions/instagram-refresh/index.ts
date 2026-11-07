import { createClient } from 'npm:@supabase/supabase-js@2.79.0';
import { timingSafeEqual } from 'node:crypto';
import { InstagramOAuthService, oauthSettings } from '../../../lib/instagram-oauth-service.mjs';
import { InstagramStore } from '../../../lib/instagram-store.mjs';

Deno.serve(async req => {
  const env = Deno.env.toObject();
  const supplied = new TextEncoder().encode(req.headers.get('authorization') || '');
  const expected = new TextEncoder().encode(`Bearer ${env.INSTAGRAM_REFRESH_SECRET || ''}`);
  if (req.method !== 'POST' || !env.INSTAGRAM_REFRESH_SECRET || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return new Response(null, { status: 401 });
  const settings = oauthSettings({ ...env, SUPABASE_URL: env.ESTUDIO_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_URL: '' });
  // Renovar conexões existentes não depende da ativação do callback de novas conexões.
  if (settings.missing.some(name => name !== 'INSTAGRAM_CALLBACK_VERIFIED')) return Response.json({ error: 'configuration' }, { status: 503 });
  const service = new InstagramOAuthService({ settings, store: new InstagramStore(createClient(settings.dataUrl, settings.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })) });
  try { return Response.json(await service.refreshDue()); }
  catch { return Response.json({ error: 'refresh_unavailable' }, { status: 503 }); }
});

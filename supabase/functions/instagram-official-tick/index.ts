// DESTINO EXCLUSIVO: instagram-official-tick. Executa a fila oficial em segundo plano.
import { createClient } from 'npm:@supabase/supabase-js@2.79.0';
import { timingSafeEqual } from 'node:crypto';

Deno.serve(async req => {
  const env = Deno.env.toObject(), supplied = new TextEncoder().encode(req.headers.get('authorization') || ''), expected = new TextEncoder().encode(`Bearer ${env.INSTAGRAM_REFRESH_SECRET || ''}`);
  if (req.method !== 'POST' || !env.INSTAGRAM_REFRESH_SECRET || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return new Response(null, { status: 401 });
  if (!env.CRON_SECRET || !env.SITE_URL || !env.ESTUDIO_SUPABASE_SERVICE_ROLE_KEY) return Response.json({ error: 'configuration' }, { status: 503 });
  let target;
  try { target = new URL('/api/instagram/cron', env.SITE_URL); }
  catch { return Response.json({ error: 'configuration' }, { status: 503 }); }
  if (target.protocol !== 'https:' || target.username || target.password) return Response.json({ error: 'configuration' }, { status: 503 });
  const db = createClient(env.ESTUDIO_SUPABASE_URL || env.SUPABASE_URL, env.ESTUDIO_SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const connections = await db.from('instagram_connections').select('id,usuario_id,instagram_user_id,username').eq('status', 'connected');
  const integrations = await db.from('estudio_integracoes').select('id,usuario_id,contas');
  if (connections.error || integrations.error) return Response.json({ error: 'storage' }, { status: 503 });
  const tasks = [];
  for (const c of connections.data || []) {
    const rows = (integrations.data || []).filter(r => r.usuario_id === c.usuario_id);
    const match = a => a.platform === 'instagram' && (a.officialConnectionId === c.id || String(a._id) === String(c.instagram_user_id) || String(a.username).replace(/^@/, '').toLowerCase() === String(c.username).toLowerCase());
    const row = rows.find(r => r.contas?.some(a => a.officialConnectionId === c.id)) || rows.find(r => r.contas?.some(match));
    const account = row?.contas.find(match);
    if (account) tasks.push({ owner: c.usuario_id, integration: row.id, account: account._id });
  }
  let completed = 0, failed = 0;
  for (let i = 0; i < tasks.length; i += 4) await Promise.all(tasks.slice(i, i + 4).map(async body => {
    try {
      const r = await fetch(target, { method: 'POST', headers: { Authorization: `Bearer ${env.CRON_SECRET}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(55000) });
      if (r.ok) completed++; else failed++;
    } catch { failed++; }
  }));
  return Response.json({ completed, failed });
});

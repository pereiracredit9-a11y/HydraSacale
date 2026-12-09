// Leitura do estado do provedor oficial das duas contas: posts agendados, formato e horário.
// Não grava nada. Não imprime token.
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { carregarEnv } from '../lib/env.mjs';
import { pastas } from '../lib/util.mjs';
import { IntegrationManager } from '../lib/integration-manager.mjs';
import { contasDoDono } from '../lib/clonador.mjs';

carregarEnv();
const owner = '71223be1-cd1b-4ae6-a1ad-8bf1cfd0d774';
const alvos = process.argv.slice(2).map((s) => s.toLowerCase());
const integracoes = new IntegrationManager(pastas());
const lista = await contasDoDono(integracoes, owner, null, null, { inativas: true });
const fmt = (v) => {
  const t = Number(v) || Date.parse(v || '');
  return Number.isFinite(t) ? new Date(t).toISOString().replace('T', ' ').slice(0, 16) : '—';
};
for (const alvo of lista.filter((x) => alvos.includes(String(x.usuario || '').toLowerCase()))) {
  const ctx = await integracoes.contexto(owner, alvo.integracao, alvo.conta, null);
  try {
    const cfg = await ctx.estudio.config();
    const posts = Object.values(cfg.officialState?.posts || {});
    const agendados = posts.filter((p) => p.status === 'scheduled').sort((a, b) => String(a.body?.scheduledFor || '').localeCompare(String(b.body?.scheduledFor || '')));
    console.log('\n@' + alvo.usuario, 'linha', cfg.linha, 'agendados=' + agendados.length, 'publicados=' + posts.filter((p) => p.status === 'published').length);
    for (const p of agendados.slice(0, 20)) {
      const midias = (p.body?.mediaItems || []).map((m) => m.type || m.tipo || (m.mime ? m.mime.split('/')[0] : '?'));
      console.log([String(p.body?.scheduledFor || '—'), 'formato=' + (p.body?.format || p.body?.tipo || '?'), 'midias=' + midias.join('+'), 'key=' + String(p.key || '').slice(0, 40)].join(' | '));
    }
  } finally {
    if (ctx.cloud && ctx.raiz && path.dirname(path.resolve(ctx.raiz)) === path.resolve(os.tmpdir())) {
      await fs.rm(ctx.raiz, { recursive: true, force: true }).catch(() => {});
    }
  }
}

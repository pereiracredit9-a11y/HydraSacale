// Falhas recentes do provedor oficial: status, tentativa e mensagem. Não imprime token.
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarEnv } from '../lib/env.mjs';
import { pastas } from '../lib/util.mjs';
import { IntegrationManager } from '../lib/integration-manager.mjs';
import { contasDoDono } from '../lib/clonador.mjs';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
carregarEnv();
const owner = '71223be1-cd1b-4ae6-a1ad-8bf1cfd0d774';
const alvos = process.argv.slice(2).map((s) => s.toLowerCase());
const integracoes = new IntegrationManager(pastas());
const lista = await contasDoDono(integracoes, owner, null, null, { inativas: true });
const fmt = (v) => { const t = Number(v) || Date.parse(v || ''); return Number.isFinite(t) ? new Date(t).toISOString().replace('T', ' ').slice(0, 16) : '—'; };
for (const alvo of lista.filter((x) => alvos.includes(String(x.usuario || '').toLowerCase()))) {
  const ctx = await integracoes.contexto(owner, alvo.integracao, alvo.conta, null);
  try {
    const cfg = await ctx.estudio.config();
    const posts = Object.values(cfg.officialState?.posts || {});
    console.log('\n@' + alvo.usuario, 'liberado=' + JSON.stringify(cfg.ritmoLiberado || null), 'repor=' + (cfg.compensarPerdidos !== false));
    for (const p of posts.filter((x) => x.status === 'failed').sort((a, b) => String(b.tentadoEm || '').localeCompare(String(a.tentadoEm || ''))).slice(0, 6)) {
      console.log(['tentado=' + fmt(p.tentadoEm), 'agendado=' + String(p.body?.scheduledFor || '—'), 'erro=' + String(p.error || '').slice(0, 120)].join(' | '));
    }
  } finally {
    if (ctx.cloud && ctx.raiz && path.dirname(path.resolve(ctx.raiz)) === path.resolve(os.tmpdir())) await fs.rm(ctx.raiz, { recursive: true, force: true }).catch(() => {});
  }
}

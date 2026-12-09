// Mostra, para as contas dadas, o que a trava de ritmo decide agora e a fila do dia.
// Somente leitura. Não imprime token.
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarEnv } from '../lib/env.mjs';
import { pastas } from '../lib/util.mjs';
import { IntegrationManager } from '../lib/integration-manager.mjs';
import { contasDoDono } from '../lib/clonador.mjs';
import { avaliarRitmo, diaNaZona } from '../lib/ritmo-conta.mjs';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
carregarEnv();
const owner = '71223be1-cd1b-4ae6-a1ad-8bf1cfd0d774';
const alvos = process.argv.slice(2).map((s) => s.toLowerCase());
const RESTRITA = /restrit|restricted|spam|abuso|abuse/i;
const agora = Date.now();
const integracoes = new IntegrationManager(pastas());
const lista = await contasDoDono(integracoes, owner, null, null, { inativas: true });
for (const alvo of lista.filter((x) => alvos.includes(String(x.usuario || '').toLowerCase()))) {
  const ctx = await integracoes.contexto(owner, alvo.integracao, alvo.conta, null);
  try {
    const oficial = ctx.estudio.officialClient;
    const st = await oficial.state();
    const row = await oficial.service.store.get(owner, alvo.conta).catch(() => null);
    const posts = Object.values(st.posts || {});
    const fuso = 'America/Sao_Paulo';
    const hoje = diaNaZona(agora, fuso);
    const publicados = posts.filter((p) => p.status === 'published' && Number.isFinite(Date.parse(p.publishedAt || '')));
    const publicadosHoje = publicados.filter((p) => diaNaZona(Date.parse(p.publishedAt), fuso) === hoje).length;
    const ultimoEm = Math.max(0, ...publicados.map((p) => Date.parse(p.publishedAt)));
    const emitida = Date.parse(row?.token_issued_at || ''), base = Number.isFinite(emitida) ? emitida : Date.parse(ctx.criadoEm || '');
    const primeira = Math.min(agora, ...[st.iniciadaEm, base, ...publicados.map((p) => Date.parse(p.publishedAt))].filter(Number.isFinite));
    const restritaEm = Math.max(0, ...posts.filter((p) => p.status === 'failed' && RESTRITA.test(String(p.error || '')))
      .map((p) => Number(p.tentadoEm) || Date.parse(p.createdAt || '') || 0).filter(Number.isFinite));
    const cfg = await ctx.estudio.config();
    const ate = Date.parse(cfg?.ritmoLiberado?.ate || '');
    const vigente = Number.isFinite(ate) && agora < ate;
    const limiteForcado = vigente ? Math.max(1, Number(cfg.ritmoLiberado.limite) || 5) : null;
    const ignorarRestricaoAte = vigente ? Date.parse(cfg.ritmoLiberado.ignorarRestricaoAte || '') || 0 : 0;
    const r = avaliarRitmo({ idadeMs: agora - primeira, publicadosHoje, ultimoEm, restritaEm, agora, fuso, limiteForcado, ignorarRestricaoAte });
    const hojePosts = posts.filter((p) => p.status === 'scheduled' && String(p.body?.scheduledFor || '').startsWith(hoje))
      .sort((a, b) => String(a.body.scheduledFor).localeCompare(String(b.body.scheduledFor)));
    console.log('\n@' + alvo.usuario, 'publicadosHoje=' + publicadosHoje, 'restritaEm=' + (restritaEm ? new Date(restritaEm).toISOString() : '—'),
      'liberado=' + (limiteForcado ?? '—'), 'ignorarAte=' + (ignorarRestricaoAte ? new Date(ignorarRestricaoAte).toISOString() : '—'));
    console.log('  trava:', r.pode ? 'LIBERADO (teto ' + r.limite + ')' : 'BLOQUEADO — ' + r.motivo);
    console.log('  hoje:', hojePosts.map((p) => String(p.body.scheduledFor).slice(11, 16)).join(' ') || '—');
  } finally {
    if (ctx.cloud && ctx.raiz && path.dirname(path.resolve(ctx.raiz)) === path.resolve(os.tmpdir())) await fs.rm(ctx.raiz, { recursive: true, force: true }).catch(() => {});
  }
}

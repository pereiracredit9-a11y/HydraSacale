// Ajuste pontual: 5 publicações hoje, começando 10:00, nas duas contas.
// Move os posts agendados (sem duplicar), empurra o resto de hoje para +7 dias e
// libera o teto do dia até a meia-noite. Também pausa a reposição automática de hoje.
// Uso: node scripts/_cinco-hoje.mjs jhonatancowboy jorge.kaunj
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarEnv } from '../lib/env.mjs';
import { pastas } from '../lib/util.mjs';
import { IntegrationManager } from '../lib/integration-manager.mjs';
import { contasDoDono } from '../lib/clonador.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(raiz);
carregarEnv();

const owner = '71223be1-cd1b-4ae6-a1ad-8bf1cfd0d774';
const alvos = process.argv.slice(2).map((s) => s.toLowerCase());
const SLOTS = ['10:00:00', '12:00:00', '14:00:00', '16:00:00', '18:00:00'];
const TOTAL = 5;
const FUSO = 'America/Sao_Paulo';
const DIA = 86400000;

const diaEm = (ms) => new Intl.DateTimeFormat('sv-SE', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
const maisDias = (dia, n) => new Date(Date.parse(dia + 'T00:00:00Z') + n * DIA).toISOString().slice(0, 10);

const agora = Date.now();
const hoje = diaEm(agora);
const integracoes = new IntegrationManager(pastas());
const lista = await contasDoDono(integracoes, owner, null, null, { inativas: true });

for (const alvo of lista.filter((x) => alvos.includes(String(x.usuario || '').toLowerCase()))) {
  const ctx = await integracoes.contexto(owner, alvo.integracao, alvo.conta, null);
  try {
    const oficial = ctx.estudio.officialClient;
    if (!oficial) { console.log('@' + alvo.usuario, 'sem provedor oficial'); continue; }
    const st = await oficial.state();
    const posts = Object.values(st.posts || {});
    const publicadosHoje = posts.filter((p) => p.status === 'published' && Number.isFinite(Date.parse(p.publishedAt || '')) && diaEm(Date.parse(p.publishedAt)) === hoje).length;
    const faltam = Math.max(0, TOTAL - publicadosHoje);
    const agendadosHoje = posts.filter((p) => p.status === 'scheduled' && String(p.body?.scheduledFor || '').startsWith(hoje))
      .sort((a, b) => String(a.body.scheduledFor).localeCompare(String(b.body.scheduledFor)));
    const mover = agendadosHoje.slice(0, faltam), sobra = agendadosHoje.slice(faltam);
    mover.forEach((p, i) => { p.body.scheduledFor = hoje + 'T' + SLOTS[i]; p.lockUntil = 0; });
    for (const p of sobra) {
      const hora = String(p.body.scheduledFor || '').split('T')[1] || '12:00:00';
      p.body.scheduledFor = maisDias(hoje, 7) + 'T' + hora;
      p.lockUntil = 0;
    }
    const cfg = await ctx.estudio.config();
    cfg.ritmoLiberado = { ate: hoje + 'T23:59:59-03:00', limite: TOTAL, motivo: 'pedido do dono: 5 hoje' };
    cfg.compensarPerdidos = false;
    await ctx.estudio.gravarConfig(cfg);
    await oficial.save(st);
    console.log('@' + alvo.usuario, 'jaHoje=' + publicadosHoje, 'novos=' + mover.length, mover.map((p) => p.body.scheduledFor.slice(11, 16)).join(',') || '—', 'empurrados+7d=' + sobra.length);
  } finally {
    if (ctx.cloud && ctx.raiz && path.dirname(path.resolve(ctx.raiz)) === path.resolve(os.tmpdir())) {
      await fs.rm(ctx.raiz, { recursive: true, force: true }).catch(() => {});
    }
  }
}

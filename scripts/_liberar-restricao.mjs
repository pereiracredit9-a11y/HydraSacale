// Ordem do dono datada: libera a pausa por restrição ANTERIOR a este momento nas contas dadas.
// Recusa nova (tentativa depois desta marca) volta a travar normalmente.
// Uso: node scripts/_liberar-restricao.mjs jhonatancowboy jorge.kaunj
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
const agora = new Date();
const marca = agora.toISOString();
const FUSO = 'America/Sao_Paulo';
const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);

const integracoes = new IntegrationManager(pastas());
const lista = await contasDoDono(integracoes, owner, null, null, { inativas: true });
for (const alvo of lista.filter((x) => alvos.includes(String(x.usuario || '').toLowerCase()))) {
  const ctx = await integracoes.contexto(owner, alvo.integracao, alvo.conta, null);
  try {
    const cfg = await ctx.estudio.config();
    cfg.ritmoLiberado = {
      ...(cfg.ritmoLiberado || {}),
      ate: cfg.ritmoLiberado?.ate || hoje + 'T23:59:59-03:00',
      limite: Number(cfg.ritmoLiberado?.limite) || 5,
      ignorarRestricaoAte: marca,
      motivo: 'pedido do dono: 5 hoje, começando 10:00',
    };
    await ctx.estudio.gravarConfig(cfg);
    // Na nuvem o config só existe no Supabase depois do commit do contexto.
    await integracoes.commit(ctx);
    console.log('@' + alvo.usuario, JSON.stringify(cfg.ritmoLiberado));
  } finally {
    if (ctx.cloud && ctx.raiz && path.dirname(path.resolve(ctx.raiz)) === path.resolve(os.tmpdir())) {
      await fs.rm(ctx.raiz, { recursive: true, force: true }).catch(() => {});
    }
  }
}

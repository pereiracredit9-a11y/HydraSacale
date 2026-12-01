// Dashboard do início: postagens e números por conta em um intervalo de datas. Só leitura.
// O provedor entrega as views acumuladas de cada postagem; o intervalo escolhe as postagens pela data de publicação.
import { rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { contasDoDono } from './clonador.mjs';

const falha = (m, status = 400) => Object.assign(Error(m), { status });
const DIA = 86400000, MAXIMO = 92;
const diaNoFuso = (data, fuso) => new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(data);
const somar = (dia, n) => new Date(Date.parse(dia + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);
const diaValido = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) && !Number.isNaN(Date.parse(d + 'T12:00:00Z'));

export function intervalo({ periodo = '7d', de, ate } = {}, fuso = 'America/Sao_Paulo', agora = new Date()) {
  const hoje = diaNoFuso(agora, fuso);
  if (periodo === '24h') { const desdeMs = agora.getTime() - DIA; return { de: diaNoFuso(new Date(desdeMs), fuso), ate: hoje, desdeMs }; }
  if (periodo === 'ontem') return { de: somar(hoje, -1), ate: somar(hoje, -1) };
  if (periodo === '7d' || periodo === '30d') return { de: somar(hoje, periodo === '7d' ? -6 : -29), ate: hoje };
  if (periodo !== 'datas') throw falha('Escolha um período válido.');
  if (!diaValido(de) || !diaValido(ate)) throw falha('Escolha a data de início e a data de fim.');
  if (de > ate) throw falha('A data de início precisa vir antes da data de fim.');
  if (de > hoje) throw falha('A data de início não pode estar no futuro.');
  if ((Date.parse(ate) - Date.parse(de)) / DIA >= MAXIMO) throw falha(`Escolha um período de até ${MAXIMO} dias.`);
  return { de, ate };
}

export async function contasDashboard(manager, owner, principal) {
  const contas = await contasDoDono(manager, owner, principal, null);
  return contas.map(({ integracao, conta, rede, usuario, foto, integracaoNome }) => ({ integracao, conta, rede, usuario, foto, integracaoNome }));
}

export async function dashboardConta(manager, owner, principal, pedido = {}, agora = new Date()) {
  const conta = (await contasDoDono(manager, owner, principal, null)).find((c) => c.integracao === pedido.integracao && c.conta === pedido.conta);
  if (!conta) throw falha('Esta conta não pertence ao seu perfil ou está desconectada.', 403);
  const ctx = await manager.contexto(owner, conta.integracao, conta.conta, principal);
  try {
    const cfg = await ctx.estudio.config(), fuso = cfg.fuso || 'America/Sao_Paulo', faixa = intervalo(pedido, fuso, agora);
    const base = { integracao: conta.integracao, conta: conta.conta, rede: conta.rede, usuario: conta.usuario, foto: conta.foto || '', demo: !cfg.chave, de: faixa.de, ate: faixa.ate, parcial: false, erro: null };
    const cli = ctx.estudio.cliente(cfg);
    const buscar = async () => {
      const lista = [];
      for (let pagina = 1; pagina <= 3; pagina++) {
        // um dia de folga de cada lado: o provedor filtra em UTC
        const r = await cli.numeros({ plataforma: conta.rede, accountId: conta.conta, desde: somar(faixa.de, -1), ate: somar(faixa.ate, 1), limite: 100, pagina });
        lista.push(...(r?.posts || []));
        if (!r?.pagination?.hasMore) return { lista, parcial: false };
      }
      return { lista, parcial: true };
    };
    const [numeros, seguidores] = await Promise.allSettled([buscar(), cli.seguidores(conta.conta, faixa.de)]);
    const quantos = seguidores.status === 'fulfilled' ? seguidores.value?.currentFollowers ?? null : null;
    if (numeros.status === 'rejected') return { ...base, seguidores: quantos, erro: numeros.reason.message, posts: [], totais: { posts: null, views: null, curtidas: null, comentarios: null } };
    const posts = numeros.value.lista.filter((p) => p.status === undefined || p.status === 'published').map((p) => {
      const a = p.analytics || {}, quando = p.publishedAt || p.createdTime || p.timestamp || null;
      return {
        id: p._id || p.id, titulo: String(p.content || p.caption || p.message || '').split('\n')[0].slice(0, 90) || '(sem legenda)', publicadoEm: quando, dia: quando ? diaNoFuso(new Date(quando), fuso) : '',
        capa: p.thumbnailUrl || p.picture || null, link: p.permalink || p.platformPostUrl || null,
        views: a.views || a.impressions || 0, curtidas: a.likes || 0, comentarios: a.comments || 0,
      };
    }).filter((p) => p.dia >= faixa.de && p.dia <= faixa.ate && (!faixa.desdeMs || Date.parse(p.publicadoEm) >= faixa.desdeMs))
      .sort((a, b) => String(b.publicadoEm).localeCompare(String(a.publicadoEm)));
    const total = (k) => posts.reduce((s, p) => s + p[k], 0);
    return { ...base, parcial: numeros.value.parcial, seguidores: quantos, posts, totais: { posts: posts.length, views: total('views'), curtidas: total('curtidas'), comentarios: total('comentarios') } };
  } finally {
    // na nuvem cada contexto usa uma pasta temporária: apaga só a que o próprio sistema criou
    if (ctx.cloud && ctx.raiz) { const alvo = path.resolve(ctx.raiz); if (path.dirname(alvo) === path.resolve(os.tmpdir()) && path.basename(alvo).startsWith('estudio-contexto-')) await rm(alvo, { recursive: true, force: true }); }
  }
}

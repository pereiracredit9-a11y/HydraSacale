import {isStory,identities} from './published-media.mjs';
// Dashboard do início: postagens e números por conta em um intervalo de datas. Só leitura.
// O provedor entrega as views acumuladas de cada postagem; o intervalo escolhe as postagens pela data de publicação.
import { rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import { contasDoDono } from './clonador.mjs';
import { relatorioDias } from './ranking-geral.mjs';
import { diaNaZona, limiteDeAquecimento } from './ritmo-conta.mjs';

const falha = (m, status = 400) => Object.assign(Error(m), { status });
const DIA = 86400000, MAXIMO = 92;
const diaNoFuso = (data, fuso) => new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(data);
const somar = (dia, n) => new Date(Date.parse(dia + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);
const diaValido = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) && !Number.isNaN(Date.parse(d + 'T12:00:00Z'));

export function intervalo({ periodo = '7d', de, ate } = {}, fuso = 'America/Sao_Paulo', agora = new Date()) {
  const hoje = diaNoFuso(agora, fuso);
  if (periodo === '24h') { const desdeMs = agora.getTime() - DIA; return { de: diaNoFuso(new Date(desdeMs), fuso), ate: hoje, desdeMs }; }
  if (periodo === 'hoje') return {de:hoje,ate:hoje};
  if (periodo === 'ontem') return { de: somar(hoje, -1), ate: somar(hoje, -1) };
  if (periodo === '7d' || periodo === '30d') return { de: somar(hoje, periodo === '7d' ? -6 : -29), ate: hoje };
  if (periodo !== 'datas') throw falha('Escolha um período válido.');
  if (!diaValido(de) || !diaValido(ate)) throw falha('Escolha a data de início e a data de fim.');
  if (de > ate) throw falha('A data de início precisa vir antes da data de fim.');
  if (de > hoje) throw falha('A data de início não pode estar no futuro.');
  if ((Date.parse(ate) - Date.parse(de)) / DIA >= MAXIMO) throw falha(`Escolha um período de até ${MAXIMO} dias.`);
  return { de, ate };
}

// Contas ativas do painel e, à parte, o @ das desconectadas: os avisos precisam dizer qual é, não o número.
export async function painelContas(manager, owner, principal) {
  const todas = await contasDoDono(manager, owner, principal, null, { inativas: true });
  return {
    contas: todas.filter((c) => c.ativa).map(({ integracao, conta, rede, usuario, foto, integracaoNome }) => ({ integracao, conta, rede, usuario, foto, integracaoNome })),
    inativas: todas.filter((c) => !c.ativa).map(({ integracao, conta, usuario }) => ({ integracao, conta, usuario })),
  };
}

export function mensagemSemContaAtiva(integracao, contaId) {
  if (!integracao) return 'Conecte uma conta do Instagram em Ajustes.';
  const a = integracao.contas?.find((c) => c.id === contaId) || integracao.contas?.[0];
  const quem = a?.usuario ? '@' + String(a.usuario).replace(/^@/, '') : 'esta conta';
  if (integracao.provider === 'instagram') return `Reconecte ${quem} em Ajustes: a conexão do Instagram caiu ou expirou.`;
  return `Reconecte ${quem} em Ajustes: a integração Zernio está sem conta ativa.`;
}

// Conta fora do ar: a leitura de métricas pode continuar respondendo (cache do provedor) mesmo com o perfil suspenso.
// O sinal confiável é a última tentativa de publicar: se ela voltou com restrição/suspensão e nada saiu depois, a conta caiu.
export const FORA_DO_AR = /restrict|restringi|suspend|suspens|disabled|desativad|checkpoint|banned|no longer available|does not exist|n[ãa]o existe mais|indispon[ií]vel/i;
export function contaForaDoAr(itens = [], agora = Date.now()) {
  const recentes = itens.filter((i) => ['publicado', 'erro'].includes(i.status) && Date.parse(i.atualizadoEm || '') >= agora - 3 * DIA)
    .sort((a, b) => String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)));
  for (const i of recentes) {
    if (i.status === 'publicado') return null;
    const t = String(i.erro || '');
    if (!FORA_DO_AR.test(t)) continue;
    const titulo = /restrict|restringi/i.test(t) ? 'Restrita' : /checkpoint/i.test(t) ? 'Verificação pendente' : /suspend|suspens|disabled|desativad|banned/i.test(t) ? 'Suspensa' : 'Fora do ar';
    return { titulo, motivo: t.slice(0, 200), desde: i.atualizadoEm };
  }
  return null;
}

// Arquivo diário do painel: por conta, os totais de cada dia (posts, views, curtidas, comentários).
// Assim o número do dia não some quando a conta desconecta, é removida ou a campanha para; a meia-noite abre um dia novo.
// Um arquivo por conta (sem disputa entre leituras paralelas) e um índice pequeno com as contas já vistas.
const CAMPOS = ['posts', 'views', 'curtidas', 'comentarios'], GUARDA_DIAS = 120;
const chaveArquivo = (integracao, conta) => createHash('sha256').update(integracao + '/' + conta).digest('hex');
export function totaisPorDia(posts = []) {
  const dias = {};
  for (const p of posts) {
    if (!p.dia) continue;
    const x = dias[p.dia] ||= { posts: 0, views: 0, curtidas: 0, comentarios: 0 };
    x.posts++; x.views += p.views || 0; x.curtidas += p.curtidas || 0; x.comentarios += p.comentarios || 0;
  }
  return dias;
}
// Mantém o maior valor de cada dia (views só crescem; uma leitura falha ou parcial não apaga o que já foi visto).
export function mesclarDias(antigos = {}, novos = {}, hoje = '') {
  const out = { ...antigos }; let mudou = false;
  for (const [dia, v] of Object.entries(novos)) {
    const o = out[dia] || {}, m = Object.fromEntries(CAMPOS.map((k) => [k, Math.max(o[k] || 0, v[k] || 0)]));
    if (CAMPOS.some((k) => m[k] !== (o[k] || 0))) { out[dia] = m; mudou = true; }
  }
  if (hoje) { const limite = somar(hoje, -GUARDA_DIAS); for (const dia of Object.keys(out)) if (dia < limite) { delete out[dia]; mudou = true; } }
  return { dias: out, mudou };
}
export async function guardarArquivoDia(workspace, owner, conta, posts, hoje) {
  if (!workspace) return;
  const h = chaveArquivo(conta.integracao, conta.conta), tipo = 'dashboard-arquivo/' + owner;
  const atual = await workspace.ler(tipo, h, null), { dias, mudou } = mesclarDias(atual?.dias, totaisPorDia(posts), hoje);
  // O cron nem sempre sabe o @: mantém o que já estava guardado.
  if (!conta.usuario) conta = { ...conta, usuario: atual?.usuario || '' };
  if (mudou || !atual || atual.usuario !== conta.usuario) await workspace.salvar(tipo, h, { integracao: conta.integracao, conta: conta.conta, usuario: conta.usuario, dias });
  const indice = await workspace.ler('dashboard-arquivo-indice', owner, {});
  if (!indice[h] || indice[h].usuario !== conta.usuario) await workspace.salvar('dashboard-arquivo-indice', owner, { ...indice, [h]: { integracao: conta.integracao, conta: conta.conta, usuario: conta.usuario } });
}
// Totais guardados no período, conta a conta (inclusive as que já saíram). O painel usa só as que não estão mais conectadas.
export async function arquivoDashboard(manager, owner, principal, pedido = {}, agora = new Date(), workspace = null) {
  if (!workspace) return { contas: [] };
  const faixa = intervalo(pedido, 'America/Sao_Paulo', agora), indice = await workspace.ler('dashboard-arquivo-indice', owner, {});
  const contas = [];
  for (const [h, info] of Object.entries(indice).slice(0, 300)) {
    const a = await workspace.ler('dashboard-arquivo/' + owner, h, null); if (!a?.dias) continue;
    const dias = Object.entries(a.dias).filter(([dia]) => dia >= faixa.de && dia <= faixa.ate).sort(([x], [y]) => x.localeCompare(y));
    if (!dias.length) continue;
    const totais = Object.fromEntries(CAMPOS.map((k) => [k, dias.reduce((n, [, v]) => n + (v[k] || 0), 0)]));
    contas.push({ integracao: info.integracao, conta: info.conta, usuario: info.usuario, totais, dias: dias.map(([dia, v]) => [dia, v.views || 0]) });
  }
  // Piso do relatório: o total do dia que o ranking guardou (inclui contas que já saíram).
  let relatorio = null; try { relatorio = await relatorioDias(workspace, owner, faixa.de, faixa.ate); } catch {}
  return { de: faixa.de, ate: faixa.ate, contas, relatorio };
}

export async function contasDashboard(manager, owner, principal) {
  const contas = await contasDoDono(manager, owner, principal, null);
  return contas.map(({ integracao, conta, rede, usuario, foto, integracaoNome }) => ({ integracao, conta, rede, usuario, foto, integracaoNome }));
}

export async function dashboardConta(manager, owner, principal, pedido = {}, agora = new Date(), workspace = null) {
  const conta = (await contasDoDono(manager, owner, principal, null)).find((c) => c.integracao === pedido.integracao && c.conta === pedido.conta);
  if (!conta) throw falha('Esta conta não pertence ao seu perfil ou está desconectada.', 403);
  const ctx = await manager.contexto(owner, conta.integracao, conta.conta, principal);
  try {
    const cfg = await ctx.estudio.config(), fuso = cfg.fuso || 'America/Sao_Paulo', faixa = intervalo(pedido, fuso, agora);
    let foraDoAr = null;
    try { foraDoAr = contaForaDoAr(await ctx.estudio.itens.listar(), agora.getTime()); } catch {}
    const base = { integracao: conta.integracao, conta: conta.conta, rede: conta.rede, usuario: conta.usuario, foto: conta.foto || '', demo: !cfg.chave, de: faixa.de, ate: faixa.ate, parcial: false, erro: null, foraDoAr };
    // Aquecimento visível: o painel mostra quantas publicações a conta ainda aceita hoje.
    let ritmo = null;
    try {
      const oficial = ctx.estudio.officialClient;
      if (oficial) {
        const st = await oficial.state(), publicados = Object.values(st?.posts || {}).filter((p) => p.status === 'published' && Number.isFinite(Date.parse(p.publishedAt || '')));
        const hoje = diaNaZona(agora.getTime(), fuso);
        const publicadosHoje = publicados.filter((p) => diaNaZona(Date.parse(p.publishedAt), fuso) === hoje).length;
        const row = await oficial.service?.store?.get(oficial.owner, oficial.connectionId).catch(() => null);
        const conexao = Date.parse(row?.token_issued_at || ''), base = Number.isFinite(conexao) ? conexao : Date.parse(ctx.criadoEm || '');
        const primeira = Math.min(agora.getTime(), ...[st.iniciadaEm, base, ...publicados.map((p) => Date.parse(p.publishedAt))].filter(Number.isFinite));
        const idadeDias = Math.max(0, agora.getTime() - primeira) / DIA;
        const ate = Date.parse(cfg.ritmoLiberado?.ate || '');
        const forcado = Number.isFinite(ate) && agora.getTime() < ate ? Math.max(1, Number(cfg.ritmoLiberado.limite) || 5) : null;
        const limite = forcado ?? limiteDeAquecimento(idadeDias);
        if (limite != null) ritmo = { idadeDias: Math.floor(idadeDias * 10) / 10, publicadosHoje, limite, ...(forcado ? { liberado: true } : {}) };
      }
    } catch {}
    base.ritmo = ritmo;
    const cli = ctx.estudio.cliente(cfg);
    const buscar = async () => {
      const lista = [];
      for (let pagina = 1; pagina <= 3; pagina++) {
        // um dia de folga de cada lado: o provedor filtra em UTC
        const r = await cli.numeros({ plataforma: conta.rede, accountId: conta.conta, desde: somar(faixa.de, -1), ate: somar(faixa.ate, 1), limite: 100, pagina, rapido:true });
        lista.push(...(r?.posts || []));
        if (!r?.pagination?.hasMore) return { lista, parcial: false };
      }
      return { lista, parcial: true };
    };
    const [numeros, seguidores, stories] = await Promise.allSettled([buscar(), cli.seguidores(conta.conta, faixa.de),conta.rede==='instagram'&&typeof cli.storiesPublicados==='function'?cli.storiesPublicados(conta.conta,{withInsights:true}):Promise.resolve(null)]);
    const quantos = seguidores.status === 'fulfilled' ? seguidores.value?.currentFollowers ?? null : null;
    const avisos=[];let historico=[];const snapshotKey=createHash('sha256').update(conta.integracao+'/'+conta.conta).digest('hex');if(workspace){try{historico=await workspace.ler('dashboard-stories/'+owner,snapshotKey,[]);}catch{avisos.push('O histórico de Stories não pôde ser carregado.');}}
    if(stories.status==='fulfilled'&&Array.isArray(stories.value)){const map=new Map(historico.map(p=>[String(p.id||p._id),p]));for(const p of stories.value){const date=p.timestamp||p.publishedAt||p.createdTime;if(date&&Number.isFinite(Date.parse(date)))map.set(String(p.id||p._id),{...p,story:true});}historico=[...map.values()].filter(p=>Date.parse(p.timestamp||p.publishedAt||p.createdTime)>=agora.getTime()-92*DIA).slice(-2000);if(workspace)try{await workspace.salvar('dashboard-stories/'+owner,snapshotKey,historico);}catch{avisos.push('As métricas foram lidas, mas o histórico de Stories não foi salvo.');}}else if(stories.status==='rejected')avisos.push('Stories: '+erroDashboard(stories.reason));
    if(numeros.status==='rejected'&&!historico.length)return {...base,seguidores:quantos,erro:erroDashboard(numeros.reason),avisos,posts:[],totais:{posts:null,views:null,curtidas:null,comentarios:null}};
    if(numeros.status==='rejected')avisos.push('Feed e Reels: '+erroDashboard(numeros.reason));
    const fontes=[...(numeros.status==='fulfilled'?numeros.value.lista:[]),...historico];
    const posts = juntarMesmaPublicacao(fontes).filter((p) => p.status === undefined || p.status === 'published' || p.story===true&&p.status==='expired').map((p) => {
      const a = p.analytics || p.insights || {}, quando = p.publishedAt || p.createdTime || p.timestamp || null;
      return {
        id: p._id || p.id, titulo: String(p.content || p.caption || p.message || '').split('\n')[0].slice(0, 90) || '(sem legenda)', publicadoEm: quando, dia: quando ? diaNoFuso(new Date(quando), fuso) : '',
        formato:formatoMidia(p),capa: p.thumbnailUrl || p.picture || (p.mediaType!=='VIDEO'?p.mediaUrl:null) || null, video: /video/i.test(p.mediaType||'')&&/^https:\/\//.test(p.mediaUrl||p.videoUrl||'')?(p.mediaUrl||p.videoUrl):null, link: p.permalink || p.platformPostUrl || null,
        views:metrica(a.views??p.views??p.viewCount),curtidas:metrica(a.likes),comentarios:metrica(a.comments),erroMetrica:p.analyticsUnavailable?erroDashboard(p.analyticsUnavailable):null,
      };
    }).filter((p) => p.dia >= faixa.de && p.dia <= faixa.ate && (!faixa.desdeMs || Date.parse(p.publicadoEm) >= faixa.desdeMs))
      .sort((a, b) => String(b.publicadoEm).localeCompare(String(a.publicadoEm)));
    const total = k => !posts.length?0:posts.some(p=>p[k]!==null)?posts.reduce((s,p)=>s+(p[k]??0),0):null;
    // Guarda o dia no arquivo (só quando a leitura respondeu): o painel não perde o número se a conta sair depois.
    if (workspace && (numeros.status === 'fulfilled' || historico.length)) try { await guardarArquivoDia(workspace, owner, conta, posts, diaNoFuso(agora, fuso)); } catch {}
    return { ...base, disponibilidade:{feed:numeros.status==='fulfilled',stories:stories.status==='fulfilled'&&Array.isArray(stories.value)||historico.length>0},parcial: (numeros.status==='fulfilled'?numeros.value.parcial:true)||posts.some(p=>p.views===null),avisos,storiesHistorico:!!workspace,atualizadoEm:agora.toISOString(),seguidores: quantos, posts, totais: { posts: posts.length, views: total('views'), curtidas: total('curtidas'), comentarios: total('comentarios') } };
  } finally {
    // na nuvem cada contexto usa uma pasta temporária: apaga só a que o próprio sistema criou
    if (ctx.cloud && ctx.raiz) { const alvo = path.resolve(ctx.raiz); if (path.dirname(alvo) === path.resolve(os.tmpdir()) && path.basename(alvo).startsWith('estudio-contexto-')) await rm(alvo, { recursive: true, force: true }); }
  }
}

// A mesma publicação chega por várias fontes (números da Zernio, cópia sincronizada, Stories ao vivo e histórico),
// cada uma com um identificador diferente: ID do Instagram no topo, dentro de platformAnalytics, ou só o link.
// Junta tudo que compartilha qualquer identificador; métricas vazias de uma fonte são completadas pela outra.
export function juntarMesmaPublicacao(fontes){
  const grupos=[];
  for(const p of fontes){
    const ids=identities(p);if(!ids.length)continue;
    const g=grupos.find(x=>ids.some(id=>x.ids.has(id)));
    if(!g){grupos.push({ids:new Set(ids),p});continue;}
    ids.forEach(id=>g.ids.add(id));
    const a={...(p.analytics||p.insights||{})},b=g.p.analytics||g.p.insights||{};
    for(const [k,v] of Object.entries(b))if(v!=null)a[k]=v;
    g.p={...p,...g.p,analytics:a,story:g.p.story||p.story};
  }
  return grupos.map(g=>g.p);
}

export function metrica(v){return typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;}
export function formatoMidia(p){const t=String(p.mediaProductType||p.media_product_type||p.postType||p.contentType||p.instagramPostDetails?.type||p.type||p.platformSpecificData?.instagram?.type||'').toLowerCase();if(p.story===true||isStory(p)||/stor/.test(t))return 'story';if(/reel/.test(t)||/\/reels?\//.test(p.permalink||p.platformPostUrl||''))return 'reel';return 'post';}
export function erroDashboard(e){const t=String(e?.message||e||'');if(/suspend|suspens|disabled|desativad/i.test(t))return 'Conta suspensa ou desativada pelo Instagram. Confira o perfil para confirmar.';if(/expired|token|oauth|reconect|login_required|sessao|sessão/i.test(t))return 'Reconecte esta conta para atualizar os dados.';if(/429|rate|limit|too many/i.test(t)||e?.status===429)return 'A Meta pediu uma pausa. Aguarde alguns minutos e atualize.';if(/permission|permiss|scope|autorize/i.test(t))return 'Autorize a leitura de métricas ao reconectar esta conta.';if(/checkpoint|challenge|identity/i.test(t))return 'Abra o Instagram e conclua a verificação da conta.';if(/timeout|fetch|network|conex|respondeu/i.test(t))return 'A conexão demorou. Tente atualizar novamente.';if(/unavailable|insight|métrica|metric/i.test(t))return 'Esta métrica ainda não está disponível para essa mídia.';return 'Não foi possível atualizar agora. Confira a conexão desta conta em Ajustes.';}

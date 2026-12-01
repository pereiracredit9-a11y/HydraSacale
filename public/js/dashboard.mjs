// Tela Dashboard: contas, postagens e views no período. Cuida dos próprios cliques (data-dash).
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR'));
const diaCurto = (d) => (d ? `${d.slice(8)}/${d.slice(5, 7)}` : '');
const quando = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
const PERIODOS = [['24h', 'Últimas 24h'], ['ontem', 'Ontem'], ['7d', '7 dias'], ['30d', '30 dias'], ['datas', 'Escolher datas']];
const estado = { periodo: '7d', de: '', ate: '', contas: null, dados: [], carregando: false, erro: '', filtro: '', chave: '', rodada: 0 };
let apiAtual = null;

export function somarDashboard(dados) {
  const soma = (f) => dados.reduce((s, d) => s + (f(d) || 0), 0), dias = new Map();
  for (const d of dados) for (const p of d.posts || []) dias.set(p.dia, (dias.get(p.dia) || 0) + p.views);
  return { views: soma((d) => d.totais?.views), posts: soma((d) => d.totais?.posts), curtidas: soma((d) => d.totais?.curtidas), comentarios: soma((d) => d.totais?.comentarios), seguidores: soma((d) => d.seguidores), comErro: dados.filter((d) => d.erro).length, parcial: dados.some((d) => d.parcial), dias: [...dias].sort((a, b) => a[0].localeCompare(b[0])) };
}

function corpo() {
  if (estado.erro) return `<div class="dash-aviso erro">${esc(estado.erro)}</div>`;
  if (!estado.contas) return '<div class="dash-aviso">Carregando suas contas…</div>';
  if (!estado.contas.length) return '<div class="dash-aviso">Nenhuma conta conectada. <a href="#ajustes">Conectar conta</a></div>';
  const visiveis = estado.dados.filter((d) => !estado.filtro || `${d.integracao}/${d.conta}` === estado.filtro), s = somarDashboard(visiveis);
  const vazio = estado.carregando && !estado.dados.length, v = (n) => (vazio ? '…' : num(n));
  const maior = Math.max(1, ...s.dias.map(([, n]) => n));
  const posts = visiveis.flatMap((d) => d.posts.map((p) => ({ ...p, usuario: d.usuario }))).sort((a, b) => b.views - a.views);
  return `${estado.carregando ? `<div class="dash-progresso" role="status"><i style="width:${Math.round(estado.dados.length / estado.contas.length * 100)}%"></i><span>Atualizando ${estado.dados.length} de ${estado.contas.length} contas…</span></div>` : ''}
    ${visiveis.some((d) => d.demo) ? '<div class="dash-aviso">Modo demonstração: os números são de exemplo.</div>' : ''}
    <div class="dash-kpis">${[['Views', s.views, 'destaque'], ['Postagens', s.posts], ['Curtidas', s.curtidas], ['Comentários', s.comentarios], ['Seguidores', s.seguidores], ['Contas', estado.filtro ? 1 : estado.contas.length]].map(([n, x, c]) => `<article class="${c || ''}"><span>${n}</span><b>${n === 'Contas' ? num(x) : v(x)}</b></article>`).join('')}</div>
    <section class="dash-bloco"><header><h2>Views por dia de publicação</h2><small>${s.parcial ? 'Parte das postagens · ' : ''}${s.comErro ? `${s.comErro} conta(s) sem números` : ''}</small></header>
      ${s.dias.length ? `<div class="dash-grafico">${s.dias.map(([d, n]) => `<div title="${diaCurto(d)}: ${num(n)} views"><b>${num(n)}</b><i style="height:${Math.max(3, Math.round(n / maior * 70))}%"></i><span>${diaCurto(d)}</span></div>`).join('')}</div>` : `<p class="dash-vazio">${vazio ? 'Buscando…' : 'Nenhuma postagem publicada neste período.'}</p>`}</section>
    <section class="dash-bloco"><header><h2>Contas</h2>${estado.filtro ? '<button type="button" data-dash="conta" data-v="">Ver todas</button>' : '<small>Toque numa conta para filtrar</small>'}</header>
      <div class="dash-contas">${estado.contas.map((c) => { const chave = `${c.integracao}/${c.conta}`, d = estado.dados.find((x) => `${x.integracao}/${x.conta}` === chave); return `<button type="button" data-dash="conta" data-v="${esc(chave)}" class="${estado.filtro === chave ? 'sel' : ''}">${c.foto ? `<img src="${esc(c.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<em>${esc((c.usuario || '?')[0].toUpperCase())}</em>`}<span><b>@${esc(c.usuario)}</b><small>${esc(c.rede)}${d?.seguidores != null ? ` · ${num(d.seguidores)} seguidores` : ''}</small></span>${d ? (d.erro ? `<u title="${esc(d.erro)}">sem números</u>` : `<span class="dash-n"><b>${num(d.totais.views)}</b><small>views</small></span><span class="dash-n"><b>${num(d.totais.posts)}</b><small>posts</small></span>`) : '<u>…</u>'}</button>`; }).join('')}</div></section>
    <section class="dash-bloco"><header><h2>Postagens</h2><small>${posts.length} no período · mais vistas primeiro</small></header>
      ${posts.length ? `<div class="dash-posts">${posts.slice(0, 48).map((p) => `<${p.link ? `a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer"` : 'div'} class="dash-post">${p.capa ? `<img src="${esc(p.capa)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="sem-capa">▶</span>'}<div><b>${esc(p.titulo)}</b><small>@${esc(p.usuario)} · ${quando(p.publicadoEm)}</small><p><strong>${num(p.views)}</strong> views · ${num(p.curtidas)} curtidas · ${num(p.comentarios)} comentários</p></div></${p.link ? 'a' : 'div'}>`).join('')}</div>` : `<p class="dash-vazio">${vazio ? 'Buscando…' : 'Nada publicado neste período.'}</p>`}</section>`;
}

export function vDashboard() {
  const hoje = new Date().toLocaleDateString('en-CA');
  return `<div class="dash" id="dashRaiz"><header class="dash-topo"><div><span>VISÃO GERAL</span><h1>Dashboard</h1></div>
    <div class="dash-filtros"><div class="dash-periodos" role="group" aria-label="Período">${PERIODOS.map(([k, n]) => `<button type="button" data-dash="periodo" data-v="${k}" aria-pressed="${estado.periodo === k}">${n}</button>`).join('')}</div>
      <button type="button" class="dash-atualizar" data-dash="atualizar" ${estado.carregando ? 'disabled' : ''}>↻ Atualizar</button></div></header>
    ${estado.periodo === 'datas' ? `<div class="dash-datas"><label>Início<input type="date" id="dashDe" max="${hoje}" value="${esc(estado.de)}"></label><label>Fim<input type="date" id="dashAte" max="${hoje}" value="${esc(estado.ate)}"></label><button type="button" data-dash="aplicar">Ver período</button></div>` : ''}
    <div id="dashCorpo">${corpo()}</div>
    <p class="dash-nota">As views são o total acumulado de cada postagem publicada no período escolhido.</p></div>`;
}

function pintar(tudo = false) {
  const raiz = globalThis.document?.getElementById('dashRaiz'); if (!raiz) return;
  if (tudo) raiz.outerHTML = vDashboard(); else raiz.querySelector('#dashCorpo').innerHTML = corpo();
}

async function carregar() {
  const rodada = ++estado.rodada, api = apiAtual;
  Object.assign(estado, { carregando: true, erro: '', dados: [] }); pintar(true);
  try {
    const { contas } = await api('dashboard/contas'); if (rodada !== estado.rodada) return;
    estado.contas = contas || []; pintar();
    const fila = [...estado.contas];
    // duas contas por vez, para respeitar o limite do provedor
    await Promise.all([0, 1].map(async () => {
      for (let c = fila.shift(); c; c = fila.shift()) {
        let d;
        try { d = await api('dashboard/conta', { metodo: 'POST', corpo: { integracao: c.integracao, conta: c.conta, periodo: estado.periodo, de: estado.de, ate: estado.ate } }); }
        catch (e) { d = { ...c, erro: e.message, posts: [], totais: { posts: null, views: null, curtidas: null, comentarios: null }, seguidores: null }; }
        if (rodada !== estado.rodada) return;
        estado.dados.push(d); pintar();
      }
    }));
  } catch (e) { if (rodada !== estado.rodada) return; estado.erro = e.message; }
  estado.carregando = false; pintar(true);
}

// Chamado a cada desenho da aba: só busca de novo quando muda o usuário.
export function montarDashboard(S, api) {
  apiAtual = api;
  const chave = S.loginUsuario?.id || 'local';
  if (estado.chave === chave) return;
  Object.assign(estado, { chave, contas: null, dados: [], filtro: '' }); carregar();
}

// datas digitadas sobrevivem a um redesenho da tela
globalThis.document?.addEventListener('change', (ev) => { if (ev.target.id === 'dashDe') estado.de = ev.target.value; if (ev.target.id === 'dashAte') estado.ate = ev.target.value; });

globalThis.document?.addEventListener('click', (ev) => {
  const el = ev.target.closest?.('[data-dash]'); if (!el || !apiAtual) return;
  const a = el.dataset.dash;
  if (a === 'conta') { estado.filtro = estado.filtro === el.dataset.v ? '' : el.dataset.v; return pintar(); }
  if (a === 'periodo') { estado.periodo = el.dataset.v; estado.erro = ''; if (estado.periodo !== 'datas') return carregar(); return pintar(true); }
  if (a === 'aplicar') {
    estado.de = document.getElementById('dashDe').value; estado.ate = document.getElementById('dashAte').value;
    if (!estado.de || !estado.ate || estado.de > estado.ate) { estado.erro = 'Escolha a data de início e a data de fim, nessa ordem.'; return pintar(); }
    return carregar();
  }
  if (a === 'atualizar') carregar();
});

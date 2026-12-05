// Regras puras: nenhum número ausente vira zero e cada conquista tem uma chave estável.
export const TIPOS_ALERTA = [
  { id: "venda", nome: "Venda aprovada", descricao: "Pix pago pela NxGate (páginas Hydra Priv e funil do Telegram), com o valor, mesmo com o app fechado.", padrao: false },
  { id: "lead", nome: "Novo lead", descricao: "Primeira conversa no direct ou lead recebido pelo Zernio.", padrao: false },
  { id: "conta", nome: "Perfil caiu · conta desconectada ou restrita", descricao: "Falha confirmada de acesso ou publicação, com aviso de recuperação.", padrao: true },
  { id: "disparo", nome: "Disparo concluído", descricao: "Um aviso por rodada de campanha (conteúdo, contas, próximo horário e atrasadas) e o resultado de lotes e posts avulsos.", padrao: true },
  { id: "perfil", nome: "Perfil pronto", descricao: "Quando um perfil termina de receber foto, bio, nome e @ (ou a clonagem dele), com aviso no celular.", padrao: true },
  { id: "clonagem", nome: "Clonagem feita", descricao: "Quando o clonador copia um post da conta mãe para as filhas, ou quando alguma filha falha.", padrao: true },
  { id: "viral", nome: "Vídeo viralizando", descricao: "A partir de 5 mil views, a cada 5 mil a mais em cada vídeo (5 mil, 10 mil, 15 mil…).", padrao: true },
  { id: "fila", nome: "Fila travada", descricao: "Publicações vencidas e nenhuma saída nos últimos 30 minutos.", padrao: true },
  { id: "meta", nome: "Meta de views do dia", descricao: "Soma das suas contas: a partir de 5 mil views registradas hoje, a cada 5 mil a mais (5 mil, 10 mil, 15 mil…).", padrao: true },
  { id: "recorde", nome: "Novo recorde do dia", descricao: "Views registradas hoje superam o melhor dia completo acompanhado.", padrao: true },
  { id: "parciais", nome: "Parciais do dia", descricao: "Às 10h, 14h, 18h e 22h, no fuso desta conta, com comparação quando disponível.", padrao: true },
  { id: "resumo", nome: "Resumo do dia", descricao: "À noite, publicações confirmadas, views observadas e próximo horário programado.", padrao: true },
  { id: "projecao", nome: "Projeção de fechamento", descricao: "Às 15h, faixa estimada com pelo menos 7 dias completos de histórico.", padrao: true },
  { id: "comparativo", nome: "Comparativo com ontem", descricao: "Variação de pelo menos 40%, comparando registros até o mesmo horário.", padrao: true },
  { id: "dms", nome: "Mensagens para responder", descricao: "Agrupa conversas não lidas, com intervalo mínimo de 30 minutos.", padrao: true },
];
export const PREFERENCIAS_PADRAO = Object.fromEntries(TIPOS_ALERTA.map(t => [t.id, !!t.padrao]));
const MIN = 60_000, DIA = 86400_000;
const numero = n => typeof n === "number" && Number.isFinite(n) && n >= 0;
const fmt = n => Math.round(n).toLocaleString("pt-BR");
// Marcos de views: 5 mil e depois a cada 5 mil.
export const PASSO_VIEWS = 5_000;
export const marcoViews = n => n >= PASSO_VIEWS ? Math.floor(n / PASSO_VIEWS) * PASSO_VIEWS : 0;
export function relogio(em, fuso = "America/Sao_Paulo") {
  const partes = Object.fromEntries(new Intl.DateTimeFormat("sv-SE", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(em)).map(p => [p.type, p.value]));
  return { dia: `${partes.year}-${partes.month}-${partes.day}`, minuto: Number(partes.hour) * 60 + Number(partes.minute) };
}
export function validarPreferencias(valor) {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) throw Object.assign(Error("Informe as preferências dos alertas."), { status: 400 });
  const saida = {};
  for (const [k, v] of Object.entries(valor)) {
    if (!Object.hasOwn(PREFERENCIAS_PADRAO, k) || typeof v !== "boolean") throw Object.assign(Error("Preferência de alerta inválida."), { status: 400 });
    saida[k] = v;
  }
  return saida;
}

export function avaliarAlertas(dados, anterior = {}, preferencias = {}) {
  const estado = structuredClone(anterior), eventos = [];
  const prefs = { ...PREFERENCIAS_PADRAO, ...preferencias }, agora = Number(dados.agora ?? Date.now());
  const fuso = dados.fuso || "America/Sao_Paulo", { dia, minuto } = relogio(agora, fuso);
  const nome = dados.usuario ? `@${dados.usuario}` : "Sua conta";
  estado.emitidos ||= {}; estado.videos ||= {}; estado.posts ||= {}; estado.dias ||= {}; estado.lotesConcluidos ||= []; estado.publicacoesPorDia ||= {};
  estado.primeiraColetaEm ||= agora;
  if (estado.fuso && estado.fuso !== fuso) { estado.dias = {}; estado.baseViews = {}; estado.ultimaColeta = null; }
  estado.fuso = fuso;
  const emitir = (tipo, chave, title, body, url = "/#ajustes") => {
    // Também registra marcos desligados: religar não despeja conquistas antigas.
    if (estado.emitidos[chave]) return;
    estado.emitidos[chave] = agora;
    if (prefs[tipo]) eventos.push({ tipo, tag: chave, title: `${tipo === "viral" ? "🔥 " : ""}${nome}: ${title}`, body, url, em: new Date(agora).toISOString() });
  };
  // "somenteViews" (conferência pedida pelo painel) não pode marcar posts, clones ou fila como já vistos.
  const primeira = !estado.inicializado, primeiraViews = primeira && !estado.viewsIniciadas, soViews = !!dados.somenteViews;
  for (const v of dados.videos || []) {
    if (!v.id || !numero(v.views)) continue;
    const antes = estado.videos[v.id];
    const novo = v.publicadoEm && Date.parse(v.publicadoEm) > estado.primeiraColetaEm;
    const marco = marcoViews(v.views), base = marcoViews(antes ?? (novo ? 0 : v.views)), saltos = (marco - base) / PASSO_VIEWS;
    if (!primeiraViews && marco > base) emitir("viral", `viral-${v.id}-${marco}`, `vídeo bateu ${fmt(marco)} views`, `${v.titulo || "Vídeo"}: ${fmt(v.views)} views agora. ${saltos > 1 ? "Vários marcos cruzados desde a última consulta. " : ""}Atualização: ${v.atualizadoEm || "última coleta do Zernio"}.`, v.link || "/#feed");
    estado.videos[v.id] = Math.max(antes || 0, v.views);
  }
  if (dados.saude) {
    const ruim = dados.saude.ok === false;
    if (ruim && !estado.contaRuim) emitir("conta", `conta-${dados.saude.id || "atual"}-${dados.saude.status || "indisponivel"}-${estado.recuperacoes || 0}`, dados.saude.reconectar ? "reconexão necessária" : "publicação indisponível", (dados.saude.problemas || []).join("; ") || "Confira a conexão desta conta em Ajustes.");
    if (!ruim && estado.contaRuim) { estado.recuperacoes = (estado.recuperacoes || 0) + 1; emitir("conta", `conta-recuperada-${estado.recuperacoes}`, "conta recuperada", "O acesso e a publicação voltaram a funcionar."); }
    estado.contaRuim = ruim;
  }
  const itens = soViews ? [] : dados.itens || [];
  const publicados = itens.filter(i => i.status === "publicado");
  const localAgora = `${dia}T${String(Math.floor(minuto / 60)).padStart(2, "0")}:${String(minuto % 60).padStart(2, "0")}`;
  const proximo = itens.filter(i => i.status === "agendado" && !i.pausado && typeof i.quando === "string" && i.quando > localAgora).sort((a,b) => a.quando.localeCompare(b.quando))[0];
  const proximoTexto = proximo ? ` Próximo horário: ${proximo.quando.slice(0,10) === dia ? "hoje" : proximo.quando.slice(8,10) + "/" + proximo.quando.slice(5,7)} às ${proximo.quando.slice(11,16)}.` : "";
  for (const i of itens) {
    if (primeira || !i.clones?.length) continue;
    const ok = i.clones.filter(c => c.ok).length, falhas = i.clones.filter(c => !c.ok);
    emitir("clonagem", `clone-${i.id}-${ok}-${falhas.length}`, falhas.length ? "clonagem com falhas" : "clonagem concluída", `${i.titulo || "Publicação"}: ${ok} de ${i.clones.length} conta(s) filha(s)${falhas.length ? `. ${falhas[0].erro || "Uma conta falhou."}` : " receberam a cópia."}`, "/#clonador");
  }
  for (const i of itens) {
    const chave = `${i.id}-${i.zernio?.postId || ""}`;
    if (!primeira && i.id && i.status === "publicado" && estado.posts[chave] !== "publicado" && (i.quando?.slice(0,10) === dia || estado.posts[chave])) {
      (estado.publicacoesPorDia[dia] ||= {})[i.id] = true;
    }
    // No total por dono, post de campanha é avisado uma vez por rodada (push-dono.mjs), não conta a conta.
    if (!primeira && !(dados.porDono && String(i.importacao?.fonte || "").startsWith("campanha_")) && estado.posts[chave] && estado.posts[chave] !== i.status && ["publicado", "erro", "parcial"].includes(i.status) && !dados.lotes?.some(l => l.ids.includes(i.id))) {
      emitir("disparo", `post-${chave}-${i.status}`, i.status === "publicado" ? "publicação concluída" : "publicação com falhas", `${i.titulo || "Publicação"}: ${i.status === "publicado" ? "publicada com sucesso" : i.erro || "confira as plataformas e tente novamente apenas as pendentes"}.${proximoTexto}`, "/#posts");
    }
    estado.posts[chave] = i.status;
  }
  for (const lote of soViews ? [] : dados.lotes || []) {
    if (estado.lotesConcluidos.includes(lote.id)) continue;
    const presentes = lote.ids.map(id => itens.find(i => i.id === id));
    // Um item desaparecido é cancelado; não mantém o lote aberto para sempre.
    if (!presentes.every(i => !i || ["publicado", "erro", "parcial", "pronto", "rascunho"].includes(i.status))) continue;
    const ok = presentes.filter(i => i?.status === "publicado").length;
    const falhas = presentes.filter(i => i && ["erro", "parcial"].includes(i.status)).length + (lote.falhas || 0);
    const cancelados = presentes.length - ok - (falhas - (lote.falhas || 0));
    emitir("disparo", `lote-${lote.id}`, falhas || cancelados ? "disparo concluído com pendências" : "disparo concluído", `${ok} publicada(s), ${falhas} com falha(s), ${cancelados} cancelada(s).${proximoTexto} Confira o lote em Posts.`, "/#posts");
    estado.lotesConcluidos.push(lote.id); estado.lotesConcluidos = estado.lotesConcluidos.slice(-100);
  }
  if (!soViews) {
  const atrasados = itens.filter(i => ["agendado", "publicando"].includes(i.status) && i.quando && i.quando < localAgora && !i.pausado);
  // Mede o tempo desde que o atraso foi observado; não confunde o fuso da máquina com o da conta.
  if (atrasados.length) estado.atrasoDesde ||= agora; else estado.atrasoDesde = null;
  if (publicados.some(i => estado.publicados?.[i.id] !== true)) estado.ultimaSaida = agora;
  estado.publicados = Object.fromEntries(publicados.map(i => [i.id, true]));
  const travada = atrasados.length > 0 && agora - Math.max(estado.atrasoDesde || agora, estado.ultimaSaida || 0) >= 30 * MIN;
  if (travada && !estado.filaTravada) emitir("fila", `fila-${estado.atrasoDesde}`, "fila travada", `${atrasados.length} publicação(ões) atrasada(s), sem saída nos últimos 30 minutos.${dados.saude?.ok === false ? " A conta também apresenta problema de conexão ou publicação." : " Confira a fila e os erros em Posts."}`, "/#posts");
  if (!travada && estado.filaTravada) emitir("fila", `fila-recuperada-${agora}`, "fila normalizada", "A fila voltou a publicar ou não possui mais publicações atrasadas.", "/#posts");
  estado.filaTravada = travada;
  }

  // Views do dia são incrementos OBSERVADOS, e não a soma vitalícia de posts publicados hoje.
  // A primeira coleta fixa a base. Uma lacuna > 20 min torna o dia parcial.
  if (dados.metricasCompletas && Array.isArray(dados.metricas)) {
    const dt = estado.dias[dia] ||= { views: 0, parcial: primeiraViews || !estado.ultimaColeta || agora - estado.ultimaColeta > 20 * MIN, pontos: [] };
    if (estado.ultimaColeta && agora - estado.ultimaColeta > 20 * MIN) dt.parcial = true;
    estado.baseViews ||= {};
    // Depois de uma lacuna que atravessa a meia-noite, o aumento é de dias anteriores: só renova a base.
    const veioDeOutroDia = !!estado.ultimaColeta && agora - estado.ultimaColeta > 20 * MIN && relogio(estado.ultimaColeta, fuso).dia !== dia;
    for (const v of dados.metricas) {
      if (!v.id || !numero(v.views)) continue;
      const antes = estado.baseViews[v.id];
      if (antes != null) dt.views += veioDeOutroDia ? 0 : Math.max(0, v.views - antes);
      else if (!primeiraViews && v.publicadoEm && relogio(v.publicadoEm, fuso).dia === dia) dt.views += v.views;
      estado.baseViews[v.id] = Math.max(antes || 0, v.views);
    }
    if (dt.pontos.at(-1)?.minuto === minuto) dt.pontos.pop();
    dt.pontos.push({ minuto, views: dt.views });
    // Um ponto a cada 15 min conserva 90 dias sem aumentar demais o estado cifrado.
    dt.pontos = dt.pontos.filter((p, i, arr) => i === arr.length - 1 || i === 0 || Math.floor(p.minuto / 15) !== Math.floor(arr[i - 1].minuto / 15));
    estado.ultimaColeta = agora;
    // Posts publicados hoje nesta conta (entre os coletados com métrica); vai para o ranking geral.
    const posts = dados.metricas.filter(v => v.id && v.publicadoEm && relogio(v.publicadoEm, fuso).dia === dia).length;
    estado.resumo = { dia, views: dt.views, posts, parcial: dt.parcial, atualizadoEm: new Date(agora).toISOString(), fonte: "Incrementos de views registrados pelo Zernio; sujeitos ao atraso das plataformas." };
    const chaveOntem = new Date(Date.parse(dia + "T12:00:00Z") - DIA).toISOString().slice(0, 10);
    const ontem = estado.dias[chaveOntem];
    const ponto = ontem && !ontem.parcial ? ontem.pontos.findLast(p => p.minuto <= minuto && minuto - p.minuto <= 20) : null;
    const comparacao = ponto && ponto.views >= 1000 && !dt.parcial ? (dt.views - ponto.views) / ponto.views : null;
    if (!dt.parcial) {
      const marco = marcoViews(dt.views);
      if (marco && marco > (dt.marco || 0)) { if (!dados.porDono) emitir("meta", `meta-${dia}-${marco}`, `bateu ${fmt(marco)} views hoje`, `${fmt(dt.views)} visualizações registradas hoje. Marco de ${fmt(marco)}. Dados sujeitos ao atraso do Zernio.`); dt.marco = marco; }
      if (!soViews) {
      const completos = Object.entries(estado.dias).filter(([d, v]) => d < dia && !v.parcial && v.pontos.at(-1)?.minuto >= 1420);
      const recorde = completos.length ? Math.max(...completos.map(([, v]) => v.views)) : null;
      if (recorde != null && dt.views > recorde && dt.views > 0) emitir("recorde", `recorde-${dia}`, "novo recorde de views", `${fmt(dt.views)} registradas hoje, acima do melhor dia acompanhado (${fmt(recorde)}). Histórico de ${completos.length} dia(s) completo(s).`);
      if (comparacao != null && Math.abs(comparacao) >= .4) emitir("comparativo", `comparativo-${dia}-${comparacao > 0 ? "acima" : "abaixo"}`, `${Math.round(Math.abs(comparacao) * 100)}% ${comparacao > 0 ? "acima" : "abaixo"} de ontem`, `${fmt(dt.views)} views registradas contra ${fmt(ponto.views)} ontem até aproximadamente o mesmo horário. Dados sujeitos ao atraso das plataformas.`);
      if (minuto >= 900 && minuto < 930 && completos.length >= 7) {
        const fracoes = completos.map(([, v]) => { const p = v.pontos.findLast(p => p.minuto <= minuto && minuto - p.minuto <= 20); return p && v.views > 0 && p.views > 0 ? p.views / v.views : null; }).filter(x => x > 0 && x <= 1).sort((a, b) => a - b);
        if (fracoes.length >= 7) { const a = fracoes[Math.floor(fracoes.length * .2)], b = fracoes[Math.min(fracoes.length - 1, Math.floor(fracoes.length * .8))]; emitir("projecao", `projecao-${dia}`, "projeção de fechamento", `Estimativa de ${fmt(dt.views / b)} a ${fmt(dt.views / a)} views registradas até o fim do dia, com base em ${fracoes.length} dias. Não é garantia; as plataformas podem atrasar os números.`); }
      }
      }
    }
    if (!soViews) for (const hora of [10, 14, 18, 22]) if (minuto >= hora * 60 && minuto < hora * 60 + 30) emitir("parciais", `parcial-${dia}-${hora}`, `parcial das ${hora}h`, `${fmt(dt.views)} views registradas hoje.${dt.parcial ? " Acompanhamento parcial: coleta iniciada durante o dia ou houve interrupção." : ""}${comparacao == null ? " Sem base comparável de ontem." : ` ${Math.round(Math.abs(comparacao) * 100)}% ${comparacao >= 0 ? "acima" : "abaixo"} de ontem.`}`);
  }
  const ontemResumo = new Date(Date.parse(dia + "T12:00:00Z") - DIA).toISOString().slice(0, 10);
  const resumoDia = minuto >= 22 * 60 ? dia : minuto >= 9 * 60 && minuto < 10 * 60 && (estado.dias[ontemResumo] || estado.publicacoesPorDia[ontemResumo]) ? ontemResumo : null;
  if (!soViews && !primeira && resumoDia) {
    const confirmadas = Object.keys(estado.publicacoesPorDia[resumoDia] || {}).length;
    const metricasDia = estado.dias[resumoDia];
    const views = metricasDia ? ` ${fmt(metricasDia.views)} views observadas${metricasDia.parcial ? " (coleta parcial)" : ""}.` : " Views ainda indisponíveis.";
    emitir("resumo", `resumo-${resumoDia}`, resumoDia === dia ? "resumo do dia" : "resumo de ontem", `${confirmadas} publicação(ões) confirmada(s) pelo Estúdio desde a primeira consulta de ${resumoDia === dia ? "hoje" : "ontem"}.${views}${proximoTexto}`, "/#semana");
  }
  if (numero(dados.naoLidas)) {
    if (primeira && dados.naoLidas > 0) estado.ultimoDm = agora;
    if (!primeira && dados.naoLidas >= 5 && (!estado.ultimoDm || agora - estado.ultimoDm >= 30 * MIN)) { emitir("dms", `dms-${Math.floor(agora / (30 * MIN))}`, "mensagens para responder", `${dados.naoLidas} conversa(s) não lida(s).`, "/#mensagens"); estado.ultimoDm = agora; }
    estado.pendentes = dados.naoLidas;
  }
  if (soViews) estado.viewsIniciadas = true; else estado.inicializado = true;
  // Conquistas de vídeos ficam nos contadores. Chaves temporais e séries têm retenção limitada.
  estado.emitidos = Object.fromEntries(Object.entries(estado.emitidos).filter(([, t]) => agora - t < 90 * DIA));
  estado.dias = Object.fromEntries(Object.entries(estado.dias).filter(([d]) => d >= new Date(agora - 90 * DIA).toISOString().slice(0, 10)));
  estado.publicacoesPorDia = Object.fromEntries(Object.entries(estado.publicacoesPorDia).filter(([d]) => d >= new Date(agora - 7 * DIA).toISOString().slice(0, 10)));
  return { estado, eventos };
}

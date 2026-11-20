// Contas da aba Resultados: transforma o que o Zernio devolve em números com comparação,
// série dia a dia, formatos, mapa de seguidores online, público e recomendações por regra simples (sem IA).
// Tudo aqui é função pura: entra dado, sai dado. Quem busca no Zernio é o estudio.mjs.

export const NOME_TIPO = { reels: "Reels", carrossel: "Carrossel", foto: "Foto", story: "Story" };
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const arred = (v, casas = 0) => { const f = 10 ** casas; return Math.round((Number(v) || 0) * f) / f; };
const vezes = (a, b) => arred(a / b, 1).toLocaleString("pt-BR");
const milBR = (v) => Math.round(v).toLocaleString("pt-BR");

// Motivo em português simples pra um bloco que não veio.
export function motivo(erro) {
  if (erro?.provider === 'instagram') return erro.message || 'O Instagram não disponibilizou esta métrica.';
  const st = erro?.status || 0;
  const txt = `${erro?.message || ""} ${JSON.stringify(erro?.detalhe || "")}`;
  if (/add-on|addon|analytics add/i.test(txt) || st === 402) return "Precisa do complemento de Análises ligado na sua conta do Zernio.";
  if (st === 429) return "O Zernio pediu pra ir mais devagar. Toque em Atualizar daqui a 1 minuto.";
  if (st === 401) return "A chave do Zernio não vale mais. Cole uma nova em Ajustes.";
  if (st === 0) return "Sem conexão com o Zernio agora. Confira a internet e toque em Atualizar.";
  return "Não deu pra carregar agora. Tente de novo em alguns minutos.";
}

// Agora x antes: diferença e porcentagem (null quando não dá pra comparar).
export function comparar(agora, antes) {
  if (agora == null) return null;
  if (antes == null) return { agora, antes: null, dif: null, pct: null };
  return { agora, antes, dif: arred(agora - antes, 2), pct: antes > 0 ? arred(((agora - antes) / antes) * 100, 1) : null };
}

// Série do painel (atribuição "recebida": cada dia tem o que chegou naquele dia, em qualquer post).
export function serieDiaria(painel) {
  const d = Array.isArray(painel?.daily) ? painel.daily : [];
  return d.map((x) => ({ data: x.date, views: x.views || x.impressions || 0, alcance: x.reach || 0, engajamento: x.engagement || 0, seguidores: x.followersGained || 0 }));
}

// Ganhos e perdas de seguidores por dia. Usa o histórico do Instagram; se ele ainda não tem nada,
// cai no saldo diário do painel (aí só dá pra ver o saldo, não separado).
export function ganhosPerdas(historico, serie = []) {
  const m = historico?.metrics || {};
  const g = m.followers_gained?.values || [], p = m.followers_lost?.values || [];
  if (g.length || p.length) {
    const porDia = new Map();
    for (const v of g) porDia.set(v.date, { data: v.date, ganhos: v.value || 0, perdidos: 0 });
    for (const v of p) porDia.set(v.date, { ...(porDia.get(v.date) || { data: v.date, ganhos: 0 }), perdidos: Math.abs(v.value || 0) });
    const dias = [...porDia.values()].sort((a, b) => a.data.localeCompare(b.data));
    const ganhos = dias.reduce((s, x) => s + x.ganhos, 0), perdidos = dias.reduce((s, x) => s + x.perdidos, 0);
    if (ganhos || perdidos) return { fonte: "historico", dias, ganhos, perdidos, saldo: ganhos - perdidos };
  }
  if (serie.some((x) => x.seguidores)) {
    const dias = serie.map((x) => ({ data: x.data, ganhos: Math.max(0, x.seguidores), perdidos: Math.max(0, -x.seguidores) }));
    const ganhos = dias.reduce((s, x) => s + x.ganhos, 0), perdidos = dias.reduce((s, x) => s + x.perdidos, 0);
    return { fonte: "saldo", dias, ganhos, perdidos, saldo: ganhos - perdidos };
  }
  return null;
}

// Média por formato (Reels, Carrossel, Foto) com os posts do período.
export function formatos(posts) {
  const grupos = {};
  for (const p of posts) (grupos[p.tipo] ||= []).push(p);
  const lista = Object.entries(grupos).map(([tipo, ps]) => ({
    tipo, nome: NOME_TIPO[tipo] || tipo, posts: ps.length,
    views: Math.round(ps.reduce((s, p) => s + p.n.views, 0) / ps.length),
    alcance: Math.round(ps.reduce((s, p) => s + p.n.alcance, 0) / ps.length),
    engajamento: arred(ps.reduce((s, p) => s + p.n.engajamento, 0) / ps.length, 2),
  })).sort((a, b) => b.views - a.views);
  return { lista, recomendacao: recomendarFormato(lista) };
}
function recomendarFormato(lista) {
  if (!lista.length) return null;
  if (lista.length === 1) {
    const f = lista[0];
    return f.posts >= 3 ? `Todos os seus posts do período foram ${f.nome}. Teste ${f.tipo === "carrossel" ? "um Reels" : "um carrossel"} essa semana pra comparar.` : null;
  }
  const comPosts = lista.filter((f) => f.posts >= 2);
  if (comPosts.length < 2) return "Ainda tem poucos posts de cada formato pra comparar. Varie um pouco e olhe de novo daqui a 2 semanas.";
  const [a, b] = comPosts;
  if (!b.views || a.views / b.views < 1.3) return `${a.nome} e ${b.nome} estão rendendo parecido. Continue alternando.`;
  return `Seus ${a.nome} têm ${vezes(a.views, b.views)}× mais visualizações que ${b.nome.toLowerCase()}. Faça mais ${a.nome}.`;
}

// Dia da semana (0 = domingo) e hora de um instante, no fuso do perfil.
const formatadores = new Map();
export function diaHoraNoFuso(ms, fuso) {
  if (!formatadores.has(fuso)) formatadores.set(fuso, new Intl.DateTimeFormat("en-US", { timeZone: fuso, weekday: "short", hour: "numeric", hourCycle: "h23" }));
  const partes = Object.fromEntries(formatadores.get(fuso).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { dia: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(partes.weekday), hora: Number(partes.hour) % 24 };
}

// Mapa de calor 7 dias x 24 horas de seguidores online, no fuso do perfil.
// O Meta não diz o fuso das horas. Cada dia termina em endTime (07:00 ou 08:00 UTC = meia-noite no horário
// do Pacífico), então a hora "0" é a primeira hora da janela de 24 h que termina em endTime: instante = endTime − 24 h + k h.
// Conferido na conta real: o vale cai às 3–4 h da manhã de Brasília e o pico à noite, como esperado.
export function mapaOnline(dias, fuso) {
  const soma = Array.from({ length: 7 }, () => Array(24).fill(0));
  const qtd = Array.from({ length: 7 }, () => Array(24).fill(0));
  let usados = 0;
  for (const d of dias || []) {
    const fim = Date.parse(String(d.endTime || "").replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
    if (!fim || !d.hours) continue;
    let algum = false;
    for (const [k, v] of Object.entries(d.hours)) {
      const h = Number(k);
      if (!Number.isInteger(h) || h < 0 || h > 23 || typeof v !== "number") continue;
      const { dia, hora } = diaHoraNoFuso(fim - 24 * 3600e3 + h * 3600e3, fuso);
      soma[dia][hora] += v; qtd[dia][hora]++; algum = true;
    }
    if (algum) usados++;
  }
  if (!usados) return null;
  const grade = soma.map((linha, d) => linha.map((v, h) => (qtd[d][h] ? Math.round(v / qtd[d][h]) : 0)));
  let pico = { dia: 0, hora: 0, valor: -1 };
  grade.forEach((linha, d) => linha.forEach((v, h) => { if (v > pico.valor) pico = { dia: d, hora: h, valor: v }; }));
  // hora do dia mais forte (média dos 7 dias) e dia mais forte (média das 24 horas)
  const porHora = Array.from({ length: 24 }, (_, h) => grade.reduce((s, l) => s + l[h], 0) / 7);
  const porDia = grade.map((l) => l.reduce((s, v) => s + v, 0) / 24);
  const horaForte = porHora.indexOf(Math.max(...porHora));
  const diaForte = porDia.indexOf(Math.max(...porDia));
  return { grade, max: pico.valor, pico, horaForte, diaForte, dias: usados };
}

// Público: idade, gênero, cidades e país em porcentagem.
const ORDEM_IDADE = ["13-17", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
const NOME_GENERO = { F: "Mulheres", M: "Homens", U: "Não informado" };
export function publico(demo) {
  const lst = (k) => (Array.isArray(demo?.[k]) ? demo[k].filter((x) => x && typeof x.value === "number" && Number.isFinite(x.value) && x.value > 0) : []);
  const idade = lst("age"), genero = lst("gender"), cidade = lst("city"), pais = lst("country");
  const basePais=pais.reduce((s,x)=>s+x.value,0);
  const base = idade.reduce((s, x) => s + x.value, 0) || genero.reduce((s, x) => s + x.value, 0) || basePais;
  if (!base) return null;
  const pct = (v) => arred((v / base) * 100, 1);
  let nomePais = (c) => c;
  try { const dn = new Intl.DisplayNames(["pt-BR"], { type: "region" }); nomePais = (c) => { try { return dn.of(c) || c; } catch { return c; } }; } catch {}
  const topPais = [...pais].sort((a, b) => b.value - a.value)[0];
  const paises=[...pais].sort((a,b)=>b.value-a.value).map(x=>({codigo:String(x.dimension||'').toUpperCase(),rotulo:nomePais(String(x.dimension||'').toUpperCase()),pct:arred(x.value/basePais*100,1)}));
  return {
    total: base,
    idade: [...idade].sort((a, b) => ORDEM_IDADE.indexOf(a.dimension) - ORDEM_IDADE.indexOf(b.dimension)).map((x) => ({ rotulo: x.dimension, pct: pct(x.value) })),
    genero: [...genero].sort((a, b) => b.value - a.value).map((x) => ({ rotulo: NOME_GENERO[x.dimension] || x.dimension, chave: x.dimension, pct: pct(x.value) })),
    cidades: [...cidade].sort((a, b) => b.value - a.value).slice(0, 5).map((x) => ({ rotulo: String(x.dimension).split(",")[0].trim(), pct: pct(x.value) })),
    pais: topPais ? { rotulo: nomePais(topPais.dimension), pct: pct(topPais.value) } : null,
    paises,
    paisesBase:basePais,
  };
}

// Frequência: em semanas com N posts, quanto cada post engajou e quanto a semana somou.
// "Ideal" = a frequência que somou mais engajamento na semana, entre as vistas em pelo menos 2 semanas.
export function frequencia(linhas) {
  const l = (linhas || []).filter((x) => x.posts_per_week > 0).map((x) => ({
    porSemana: x.posts_per_week, semanas: x.weeks_count || 0,
    porPost: arred(x.avg_engagement, 1), taxa: arred(x.avg_engagement_rate, 2),
    naSemana: Math.round(x.posts_per_week * (x.avg_engagement || 0)),
  })).sort((a, b) => a.porSemana - b.porSemana);
  if (!l.length) return null;
  const firmes = l.filter((x) => x.semanas >= 2);
  const ideal = firmes.length >= 2 ? firmes.reduce((m, x) => (x.naSemana > m.naSemana ? x : m)) : null;
  return { linhas: l, ideal };
}

// Quanto do engajamento chega nas primeiras 6 horas (só quando tem posts suficientes).
export function vidaDosPosts(buckets) {
  const b = (buckets || []).find((x) => x.bucket_order === 0);
  return b && b.post_count >= 3 ? { primeiras6h: Math.round(b.avg_pct_of_final), posts: b.post_count } : null;
}

// 2 a 4 recomendações por regra simples, a partir do que veio. Nada inventado: sem dado, sem recomendação.
export function recomendacoes(r) {
  const lista = [];
  const f = r.formatos || [];
  const fr = f.filter((x) => x.posts >= 2);
  if (fr.length >= 2 && fr[1].views && fr[0].views / fr[1].views >= 1.3) {
    lista.push({ tipo: "formato", titulo: `Faça mais ${fr[0].nome}`, texto: `Seus ${fr[0].nome} têm ${vezes(fr[0].views, fr[1].views)}× mais visualizações por post que ${fr[1].nome.toLowerCase()} (${milBR(fr[0].views)} contra ${milBR(fr[1].views)}). Troque ${fr[1].tipo === "foto" ? "uma" : "um"} ${fr[1].nome.toLowerCase()} da semana por ${fr[0].nome}.` });
  }
  if (r.online) {
    const h = r.online.horaForte;
    lista.push({ tipo: "horario", titulo: `Poste perto das ${h}h`, texto: `É quando mais seguidores seus estão online (média de ${milBR(r.online.max)} no pico, ${DIAS[r.online.pico.dia]} às ${r.online.pico.hora}h). Agende uns 30 minutos antes.` });
  } else if (r.horarios?.length) {
    const h = r.horarios[0];
    lista.push({ tipo: "horario", titulo: `Use ${DIAS[h.dia]} às ${h.hora}`, texto: "Foi o horário em que seus posts tiveram mais engajamento. Coloque na grade com o botão em “Melhores horários”." });
  }
  if (r.frequencia?.ideal) {
    const i = r.frequencia.ideal;
    const atual = r.dias ? arred((r.totais.posts / r.dias) * 7, 1) : null;
    lista.push({ tipo: "ritmo", titulo: `Mire em ${i.porSemana} post${i.porSemana > 1 ? "s" : ""} por semana`, texto: `Nas semanas com ${i.porSemana} posts você somou mais engajamento (≈${milBR(i.naSemana)} interações na semana).${atual != null ? ` No período você fez ${atual.toLocaleString("pt-BR")} por semana.` : ""}` });
  }
  const m = r.melhores?.[0];
  const media = r.totais?.posts ? r.totais.views / r.totais.posts : 0;
  if (m && r.totais.posts >= 3 && media && m.n.views >= 1.5 * media) {
    lista.push({ tipo: "campeao", titulo: "Reaproveite seu post campeão", texto: `“${m.titulo}” teve ${milBR(m.n.views)} visualizações, ${vezes(m.n.views, media)}× a sua média. Reposte nos Stories ou faça uma parte 2.`, link: m.link || null });
  }
  if (lista.length < 4 && r.vida && r.vida.primeiras6h >= 50) {
    lista.push({ tipo: "vida", titulo: "Fique por perto depois de postar", texto: `Seus posts ganham ${r.vida.primeiras6h}% do engajamento nas primeiras 6 horas. Responda os comentários logo depois de publicar.` });
  }
  if (!lista.length && r.totais?.posts === 0) {
    lista.push({ tipo: "comeco", titulo: "Publique o primeiro post do período", texto: "Sem post publicado não tem número pra comparar. Agende 2 ou 3 posts essa semana e volte aqui." });
  }
  return lista.slice(0, 4);
}

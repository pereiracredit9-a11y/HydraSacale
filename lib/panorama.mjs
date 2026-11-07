export async function montarPanorama(estudio) {
  const resultados = await Promise.allSettled([estudio.resultados(30), estudio.feedPublicado(), estudio.automacoes(), estudio.directConversas()]);
  const [metricas, feed, autos, dms] = resultados.map((r) => r.status === "fulfilled" ? r.value : null);
  const automacoes = Array.isArray(autos) ? autos : [];
  const somar = (k) => autos && automacoes.every(a=>a.numeros?.[k] != null) ? automacoes.reduce((n, a) => n + Number(a.numeros[k]), 0) : null;
  const publicados = feed?.posts || [];
  const videos = publicados.filter((p) => p.tipo === "reels" && p.n?.views != null);
  const ordem = [...videos].sort((a, b) => b.n.views - a.n.views || (b.n.curtidas || 0) - (a.n.curtidas || 0));
  return {
    conferidoEm: new Date().toISOString(), conta: feed?.conta || null,
    seguidores: metricas?.seguidores || null,
    dms: { conversas: dms ? dms.conversas.length : null, parcial: !!dms?.cursor, naoLidas: dms ? dms.conversas.reduce((n, c) => n + Number(c.nNaoLidas || 0), 0) : null, enviados: somar("enviados"), entregues: somar("entregues"), lidos: somar("lidos"), cliques: somar("cliques"), falhas: somar("falhas") },
    videos, melhoresVideos: ordem.slice(0, 5), pioresVideos: [...ordem].reverse().slice(0, 5), videosComMetricas: videos.length,
    automacoes: automacoes.sort((a, b) => (b.numeros?.cliques || 0) - (a.numeros?.cliques || 0) || (b.numeros?.enviados || 0) - (a.numeros?.enviados || 0)).slice(0, 10),
    novosSeguidoresPorAutomacao: null,
    avisos: resultados.map((r, i) => r.status === "rejected" ? ["Métricas", "Publicações", "Automações", "DMs"][i] + ": " + r.reason.message : null).filter(Boolean),
  };
}

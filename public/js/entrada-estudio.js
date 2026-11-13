// Links antigos, retornos das redes e instalações existentes continuam no painel.
(() => {
  if (location.pathname !== '/') return;
  const params = new URLSearchParams(location.search);
  const parametrosDoPainel = ['app', 'cadastro', 'integracao', 'conta', 'integracaoRetorno', 'redeRetorno', 'voltou', 'instagram', 'code', 'access_token'];
  const secao = location.hash.slice(1).split('/')[0];
  const secoesDoPainel = ['semana', 'pauta', 'posts', 'feed', 'direct', 'mensagens', 'comentarios', 'resultados', 'biblioteca', 'ajustes', 'storylink', 'bio-priv', 'importar-perfil', 'clientes'];
  const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (instalado || parametrosDoPainel.some(nome => params.has(nome)) || secoesDoPainel.includes(secao)) {
    location.replace('/painel' + location.search + location.hash);
  }
})();

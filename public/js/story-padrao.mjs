// "Usar como padrão da extensão": guarda o Story com link configurado no painel dentro do Companion.
// Depois, no popup da extensão, "Postar Story com link" publica esse Story na conta aberta no Instagram.
export function erroPadraoStory(d) {
  if (!d?.extensaoInstalada) return 'Instale o Companion e recarregue esta página.';
  if (!d.arquivo) return 'Escolha uma imagem JPEG ou vídeo MP4 para o Story.';
  if (!/^https:\/\/\S+$/i.test(String(d.link || '').trim())) return 'O link do sticker precisa começar com https://.';
  if (!d.textoBotao?.trim() || d.textoBotao.trim().length > 30) return 'Informe um texto de sticker com até 30 caracteres.';
  return '';
}
// Mensagem enviada à ponte da extensão (content-bridge.js → ESTUDIO_STORY_PADRAO_SALVAR).
export function pedidoPadraoStory(d, { estilo, mencao, requestId }) {
  return { tipo: 'ESTUDIO_STORY_DEFINIR_PADRAO', requestId, draft: { file: d.arquivo, link: d.link.trim(), buttonText: d.textoBotao.trim(), titulo: String(d.titulo || d.textoBotao || '').trim().slice(0, 60), style: estilo, mention: d.mencao ? { username: d.mencao, ...mencao } : null } };
}
export function definirPadraoStory(d, { estilo, mencao, janela = globalThis.window, prazoMs = 60000 } = {}) {
  const erro = erroPadraoStory(d);
  if (erro) return Promise.reject(Error(erro));
  const requestId = globalThis.crypto?.randomUUID?.() || 'padrao-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  return new Promise((resolve, reject) => {
    const fim = setTimeout(() => { janela.removeEventListener('message', receber); reject(Error('O Companion não respondeu. Atualize a extensão e recarregue esta página.')); }, prazoMs);
    function receber(e) {
      if (e.source !== janela || e.origin !== janela.location.origin || e.data?.tipo !== 'ESTUDIO_STORY_PADRAO_RESULT' || e.data.requestId !== requestId) return;
      clearTimeout(fim); janela.removeEventListener('message', receber);
      const r = e.data.resultado;
      if (r?.ok) resolve(r); else reject(Error(r?.note || 'Não foi possível guardar o Story padrão.'));
    }
    janela.addEventListener('message', receber);
    janela.postMessage(pedidoPadraoStory(d, { estilo, mencao, requestId }), janela.location.origin);
  });
}

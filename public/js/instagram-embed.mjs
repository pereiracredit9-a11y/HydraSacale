export function urlEmbedInstagram(valor) {
  try {
    const u = new URL(valor);
    if (u.protocol !== 'https:' || !['instagram.com','www.instagram.com'].includes(u.hostname)) return null;
    const m = u.pathname.match(/^\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)\/?$/);
    return m ? `https://www.instagram.com/${m[1] === 'reels' ? 'reel' : m[1]}/${m[2]}/embed/` : null;
  } catch { return null; }
}
export function ativarEmbedReel(elemento) {
  const caixa = elemento.closest?.('.dm-compartilhado-card');
  const iframe = caixa?.querySelector('.dm-reel-embed iframe');
  if (!iframe || !urlEmbedInstagram(iframe.dataset.permalink)) return false;
  iframe.src = urlEmbedInstagram(iframe.dataset.permalink);
  iframe.parentElement.hidden = false;
  caixa.classList.add('usando-embed');
  return true;
}

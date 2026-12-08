// Prévia local: recarrega a página sozinha quando um arquivo do painel muda no servidor.
// Em produção (domínio próprio ou *.vercel.app) não faz nada.
const local = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname) || location.hostname.endsWith('.localhost');
if (local) {
  let ultima = '';
  let espera = 0;
  const ocupado = () => {
    const alvo = document.activeElement;
    if (alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)) return true;
    if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return true;
    return false;
  };
  const conferir = async () => {
    if (espera) return;
    if (document.visibilityState === 'hidden') { espera = window.setTimeout(() => { espera = 0; conferir(); }, 4000); return; }
    try {
      const r = await fetch('/api/dev/versao', { cache: 'no-store' });
      if (!r.ok) return;
      const { v } = await r.json();
      if (!v) return;
      if (ultima && v !== ultima) {
        if (ocupado()) { espera = window.setTimeout(() => { espera = 0; conferir(); }, 4000); return; }
        location.reload();
        return;
      }
      ultima = v;
    } catch {}
  };
  conferir();
  setInterval(conferir, 1500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) conferir(); });
}

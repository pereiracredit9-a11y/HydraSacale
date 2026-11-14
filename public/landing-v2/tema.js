// Aplicado antes das folhas de estilo para evitar a troca visual ao abrir.
try {
  const salvo=localStorage.getItem('seuestudio-landing-theme');
  document.documentElement.dataset.theme=salvo==='dark'||salvo==='light'?salvo:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
} catch { document.documentElement.dataset.theme='light'; }

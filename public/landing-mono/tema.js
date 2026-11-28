// Antes das folhas de estilo: preto é o padrão; o botão de tema guarda a escolha de quem preferir claro.
try {
  document.documentElement.dataset.theme=localStorage.getItem('seuestudio-landing-theme')==='light'?'light':'dark';
} catch { document.documentElement.dataset.theme='dark'; }

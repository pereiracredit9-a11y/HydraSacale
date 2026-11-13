// Interações locais da landing: a prévia não acessa contas nem publica conteúdo.
const nav = document.getElementById('marketing-menu');
const menuButton = document.querySelector('.menu-button');
const mobile = matchMedia('(max-width:1279px)');
function setMenu(open, returnFocus = false) {
  nav.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  if (!open) nav.querySelectorAll('details[open]').forEach(detail => detail.open = false);
  if (returnFocus) menuButton.focus();
}
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('click', e => { if (!e.target.closest('.marketing-nav')) setMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') setMenu(false, true);
});
mobile.addEventListener('change', () => setMenu(false));
setMenu(false);

const paths = {
  folder:'<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  play:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m10 8 6 4-6 4z"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  chat:'<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5zM8 10h8M8 14h5"/>',
  profile:'<rect x="4" y="2" width="16" height="20" rx="4"/><circle cx="12" cy="8" r="2"/><path d="M8 14h8M8 18h8"/>',
  people:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m5 10v-3a6 6 0 0 0-4-5"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
};
function icon(name, size = 24) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}
const featureIcons = ['folder', 'play', 'link', 'chat', 'profile', 'people'];
document.querySelectorAll('.filter-symbol').forEach((symbol, i) => {
  symbol.querySelector('svg').outerHTML = icon(featureIcons[i], 25);
});
const demo = document.querySelector('.traffic-demo');
if (demo) {
const buttons = [...demo.querySelectorAll('.visitor-picker button')];
const stages = [
  { icon:'calendar', title:'Da ideia para a semana', tag:'Pauta organizada', description:'Reúna suas ideias na pauta e organize os conteúdos no calendário. Sua próxima publicação começa aqui.' },
  { icon:'play', title:'Seu próximo post, preparado', tag:'Pronto para revisar', description:'Escolha a conta, prepare os arquivos e ajuste a legenda. Publique agora ou defina o horário de cada conteúdo.' },
  { icon:'chart', title:'Publicou. E deu resultado?', tag:'Mais clareza para decidir', description:'Consulte o feed e as métricas disponíveis da conta. Acompanhe as conversas e use o que aprendeu no próximo conteúdo.' },
];
let animationTimer;
function selectStage(index) {
  const stage = stages[index];
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  demo.querySelector('.source-node').innerHTML = icon(stage.icon);
  demo.querySelector('.destination-node').innerHTML = icon(index === 2 ? 'chart' : 'check');
  demo.querySelector('.decision h3').textContent = stage.title;
  demo.querySelector('.result-tag').innerHTML = `${stage.tag}${icon('check', 13)}`;
  demo.querySelector('.decision p').textContent = stage.description;
  demo.removeAttribute('data-changing');
  void demo.offsetWidth;
  demo.setAttribute('data-changing', '');
  clearTimeout(animationTimer);
  animationTimer = setTimeout(() => demo.removeAttribute('data-changing'), 400);
}
buttons.forEach((button, index) => {
  button.querySelector('svg').outerHTML = icon(stages[index].icon, 15);
  button.addEventListener('click', () => selectStage(index));
});
selectStage(0);
demo.setAttribute('aria-label', 'Explore as etapas da sua operação');
demo.querySelector('.visitor-picker').setAttribute('aria-label', 'Etapas da operação');
}

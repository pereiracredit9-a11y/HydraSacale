import { writeFile } from 'node:fs/promises';
import { marcaRaposa } from '../public/js/brand-logo.mjs';

// Fonte vetorial única para a marca animada, favicons e ícones rasterizados.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><title>Raposa do Seu Estúdio</title><rect width="200" height="200" fill="#0c1320"/><style>.logo-body{fill:#f58a42}.logo-ear{fill:#6d392e}.logo-face{fill:#fff1dd}.logo-eyes{fill:#172235;stroke:#172235;stroke-width:3;stroke-linecap:round}.logo-eyes path{fill:none}.logo-nose{fill:#172235}.logo-smile{fill:none;stroke:#172235;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}</style><g transform="translate(22 22) scale(.78)">${marcaRaposa}</g></svg>`;
for (const relative of ['public/img/raposa.svg', 'public/img/icone.svg', 'extensao-story/icon.svg']) {
  await writeFile(new URL('../' + relative, import.meta.url), svg);
}
console.log('Marca vetorial da raposa atualizada. Rasterize raposa.svg nos tamanhos 180, 192, 512 e 1024 para os ícones PNG.');

import {readFile,writeFile} from 'node:fs/promises';
const fonte=await readFile(new URL('../public/js/mono-progresso.mjs',import.meta.url),'utf8');
const corpo=fonte.replace(/^export /gm,'');
await writeFile(new URL('../extensao-story/mono-progresso.js',import.meta.url),'// Gerado por ferramentas/gerar-mono-progresso.mjs.\n(()=>{\n'+corpo+'\nglobalThis.EstudioMonoProgresso={PERSONAGENS_PROGRESSO,visualProgresso,criarCenaProgresso,atualizarCenaProgresso,CSS_PROGRESSO};\n})();\n');

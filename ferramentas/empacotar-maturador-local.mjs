import {readFile,writeFile,readdir} from 'node:fs/promises';
import {zipArquivos} from '../lib/zip.mjs';
const root=new URL('../',import.meta.url),manifest=JSON.parse(await readFile(new URL('extensao-story/manifest.json',root),'utf8'));
const arquivos=['Iniciar auxiliar do Maturador.cmd','public/js/maturador-lote.mjs','public/js/maturador-hydra.mjs','public/js/sirius-mail.mjs','public/js/maturador-sirius.mjs'];
for(const nome of await readdir(new URL('ferramentas/maturador-local/',root)))if(/\.(mjs|md)$/.test(nome))arquivos.push('ferramentas/maturador-local/'+nome);
for(const nome of ['instagram-identity.js','story-draft.js','content-instagram.js','mono-desenho.js','mono-progresso.js','companion-dock.js','maturador-content.js','maturador-core.js','maturador-outlook.js','maturador-email-usage.js','maturador-cadastro.js','instagram-session.js','story-transport.js','accountcenter-background.js','maturador-background.js'])arquivos.push('extensao-story/'+nome);
const partes=await Promise.all(arquivos.map(async nome=>[nome,await readFile(new URL(nome,root))]));
partes.push(['package.json',JSON.stringify({name:'hydra-maturador-local',private:true,type:'module',version:manifest.version,engines:{node:'>=22'},scripts:{start:'node ferramentas/maturador-local/servidor.mjs'}},null,2)]);
const nome='HydraScale-Maturador-Local-'+manifest.version+'.zip';await writeFile(new URL('public/'+nome,root),zipArquivos(partes));console.log(nome);

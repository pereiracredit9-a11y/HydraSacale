import { readFile, writeFile } from 'node:fs/promises';
import { gerarExtensaoStory } from '../lib/story-extension.mjs';
const files=['extensao-story/manifest.json','extensao-story/background.js','extensao-story/content-bridge.js','extensao-story/content-instagram.js','extensao-story/maturador-background.js','extensao-story/maturador-content.js','extensao-story/popup.html','extensao-story/importar.html','extensao-story/telegram-midias.js','public/js/story-editor.mjs','public/js/maturador-instagram.mjs','tests/story-extension-download.test.mjs','tests/story-connection.test.mjs'];
for(const f of files){let s=await readFile(new URL('../'+f,import.meta.url),'utf8');s=s.replaceAll('3.2.0','3.3.0').replaceAll('3\\.2\\.0','3\\.3\\.0');await writeFile(new URL('../'+f,import.meta.url),s);}
const mp=new URL('../extensao-story/manifest.json',import.meta.url),m=JSON.parse(await readFile(mp,'utf8'));
for(const c of m.content_scripts)if(c.matches.includes('https://web.telegram.org/*'))c.js=['telegram-clonador.js','telegram-midias-core.js','telegram-midias.js'];
await writeFile(mp,JSON.stringify(m,null,2)+'\n');
for(const f of ['server.mjs','vercel.json']){let s=await readFile(new URL('../'+f,import.meta.url),'utf8');const slash=f==='vercel.json'?'\\\\':'\\';if(!s.includes('|3'+slash+'.0'))s=s.replace('|2'+slash+'.0','|2'+slash+'.0|3'+slash+'.0');await writeFile(new URL('../'+f,import.meta.url),s);}
const p=await gerarExtensaoStory();await writeFile(new URL('../public/'+p.nome,import.meta.url),p.bytes);console.log(p.nome+' ('+p.bytes.length+' bytes)');

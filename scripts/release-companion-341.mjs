import {readFile,writeFile} from 'node:fs/promises';
import {gerarExtensaoStory} from '../lib/story-extension.mjs';
const files=['extensao-story/manifest.json','extensao-story/background.js','extensao-story/content-bridge.js','extensao-story/content-instagram.js','extensao-story/maturador-background.js','extensao-story/maturador-content.js','extensao-story/popup.html','extensao-story/importar.html','extensao-story/telegram-midias.js','public/js/story-editor.mjs','public/js/maturador-instagram.mjs','tests/story-extension-download.test.mjs','tests/story-connection.test.mjs'];
for(const f of files){let s=await readFile(new URL('../'+f,import.meta.url),'utf8');s=s.replaceAll('3.4.0','3.4.1').replaceAll('3\\.4\\.0','3\\.4\\.1');await writeFile(new URL('../'+f,import.meta.url),s);}
for(const f of ['server.mjs','vercel.json']){let s=await readFile(new URL('../'+f,import.meta.url),'utf8');const slash=f==='vercel.json'?'\\\\':'\\';s=s.replace('|4'+slash+'.0','|4'+slash+'.[01]');await writeFile(new URL('../'+f,import.meta.url),s);}
const p=await gerarExtensaoStory();await writeFile(new URL('../public/'+p.nome,import.meta.url),p.bytes);console.log(p.nome+' ('+p.bytes.length+' bytes)');

import { readFile, writeFile } from 'node:fs/promises';
import { gerarKitTelegram } from '../lib/telegram-media-kit.mjs';
import { gerarExtensaoStory } from '../lib/story-extension.mjs';
const files = ['extensao-story/manifest.json','extensao-story/background.js','extensao-story/content-bridge.js','extensao-story/content-instagram.js','extensao-story/maturador-background.js','extensao-story/maturador-content.js','extensao-story/popup.html','extensao-story/importar.html','extensao-story/telegram-midias.js','public/js/story-editor.mjs','public/js/maturador-instagram.mjs','tests/story-extension-download.test.mjs','tests/story-connection.test.mjs'];
for (const f of files) {
  let s = await readFile(new URL('../'+f,import.meta.url),'utf8');
  s = s.replaceAll('3.1.4','3.2.0').replaceAll('3\\.1\\.4','3\\.2\\.0');
  await writeFile(new URL('../'+f,import.meta.url),s);
}
const manifestPath = new URL('../extensao-story/manifest.json',import.meta.url);
const manifest = JSON.parse(await readFile(manifestPath,'utf8'));
manifest.action.default_title = 'Seu Estúdio Companion';
for (const s of manifest.content_scripts) if(s.matches.includes('https://web.telegram.org/*')) s.js = ['telegram-clonador.js'];
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
const kit = await gerarKitTelegram();
for (const f of ['server.mjs','vercel.json']) {
  let s = await readFile(new URL('../'+f,import.meta.url),'utf8');
  const slash = f === 'vercel.json' ? '\\\\' : '\\';
  if (!s.includes('1'+slash+'.[01234]|2'+slash+'.0')) s = s.replace('1'+slash+'.[01234]', '1'+slash+'.[01234]|2'+slash+'.0');
  await writeFile(new URL('../'+f,import.meta.url),s);
}
await writeFile(new URL('../extensao-story/importador-telegram.zip',import.meta.url),kit);
await writeFile(new URL('../public/Seu-Estudio-Importador-Telegram-1.0.0.zip',import.meta.url),kit);
const pacote = await gerarExtensaoStory();
await writeFile(new URL('../public/'+pacote.nome,import.meta.url),pacote.bytes);
console.log(pacote.nome+' ('+pacote.bytes.length+' bytes); importador ('+kit.length+' bytes)');

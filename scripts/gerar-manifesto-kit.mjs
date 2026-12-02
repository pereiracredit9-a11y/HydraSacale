import fs from 'node:fs/promises';
const pasta=new URL('../public/maturador/kit/',import.meta.url),destino=new URL('../lib/maturador-kit-assets.mjs',import.meta.url);
const arquivos={};for(const nome of (await fs.readdir(pasta)).sort()){const st=await fs.stat(new URL(nome,pasta));if(st.isFile())arquivos[nome]=st.size;}
const texto='// Gerado por scripts/gerar-manifesto-kit.mjs. Metadados; mídias servidas pelo CDN.\nexport const KIT_ARQUIVOS = Object.freeze('+JSON.stringify(arquivos,null,2)+');\n';
if(process.argv.includes('--check')){if(await fs.readFile(destino,'utf8')!==texto)throw Error('Kit alterado. Execute node scripts/gerar-manifesto-kit.mjs antes de publicar.');}else await fs.writeFile(destino,texto);
console.log('Kit: '+Object.keys(arquivos).length+' arquivos conferidos.');

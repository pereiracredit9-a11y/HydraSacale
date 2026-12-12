import {readFile,writeFile,readdir} from 'node:fs/promises';
import {zipArquivos} from '../lib/zip.mjs';
const root=new URL('../',import.meta.url);
// O nome do pacote segue a versão do auxiliar (a mesma que ele responde na ponte),
// não a versão da extensão: é o arquivo que o botão "Baixar auxiliar" aponta.
const servidor=await readFile(new URL('ferramentas/maturador-local/servidor.mjs',root),'utf8');
const versao=/VERSAO_AUXILIAR\s*=\s*'([^']+)'/.exec(servidor)?.[1];
if(!versao)throw Error('Não achei VERSAO_AUXILIAR em ferramentas/maturador-local/servidor.mjs.');
const arquivos=['Iniciar auxiliar do Maturador.cmd','public/js/maturador-lote.mjs','public/js/maturador-hydra.mjs','public/js/sirius-mail.mjs','public/js/maturador-sirius.mjs'];
for(const nome of await readdir(new URL('ferramentas/maturador-local/',root)))if(/\.(mjs|md)$/.test(nome))arquivos.push('ferramentas/maturador-local/'+nome);
for(const nome of ['instagram-identity.js','story-draft.js','content-instagram.js','mono-desenho.js','mono-progresso.js','companion-dock.js','maturador-content.js','maturador-core.js','maturador-outlook.js','maturador-email-usage.js','maturador-cadastro.js','instagram-session.js','story-transport.js','accountcenter-background.js','maturador-background.js'])arquivos.push('extensao-story/'+nome);
const partes=await Promise.all(arquivos.map(async nome=>[nome,await readFile(new URL(nome,root))]));
partes.push(['package.json',JSON.stringify({name:'hydra-maturador-local',private:true,type:'module',version:versao,engines:{node:'>=22'},scripts:{start:'node ferramentas/maturador-local/servidor.mjs'}},null,2)]);
const nome='HydraScale-Maturador-Local-'+versao+'.zip';await writeFile(new URL('public/'+nome,root),zipArquivos(partes));console.log(nome);

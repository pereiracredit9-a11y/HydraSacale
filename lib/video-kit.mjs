import path from 'node:path';
import {promises as fs} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {zipArquivos} from './zip.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export async function gerarKit(config){
 const files=[];
 const walk=async(dir,prefix,filter=()=>true)=>{for(const e of await fs.readdir(dir,{withFileTypes:true})){if(e.isSymbolicLink()||!filter(e.name))continue;const p=path.join(dir,e.name),n=prefix+e.name;if(e.isDirectory())await walk(p,n+'/',filter);else files.push([n,await fs.readFile(p)]);}};
 await walk(path.join(ROOT,'companion'),'');
 await walk(path.join(ROOT,'lib'),'lib/',n=>!n.startsWith('.'));
 await walk(path.join(ROOT,'ferramentas/video'),'ferramentas/video/');
 for(const n of ['carrossel.mjs'])files.push(['ferramentas/'+n,await fs.readFile(path.join(ROOT,'ferramentas',n))]);
 await walk(path.join(ROOT,'public/js'),'public/js/');
 files.push(['package.json',await fs.readFile(path.join(ROOT,'package.json'))],['vinculo.json',JSON.stringify(config,null,2)],['.gitignore','vinculo.json\n.enviados.json\nnode_modules/\neditar/\neditados/\nconteudo/\ndados/\nprojetos/\n']);
 files.push(['AGENTS.md','Use skill/SKILL.md e skill/referencias/video.md. ESTUDIO é esta pasta. Use MCP seu-estudio para listar_brutos, executar_receita e enviar_editado. Para o gosto da pessoa e o vídeo do começo ao fim, leia skill/referencias/editor-pessoal.md (R14) e monte o GUIA_DE_ESTILO.md a partir de skill/referencias/GUIA_DE_ESTILO.modelo.md. Preserve os originais; confira os renders antes de enviar. Não publique nas redes sem pedido.']);
 files.push(['CLAUDE.md','Leia AGENTS.md antes de trabalhar.']);
 return zipArquivos(files);
}

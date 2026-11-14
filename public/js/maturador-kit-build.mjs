import {modeloMaturador,validarModelo,montarSlots} from './maturador-model.mjs';
import {conteudoKit} from './maturador-kit.mjs';
import {arquivosDoRoteiro,capaDoRoteiro} from './maturador-media.mjs';
// Used only by the local asset preparation tool; no receiver is shipped with the app.
export async function construirKit(destino,onProgress=()=>{}){
 const slots=montarSlots(validarModelo({inicio:'2099-01-01',duracao:9,dias:modeloMaturador()})),vistos=new Set();
 for(const s of slots){const r=conteudoKit(s);if(vistos.has(r.stem))continue;vistos.add(r.stem);onProgress(r.stem);
  const files=await arquivosDoRoteiro(r,s.tipo,'Pequenos Rituais');
  for(const [i,file]of files.entries()){const res=await fetch(destino+'/'+r.arquivos[i],{method:'PUT',body:file});if(!res.ok)throw Error('Falha ao salvar '+r.arquivos[i]);}
  const capa=await capaDoRoteiro(r,s.tipo),res=await fetch(destino+'/'+r.capa,{method:'PUT',body:capa});if(!res.ok)throw Error('Falha ao salvar capa.');
 }
 return {itens:vistoSize(vistos)};
}
const vistoSize=v=>v.size;

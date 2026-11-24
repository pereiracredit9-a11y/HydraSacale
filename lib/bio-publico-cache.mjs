// Página pública da Hydra Priv: HTML leve (imagens viram arquivos com cache longo) e cache curto em memória.
import {createHash} from "node:crypto";
import {renderBio} from "../public/js/bio-template.mjs";
const DATA=/^data:image\/(png|jpeg|webp);base64,([a-zA-Z0-9+/=]+)$/;
export function extrairImagens(config,slug){
  const imagens=new Map(),c={...config};
  for(const campo of ["avatar","capa"]){
    const m=DATA.exec(c[campo]||"");if(!m)continue;
    const ext=m[1]==="jpeg"?"jpg":m[1],hash=createHash("sha1").update(c[campo]).digest("hex").slice(0,12),nome=campo+"-"+hash+"."+ext;
    imagens.set(nome,{tipo:"image/"+m[1],bytes:Buffer.from(m[2],"base64")});c[campo]="/bio-img/"+slug+"/"+nome;
  }
  return{config:c,imagens};
}
export function compilarBio(config,slug){
  const {config:c,imagens}=extrairImagens(config,slug),html=renderBio(c);
  return{html,etag:'"'+createHash("sha1").update(html).digest("hex").slice(0,20)+'"',imagens};
}
export function criarCacheBio({buscar,ttl=20000,agora=()=>Date.now()}){
  const mapa=new Map();
  return{
    async obter(slug){
      const hit=mapa.get(slug);if(hit&&agora()-hit.t<ttl)return hit.v;
      const cfg=await buscar(slug);if(!cfg)return null;
      const v=compilarBio(cfg,slug);mapa.set(slug,{t:agora(),v});if(mapa.size>300)mapa.delete(mapa.keys().next().value);return v;
    },
    limpar(){mapa.clear();},
  };
}

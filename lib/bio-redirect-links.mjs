// Redirecionador da Hydra Priv: validação dos links que o dono salva. Só https:// e tg://.
import {randomUUID} from "node:crypto";
import {slug} from "./util.mjs";
const falha=(m,s=400)=>Object.assign(Error(m),{status:s});
const texto=(v,n)=>String(v||"").trim().slice(0,n);
const MAX_LINKS=20,MAX_FOTO=60000;
export function destinoRedirect(v){
  const s=String(v||"").trim();
  if(s&&s.length<=2000&&/^(https:\/\/|tg:\/\/)/i.test(s)&&!/[\s\u0000-\u001f\u007f<>\\]/.test(s)){
    try{
      const u=new URL(s);
      if(!u.username&&!u.password&&(u.protocol==="tg:"&&u.hostname||u.protocol==="https:"&&u.hostname.includes(".")))return u.href;
    }catch{}
  }
  throw falha("Use um destino que comece com https:// ou tg:// (por exemplo https://t.me/seucanal).");
}
function foto(v){
  const s=String(v||"").trim();if(!s)return "";
  if(s.length<=MAX_FOTO&&/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(s))return s;
  if(s.length<=2000&&/^https:\/\//i.test(s)){try{const u=new URL(s);if(!u.username&&!u.password)return u.href;}catch{}}
  throw falha("Use uma foto menor (PNG, JPG ou WebP) ou um endereço HTTPS.");
}
export function normalizarLinks(lista){
  if(!Array.isArray(lista))throw falha("Envie a lista de links.");
  if(lista.length>MAX_LINKS)throw falha(`Cada página guarda até ${MAX_LINKS} links.`);
  const slugs=new Set(),ids=new Set();
  return lista.map(v=>{
    const nome=texto(v?.nome,60),endereco=slug(v?.slug||nome).slice(0,40).replace(/-+$/,"");
    if(endereco.length<2)throw falha("O endereço do link precisa de pelo menos 2 letras ou números.");
    if(slugs.has(endereco))throw falha(`Já existe um link com o mesmo endereço: ${endereco}.`);
    slugs.add(endereco);
    const id=/^[a-z0-9-]{8,64}$/.test(v.id||"")&&!ids.has(v.id)?v.id:randomUUID();ids.add(id);
    const n=Math.round(Number(v.espera));
    return {id,nome:nome||endereco,slug:endereco,destino:destinoRedirect(v.destino),titulo:texto(v.titulo,80),foto:foto(v.foto),espera:v.espera!==""&&v.espera!=null&&Number.isFinite(n)?Math.min(15,Math.max(3,n)):5,ativo:v.ativo!==false};
  });
}

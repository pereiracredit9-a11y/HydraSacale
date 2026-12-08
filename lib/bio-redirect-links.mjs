// Redirecionador da Hydra Priv: validação dos links que o dono salva. Só https:// e tg://.
import {randomUUID} from "node:crypto";
import {IDIOMAS,TEXTOS} from "../public/js/redir-idiomas.mjs";
import {corValida,slugificar,slugDeNome,pareceUrl,destinoTelegram,midiaValida} from "../public/js/redir-regras.mjs";
import {normalizarCloaker} from "./cloaker.mjs";
const falha=(m,s=400)=>Object.assign(Error(m),{status:s});
const texto=(v,n)=>String(v||"").trim().slice(0,n);
const MAX_LINKS=20,MAX_FOTO=60000;
export function destinoRedirect(v){
  const s=destinoTelegram(v);
  if(/^https:\/\/web\.telegram\.org(\/|$)/i.test(s))throw falha("O Telegram Web não abre para visitantes. Use o link t.me/usuario ou o link de convite.");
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
  if(midiaValida(s,"jpg"))return s;
  if(s.length<=MAX_FOTO&&/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(s))return s;
  if(s.length<=2000&&/^https:\/\//i.test(s)){try{const u=new URL(s);if(!u.username&&!u.password)return u.href;}catch{}}
  throw falha("Use uma foto menor (PNG, JPG ou WebP) ou um endereço HTTPS.");
}
// Só guarda o que o dono trocou; campo vazio volta ao texto padrão do idioma.
function textosProprios(v){
  const r={};
  for(const i of IDIOMAS){const t=Object.fromEntries(Object.keys(TEXTOS[i]).map(k=>[k,texto(v?.[i]?.[k],160)]).filter(([,x])=>x));if(Object.keys(t).length)r[i]=t;}
  return Object.keys(r).length?r:undefined;
}
function midia(v,exts){
  const s=String(v||"").trim();if(!s)return "";
  if(midiaValida(s,exts))return s;
  throw falha("Envie o arquivo pelo próprio painel.");
}
export function normalizarLinks(lista){
  if(!Array.isArray(lista))throw falha("Envie a lista de links.");
  if(lista.length>MAX_LINKS)throw falha(`Cada página guarda até ${MAX_LINKS} links.`);
  const escrito=v=>pareceUrl(v?.slug)?"":slugificar(v?.slug).slice(0,40).replace(/-+$/,"");
  const reservados=new Set(lista.map(escrito).filter(Boolean)),slugs=new Set(),ids=new Set();
  return lista.map(v=>{
    const nome=texto(v?.nome,60);let endereco=escrito(v);
    if(!endereco){
      const base=slugDeNome(nome);endereco=base;
      for(let n=2;base&&(slugs.has(endereco)||reservados.has(endereco));n++)endereco=base+"-"+n;
    }
    if(endereco.length<2)throw falha("O endereço curto precisa de pelo menos 2 letras ou números. Confira o nome do link.");
    if(slugs.has(endereco))throw falha(`Já existe um link com o mesmo endereço: ${endereco}.`);
    slugs.add(endereco);
    const id=/^[a-z0-9-]{8,64}$/.test(v.id||"")&&!ids.has(v.id)?v.id:randomUUID();ids.add(id);
    const n=Math.round(Number(v.espera)),textos=textosProprios(v.textos),ofuscar=v.ofuscar!==false;
    const video=midia(v.video,"mp4|webm"),poster=midia(v.poster,"jpg"),videoOfuscado=!!video&&v.videoOfuscado===true;
    if(video&&!poster)throw falha("Envie o vídeo de novo: falta a capa.");
    if(video&&ofuscar&&!videoOfuscado)throw falha("Para ofuscar, envie o vídeo de novo: o desfoque é gravado no próprio arquivo.");
    const cloaker=normalizarCloaker(v.cloaker);
    return {id,nome:nome||endereco,slug:endereco,destino:destinoRedirect(v.destino),titulo:texto(v.titulo,80),frase:texto(v.frase,140),foto:foto(v.foto),
      espera:v.espera!==""&&v.espera!=null&&Number.isFinite(n)?Math.min(15,Math.max(3,n)):5,ativo:v.ativo!==false,
      cor:corValida(v.cor),maior18:v.maior18!==false,assinatura:texto(v.assinatura,80),ofuscar,video,poster:video?poster:"",videoOfuscado,...(cloaker?{cloaker}:{}),...(textos?{textos}:{})};
  });
}

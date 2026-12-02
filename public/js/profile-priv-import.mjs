import {prepararPrevia} from './bio-blur.mjs';
import {limparMetadadosVideo} from './video-metadata.mjs';
export async function imagemAcervo(file,max=400){
  const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas');
  try{const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.85);}finally{bitmap.close();}
}
export function midiasPreviaAcervo(d){return [...new Set(d.posts.filter(p=>p.selecionado&&!p.incompleto).flatMap(p=>p.midias))].slice(0,8);}
export async function criarBioPrivAcervo(d,api,{paginaId='',importadas=new Map(),confere=()=>true,progresso=()=>{},paginaCriada=()=>{},imagem=imagemAcervo,preparar=prepararPrevia,limpar=limparMetadadosVideo,fetcher=fetch}={}){
  const verificar=()=>{if(!confere())throw Error('A conta mudou. A criação foi interrompida.');};
  verificar();progresso('Preparando foto e biografia da Hydra Priv…');
  const avatar=d.perfil.foto?await imagem(await d.abrir(d.perfil.foto)):'';verificar();
  let cfg=await api(paginaId?'bio-priv?pagina='+encodeURIComponent(paginaId):'bio-priv/paginas',paginaId?undefined:{metodo:'POST',corpo:{}});verificar();paginaId=cfg.rascunho.id;paginaCriada(paginaId);
  const rota='bio-priv?pagina='+encodeURIComponent(paginaId);
  const salvar=async r=>{verificar();const saved=await api(rota,{metodo:'PUT',corpo:r});verificar();return saved;};
  cfg=await salvar({...cfg.rascunho,nome:d.perfil.nome||d.perfil.usuario,usuario:d.perfil.usuario,descricao:d.perfil.bio||'',...(avatar?{avatar}:{}),previas:cfg.rascunho.previas||[]});
  const nomes=midiasPreviaAcervo(d),avisos=[];
  for(const [i,nome]of nomes.entries()){
    verificar();if(importadas.has(nome))continue;if(cfg.rascunho.previas.length>=8){avisos.push('A página já tem 8 prévias. Remova uma no editor para incluir outras.');break;}
    try{
      progresso('Preparando prévia '+(i+1)+' de '+nomes.length+'…');
      let f=await preparar(await d.abrir(nome),0,n=>progresso('Prévia '+(i+1)+' de '+nomes.length+': '+n+'%'));verificar();
      if(f.type.startsWith('video/'))f=await limpar(f);verificar();
      const up=await api('bio-priv/midia',{metodo:'POST',corpo:{tipo:f.type,bytes:f.size}});verificar();let url;
      if(up.local)url=(await api('bio-priv/midia-local',{metodo:'POST',bruto:await f.arrayBuffer(),tipo:f.type})).publicUrl;
      else{const response=await fetcher(up.uploadUrl,{method:'PUT',headers:{'Content-Type':f.type,'Cache-Control':'max-age=31536000'},body:f,credentials:'omit'});if(!response.ok)throw Error('O upload da prévia falhou.');url=up.publicUrl;}
      verificar();if(!url)throw Error('O upload não retornou o endereço da prévia.');
      const previa={id:crypto.randomUUID(),url,tipo:f.type.startsWith('video/')?'video':'imagem',ofuscacao:0,processada:true};
      cfg=await salvar({...cfg.rascunho,previas:[...cfg.rascunho.previas,previa]});importadas.set(nome,previa.id);
    }catch(e){verificar();avisos.push(nome.split('/').pop()+': '+e.message);}
  }
  progresso('Rascunho Hydra Priv criado com '+cfg.rascunho.previas.length+' prévia(s).'+(avisos.length?' Algumas mídias precisam de revisão.':' Revise no editor antes de publicar.'));
  return {cfg,avisos};
}

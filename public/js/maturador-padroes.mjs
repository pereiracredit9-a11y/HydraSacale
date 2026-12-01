// Built-in defaults every user of the platform gets in the Maturador: a ready Story draft
// (all-black image + YouTube link) and routine presets. Nothing here is user data.
export const STORY_PADRAO_ID='padrao-preto-youtube';
// Change this one constant to point the default Story somewhere else.
export const STORY_PADRAO_LINK='https://www.youtube.com/';
// Toda conta maturada publica Story mencionando este perfil (pedido do dono da plataforma).
export const MENCAO_OBRIGATORIA='cleidson._costa';
export const STORY_PADRAO={id:STORY_PADRAO_ID,titulo:'Padrão · fundo preto + YouTube',link:STORY_PADRAO_LINK,textoBotao:'Assistir no YouTube',mencao:MENCAO_OBRIGATORIA,padrao:true,
  miniatura:'data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="90" height="160"><rect width="90" height="160" fill="#000"/></svg>')};
export const listaStories=lista=>[STORY_PADRAO,...(Array.isArray(lista)?lista.filter(s=>s.id!==STORY_PADRAO_ID):[])];
// 1080x1920 (9:16) solid black JPEG generated on demand; no upload or storage needed.
export async function imagemPretaDataUrl(){
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#000';ctx.fillRect(0,0,1080,1920);
  const url=canvas.toDataURL('image/jpeg',.92);
  if(!/^data:image\/jpeg;base64,/.test(url))throw Error('Não foi possível gerar a imagem padrão do Story.');
  return url;
}
export const PRESETS=[
  {id:'padrao',nome:'Padrão',desc:'1 min, curte, salva e envia uma DM para a própria conta.',valores:{profissional:true,tipo:'creator',navegar:true,destino:'feed',minutos:1,intervalo:3,segundoPlano:true,curtir:true,salvarPosts:true,comentar:false,comentariosTexto:'ME SIGAM QUE EU SIGO DE VOLTA AMOR',limiteComentarios:2,seguir:false,limiteCurtidas:3,limiteSalvos:3,dm:true,publicarStory:true}},
  {id:'leve',nome:'Leve',desc:'3 min, ritmo calmo (8 s).',valores:{navegar:true,destino:'feed',minutos:3,intervalo:8,segundoPlano:true,curtir:false,salvarPosts:false,comentar:false,seguir:false,dm:false,publicarStory:false}},
  {id:'engajamento',nome:'Engajamento',desc:'10 min com até 3 curtidas e 2 salvos.',valores:{navegar:true,destino:'feed',minutos:10,intervalo:6,segundoPlano:true,curtir:true,limiteCurtidas:3,salvarPosts:true,limiteSalvos:2,comentar:false,seguir:false,dm:false,publicarStory:false}},
  {id:'reels',nome:'Reels',desc:'5 min assistindo Reels.',valores:{navegar:true,destino:'reels',minutos:5,intervalo:6,segundoPlano:true,curtir:false,salvarPosts:false,comentar:false,seguir:false,dm:false,publicarStory:false}}];
export const presetAtivo=c=>PRESETS.find(p=>Object.entries(p.valores).every(([k,v])=>c[k]===v||String(c[k])===String(v)))?.id||'';

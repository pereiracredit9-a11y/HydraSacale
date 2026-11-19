import {urlMidiaInstagram} from './profile-zip.mjs';
export async function baixarMidiaPerfil(url,{tipo,fetcher=fetch,signal}={}){
  let r;
  try{r=await fetcher(urlMidiaInstagram(url),{credentials:'omit',redirect:'follow',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(90000)]):AbortSignal.timeout(90000)});}
  catch(e){throw Object.assign(Error(e.name==='AbortError'?'Download interrompido.':'Não foi possível acessar o arquivo no CDN do Instagram.'),{renovar:true,cause:e});}
  if(r.url)urlMidiaInstagram(r.url);
  if(!r.ok)throw Object.assign(Error('A mídia respondeu com HTTP '+r.status+'.'),{renovar:[401,403,404,410].includes(r.status)});
  const type=r.headers.get('content-type')||'';
  if(!/^(image\/|video\/|application\/octet-stream)/i.test(type))throw Error('O Instagram não retornou um arquivo de mídia.');
  if(tipo==='video'&&!/^(video\/|application\/octet-stream)/i.test(type))throw Object.assign(Error('O Instagram retornou uma capa em vez do vídeo.'),{renovar:true});
  if(Number(r.headers.get('content-length'))>400*1024**2)throw Error('Mídia acima de 400 MB.');
  return r;
}

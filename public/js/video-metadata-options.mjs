import {limparMetadadosVideo} from './video-metadata.mjs';

export const aparelhosVideo = {nenhum: null, iphone: ['Apple','iPhone'],
  macbook:['Apple','MacBook Pro'],
  iphone13:['Apple','iPhone 13'],iphone14:['Apple','iPhone 14'],iphone15:['Apple','iPhone 15'],iphone16:['Apple','iPhone 16'],iphone17:['Apple','iPhone 17'],
  samsung: ['Samsung','Galaxy'],s21:['Samsung','Galaxy S21'],s22:['Samsung','Galaxy S22'],s23:['Samsung','Galaxy S23'],s24:['Samsung','Galaxy S24'],s24ultra:['Samsung','Galaxy S24 Ultra'],s25:['Samsung','Galaxy S25'],s25ultra:['Samsung','Galaxy S25 Ultra'],
  motorola:['Motorola','Moto G'],motog34:['Motorola','Moto G34'],motog54:['Motorola','Moto G54'],motog84:['Motorola','Moto G84'],motog85:['Motorola','Moto G85'],pixel: ['Google','Pixel']};
// Escolha de aparelho do criador → preset de metadados do vídeo.
export const APARELHO_CRIADOR = {ios: 'iphone15', macbook: 'macbook', android: 's24'};
const opcoesAparelhos=Object.entries(aparelhosVideo).map(([id,v])=>[id,v?(v[0]==='Apple'?'Apple '+v[1]:v[0]+' '+v[1])+' — declarado':'Sem identificação (recomendado)']);
export function opcoesMetadados(o = {}) {
  if (!o || typeof o !== 'object' || (o.limpar !== undefined && typeof o.limpar !== 'boolean') || (o.aparelho !== undefined && !Object.hasOwn(aparelhosVideo,o.aparelho))) throw Object.assign(Error('Opções de metadados inválidas.'),{status:400});
  return {limpar:o.limpar !== false, aparelho:o.limpar === false ? 'nenhum' : o.aparelho || 'nenhum'};
}
function atom(tipo, ...partes) {
  const n=8+partes.reduce((n,b)=>n+b.length,0), out=new Uint8Array(n);
  new DataView(out.buffer).setUint32(0,n);
  for(let i=0;i<4;i++)out[4+i]=tipo.charCodeAt(i);
  let p=8;for(const b of partes){out.set(b,p);p+=b.length;}return out;
}
export async function prepararMetadadosVideo(file, options) {
  const o=opcoesMetadados(options);
  if(!o.limpar)return file;
  const limpo=await limparMetadadosVideo(file), aparelho=aparelhosVideo[o.aparelho];
  if(!aparelho)return limpo;
  const magic=new Uint8Array(await file.slice(0,4).arrayBuffer());
  if(magic[0]===0x1a && magic[1]===0x45)throw Error('Identificação de aparelho disponível somente para MP4/MOV. Escolha Sem identificação.');
  // XMP UUID padronizado: tags declaradas de fabricante/modelo.
  // Acrescentado ao final para preservar os offsets das amostras existentes.
  const xml=new TextEncoder().encode('<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:tiff="http://ns.adobe.com/tiff/1.0/" tiff:Make="'+aparelho[0]+'" tiff:Model="'+aparelho[1]+'"/></rdf:RDF></x:xmpmeta>');
  const uuid=new Uint8Array([0xbe,0x7a,0xcf,0xcb,0x97,0xa9,0x42,0xe8,0x9c,0x71,0x99,0x94,0x91,0xe3,0xaf,0xac]);
  let pos=0,partes=[limpo];
  while(pos<limpo.size){const b=new Uint8Array(await limpo.slice(pos,pos+16).arrayBuffer()),v=new DataView(b.buffer);let size=v.getUint32(0);if(size===1)size=Number(v.getBigUint64(8));else if(size===0){size=limpo.size-pos;const h=b.slice(0,8);new DataView(h.buffer).setUint32(0,size);partes=[limpo.slice(0,pos),h,limpo.slice(pos+8)];}pos+=size;}
  return new File([...partes,atom('uuid',uuid,xml)],file.name,{type:limpo.type,lastModified:Date.now()});
}

export function vMetadadosVideo(it,i,bloqueado=false) {
  const o=opcoesMetadados(it.metadados),disabled=bloqueado||it.enviado?'disabled':'';
  return `<fieldset class="np-metadados"><legend>Preparação do vídeo</legend><label><input id="npMetaLimpar${i}" type="checkbox" data-np-meta-limpar="${i}" ${o.limpar?'checked':''} ${disabled}> Limpar metadados</label><p class="ajuda">Remove informações extras do arquivo e preserva áudio e imagem.</p><label for="npMetaAparelho${i}">Identificação de aparelho</label><select id="npMetaAparelho${i}" aria-label="Identificação de aparelho" data-np-meta-aparelho="${i}" ${disabled} ${!o.limpar?'disabled':''}>${opcoesAparelhos.map(([v,t])=>`<option value="${v}" ${o.aparelho===v?'selected':''}>${t}</option>`).join('')}</select><details class="meta-info"><summary>O que isso altera?</summary><p class="ajuda">Altera tags do arquivo, não comprova a câmera usada nem garante a remoção de rótulos de IA do Instagram.</p></details></fieldset>`;
}

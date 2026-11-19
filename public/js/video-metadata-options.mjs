import {limparMetadadosVideo} from './video-metadata.mjs';

export const aparelhosVideo = {nenhum: null, iphone: ['Apple','iPhone'],
  iphone13:['Apple','iPhone 13'],iphone14:['Apple','iPhone 14'],iphone15:['Apple','iPhone 15'],iphone16:['Apple','iPhone 16'],iphone17:['Apple','iPhone 17'],
  samsung: ['Samsung','Galaxy'],s21:['Samsung','Galaxy S21'],s22:['Samsung','Galaxy S22'],s23:['Samsung','Galaxy S23'],s24:['Samsung','Galaxy S24'],s24ultra:['Samsung','Galaxy S24 Ultra'],s25:['Samsung','Galaxy S25'],s25ultra:['Samsung','Galaxy S25 Ultra'],
  motorola:['Motorola','Moto G'],motog34:['Motorola','Moto G34'],motog54:['Motorola','Moto G54'],motog84:['Motorola','Moto G84'],motog85:['Motorola','Moto G85'],pixel: ['Google','Pixel']};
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
  return `<fieldset class="np-metadados"><legend>Metadados do vídeo</legend><label><input id="npMetaLimpar${i}" type="checkbox" data-np-meta-limpar="${i}" ${o.limpar?'checked':''} ${disabled}> Limpar metadados antes de postar</label><p class="ajuda">Trata tags de datas, localização, título, autoria, software, aparelho e proveniência presentes no contêiner. Áudio e imagem são preservados.</p><label for="npMetaAparelho${i}">Identificação de aparelho na cópia</label><select id="npMetaAparelho${i}" data-np-meta-aparelho="${i}" hidden ${disabled} ${!o.limpar?'disabled':''}>${opcoesAparelhos.map(([v,t])=>`<option value="${v}" ${o.aparelho===v?'selected':''}>${t}</option>`).join('')}</select><details class="meta-picker" aria-disabled="${!!disabled||!o.limpar}"><summary><span data-meta-valor>${opcoesAparelhos.find(([v])=>v===o.aparelho)[1].replace(' — declarado','')}</span><span aria-hidden="true">⌄</span></summary><div class="meta-picker-panel"><input type="search" data-meta-busca placeholder="Buscar aparelho…" aria-label="Buscar modelo de aparelho"><div class="meta-picker-options" role="listbox" aria-label="Modelo do aparelho">${opcoesAparelhos.map(([v,t])=>`<button type="button" role="option" aria-selected="${o.aparelho===v}" data-meta-opcao="${v}" ${disabled}>${t.replace(' — declarado','')}</button>`).join('')}</div></div></details><small class="ajuda">Aparelho declarado é uma tag editada, não comprova a câmera usada. Alterar metadados não garante a remoção de rótulos de IA do Instagram.</small></fieldset>`;
}

if(typeof document!=='undefined'){
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-meta-opcao]');
    if(b&&!b.disabled){const box=b.closest('.meta-picker'),select=box.parentElement.querySelector('select');select.value=b.dataset.metaOpcao;box.open=false;for(const option of box.querySelectorAll('[data-meta-opcao]'))option.setAttribute('aria-selected',String(option===b));select.dispatchEvent(new Event('change',{bubbles:true}));const label=box.querySelector('[data-meta-valor]');if(label)label.textContent=b.textContent;}
    for(const box of document.querySelectorAll('.meta-picker[open]'))if(!box.contains(e.target))box.open=false;
  });
  document.addEventListener('input',e=>{if(!e.target.matches?.('[data-meta-busca]'))return;const q=e.target.value.toLowerCase();for(const b of e.target.closest('.meta-picker').querySelectorAll('[data-meta-opcao]'))b.hidden=!b.textContent.toLowerCase().includes(q);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){const box=e.target.closest?.('.meta-picker');if(box)box.open=false;}});
}

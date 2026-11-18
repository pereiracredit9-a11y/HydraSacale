// Um file_id do Telegram pertence ao bot que recebeu o arquivo.
export function idsDeMidia(m){
  const v=m?.fileIds;if(!v||typeof v!=='object'||Array.isArray(v))return{};
  return Object.fromEntries(Object.entries(v).filter(([id,file])=>/^[0-9a-f-]{36}$/i.test(id)&&typeof file==='string'&&/^[\w-]{1,300}$/.test(file)).slice(0,5));
}
export function resolverMidiasBot(v,botId){
  if(Array.isArray(v))return v.map(x=>resolverMidiasBot(x,botId));
  if(!v||typeof v!=='object')return v;
  const o=Object.fromEntries(Object.entries(v).map(([k,x])=>[k,resolverMidiasBot(x,botId)]));
  if(o.tipo&&'url'in o&&'fileId'in o&&o.fileIds){o.fileId=o.fileIds[botId]||'';if(!o.fileId)o.url=o.url||o.origem||'';}
  return o;
}

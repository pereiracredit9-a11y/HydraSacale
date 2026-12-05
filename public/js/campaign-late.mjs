// Aviso de atrasadas dispensável: guarda, por login e campanha, as publicações atrasadas já dispensadas.
// O aviso só volta quando aparece uma que não estava nessa assinatura. Não muda contagem nenhuma.
const chave=(dono,campanha)=>'hydra-atraso-dispensado/'+(dono||'local')+'/'+campanha;
function dispensadas(storage,dono,campanha){try{const v=JSON.parse(storage.getItem(chave(dono,campanha))||'[]');return new Set(Array.isArray(v)?v:[]);}catch{return new Set();}}
const memoria=new Map(); // navegador sem localStorage: vale até recarregar
export const guardaPadrao=()=>{try{if(globalThis.localStorage)return globalThis.localStorage;}catch{}return {getItem:k=>memoria.get(k)??null,setItem:(k,v)=>memoria.set(k,v)};};
// Ids "conta@horário" já dispensados (botão "Limpar horários sem post" no cartão da conta usa a mesma lista).
export const atrasosDispensados=(storage,dono,campanha)=>dispensadas(storage,dono,campanha);
export function avisoDeAtrasoVisivel(storage,dono,campanha,ids){
 const vistas=dispensadas(storage,dono,campanha);return ids.some(id=>!vistas.has(id));
}
// Acumula: uma conta que sai da lista por alguns minutos (novo horário "postando") não faz o aviso voltar.
export function dispensarAtraso(storage,dono,campanha,ids){
 const vistas=dispensadas(storage,dono,campanha);for(const id of ids)vistas.add(id);
 try{storage.setItem(chave(dono,campanha),JSON.stringify([...vistas].slice(-2000)));return true;}catch{return false;}
}

// Presentation aliases only. A label never creates a purchase event.
export const ANONIMOS_COMPRA=Object.freeze(Array.from({length:100},(_,i)=>'Anônimo'+(1000+(2043+i*7919)%9000)));
export function anonimoCompra(chave){let hash=2166136261;for(const c of String(chave||'')){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619);}return ANONIMOS_COMPRA[(hash>>>0)%ANONIMOS_COMPRA.length];}

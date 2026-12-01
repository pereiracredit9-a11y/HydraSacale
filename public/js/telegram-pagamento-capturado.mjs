// Comprovantes e QR/Pix capturados não são conteúdo reutilizável do funil.
const normal=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export const contemPixCapturado=v=>/000201[^\s<>]{20,}/i.test(String(v||''));
export function ehMidiaPagamento(n){
 if(!n||!(n.tipo==='midia'||n.tipoMidia||n.midia))return false;
 const m=typeof n.midia==='object'?n.midia:{},s=normal([n.texto,n.caption,n.nome,n.qrPayload,m.nome,m.caption,m.qrPayload,...(n.arquivos||[])].filter(Boolean).join(' '));
 return n.pagamentoCapturado===true||m.pagamentoCapturado===true||contemPixCapturado(s)||(/qr[\s_-]*(?:code|codigo)|codigo[\s_-]*qr/.test(s)&&/pag(?:ar|amento)|pix|cobranca|banco/.test(s))||/qr[\s_-]*pix|pix[\s_-]*qr/.test(s);
}
export function removerPagamentosCapturados(config){
 const g=config?.grafo;if(!Array.isArray(g?.nos)||!Array.isArray(g?.arestas))return config;
 const removidos=new Set(g.nos.filter(n=>ehMidiaPagamento(n)||n.tipo==='mensagem'&&contemPixCapturado(n.texto)).map(n=>n.id));
 if(!removidos.size)return config;
 const saidas=new Map(g.arestas.filter(a=>removidos.has(a.de)&&!a.porta).map(a=>[a.de,a.para]));
 const destino=id=>{const vistos=new Set();while(removidos.has(id)){if(vistos.has(id))return '';vistos.add(id);id=saidas.get(id);if(!id)return '';}return id;};
 const nos=g.nos.filter(n=>!removidos.has(n.id)),arestas=g.arestas.filter(a=>!removidos.has(a.de)).flatMap(a=>{const para=destino(a.para);return para?[{...a,para}]:[];});
 return {...config,grafo:{...g,inicio:destino(g.inicio)||nos[0]?.id||'',nos,arestas}};
}

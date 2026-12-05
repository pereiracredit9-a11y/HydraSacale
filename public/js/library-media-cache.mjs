// Mídias baixadas durante o agendamento de uma campanha: uma vez por arquivo, mesmo recarregando a aba.
// Guarda na memória e no Cache Storage, sempre pela chave estável (path) — o link assinado muda a cada abertura.
export const CACHE_MIDIAS='hydra-midias-v1'; // o sw.js preserva caches com o prefixo "hydra-midias"
const PREFIXO='/__midia-biblioteca/';
const chave=path=>PREFIXO+encodeURIComponent(path);

export function criarCacheMidias({baixar,montar,armazenamento=globalThis.caches,limiteMemoria=300*1024**2,limiteDisco=1024**3,validade=7*864e5,agora=Date.now}){
 const memoria=new Map(),prontas=new Map(),usos=new Map(),atuais=new Set();
 let guardado=0,abertura=null,fila=Promise.resolve();
 // Disco é melhor esforço: sem Cache Storage, sem espaço ou com erro, o agendamento segue só com a memória.
 const disco=()=>abertura||=(async()=>{try{
  const caixa=await armazenamento.open(CACHE_MIDIAS),indice=new Map();
  for(const pedido of await caixa.keys()){const k=new URL(pedido.url).pathname,r=await caixa.match(k),bytes=Number(r?.headers.get('x-bytes')),quando=Number(r?.headers.get('x-quando'));
   if(!r||!r.headers.has('x-quando')||agora()-quando>validade)await caixa.delete(k);else indice.set(k,{bytes,quando});}
  return {caixa,indice};
 }catch{return null;}})();
 const apagar=async(d,k)=>{await d.caixa.delete(k);d.indice.delete(k);};
 async function ler(path){try{
  const d=await disco(),k=chave(path),info=d?.indice.get(k);if(!info)return null;
  const blob=await (await d.caixa.match(k))?.blob();
  if(!blob||blob.size!==info.bytes){await apagar(d,k);return null;}
  return montar(path,blob);
 }catch{return null;}}
 // Gravações em fila para a conta do espaço usado não se atropelar.
 function gravar(path,arquivo){const tarefa=fila.then(async()=>{try{
  const d=await disco(),k=chave(path),bytes=arquivo.size;if(!d||bytes>limiteDisco)return false;
  let total=[...d.indice.values()].reduce((n,i)=>n+i.bytes,0);
  // só sobras de outras campanhas saem; descartar mídia desta faria baixar de novo
  for(const [velha,i]of [...d.indice].sort((a,b)=>a[1].quando-b[1].quando)){if(total+bytes<=limiteDisco)break;if(atuais.has(velha))continue;await apagar(d,velha);total-=i.bytes;}
  if(total+bytes>limiteDisco)return false;
  const quando=agora();await d.caixa.put(k,new Response(arquivo,{headers:{'Content-Type':arquivo.type||'application/octet-stream','x-bytes':String(bytes),'x-quando':String(quando)}}));
  d.indice.set(k,{bytes,quando});return true;
 }catch{return false;}});fila=tarefa;return tarefa;}
 const soltar=path=>{const p=prontas.get(path);if(!p)return;prontas.delete(path);memoria.delete(path);guardado-=p.bytes;};
 // Acima do teto só sai da memória o que está salvo no disco; o resto fica até o último uso.
 const podar=atual=>{for(const [path,p]of prontas){if(guardado<=limiteMemoria)break;if(path!==atual&&p.salva)soltar(path);}};
 async function carregar(path){
  let arquivo=await ler(path),salva=!!arquivo;
  if(!arquivo){arquivo=await baixar(path);salva=await gravar(path,arquivo);}
  prontas.set(path,{bytes:arquivo.size,salva});guardado+=arquivo.size;podar(path);return arquivo;
 }
 return {
  abrir(path){if(memoria.has(path))return memoria.get(path);const p=carregar(path);memoria.set(path,p);p.catch(()=>{if(memoria.get(path)===p)memoria.delete(path);});return p;},
  // Uma lista de mídias por publicação planejada (conta x post).
  planejar(listas){for(const lista of listas)for(const path of lista){usos.set(path,(usos.get(path)||0)+1);atuais.add(chave(path));}},
  // Publicação encerrada: no último uso planejado a mídia sai da memória.
  concluir(lista){for(const path of lista){const n=(usos.get(path)||0)-1;usos.set(path,n);if(n<=0)soltar(path);}},
  // Campanha concluída: apaga as cópias guardadas no navegador.
  async limpar(paths){await fila;const d=await disco();if(!d)return;for(const path of paths){try{await apagar(d,chave(path));}catch{}}},
  retidas:()=>memoria.size
 };
}

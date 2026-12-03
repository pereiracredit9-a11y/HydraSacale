// Recupera o caminho observado depois da cobrança, preservando as pausas da captura.
// Só trata cobranças geradas pelo importador; ligações manuais continuam tendo prioridade.
const normal=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const tecnico=n=>n.tipo==='botoes'&&n.botoes?.length&&n.botoes.every(b=>/verificar|copiar|qr.?code|ja paguei/.test(normal(b.texto)))||n.tipo==='mensagem'&&/pix pendente|copie o codigo|apos efetuar o pagamento|escaneie o qr/.test(normal(n.texto));
export function prepararRemarketingCapturado(config){
 const g=config?.grafo;if(!g?.nos?.length||!g.arestas)return config;
 const c=structuredClone(config),nos=new Map(c.grafo.nos.map(n=>[n.id,n])),arestas=c.grafo.arestas;
 const proximo=id=>arestas.find(a=>a.de===id&&!a.porta)?.para;
 let mudou=false;
 for(const menu of nos.values()){
  if(menu.tipo!=='botoes'||!menu.id.startsWith('captura_'))continue;
  const pix=arestas.filter(a=>a.de===menu.id&&a.porta&&nos.get(a.para)?.tipo==='pix'&&a.para.startsWith('auto_pix_')).map(a=>nos.get(a.para));if(!pix.length)continue;
  const caminho=[],vistos=new Set([menu.id]);let id=proximo(menu.id),outraOferta=false;
  while(id&&!vistos.has(id)&&caminho.length<600){vistos.add(id);const n=nos.get(id);if(!n||['pix','entrega','resposta'].includes(n.tipo))break;caminho.push(n);
   if(n.tipo==='botoes'&&arestas.some(a=>a.de===id&&a.porta&&nos.get(a.para)?.tipo==='pix'&&a.para.startsWith('auto_pix_'))){outraOferta=true;break;}id=proximo(id);
  }
  if(!outraOferta)continue;
  let ultimoTecnico=-1;for(let i=0;i<caminho.length;i++)if(tecnico(caminho[i]))ultimoTecnico=i;
  let inicio=ultimoTecnico+1,segundos=0;for(let i=0;i<inicio;i++)if(['pausa','digitando'].includes(caminho[i].tipo))segundos+=Number(caminho[i].segundos)||0;
  while(inicio<caminho.length&&['pausa','digitando'].includes(caminho[inicio].tipo)){segundos+=Number(caminho[inicio].segundos)||0;inicio++;}
  const alvo=caminho[inicio];if(!alvo||!segundos)continue;
  if(!arestas.some(a=>a.de===menu.id&&a.porta==='tempo')){menu.timeoutSeg=segundos;arestas.push({de:menu.id,porta:'tempo',para:alvo.id});mudou=true;}
  for(const p of pix)if(!p.naoPagoSeg&&!arestas.some(a=>a.de===p.id&&a.porta==='naopago')){p.naoPagoSeg=segundos;arestas.push({de:p.id,porta:'naopago',para:alvo.id});mudou=true;}
 }
 return mudou?c:config;
}

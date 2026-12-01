import {ehMidiaPagamento} from './telegram-pagamento-capturado.mjs';
// Importação em lotes pequenos; cada arquivo confirmado é salvo no fluxo.
export async function copiarMidiasFluxo({fluxoId,rascunho,bots,api,indices,onProgress=()=>{}}){
  const ligados=bots.filter(b=>b.fluxoId===fluxoId);
  if(!ligados.length)throw Error('Vincule um bot a este fluxo em Conectar bots antes de importar as mídias.');
  const semAdmin=ligados.filter(b=>!b.adminVinculado);
  if(semAdmin.length)throw Error(`Vincule seu Telegram ao bot ${semAdmin.map(b=>'@'+(b.username||b.nome)).join(', ')} com /admin CÓDIGO, em Robôs → Configurar.`);
  const nos=rascunho.config.grafo?.nos||[],candidatos=(indices?indices.map(i=>nos[i]):nos).filter(n=>n?.tipo==='midia'&&!ehMidiaPagamento(n));
  const fila=candidatos.flatMap(n=>ligados.filter(b=>!n.midia.fileIds?.[b.id]&&(n.midia.url||n.midia.origem)).map(bot=>({no:n,bot})));
  const semLink=candidatos.filter(n=>!n.midia.url&&!n.midia.origem&&!n.midia.fileId&&!Object.keys(n.midia.fileIds||{}).length).length;
  const estado={total:fila.length,concluidas:0,falhas:[],semLink,salvamentoPendente:false,status:'copiando',atual:''};
  const notificar=()=>onProgress({...estado,falhas:[...estado.falhas]});
  const salvar=()=>api(`telegram/fluxos/${fluxoId}`,{metodo:'PUT',corpo:JSON.parse(JSON.stringify(rascunho))});
  notificar();await salvar();
  const cache=new Map();
  for(const n of nos.filter(n=>n.tipo==='midia'))for(const b of ligados){const id=n.midia.fileIds?.[b.id];if(id&&(n.midia.origem||n.midia.url))cache.set([b.id,n.midia.tipo,n.midia.origem||n.midia.url].join('|'),id);}
  for(const {no:n,bot:b}of fila){
    const url=n.midia.url||n.midia.origem,chave=[b.id,n.midia.tipo,url].join('|');
    estado.atual=`${n.midia.nome||n.id} → @${b.username||b.nome}`;notificar();let fileId=cache.get(chave);
    try{
      if(!fileId){const r=await api(`telegram/bots/${b.id}/midia-url`,{metodo:'POST',corpo:{url,tipo:n.midia.tipo,nome:n.midia.nome||'arquivo'}});fileId=r.fileId;if(!/^[\w-]{1,300}$/.test(fileId||''))throw Error('O Telegram não confirmou o arquivo. O link original foi mantido.');cache.set(chave,fileId);}
    }catch(e){estado.falhas.push({bloco:n.id,nome:n.midia.nome||n.id,bot:b.username||b.nome,erro:e.message});notificar();continue;}
    n.midia.fileIds={...n.midia.fileIds,[b.id]:fileId};n.midia.origem=url;n.midia.fileId=n.midia.fileIds[ligados[0].id]||'';
    if(ligados.every(b=>n.midia.fileIds[b.id]))n.midia.url='';
    try{await salvar();estado.concluidas++;}
    catch(e){estado.salvamentoPendente=true;estado.falhas.push({bloco:n.id,nome:n.midia.nome||n.id,bot:b.username||b.nome,erro:'Arquivo recebido no Telegram, mas o fluxo não foi salvo: '+e.message+'. Use Salvar alterações antes de sair.'});break;}
    notificar();
  }
  estado.atual='';estado.status=estado.falhas.length||semLink?'parcial':'concluido';notificar();return estado;
}

// Order bumps: o valor é sempre recalculado no servidor a partir da configuração publicada da página.
export function bumpsSelecionados(config,ids){
  if(ids==null)return[];if(!Array.isArray(ids)||ids.length>6||ids.some(x=>typeof x!=="string"))throw Object.assign(new Error("Seleção de extras inválida."),{status:400});
  const unicos=[...new Set(ids)],lista=[];
  for(const id of unicos){const b=(config.bumps||[]).find(x=>x.id===id&&x.ativo!==false&&Number.isInteger(x.centavos)&&x.centavos>=100);if(!b)throw Object.assign(new Error("Um dos extras escolhidos não está mais disponível."),{status:404});lista.push(b);}
  return lista;
}
export function aplicarBumps(plano,centavos,bumps){if(!bumps.length)return{plano,centavos};return{plano:{...plano,titulo:(plano.titulo+" + "+bumps.map(b=>b.titulo).join(" + ")).slice(0,200)},centavos:centavos+bumps.reduce((n,b)=>n+b.centavos,0)};}

// Order bumps: o valor é sempre recalculado no servidor a partir da configuração publicada da página.
export function bumpsSelecionados(config,ids){
  if(ids==null)return[];if(!Array.isArray(ids)||ids.length>6||ids.some(x=>typeof x!=="string"))throw Object.assign(new Error("Seleção de extras inválida."),{status:400});
  const unicos=[...new Set(ids)],lista=[];
  for(const id of unicos){const b=(config.bumps||[]).find(x=>x.id===id&&x.ativo!==false&&Number.isInteger(x.centavos)&&x.centavos>=100);if(!b)throw Object.assign(new Error("Um dos extras escolhidos não está mais disponível."),{status:404});lista.push(b);}
  return lista;
}
export function aplicarBumps(plano,centavos,bumps){if(!bumps.length)return{plano,centavos};return{plano:{...plano,titulo:(plano.titulo+" + "+bumps.map(b=>b.titulo).join(" + ")).slice(0,200)},centavos:centavos+bumps.reduce((n,b)=>n+b.centavos,0)};}

// Cadeia de downsell da página pública: resolve, na configuração publicada, qual oferta
// existe de verdade e por quanto. O navegador (public/js/bio-conversao.mjs) repete a mesma
// regra usando somente dados publicados — as duas pontas precisam dar o mesmo resultado.
const LIMITE_CADEIA=3;
export function descontoDaOferta(valor){const n=Math.round(Number(valor)||0);return n>=1?Math.min(90,n):0;}
export function valorComDesconto(centavos,desconto){
  const base=Math.max(1,Math.round(Number(centavos)||0)),d=descontoDaOferta(desconto);
  return Math.max(1,Math.round(base*(100-d)/100));
}
export function cadeiaDeOfertas(config={},opcoes={}){
  const gateway=opcoes.gateway===true,ativos=(config.botoes||[]).filter(b=>b&&b.ativo!==false&&Number(b.centavos)>=100),achar=id=>ativos.find(b=>b.id===id)||null,passos=[];
  // Downsell próprio só existe no gateway: a rota /downsell cobra o plano e o desconto do downsell.
  if(gateway){
    const down=config.downsell||{},desc=descontoDaOferta(down.desconto),plano=down.ativa===true?achar(down.botaoId):null;
    if(plano&&desc>0)passos.push({tipo:"oferta-menor",acao:"downsell",botaoId:plano.id,titulo:String(plano.titulo||""),original:Number(plano.centavos),centavos:valorComDesconto(plano.centavos,desc),desconto:desc});
  }
  // Cupom final: a rota /oferta aplica o desconto da oferta de saída publicada.
  const saida=config.saida||{},descSaida=descontoDaOferta(saida.desconto),planoSaida=saida.ativa===true?achar(saida.botaoId):null;
  if(planoSaida&&descSaida>0){
    const anterior=passos[0],repetido=anterior&&anterior.botaoId===planoSaida.id&&anterior.desconto===descSaida;
    if(!repetido)passos.push({tipo:"cupom-final",acao:"oferta",botaoId:planoSaida.id,titulo:String(planoSaida.titulo||""),original:Number(planoSaida.centavos),centavos:valorComDesconto(planoSaida.centavos,descSaida),desconto:descSaida});
  }
  passos.push({tipo:"liberar"});
  return passos.slice(0,LIMITE_CADEIA);
}

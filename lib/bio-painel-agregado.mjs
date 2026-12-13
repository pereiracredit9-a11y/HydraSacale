// Contagens do painel da bio a partir de uma lista de eventos. Mesma regra e mesmo formato do SQL estudio_bio_painel
// (supabase/migracao-026-bio-painel.sql). Usado no modo local e para conferir o banco com os mesmos dados.
const GERADO=/^pix-gerado-/,COPIADO=/^pix-copiado-/,PIX=/^pix-(?:gerado|copiado)-/;
const dia=s=>new Date(Date.parse(s)-3*3600000).toISOString().slice(0,10);
const unicos=xs=>new Set(xs.map(e=>e.visitante)).size;
// Alvo de entrada/saída: "secao-<secao>" e, quando existe, "-origem-<origem>" (entrada) ou "-ultimo-<alvo>"
// (saída). O tracker monta esse formato em alvoDeSecao; aqui só lemos o que foi realmente gravado.
const SECAO_ALVO=/^secao-([a-z0-9-]{1,64})$/;
export function lerAlvoSecao(alvo){
  const m=SECAO_ALVO.exec(String(alvo??""));
  if(!m)return null;
  let corpo=m[1],origem=null,ultimo=null;
  const iOrigem=corpo.indexOf("-origem-"),iUltimo=corpo.indexOf("-ultimo-");
  if(iOrigem>0){origem=corpo.slice(iOrigem+8);corpo=corpo.slice(0,iOrigem);}
  else if(iUltimo>0){ultimo=corpo.slice(iUltimo+8);corpo=corpo.slice(0,iUltimo);}
  return{secao:corpo||"pagina",origem:origem||null,ultimo:ultimo||null};
}
const juntar=(mapa,chave,visitante)=>{if(!visitante)return;const s=mapa.get(chave)||new Set();s.add(visitante);mapa.set(chave,s);};
const medio=mapa=>{const v=[...mapa.values()];return v.length?Math.round(v.reduce((n,x)=>n+x,0)/v.length):0;};
const pessoas=dados=>Object.fromEntries([...dados].map(([k,s])=>[k,s.size]));
// Onde o cliente entra e onde ele sai, só com eventos reais. Sem evento de entrada/saída o mapa fica vazio,
// o tempo fica em 0 s e a taxa em null: nada é estimado.
// - x2 da saída guarda a permanência em minutos (0..100); tempoMedio sai em segundos.
export function resumoEntradaSaida(eventos=[]){
  const entradas=new Set(),saidas=new Set(),porOrigem=new Map(),porSecao=new Map(),tempo=new Map(),profundidade=new Map(),ultimo=new Map();
  for(const e of eventos){
    const info=lerAlvoSecao(e.alvo);
    if(e.tipo==="entrada"){
      entradas.add(e.visitante);
      if(info?.origem)juntar(porOrigem,info.origem,e.visitante);
    }else if(e.tipo==="saida"){
      saidas.add(e.visitante);
      if(info?.secao)juntar(porSecao,info.secao,e.visitante);
      tempo.set(e.visitante,Math.max(tempo.get(e.visitante)||0,Math.max(0,(Number(e.x2)||0)*60)));
      profundidade.set(e.visitante,Math.max(profundidade.get(e.visitante)||0,Number(e.profundidade)||0));
      if(info?.ultimo)ultimo.set(e.visitante,{t:Date.parse(e.criado_em)||0,alvo:info.ultimo});
    }
  }
  // Último alvo clicado: o que veio na saída vale mais que o clique anterior, e o clique mais recente completa quem não tem saída.
  for(const e of eventos){
    if(!["clique","checkout","foto-perfil"].includes(e.tipo)||PIX.test(String(e.alvo)))continue;
    const t=Date.parse(e.criado_em)||0,atual=ultimo.get(e.visitante);
    if(!atual||t>=atual.t)ultimo.set(e.visitante,{t,alvo:String(e.alvo)});
  }
  return{
    entradasPorOrigem:pessoas(porOrigem),saidasPorSecao:pessoas(porSecao),
    tempoMedio:medio(tempo),profundidadeSaidaMedia:medio(profundidade),
    ultimoAlvoPorPessoa:Object.fromEntries([...ultimo].map(([v,x])=>[v,x.alvo])),
    taxaDeSaida:entradas.size?Math.round(saidas.size/entradas.size*1000)/1000:null
  };
}
export function agregarEventos(eventos,{agora=Date.now(),pedVisitantes=[],recentes=eventos}={}){
  const ger=e=>e.tipo==="checkout"&&GERADO.test(String(e.alvo)),cop=e=>e.tipo==="checkout"&&COPIADO.test(String(e.alvo)),plano=e=>e.tipo==="checkout"&&!PIX.test(String(e.alvo));
  const gerados=eventos.filter(ger),copiados=eventos.filter(cop),planos=eventos.filter(plano);
  const porVis=new Map();
  for(const e of eventos){const v=porVis.get(e.visitante)||{tela:e.tela,ult:-Infinity,prof:0};const t=Date.parse(e.criado_em)||0;if(t>=v.ult){v.ult=t;v.tela=e.tela;}if(e.tipo==="rolagem")v.prof=Math.max(v.prof,Number(e.profundidade)||0);porVis.set(e.visitante,v);}
  const vis=[...porVis.values()],mobile=vis.filter(v=>v.tela==="mobile").length;
  const visitantes=new Set(porVis.keys()),extra=new Set(pedVisitantes.filter(Boolean));
  const paginas=new Map();for(const e of eventos){const p=paginas.get(e.pagina_id)||{id:e.pagina_id,v:new Set(),g:0};p.v.add(e.visitante);if(ger(e))p.g++;paginas.set(e.pagina_id,p);}
  const porDia=new Map();for(const e of eventos){const d=dia(e.criado_em),s=porDia.get(d)||new Set();s.add(e.visitante);porDia.set(d,s);}
  const uniao=(...grupos)=>new Set(grupos.flatMap(g=>g.map(e=>e.visitante??e))).size;
  return{
    visitantes:vis.length,mobile,profundidadeMedia:vis.length?Math.round(vis.reduce((n,v)=>n+v.prof,0)/vis.length):0,
    ativosAgora:unicos(recentes.filter(e=>Date.parse(e.criado_em)>=agora-300000)),ativos24h:unicos(recentes.filter(e=>Date.parse(e.criado_em)>=agora-86400000)),
    gerados:gerados.length,geradosUnicos:unicos(gerados),copiados:copiados.length,planos:planos.length,planosUnicos:unicos(planos),
    cliques:eventos.filter(e=>["clique","foto-perfil","checkout"].includes(e.tipo)&&!PIX.test(String(e.alvo))).length,arrastes:eventos.filter(e=>e.tipo==="arraste").length,
    pedNovos:[...extra].filter(v=>!visitantes.has(v)).length,
    paginas:[...paginas.values()].map(p=>({id:p.id,visitantes:p.v.size,pixGerados:p.g})),
    serie:Object.fromEntries([...porDia].map(([d,s])=>[d,s.size])),
    funilPlanos:uniao(planos,gerados,copiados,[...extra]),funilPixGerados:uniao(gerados,copiados,[...extra]),funilPixCopiados:unicos(copiados),
    ...resumoEntradaSaida(eventos)
  };
}

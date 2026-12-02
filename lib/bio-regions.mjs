import path from 'node:path';
import {lerJSON,gravarJSON,lerTudo} from './util.mjs';
// Cabeçalhos definidos pelo proxy Vercel. Não armazenamos IP nem solicitamos GPS.
export function regiaoRequisicao(headers, trusted=process.env.VERCEL==='1') {
  if(!trusted)return null;
  const read=k=>String(headers['x-vercel-ip-'+k]||'').slice(0,120);
  const pais=read('country'),regiao=read('country-region');
  if(!/^[A-Z]{2}$/.test(pais))return null;
  let cidade=read('city');try{cidade=decodeURIComponent(cidade);}catch{}
  const lat=read('latitude'),lon=read('longitude'),latitude=Number(lat),longitude=Number(lon);
  return {pais,regiao,cidade,latitude:lat&&Number.isFinite(latitude)&&Math.abs(latitude)<=90?Math.round(latitude):null,longitude:lon&&Number.isFinite(longitude)&&Math.abs(longitude)<=180?Math.round(longitude):null};
}
export class BioRegions {
  constructor(manager){this.m=manager;this.file=path.join(manager.base.dados,'bio-regioes.json');this.fila=Promise.resolve();}
  async registrar(row,visitante,geo){
    if(!geo)return;
    const now=new Date().toISOString(),r={usuario_id:row.usuario_id,pagina_id:row.id,visitante,dia:now.slice(0,10),...geo,criado_em:now};
    if(this.m.cloud){const {error}=await this.m.db.from('estudio_bio_regioes').upsert(r,{onConflict:'pagina_id,visitante,dia',ignoreDuplicates:true});if(error)console.warn('Regiões indisponíveis: confira a migração 020-bio-regioes.');return;}
    const run=this.fila.catch(()=>{}).then(async()=>{const rows=await lerJSON(this.file,[]);if(!rows.some(x=>x.pagina_id===r.pagina_id&&x.visitante===visitante&&x.dia===r.dia)){rows.push(r);await gravarJSON(this.file,rows.slice(-20000));}});this.fila=run;await run;
  }
  async resumo(owner,jan,pedidos=[]){
    let rows;
    try{if(this.m.cloud){const {data,error}=await lerTudo(()=>this.m.db.from('estudio_bio_regioes').select('*').eq('usuario_id',owner).gte('criado_em',jan.desde).lt('criado_em',jan.ate).order('criado_em',{ascending:true}).order('pagina_id').order('visitante'),20000);if(error)throw error;rows=data;}else rows=(await lerJSON(this.file,[])).filter(r=>r.usuario_id===owner&&r.criado_em>=jan.desde&&r.criado_em<jan.ate);}catch{return {disponivel:false,lista:[],semRegiao:pedidos.filter(p=>p.status==='paid').length};}
    const porVis=new Map();for(const r of rows)if(!porVis.has(r.pagina_id+'|'+r.visitante))porVis.set(r.pagina_id+'|'+r.visitante,r);
    const grupos=new Map(),grupo=r=>{const k=[r.pais,r.regiao,r.cidade].join('|');if(!grupos.has(k))grupos.set(k,{...r,visitantes:new Set(),compradores:new Set(),pagos:0,receitaCentavos:0});return grupos.get(k);};
    for(const r of porVis.values())grupo(r).visitantes.add(r.visitante);
    let semRegiao=0;for(const p of pedidos.filter(p=>p.status==='paid')){const r=porVis.get(p.pagina_id+'|'+p.visitante);if(!r){semRegiao++;continue;}const g=grupo(r);g.compradores.add(p.visitante);g.pagos++;if(!p.moeda||p.moeda==='BRL')g.receitaCentavos+=Number(p.centavos)||0;}
    return {disponivel:true,semRegiao,limite:rows.length>=20000,lista:[...grupos.values()].map(({usuario_id,pagina_id,visitante,dia,criado_em,visitantes,compradores,...g})=>({...g,visitantes:visitantes.size,compradores:compradores.size})).sort((a,b)=>b.pagos-a.pagos||b.visitantes-a.visitantes)};
  }
}

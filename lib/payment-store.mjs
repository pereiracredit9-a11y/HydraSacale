import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {lerJSON,gravarJSON,lerTudo} from './util.mjs';
const falha=m=>Object.assign(Error(m),{status:503});
export class PaymentStore{
 constructor(manager){this.m=manager;this.file=path.join(manager.base.dados,'pagamentos-nxgate.json');this.fila=Promise.resolve();}
 async db(q){if(!this.m.db)throw falha('Configure o Supabase administrativo para as integrações de pagamento.');const {data,error}=await q;if(error)throw falha('O armazenamento de pagamentos não está disponível. Confira as migrações 008 e 009 e a conexão com o banco.');return data;}
 async local(fn){const exec=async()=>{const d=await lerJSON(this.file,{integracoes:[],pedidos:[],eventos:[]});const r=await fn(d);await gravarJSON(this.file,d);return r;};const p=this.fila.then(exec,exec);this.fila=p.catch(()=>{});return p;}
 async integracoes(owner){return this.m.cloud?await this.db(this.m.db.from('estudio_pagamento_integracoes').select('*').eq('usuario_id',owner)):this.local(d=>d.integracoes.filter(r=>r.usuario_id===owner));}
 async integracao(id){return this.m.cloud?await this.db(this.m.db.from('estudio_pagamento_integracoes').select('*').eq('id',id).maybeSingle()):this.local(d=>d.integracoes.find(r=>r.id===id)||null);}
 async salvarIntegracao(row){this.versaoInteg=(this.versaoInteg||0)+1;if(this.m.cloud)return this.db(this.m.db.from('estudio_pagamento_integracoes').upsert(row,{onConflict:'id'}));return this.local(d=>{const i=d.integracoes.findIndex(r=>r.id===row.id);if(i<0)d.integracoes.push(row);else d.integracoes[i]=row;});}
 async pedirPorChave(pagina,request){return this.m.cloud?await this.db(this.m.db.from('estudio_pagamento_pedidos').select('*').eq('pagina_id',pagina).eq('request_id',request).maybeSingle()):this.local(d=>d.pedidos.find(r=>r.pagina_id===pagina&&r.request_id===request)||null);}
 // Pedidos pagos de uma página cujo id começa com o prefixo (usado no login da área de membros).
 async pedidosPorPrefixo(pagina,p8){if(!/^[0-9a-f]{8}$/.test(p8))return[];if(this.m.cloud)return this.db(this.m.db.from('estudio_pagamento_pedidos').select('*').eq('pagina_id',pagina).eq('status','paid').gte('id',p8+'-0000-0000-0000-000000000000').lte('id',p8+'-ffff-ffff-ffff-ffffffffffff').limit(5));return this.local(d=>d.pedidos.filter(r=>r.pagina_id===pagina&&r.status==='paid'&&String(r.id).startsWith(p8)));}
 async pedido(id){return this.m.cloud?await this.db(this.m.db.from('estudio_pagamento_pedidos').select('*').eq('id',id).maybeSingle()):this.local(d=>d.pedidos.find(r=>r.id===id)||null);}
 async pedidoDoPainel(owner,request){return this.m.cloud?await this.db(this.m.db.from('estudio_pagamento_pedidos').select('*').eq('usuario_id',owner).eq('request_id',request).is('pagina_id',null).maybeSingle()):this.local(d=>d.pedidos.find(r=>r.usuario_id===owner&&r.request_id===request&&!r.pagina_id)||null);}
 async pedidoTransacao(integracao,ref){return this.m.cloud?await this.db(this.m.db.from('estudio_pagamento_pedidos').select('*').eq('integracao_id',integracao).eq('transaction_id',ref).maybeSingle()):this.local(d=>d.pedidos.find(r=>r.integracao_id===integracao&&r.transaction_id===ref)||null);}
 async inserirPedido(row){if(this.m.cloud){const {error}=await this.m.db.from('estudio_pagamento_pedidos').insert(row);if(error?.code==='23505')return false;if(error)throw falha('Não foi possível reservar a cobrança. Confira as migrações 008 e 009.');return true;}return this.local(d=>{if(d.pedidos.some(r=>r.id===row.id||row.request_id&&r.usuario_id===row.usuario_id&&r.pagina_id===row.pagina_id&&r.request_id===row.request_id||row.transaction_id&&r.integracao_id===row.integracao_id&&r.transaction_id===row.transaction_id))return false;d.pedidos.push(row);return true;});}
 async atualizarPedido(id,patch){if(this.m.cloud){let q=this.m.db.from('estudio_pagamento_pedidos').update(patch).eq('id',id);if(patch.status&&patch.status!=='paid')q=q.neq('status','paid');return this.db(q);}return this.local(d=>{const r=d.pedidos.find(r=>r.id===id);if(r){const p={...patch};if(r.status==='paid')delete p.status;Object.assign(r,p);}});}
 async confirmarPedido(id,patch){if(this.m.cloud)return this.db(this.m.db.from('estudio_pagamento_pedidos').update(patch).eq('id',id).neq('status','paid'));return this.local(d=>{const r=d.pedidos.find(r=>r.id===id);if(r&&r.status!=='paid')Object.assign(r,patch);});}
 // Último Pix realmente pago da conta, independente do período do filtro.
 async ultimoPago(owner){
  if(this.m.cloud){const rows=await this.db(this.m.db.from('estudio_pagamento_pedidos').select('id,titulo,centavos,moeda,pago_em,pagina_id,ambiente,status').eq('usuario_id',owner).eq('status','paid').eq('ambiente','producao').not('pago_em','is',null).order('pago_em',{ascending:false}).limit(1));return (Array.isArray(rows)?rows[0]:rows)||null;}
  return this.local(d=>d.pedidos.filter(p=>p.usuario_id===owner&&p.status==='paid'&&p.ambiente==='producao'&&p.pago_em).sort((a,b)=>String(b.pago_em).localeCompare(String(a.pago_em)))[0]||null);
 }
 async pagosDesde(desde){
  if(this.m.cloud){const rows=[];for(let de=0;de<20000;de+=1000){const r=await this.db(this.m.db.from('estudio_pagamento_pedidos').select('usuario_id,centavos,moeda,pago_em').eq('status','paid').gte('pago_em',desde).order('pago_em',{ascending:false}).range(de,de+999));rows.push(...r);if(r.length<1000)break;}return rows;}
  return this.local(d=>d.pedidos.filter(p=>p.status==='paid'&&String(p.pago_em||'')>=desde).map(p=>({usuario_id:p.usuario_id,centavos:p.centavos,moeda:p.moeda,pago_em:p.pago_em})));
 }
 async evento(row){row={id:randomUUID(),criado_em:new Date().toISOString(),...row};if(this.m.cloud)return this.db(this.m.db.from('estudio_pagamento_eventos').insert(row));return this.local(d=>{d.eventos.push(row);d.eventos=d.eventos.slice(-30000);});}
 async comprasPublicas(owner,pagina,desde){
  if(this.m.cloud)return this.db(this.m.db.from('estudio_pagamento_pedidos').select('id,usuario_id,pagina_id,titulo,pago_em,status,ambiente').eq('usuario_id',owner).eq('pagina_id',pagina).eq('status','paid').eq('ambiente','producao').gte('pago_em',desde).order('pago_em',{ascending:false}).limit(100));
  return this.local(d=>d.pedidos.filter(p=>p.usuario_id===owner&&p.pagina_id===pagina&&p.status==='paid'&&p.ambiente==='producao'&&p.pago_em>=desde).sort((a,b)=>String(b.pago_em).localeCompare(String(a.pago_em))).slice(0,100));
 }
 async dados(owner,desde,{integracao,ambiente,ate}={}){
  if(this.m.cloud){
   // Páginas de 1000: a API corta qualquer consulta em 1000 linhas, mesmo com .limit(10000).
   const query=table=>lerTudo(()=>{let q=this.m.db.from(table).select('*').eq('usuario_id',owner).gte('criado_em',desde);if(ate)q=q.lt('criado_em',ate);if(integracao)q=q.eq('integracao_id',integracao);if(ambiente)q=q.eq('ambiente',ambiente);return q.order('criado_em',{ascending:false}).order('id');},10000);
   const [eventos,pedidos]=await Promise.all([this.db(query('estudio_pagamento_eventos')),this.db(query('estudio_pagamento_pedidos'))]);return{eventos,pedidos};
  }
  const match=r=>r.usuario_id===owner&&r.criado_em>=desde&&(!ate||r.criado_em<ate)&&(!integracao||r.integracao_id===integracao)&&(!ambiente||r.ambiente===ambiente);
  return this.local(d=>({eventos:d.eventos.filter(match).sort((a,b)=>b.criado_em.localeCompare(a.criado_em)),pedidos:d.pedidos.filter(match)}));
 }
}

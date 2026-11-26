// Saldo pré-pago do Hydra SMS: movimentos, recargas, pedidos com dono e a NxGate que recebe.
// Em nuvem usa Supabase (migração 023), com débito e crédito atômicos no banco. Fora dela, um arquivo local.
import path from 'node:path';
import {lerJSON,gravarJSON} from './util.mjs';
const falha=(m,status=503)=>Object.assign(Error(m),{status});
const semSaldo=()=>falha('Saldo insuficiente.',402);
const vazio=()=>({movimentos:[],recargas:[],pedidos:[],config:null});
export class HydraStore{
 constructor(manager){this.m=manager;this.file=path.join(manager.base.dados,'hydrasms-carteira.json');this.fila=Promise.resolve();}
 async db(q){if(!this.m.db)throw falha('Configure o Supabase administrativo para o saldo do Hydra SMS.');const {data,error}=await q;if(error){if(/saldo_insuficiente/.test(error.message||''))throw semSaldo();throw falha('O saldo do Hydra SMS não está disponível. Confira a migração 023 e a conexão com o banco.');}return data;}
 async local(fn){const exec=async()=>{const d=await lerJSON(this.file,vazio());const r=await fn(d);await gravarJSON(this.file,d);return r;};const p=this.fila.then(exec,exec);this.fila=p.catch(()=>{});return p;}
 async saldo(owner){
  if(this.m.cloud)return Number(await this.db(this.m.db.rpc('estudio_hydra_saldo',{p_usuario:owner})))||0;
  return this.local(d=>soma(d,owner));
 }
 async creditar(owner,centavos,origem){
  validar(centavos);
  if(this.m.cloud)return !!await this.db(this.m.db.rpc('estudio_hydra_creditar',{p_usuario:owner,p_centavos:centavos,p_origem:origem}));
  return this.local(d=>lancar(d,owner,centavos,origem));
 }
 async debitar(owner,centavos,origem){
  validar(centavos);
  if(this.m.cloud)return !!await this.db(this.m.db.rpc('estudio_hydra_debitar',{p_usuario:owner,p_centavos:centavos,p_origem:origem}));
  return this.local(d=>{if(d.movimentos.some(m=>m.origem===origem))return false;if(soma(d,owner)<centavos)throw semSaldo();return lancar(d,owner,-centavos,origem);});
 }
 async salvar(tabela,lista,row){
  if(this.m.cloud){await this.db(this.m.db.from(tabela).upsert(row,{onConflict:'id'}));return row;}
  return this.local(d=>{const i=d[lista].findIndex(r=>r.id===row.id);if(i<0)d[lista].push({...row});else d[lista][i]={...row};return row;});
 }
 async um(tabela,lista,campo,valor){
  if(this.m.cloud)return await this.db(this.m.db.from(tabela).select('*').eq(campo,valor).maybeSingle());
  return this.local(d=>{const r=d[lista].find(r=>r[campo]===valor);return r?{...r}:null;});
 }
 salvarRecarga(r){return this.salvar('estudio_hydra_recargas','recargas',r);}
 recarga(id){return this.um('estudio_hydra_recargas','recargas','id',id);}
 async recargasPendentes(owner){
  if(this.m.cloud)return await this.db(this.m.db.from('estudio_hydra_recargas').select('*').eq('usuario_id',owner).eq('status','aguardando').order('criado_em',{ascending:false}).limit(5));
  return this.local(d=>d.recargas.filter(r=>r.usuario_id===owner&&r.status==='aguardando').slice(-5).reverse().map(r=>({...r})));
 }
 salvarPedido(p){return this.salvar('estudio_hydra_pedidos','pedidos',p);}
 pedido(id){return this.um('estudio_hydra_pedidos','pedidos','id',id);}
 pedidoFornecedor(id){return this.um('estudio_hydra_pedidos','pedidos','fornecedor_id',id);}
 async pedidos(owner){
  if(this.m.cloud)return await this.db(this.m.db.from('estudio_hydra_pedidos').select('*').eq('usuario_id',owner).order('criado_em',{ascending:false}).limit(60));
  return this.local(d=>d.pedidos.filter(r=>r.usuario_id===owner).sort((a,b)=>String(b.criado_em).localeCompare(String(a.criado_em))).slice(0,60).map(r=>({...r})));
 }
 async config(){
  if(this.m.cloud)return await this.db(this.m.db.from('estudio_hydra_config').select('usuario_id,integracao_id').eq('id',1).maybeSingle());
  return this.local(d=>d.config);
 }
 async salvarConfig({usuario_id,integracao_id}){
  if(this.m.cloud){await this.db(this.m.db.from('estudio_hydra_config').upsert({id:1,usuario_id,integracao_id},{onConflict:'id'}));return;}
  await this.local(d=>{d.config={usuario_id,integracao_id};});
 }
}
function validar(c){if(!Number.isSafeInteger(c)||c<=0)throw falha('Valor inválido.',400);}
function soma(d,owner){return d.movimentos.reduce((s,m)=>m.usuario_id===owner?s+m.centavos:s,0);}
function lancar(d,owner,centavos,origem){if(d.movimentos.some(m=>m.origem===origem))return false;d.movimentos.push({usuario_id:owner,centavos,origem,criado_em:new Date().toISOString()});return true;}

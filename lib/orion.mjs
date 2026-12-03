// Integração Orion (https://core.orionbot.space/v1): API só de leitura das métricas dos robôs de venda.
// Cada usuário conecta a própria chave (refresh token). A chave fica criptografada e nunca volta ao navegador.
import path from 'node:path';
import {cifrarSessaoMeta,decifrarSessaoMeta} from './meta-session.mjs';
import {lerJSON,gravarJSON} from './util.mjs';

export const ORION_API='https://core.orionbot.space/v1';
const falha=(m,status=400,extra={})=>Object.assign(Error(m),{status},extra);
// O formato do token pertence à Orion. Aqui só limitamos tamanho e caracteres
// de transporte; a validade é confirmada por /auth/token e /me antes de salvar.
const TAMANHO_MAX_CHAVE=8192;
// Só estas rotas de leitura passam pelo servidor. Parâmetros extras seguem para a Orion, que recusa os desconhecidos com 422.
const ROTAS=[/^\/me$/,/^\/metrics\/(summary|overview|timeseries|distribution|cohort|top|gateways|leads|charges)$/,/^\/(bots|flows|leads|charges)(\/[A-Za-z0-9_-]{1,80})?$/,/^\/subscriptions$/,/^\/activity$/];
const PARAMS=/^[a-z_]{1,32}$/;

export class OrionClient{
 #refresh;#access=null;#expira=0;
 constructor(refresh,{fetchFn=fetch,agora=()=>Date.now()}={}){this.#refresh=refresh;this.f=fetchFn;this.agora=agora;}
 async #token(){
  if(this.#access&&this.agora()<this.#expira)return this.#access;
  const r=await this.f(ORION_API+'/auth/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refresh_token:this.#refresh}),signal:AbortSignal.timeout(15000)});
  const b=await r.json().catch(()=>({}));
  if(!r.ok){
   if(b.error?.code==='invalid_grant')throw falha('A chave da Orion não vale mais. Gere uma nova no painel da Orion e conecte de novo.',401,{codigo:'invalid_grant',motivo:b.error.reason||null});
   throw falha(b.error?.message||'A Orion não respondeu ao pedido de acesso.',r.status===429?429:502);
  }
  this.#access=b.data.access_token;this.#expira=new Date(b.data.expires_at).getTime()-60000;
  return this.#access;
 }
 async get(rota,params={}){
  if(!ROTAS.some(r=>r.test(rota)))throw falha('Rota da Orion não permitida.',404);
  const url=new URL(ORION_API+rota);
  for(const [k,v] of Object.entries(params)){if(!PARAMS.test(k))throw falha('Parâmetro inválido.',422);if(v!==''&&v!=null)url.searchParams.set(k,String(v).slice(0,80));}
  for(let tentativa=0;tentativa<2;tentativa++){
   const r=await this.f(url,{headers:{Authorization:'Bearer '+await this.#token()},signal:AbortSignal.timeout(20000)});
   if(r.status===401&&tentativa===0){this.#access=null;continue;}
   const b=await r.json().catch(()=>({}));
   if(!r.ok){
    const retry=Number(r.headers.get('Retry-After'))||0;
    throw falha(r.status===429?`Limite da Orion atingido. Tente de novo em ${retry||30} segundos.`:(b.error?.message||'A Orion recusou a consulta.'),[401,404,422,429].includes(r.status)?r.status:502,{codigo:b.error?.code||null,detalhes:b.error?.details||null,requestId:b.request_id||null});
   }
   return b;
  }
  throw falha('A Orion recusou o acesso.',401);
 }
}

export class OrionService{
 constructor(manager,{makeClient=chave=>new OrionClient(chave)}={}){
  this.m=manager;this.makeClient=makeClient;this.file=path.join(manager.base.dados,'orion-chaves.json');this.fila=Promise.resolve();
  this.clientes=new Map();this.cache=new Map();
 }
 async segredo(){return 'orion-v1/'+await this.m.segredo();}
 async db(q){if(!this.m.db)throw falha('Configure o Supabase administrativo para a integração Orion.',503);const {data,error}=await q;if(error)throw falha('O armazenamento da Orion não está disponível. Aplique a migração 025.',503);return data;}
 async local(fn){const exec=async()=>{const d=await lerJSON(this.file,{chaves:[]});const r=await fn(d);await gravarJSON(this.file,d);return r;};const p=this.fila.then(exec,exec);this.fila=p.catch(()=>{});return p;}
 async registro(owner){return this.m.cloud?await this.db(this.m.db.from('estudio_orion_chaves').select('*').eq('usuario_id',owner).maybeSingle()):this.local(d=>d.chaves.find(r=>r.usuario_id===owner)||null);}
 async gravar(row){return this.m.cloud?this.db(this.m.db.from('estudio_orion_chaves').upsert(row,{onConflict:'usuario_id'})):this.local(d=>{const i=d.chaves.findIndex(r=>r.usuario_id===row.usuario_id);if(i<0)d.chaves.push(row);else d.chaves[i]=row;});}
 esquecer(owner){this.clientes.delete(owner);for(const k of [...this.cache.keys()])if(k.startsWith(owner+'|'))this.cache.delete(k);}
 publico(r){return r?{conectada:true,conta:r.conta||null,conectada_em:r.criado_em,verificada_em:r.verificada_em||null}:{conectada:false};}
 async status(owner){return this.publico(await this.registro(owner));}
 async conectar(owner,{chave}={}){
  if(typeof chave!=='string')throw falha('Cole a chave da Orion completa.',422);
  chave=chave.trim();
  if(chave.length<8)throw falha('Cole a chave da Orion completa.',422);
  if(chave.length>TAMANHO_MAX_CHAVE)throw falha('A chave da Orion excede o tamanho permitido. Copie somente a chave, sem o restante da página.',422);
  if(!/^[!-~]+$/.test(chave))throw falha('A chave da Orion contém espaços ou caracteres inválidos. Copie somente a chave completa no painel da Orion.',422);
  const cliente=this.makeClient(chave);
  const me=(await cliente.get('/me')).data||{};
  const agora=new Date().toISOString();
  const conta=me.account?.nickname||me.account?.name||null;
  await this.gravar({usuario_id:owner,token_ciphertext:cifrarSessaoMeta({owner,chave},await this.segredo()),conta:conta&&String(conta).slice(0,120),criado_em:agora,verificada_em:agora});
  this.esquecer(owner);this.clientes.set(owner,cliente);
  return this.status(owner);
 }
 async desconectar(owner){
  if(this.m.cloud)await this.db(this.m.db.from('estudio_orion_chaves').delete().eq('usuario_id',owner));else await this.local(d=>{d.chaves=d.chaves.filter(r=>r.usuario_id!==owner);});
  this.esquecer(owner);return{conectada:false};
 }
 async cliente(owner){
  if(this.clientes.has(owner))return this.clientes.get(owner);
  const r=await this.registro(owner);
  if(!r)throw falha('Conecte a sua chave da Orion em Integrações.',409);
  const d=decifrarSessaoMeta(r.token_ciphertext,await this.segredo());
  if(!d||d.owner!==owner)throw falha('Não foi possível abrir a chave da Orion. Conecte de novo.',409);
  const c=this.makeClient(d.chave);this.clientes.set(owner,c);return c;
 }
 // Leitura com cache de 30 s (a Orion só atualiza nesse ritmo e limita 60 chamadas por minuto por conta).
 async consultar(owner,rota,params={}){
  const chave=owner+'|'+rota+'|'+JSON.stringify(Object.entries(params).sort());
  const c=this.cache.get(chave);if(c&&Date.now()-c.t<30000)return c.v;
  let v;
  try{v=await(await this.cliente(owner)).get(rota,params);}
  catch(e){if(e.codigo==='invalid_grant'){await this.desconectar(owner);}throw e;}
  if(this.cache.size>500)this.cache.clear();
  this.cache.set(chave,{t:Date.now(),v});return v;
 }
}

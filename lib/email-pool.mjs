import {createCipheriv,createDecipheriv,createHash,randomBytes,randomUUID} from 'node:crypto';
import path from 'node:path';
import {lerJSON,gravarJSON} from './util.mjs';
const erro=(message,status=400)=>Object.assign(Error(message),{status});
const filas=new Map(),MAIL=/^[a-z0-9.+_-]+@(?:(?:outlook|hotmail)\.com(?:\.br)?|live\.com|msn\.com)$/;
export const MAX_RETIRADA=10,MAX_CADASTROS_EMAIL=5;
const publica=r=>({id:r.id,email:r.email,retiradoEm:r.retirado_em,criadas:Array.isArray(r.usos)?r.usos.length:0,limite:MAX_CADASTROS_EMAIL,contas:(r.usos||[]).map(x=>({username:x.username,criadoEm:x.criadoEm}))});
export function chaveEmailPool(env=process.env){const key=env.EMAIL_POOL_ENCRYPTION_KEY||env.ZERNIO_TOKEN_ENCRYPTION_KEY||env.INSTAGRAM_TOKEN_ENCRYPTION_KEY;if(typeof key!=='string'||key.length<32)throw erro('O pool precisa da chave de criptografia do servidor.',503);return createHash('sha256').update('foxpriv-email-pool-v1\0'+key).digest();}
export function cifrarEmailPool(senha,env){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',chaveEmailPool(env),iv),b=Buffer.concat([c.update(String(senha),'utf8'),c.final()]);return ['v1',iv.toString('base64url'),c.getAuthTag().toString('base64url'),b.toString('base64url')].join('.');}
function decifrar(value,env){const [v,iv,tag,data]=String(value).split('.');if(v!=='v1')throw erro('Credencial do pool indisponível.',503);try{const d=createDecipheriv('aes-256-gcm',chaveEmailPool(env),Buffer.from(iv,'base64url'));d.setAuthTag(Buffer.from(tag,'base64url'));return Buffer.concat([d.update(Buffer.from(data,'base64url')),d.final()]).toString('utf8');}catch{throw erro('Não foi possível abrir a credencial do pool.',503);}}
export class EmailPool{
  constructor(manager,{env=process.env}={}){this.m=manager;this.env=env;this.file=path.join(manager.base.dados,'email-pool.json');}
  async local(fn){const p=(filas.get(this.file)||Promise.resolve()).catch(()=>{}).then(async()=>{const rows=await lerJSON(this.file,[]),r=await fn(rows);await gravarJSON(this.file,rows);return r;});filas.set(this.file,p);try{return await p;}finally{if(filas.get(this.file)===p)filas.delete(this.file);}}
  async db(q){const {data,error}=await q;if(error)throw erro(error.code==='P0001'?error.message:'O pool está indisponível. Confira a migração 016 e a conexão do servidor.',error.code==='P0001'?409:503);return data;}
  async importar(contas){
    if(!Array.isArray(contas)||!contas.length||contas.length>500)throw erro('Envie de 1 a 500 contas.');const seen=new Set();
    const rows=contas.map(c=>{const email=String(c.email||'').trim().toLowerCase();if(!MAIL.test(email)||typeof c.senha!=='string'||!c.senha||c.senha.length>200||seen.has(email))throw erro('A lista contém e-mail inválido, repetido ou sem senha.');seen.add(email);return{id:randomUUID(),email,segredo:cifrarEmailPool(c.senha,this.env),dono:null,usos:[],criado_em:new Date().toISOString()};});
    if(this.m.cloud){await this.db(this.m.db.from('estudio_email_pool').upsert(rows,{onConflict:'email',ignoreDuplicates:true}));return{recebidas:rows.length};}
    return this.local(all=>{let adicionadas=0;for(const r of rows)if(!all.some(x=>x.email===r.email)){all.push(r);adicionadas++;}return{recebidas:rows.length,adicionadas};});
  }
  async listar(owner){
    if(this.m.cloud){const [available,mine]=await Promise.all([this.m.db.from('estudio_email_pool').select('id',{count:'exact',head:true}).is('dono',null),this.m.db.from('estudio_email_pool').select('id,email,retirado_em,usos,descartado_em').eq('dono',owner).order('retirado_em',{ascending:false})]);if(available.error||mine.error)throw erro('O pool está indisponível. Confira a migração 016.',503);return{disponiveis:available.count||0,limiteRetirada:MAX_RETIRADA,meus:(mine.data||[]).filter(r=>!r.descartado_em).map(publica)};}
    return this.local(rows=>({disponiveis:rows.filter(r=>!r.dono).length,limiteRetirada:MAX_RETIRADA,meus:rows.filter(r=>r.dono===owner&&!r.descartado_em).map(publica)}));
  }
  async reservar(owner,quantidade){
    if(!Number.isInteger(quantidade)||quantidade<1||quantidade>MAX_RETIRADA)throw erro('Escolha de 1 a 10 e-mails por retirada.');
    if(this.m.cloud){const rows=await this.db(this.m.db.rpc('estudio_reservar_emails',{p_owner:owner,p_quantidade:quantidade}));return{reservados:(rows||[]).map(publica)};}
    return this.local(rows=>{const chosen=rows.filter(r=>!r.dono).slice(0,quantidade);if(chosen.length!==quantidade)throw erro('Não há e-mails suficientes disponíveis para esta retirada.',409);for(const r of chosen){r.dono=owner;r.retirado_em=new Date().toISOString();}return{reservados:chosen.map(publica)};});
  }
  // Devolve ao pool geral os e-mails do dono que ainda não têm nenhuma conta confirmada.
  async devolver(owner,ids){
    const filtro=Array.isArray(ids)&&ids.length?ids:null;
    if(filtro&&(filtro.length>100||filtro.some(x=>typeof x!=='string')))throw erro('Escolha e-mails do seu pool privado.');
    if(this.m.cloud){
      let q=this.m.db.from('estudio_email_pool').select('id,usos,descartado_em').eq('dono',owner);if(filtro)q=q.in('id',filtro);
      const rows=((await this.db(q))||[]).filter(r=>!r.descartado_em),livres=rows.filter(r=>!(r.usos||[]).length).map(r=>r.id);
      if(livres.length)await this.db(this.m.db.from('estudio_email_pool').update({dono:null,retirado_em:null}).in('id',livres).eq('dono',owner));
      return{devolvidos:livres.length,mantidos:rows.length-livres.length};
    }
    return this.local(rows=>{const alvo=rows.filter(r=>r.dono===owner&&!r.descartado_em&&(!filtro||filtro.includes(r.id)));let devolvidos=0;for(const r of alvo)if(!(r.usos||[]).length){r.dono=null;r.retirado_em=null;devolvidos++;}return{devolvidos,mantidos:alvo.length-devolvidos};});
  }
  // Exclui de vez e-mails do dono: saem do pool privado e nunca voltam ao pool geral.
  async descartar(owner,ids){
    if(!Array.isArray(ids)||ids.length<1||ids.length>100||ids.some(x=>typeof x!=='string'))throw erro('Escolha os e-mails do seu pool privado.');
    if(this.m.cloud){
      const rows=(await this.db(this.m.db.from('estudio_email_pool').select('id').eq('dono',owner).in('id',ids).is('descartado_em',null)))||[];
      if(rows.length)await this.db(this.m.db.from('estudio_email_pool').update({descartado_em:new Date().toISOString()}).in('id',rows.map(r=>r.id)).eq('dono',owner));
      return{excluidos:rows.length};
    }
    return this.local(rows=>{const alvo=rows.filter(r=>r.dono===owner&&!r.descartado_em&&ids.includes(r.id));for(const r of alvo)r.descartado_em=new Date().toISOString();return{excluidos:alvo.length};});
  }
  async credenciais(owner,ids){
    if(!Array.isArray(ids)||ids.length<1||ids.length>10||ids.some(x=>typeof x!=='string')||new Set(ids).size!==ids.length)throw erro('Escolha de 1 a 10 e-mails do seu pool privado.');
    const rows=this.m.cloud?await this.db(this.m.db.from('estudio_email_pool').select('id,email,segredo,usos,descartado_em').eq('dono',owner).in('id',ids).is('descartado_em',null)):await this.local(all=>all.filter(r=>r.dono===owner&&!r.descartado_em&&ids.includes(r.id)));
    if(rows.length!==ids.length)throw erro('Uma das contas não pertence ao seu pool privado.',403);
    return{contas:rows.map(r=>({id:r.id,email:r.email,senha:decifrar(r.segredo,this.env),criadas:(r.usos||[]).length}))};
  }
  async verificar(owner,emails){
    if(!Array.isArray(emails)||emails.length<1||emails.length>20||emails.some(e=>typeof e!=='string'||e.length>254))throw erro('Lista de e-mails inválida.');
    const pedidos=new Map();for(const e of emails){const k=e.trim().toLowerCase();pedidos.set(k,(pedidos.get(k)||0)+1);}
    const rows=this.m.cloud?await this.db(this.m.db.from('estudio_email_pool').select('email,dono,usos,descartado_em').in('email',[...pedidos.keys()])):await this.local(all=>all.filter(r=>pedidos.has(r.email)));
    for(const r of rows){if(r.descartado_em&&r.dono===owner)throw erro('Este e-mail foi excluído do seu pool e não pode mais ser usado.',403);if(r.dono!==owner)throw erro('Um e-mail da lista não pertence ao seu pool privado. Pegue seus e-mails pelo pool.',403);if((r.usos||[]).length+pedidos.get(r.email)>5)throw erro('Um e-mail da lista excede 5 cadastros confirmados.',409);}
    return{ok:true};
  }
  async confirmar(owner,{email,username,registro}){
    email=String(email||'').trim().toLowerCase();if(!MAIL.test(email)||!/^[a-z0-9._]{1,30}$/.test(username||'')||typeof registro!=='string'||registro.length>100)throw erro('Cadastro confirmado inválido.');
    if(this.m.cloud)return this.db(this.m.db.rpc('estudio_confirmar_email_uso',{p_owner:owner,p_email:email,p_username:username,p_registro:registro}));
    return this.local(rows=>{const row=rows.find(r=>r.email===email&&r.dono===owner);if(!row)return{pool:false};if(row.usos.some(u=>u.registro===registro||u.username===username))return{pool:true,criadas:row.usos.length};if(row.usos.length>=5)throw erro('Este e-mail já tem 5 contas confirmadas.',409);row.usos.push({username,registro,criadoEm:new Date().toISOString()});return{pool:true,criadas:row.usos.length};});
  }
}

import {createHmac,createHash,timingSafeEqual} from 'node:crypto';
import {decifrarSessaoMeta} from './meta-session.mjs';
import {lerJSON,gravarJSON} from './util.mjs';
import path from 'node:path';
const fail=(s,status=400)=>Object.assign(Error(s),{status});
const mail=s=>String(s||'').trim().toLowerCase();
const user=s=>String(s||'').trim().replace(/^@/,'').toLowerCase();
const queues=new Map();
export function paresZernio(contas){
  if(!Array.isArray(contas)||!contas.length||contas.length>20)throw fail('Informe de 1 a 20 contas para preparar a Zernio.');
  const groups=[],seen=new Set(),emails=new Set();
  for(let i=0;i<contas.length;i+=2){
    const email=mail(contas[i]?.email),usuarios=contas.slice(i,i+2).map(c=>user(c.username));
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||usuarios.some(u=>!/^[a-z0-9._]{1,30}$/.test(u)||seen.has(u)))throw fail('Confira os e-mails e os usuários da lista.');
    for(const u of usuarios){if(seen.has(u))throw fail('Cada Instagram precisa ser diferente.');seen.add(u);}
    if(emails.has(email))throw fail('Cada dupla precisa de um e-mail Zernio diferente. O e-mail da primeira linha de cada dupla é usado na Zernio.');
    emails.add(email);groups.push({email,usuarios});
  }
  return groups;
}
export class MaturadorZernio{
  constructor(manager){this.m=manager;this.file=path.join(manager.base.dados,'maturador-zernio.json');}
  async local(fn){const p=(queues.get(this.file)||Promise.resolve()).catch(()=>{}).then(async()=>{const rows=await lerJSON(this.file,[]),result=await fn(rows);await gravarJSON(this.file,rows);return result;});queues.set(this.file,p);try{return await p;}finally{if(queues.get(this.file)===p)queues.delete(this.file);}}
  async db(q){const {data,error}=await q;if(error)throw fail(error.code==='P0001'?error.message:'Preparação Zernio indisponível. Aplique a migração 017.',error.code==='P0001'?409:503);return data;}
  id(owner,email){const h=createHash('sha256').update('foxpriv-zernio-v1/'+owner+'/'+email).digest('hex');return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20,32);}
  async reservar(owner,g){
    const id=this.id(owner,g.email);
    if(this.m.cloud)return this.db(this.m.db.rpc('estudio_reservar_zernio',{p_owner:owner,p_email:g.email,p_id:id,p_usuarios:g.usuarios}));
    return this.local(rows=>{let r=rows.find(r=>r.email===g.email);if(r&&r.owner!==owner)throw fail('Este e-mail Zernio pertence a outro usuário.',403);const users=[...new Set([...(r?.usuarios||[]),...g.usuarios])];if(users.length>2)throw fail('Esta conta Zernio já tem duas vagas reservadas. Use outro e-mail para a nova dupla.',409);if(r)r.usuarios=users;else rows.push({owner,email:g.email,id,usuarios:users});return{id};});
  }
  async emitir(owner,contas){const grupos=paresZernio(contas),result=[];for(const g of grupos){await this.reservar(owner,g);const payload=Buffer.from(JSON.stringify({v:1,owner,...g,id:this.id(owner,g.email),exp:Date.now()+7*86400000})).toString('base64url');const sig=createHmac('sha256',await this.m.segredo()).update('mat-zernio/'+payload).digest('base64url');result.push({...g,ticket:payload+'.'+sig});}return{grupos:result};}
  async validar(ticket){
    if(typeof ticket!=='string'||ticket.length>4096)throw fail('Autorização Zernio inválida.',401);
    const [payload,sig,...rest]=ticket.split('.'),expect=createHmac('sha256',await this.m.segredo()).update('mat-zernio/'+payload).digest('base64url');
    if(rest.length||!sig||sig.length!==expect.length||!timingSafeEqual(Buffer.from(sig),Buffer.from(expect)))throw fail('Autorização Zernio inválida.',401);
    let b;try{b=JSON.parse(Buffer.from(payload,'base64url').toString());}catch{throw fail('Autorização Zernio inválida.',401);}
    if(b.v!==1||!b.owner||!Array.isArray(b.usuarios)||b.exp<Date.now()||b.id!==this.id(b.owner,b.email))throw fail('Atualize a autorização pelo botão Continuar no Hydra Scale.',401);
    await this.reservar(b.owner,b);return b;
  }
  async token(row){if(!row)return null;const d=decifrarSessaoMeta(row.token_ciphertext,await this.m.segredo());if(d?.owner!==row.usuario_id||d?.id!==row.id)throw fail('Credencial Zernio indisponível.',503);return d.token;}
  async operar({ticket,acao,username,token}){
    const b=await this.validar(ticket);username=user(username);
    if(!b.usuarios.includes(username)||!['preparar','chave','conferir'].includes(acao))throw fail('Instagram fora da dupla autorizada.',403);
    let row=(await this.m.registros(b.owner)).find(r=>r.id===b.id),key=await this.token(row);
    if(!key&&acao!=='chave')return{precisaChave:true,email:b.email};
    if(!key){if(typeof token!=='string'||!/^sk_[a-zA-Z0-9_-]{16,200}$/.test(token))throw fail('A chave Zernio não foi capturada por completo.');key=token;}
    const cli=this.m.makeClient(key),identity=(await cli.req('GET','/v1/users')).dados;
    const who=identity.users?.find(u=>u._id===identity.currentUserId);
    if(!who||mail(who.email)!==b.email)throw fail('A conta Zernio aberta não corresponde ao e-mail desta dupla.',403);
    const accounts=await cli.contas(),active=accounts.filter(a=>a.isActive!==false),instagram=active.find(a=>a.platform==='instagram'&&user(a.username)===username);
    // Count every platform: two is a team-wide allowance, never two per key.
    if(!instagram&&active.length>=2)throw fail('A Zernio já tem duas contas conectadas. A terceira conexão foi bloqueada.',409);
    if(!row){await this.m.salvarRegistro(b.owner,'Zernio · '+b.email,key,accounts,null,false,b.id);row=(await this.m.registros(b.owner)).find(r=>r.id===b.id);}
    if(instagram){await this.m.atualizar(b.owner,b.id);return{concluido:true,integracaoId:b.id,username};}
    if(acao==='conferir')return{pendente:true};
    const name='Hydra Scale @'+username;let profile=(await cli.perfis()).find(p=>p.name===name);
    if(!profile){const d=(await cli.req('POST','/v1/profiles',{name},{cabecalhos:{'Idempotency-Key':'foxpriv-'+b.id+'-'+username}})).dados;profile=d.profile;}
    if(!profile?._id)throw fail('O perfil Zernio não foi confirmado. Confira o painel antes de continuar.',409);
    const url=await cli.urlConectar('instagram',profile._id);
    const parsed=new URL(url);if(parsed.protocol!=='https:'||!['www.instagram.com','instagram.com','zernio.com'].includes(parsed.hostname)||parsed.username||parsed.password)throw fail('A Zernio devolveu um endereço de autorização inesperado.',502);
    return{authUrl:url,email:b.email,username};
  }
}

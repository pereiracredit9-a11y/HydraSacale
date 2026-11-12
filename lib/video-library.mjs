import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
export const BUCKET = 'videos-editados';
const fail = (msg, status=400) => Object.assign(new Error(msg), {status});
export function emitirVinculo(user, segredo) {
  const payload=Buffer.from(JSON.stringify({sub:user, exp:Date.now()+30*86400000, scope:'videos'})).toString('base64url');
  return payload+'.'+createHmac('sha256',segredo).update(payload).digest('base64url');
}
export function lerVinculo(token, segredo) {
  if (!segredo || typeof token !== 'string') return null;
  try { const [p,s,...rest]=token.split('.'); const assinatura=createHmac('sha256',segredo).update(p).digest(); const recebida=Buffer.from(s,'base64url'); if(rest.length || recebida.length!==assinatura.length || !timingSafeEqual(recebida,assinatura)) return null; const d=JSON.parse(Buffer.from(p,'base64url')); return d.exp>Date.now() && d.scope==='videos' && /^[a-zA-Z0-9-]+$/.test(d.sub) ? {id:d.sub} : null; } catch {return null;}
}
export class VideoLibrary {
  constructor(env=process.env, client) {
    const key=env.ESTUDIO_SUPABASE_SERVICE_ROLE_KEY||env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY;
    this.secret=env.VIDEO_COMPANION_SECRET||env.ZERNIO_TOKEN_ENCRYPTION_KEY||env.INSTAGRAM_TOKEN_ENCRYPTION_KEY;
    const url=env.NEXT_PUBLIC_SUPABASE_URL||env.SUPABASE_URL;
    this.db=client||(url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null);
  }
  async pronta() {
    if(!this.db||!this.secret) throw fail('Configure o Supabase administrativo e a chave de criptografia para usar a biblioteca.',503);
    const {error}=await this.db.storage.getBucket(BUCKET);
    if(error){const r=await this.db.storage.createBucket(BUCKET,{public:false,fileSizeLimit:50*1024*1024,allowedMimeTypes:['video/mp4','video/quicktime','video/webm']});if(r.error && !/already exists|duplicate/i.test(r.error.message))throw fail('Biblioteca indisponível: '+r.error.message,503);}
  }
  async listar(user, offset=0) {
    await this.pronta();
    const bucket=this.db.storage.from(BUCKET);
    const {data,error}=await bucket.list(user,{limit:50,offset,sortBy:{column:'created_at',order:'desc'}}); if(error)throw fail(error.message,503);
    const videos=await Promise.all((data||[]).filter(x=>x.id).map(async x=>{const r=await bucket.createSignedUrl(user+'/'+x.name,3600);if(r.error)throw fail(r.error.message,503);return {nome:x.name,url:r.data.signedUrl,bytes:x.metadata?.size,criadoEm:x.created_at};}));
    return {videos,proximaPagina:(data||[]).length===50?offset+50:null};
  }
  async upload(user,b) {
    await this.pronta();
    if(!['video/mp4','video/quicktime','video/webm'].includes(b.tipo)||!Number.isSafeInteger(b.bytes)||b.bytes<1||b.bytes>50*1024*1024)throw fail('Use MP4, MOV ou WebM de até 50 MB.');
    const nome=String(b.nome||'video.mp4').normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g,'_').slice(-120);
    if(!/\.(mp4|mov|webm)$/i.test(nome))throw fail('Extensão de vídeo inválida.');
    const {data,error}=await this.db.storage.from(BUCKET).createSignedUploadUrl(user+'/'+randomUUID()+'-'+nome); if(error)throw fail(error.message,503);
    return {url:data.signedUrl};
  }
}

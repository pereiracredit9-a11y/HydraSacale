import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {lerJSON,gravarJSON} from './util.mjs';
import {PaymentStore} from './payment-store.mjs';
const BUCKET='estudio-workspace';
const falha=(m,status=400)=>Object.assign(Error(m),{status});
const id=v=>{if(!/^[a-zA-Z0-9-]{1,80}$/.test(v||''))throw falha('Identificador inválido.');return v;};
export function configCampanha(b={}){
  if(!Array.isArray(b.videos)||!b.videos.length||b.videos.length>100||b.videos.some(v=>typeof v!=='string'||v.length>180||/[\/\\]/.test(v)||!/^.+\.(mp4|mov)$/i.test(v)))throw falha('Selecione de 1 a 100 vídeos MP4/MOV da sua biblioteca.');
  if(!Array.isArray(b.destinos)||!b.destinos.length||b.destinos.length>30||b.destinos.some(d=>!/^[-a-zA-Z0-9_]+\/[-a-zA-Z0-9_]+$/.test(d)))throw falha('Selecione as contas de destino.');
  if(!['agora','agendar'].includes(b.modo))throw falha('Escolha publicar agora ou agendar.');
  const inicio=String(b.inicio||'');if(b.modo==='agendar'&&(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(inicio)||!Number.isFinite(Date.parse(inicio+'Z'))||new Date(inicio+'Z').toISOString().slice(0,16)!==inicio))throw falha('Data e hora inválidas.');
  return {nome:String(b.nome||'').slice(0,80),videos:[...new Set(b.videos)],destinos:[...new Set(b.destinos)],modo:b.modo,inicio,legenda:String(b.legenda||'').slice(0,2200),limpar:b.limpar!==false,aparelho:String(b.aparelho||'nenhum').slice(0,30),legendas:{spintax:b.legendas?.spintax===true,sinonimos:b.legendas?.sinonimos===true,dicionarioTexto:String(b.legendas?.dicionarioTexto||'').slice(0,5000)}};
}
export function perfilRanking(input={}){
  const nick=String(input.nick||'').trim().slice(0,40),arroba=String(input.arroba||'').trim().replace(/^@/,'').toLowerCase();
  if(arroba&&!/^[a-z0-9._]{1,30}$/.test(arroba))throw falha('Use um @ com letras, números, ponto ou sublinhado.');
  const foto=String(input.foto||'');if(foto&&!/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(foto))throw falha('Selecione uma imagem JPG, PNG ou WebP.');if(foto.length>65000)throw falha('A foto de perfil é grande demais.');
  return {nick,arroba,foto,participar:input.participar===true};
}
export class UserWorkspace{
  constructor(manager){this.m=manager;this.filas=new Map();this.pagamentos=new PaymentStore(manager);}
  async pronta(){if(!this.m.cloud)return;if(!this.m.db)throw falha('Armazenamento da plataforma indisponível.',503);if(this.ready)return;const r=await this.m.db.storage.getBucket(BUCKET);if(r.error){const c=await this.m.db.storage.createBucket(BUCKET,{public:false,fileSizeLimit:2*1024**2,allowedMimeTypes:['application/json']});if(c.error&&!/already exists|duplicate/i.test(c.error.message))throw falha('Não foi possível preparar o armazenamento da plataforma.',503);}this.ready=true;}
  async ler(tipo,owner,padrao){id(owner);await this.pronta();const key=tipo+'/'+owner+'.json';if(!this.m.cloud)return lerJSON(path.join(this.m.base.dados,'workspace',key),padrao);const r=await this.m.db.storage.from(BUCKET).download(key);if(r.error){if(/not found|does not exist|object not found/i.test(r.error.message)||Number(r.error.statusCode)===404)return padrao;throw falha('Não foi possível ler os dados da plataforma.',503);}return JSON.parse(await r.data.text());}
  async salvar(tipo,owner,dados){id(owner);await this.pronta();const key=tipo+'/'+owner+'.json';if(!this.m.cloud){await gravarJSON(path.join(this.m.base.dados,'workspace',key),dados);return dados;}const r=await this.m.db.storage.from(BUCKET).upload(key,JSON.stringify(dados),{contentType:'application/json',upsert:true});if(r.error)throw falha('Não foi possível salvar os dados da plataforma.',503);return dados;}
  async perfil(owner){return this.ler('perfis',owner,perfilRanking());}
  async salvarPerfil(owner,b){return this.salvar('perfis',owner,perfilRanking(b));}
  async campanhas(owner){return this.ler('campanhas',owner,[]);}
  async campanha(owner,b){const run=async()=>{const lista=await this.campanhas(owner);let c=b.id?lista.find(c=>c.id===b.id):null;if(b.id&&!c)throw falha('Campanha não encontrada.',404);if(!c){if(lista.length>=200)throw falha('Limite de 200 campanhas.');const nome=String(b.nome||'').trim();if(!nome||nome.length>80)throw falha('Dê um nome de até 80 caracteres à campanha.');c={id:randomUUID(),nome,criadaEm:new Date().toISOString(),status:'rascunho',resultados:[]};lista.unshift(c);}if(b.config!==undefined){if(c.status!=='rascunho')throw falha('Esta campanha já foi iniciada. Confira o resultado antes de criar um novo envio.');c.config=configCampanha(b.config);}if(b.resultados!==undefined){if(!Array.isArray(b.resultados)||b.resultados.length>500||b.resultados.some(x=>typeof x!=='string'||x.length>1000))throw falha('Resultado de campanha inválido.');c.resultados=b.resultados;c.status=['concluida','parcial','em-andamento'].includes(b.status)?b.status:'parcial';}c.atualizadaEm=new Date().toISOString();await this.salvar('campanhas',owner,lista);return c;};const old=this.filas.get(owner)||Promise.resolve(),p=old.catch(()=>{}).then(run);this.filas.set(owner,p);try{return await p;}finally{if(this.filas.get(owner)===p)this.filas.delete(owner);}}
  async salvarMetricas(owner,contas,dia,ativas=contas.length){return this.salvar('metricas',owner,{dia,contas,ativas,atualizadoEm:new Date().toISOString()});}
  async minhasMetricas(owner){return this.ler('metricas',owner,{dia:'',contas:[],atualizadoEm:null});}
  // Ranking de faturamento: soma só os pagamentos confirmados (BRL) que passaram pela plataforma. Só aparece quem ligou o perfil público.
  async rankingFaturamento(periodo,dia,owner){
    const p=periodo==='mes'?'mes':'dia',inicio=new Date((p==='mes'?dia.slice(0,8)+'01':dia)+'T00:00:00-03:00').toISOString();
    const soma=new Map();for(const x of await this.pagamentos.pagosDesde(inicio)){if(x.moeda&&x.moeda!=='BRL')continue;if(!Number.isSafeInteger(x.centavos)||x.centavos<=0)continue;soma.set(x.usuario_id,(soma.get(x.usuario_id)||0)+x.centavos);}
    const ordem=[...soma.entries()].sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0]))).slice(0,300),perfis=new Map();
    for(let i=0;i<ordem.length;i+=20)await Promise.all(ordem.slice(i,i+20).map(async([uid])=>{try{perfis.set(uid,await this.perfil(uid));}catch{perfis.set(uid,null);}}));
    const rows=[];let eu=null;
    for(const [uid,centavos] of ordem){
      const perfil=perfis.get(uid),meu=uid===owner;
      if(perfil?.participar){rows.push({posicao:rows.length+1,nick:perfil.nick||(perfil.arroba?'@'+perfil.arroba:'Participante'),arroba:perfil.arroba||'',foto:perfil.foto||'',centavos,meu});if(meu)eu={posicao:rows.length,centavos};}
      else if(meu)eu={posicao:rows.filter(r=>r.centavos>centavos).length+1,centavos,privado:true};
    }
    if(!eu&&owner)eu={posicao:0,centavos:0};
    return {periodo:p,dia,rows:rows.slice(0,50),eu,total:rows.length};
  }
  async ranking(dia,owner,criterio='views'){
    if(!['views','contas','posts'].includes(criterio))throw falha('Critério de ranking inválido.');
    await this.pronta();let owners=[];
    if(this.m.cloud){for(let offset=0;offset<5000;offset+=100){const r=await this.m.db.storage.from(BUCKET).list('perfis',{limit:100,offset});if(r.error)throw falha('Não foi possível carregar o ranking.',503);owners.push(...(r.data||[]).map(x=>x.name.replace(/\.json$/,'')));if((r.data||[]).length<100)break;}}
    else {const {readdir}=await import('node:fs/promises');owners=(await readdir(path.join(this.m.base.dados,'workspace','perfis')).catch(()=>[])).map(x=>x.replace(/\.json$/,''));}
    const rows=[];for(const uid of owners){if(!/^[a-zA-Z0-9-]{1,80}$/.test(uid))continue;const perfil=await this.perfil(uid);if(!perfil.participar)continue;const metricas=await this.minhasMetricas(uid);if(metricas.dia!==dia)continue;const campo=criterio==='posts'?'posts':'viewsHoje',validas=metricas.contas.filter(c=>Number.isFinite(c[campo])&&c[campo]>=0);const valor=criterio==='contas'?metricas.ativas:validas.length?validas.reduce((n,c)=>n+c[campo],0):null;if(!Number.isFinite(valor)||valor<0)continue;rows.push({nick:perfil.nick||perfil.arroba||'Participante',arroba:perfil.arroba,foto:perfil.foto,valor,criterio,contas:metricas.ativas,parcial:criterio!=='contas'&&validas.length<metricas.contas.length,atualizadoEm:metricas.atualizadoEm,meu:uid===owner});}
    return rows.sort((a,b)=>b.valor-a.valor||a.nick.localeCompare(b.nick)).slice(0,10).map((r,i)=>({...r,posicao:i+1}));
  }
}

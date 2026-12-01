import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {lerJSON,gravarJSON} from './util.mjs';
import {PaymentStore} from './payment-store.mjs';
const BUCKET='estudio-workspace';
// Nomes e fotos padrão do ranking, pela primeira palavra do Gmail. Quem não está aqui usa o próprio primeiro nome, sem foto.
const IDENTIDADES={boris:{nick:'Boris',foto:'/img/ranking/boris.png'},mateus:{nick:'Mateus',foto:'/img/ranking/mateus.png'},youri:{nick:'Medeiros',foto:''},cleidson:{nick:'Cortes',foto:'/img/ranking/cortez.png'}};
export function identidadeDoEmail(email){
  const local=String(email||'').split('@')[0].toLowerCase(),primeiro=(local.match(/^[a-zà-ÿ]+/)||[''])[0];
  if(!primeiro)return {nick:'',foto:''};
  return IDENTIDADES[primeiro]||{nick:primeiro.charAt(0).toUpperCase()+primeiro.slice(1),foto:''};
}
// Quem já faturou dentro da plataforma, informado pelo administrador. Os valores só contam nas datas indicadas.
export const RANKING_INICIAL=[
  {id:'cortez-gdh',nick:'Cortes',arroba:'cortez.gdh',foto:'/img/ranking/cortez.png',lancamentos:[{data:'2026-11-23',centavos:56190,periodo:'dia',nota:'Faturamento de hoje'},{data:'2026-11-23',centavos:1648000,periodo:'semana',nota:'Faturamento da semana de 23 a 29/11'}]},
  {id:'boris-gdh',nick:'Boris',arroba:'boris.gdh',foto:'/img/ranking/boris.png',lancamentos:[{data:'2026-11-23',centavos:240500,periodo:'dia',nota:'Faturamento de hoje (1/3 da semana)'},{data:'2026-11-23',centavos:721500,periodo:'semana',nota:'Faturamento da semana de 23 a 29/11'}]},
  {id:'mateus-gdh',nick:'Mateus',arroba:'theus.gdh',foto:'/img/ranking/mateus.png',lancamentos:[{data:'2026-11-23',centavos:145333,periodo:'dia',nota:'Faturamento de hoje (1/3 da semana)'},{data:'2026-11-23',centavos:436000,periodo:'semana',nota:'Faturamento da semana de 23 a 29/11'}]},
];
const falha=(m,status=400)=>Object.assign(Error(m),{status});
const id=v=>{if(!/^[a-zA-Z0-9-]{1,80}$/.test(v||''))throw falha('Identificador inválido.');return v;};
export function configCampanha(b={}){
  if(!Array.isArray(b.videos)||!b.videos.length||b.videos.length>100||b.videos.some(v=>typeof v!=='string'||v.length>180||/[\/\\]/.test(v)||!/^.+\.(mp4|mov)$/i.test(v)))throw falha('Selecione de 1 a 100 vídeos MP4/MOV da sua biblioteca.');
  if(!Array.isArray(b.destinos)||!b.destinos.length||b.destinos.length>30||b.destinos.some(d=>!/^[-a-zA-Z0-9_]+\/[-a-zA-Z0-9_]+$/.test(d)))throw falha('Selecione as contas de destino.');
  if(!['agora','agendar'].includes(b.modo))throw falha('Escolha publicar agora ou agendar.');
  const inicio=String(b.inicio||'');if(b.modo==='agendar'&&(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(inicio)||!Number.isFinite(Date.parse(inicio+'Z'))||new Date(inicio+'Z').toISOString().slice(0,16)!==inicio))throw falha('Data e hora inválidas.');
  return {nome:String(b.nome||'').slice(0,80),videos:[...new Set(b.videos)],destinos:[...new Set(b.destinos)],modo:b.modo,inicio,legenda:String(b.legenda||'').slice(0,2200),limpar:b.limpar!==false,aparelho:String(b.aparelho||'nenhum').slice(0,30),legendas:{spintax:b.legendas?.spintax===true,sinonimos:b.legendas?.sinonimos===true,dicionarioTexto:String(b.legendas?.dicionarioTexto||'').slice(0,5000)}};
}
// "16.480,50" ou "561,9" ou "1200" -> centavos inteiros (0 se vazio ou inválido)
export function centavosDeTexto(t){const x=String(t??'').trim();if(!x||!/^[0-9.,]+$/.test(x))return 0;const virgula=x.lastIndexOf(','),ponto=x.lastIndexOf('.');let inteiro=x,frac='';const sep=Math.max(virgula,ponto);if(sep>=0&&x.length-sep-1<=2&&(virgula>=0||x.split('.').length===2)){inteiro=x.slice(0,sep);frac=x.slice(sep+1);}const n=Number(inteiro.replace(/[.,]/g,'')+'.'+(frac||'0').padEnd(2,'0'));return Number.isFinite(n)&&n>0&&n<1e9?Math.round(n*100):0;}
// segunda-feira da semana de uma data AAAA-MM-DD
export function inicioSemana(dia){const d=new Date(dia+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10);}
export function perfilRanking(input={}){
  const nick=String(input.nick||'').trim().slice(0,40),arroba=String(input.arroba||'').trim().replace(/^@/,'').toLowerCase();
  if(arroba&&!/^[a-z0-9._]{1,30}$/.test(arroba))throw falha('Use um @ com letras, números, ponto ou sublinhado.');
  const foto=String(input.foto||'');if(foto&&!/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(foto))throw falha('Selecione uma imagem JPG, PNG ou WebP.');if(foto.length>65000)throw falha('A foto de perfil é grande demais.');
  const valor=(v)=>String(v??'').trim().slice(0,20),ok=(v)=>/^[0-9.,]*$/.test(v);
  const fatDia=valor(input.fatDia),fatMes=valor(input.fatMes);if(!ok(fatDia)||!ok(fatMes))throw falha('Use só números no faturamento, como 1.250,90.');
  const dData=/^\d{4}-\d{2}-\d{2}$/.test(input.fatDiaData||'')?input.fatDiaData:'',mMes=/^\d{4}-\d{2}$/.test(input.fatMesMes||'')?input.fatMesMes:'';
  return {nick,arroba,foto,participar:input.participar===true,fatDia,fatDiaData:dData,fatMes,fatMesMes:mMes};
}
export class UserWorkspace{
  constructor(manager){this.m=manager;this.filas=new Map();this.pagamentos=new PaymentStore(manager);}
  async pronta(){if(!this.m.cloud)return;if(!this.m.db)throw falha('Armazenamento da plataforma indisponível.',503);if(this.ready)return;const r=await this.m.db.storage.getBucket(BUCKET);if(r.error){const c=await this.m.db.storage.createBucket(BUCKET,{public:false,fileSizeLimit:2*1024**2,allowedMimeTypes:['application/json']});if(c.error&&!/already exists|duplicate/i.test(c.error.message))throw falha('Não foi possível preparar o armazenamento da plataforma.',503);}this.ready=true;}
  // O download comum pode devolver por até uma hora a versão anterior do arquivo. Um link assinado novo a cada
  // leitura não passa por essa cópia. Qualquer falha devolve undefined e a leitura comum decide o que fazer.
  async lerFresco(key){try{const s=await this.m.db.storage.from(BUCKET).createSignedUrl?.(key,60),url=s?.data?.signedUrl;if(!url)return undefined;const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(10000)});return r.ok?JSON.parse(await r.text()):undefined;}catch{return undefined;}}
  async ler(tipo,owner,padrao){id(owner);await this.pronta();const key=tipo+'/'+owner+'.json';if(!this.m.cloud)return lerJSON(path.join(this.m.base.dados,'workspace',key),padrao);const fresco=await this.lerFresco(key);if(fresco!==undefined)return fresco;const r=await this.m.db.storage.from(BUCKET).download(key);if(r.error){const status=Number(r.error.statusCode||r.error.status||r.error.originalError?.status)||0,message=String(r.error.message||'');if(status===404||/not.?found|does not exist|no such|resource was not found/i.test(message))return padrao;
    // O Storage pode devolver 400 genérico para um arquivo que ainda não existe.
    // Confirme na listagem antes de tratar como registro novo; permissão e falha de rede não viram dados vazios.
    if(status===400){const sep=key.lastIndexOf('/'),nome=key.slice(sep+1),lista=await this.m.db.storage.from(BUCKET).list(key.slice(0,sep),{search:nome,limit:2});if(!lista.error&&Array.isArray(lista.data)&&!lista.data.some(x=>x.name===nome))return padrao;}
    throw Object.assign(falha(status===401||status===403?'O servidor não tem permissão para ler os dados da plataforma. Confira a configuração do armazenamento.':'Não foi possível ler os dados da plataforma'+(status?' (armazenamento HTTP '+status+')':'')+'.',503),{code:'WORKSPACE_READ_FAILED'});}return JSON.parse(await r.data.text());}
  async salvar(tipo,owner,dados){id(owner);await this.pronta();const key=tipo+'/'+owner+'.json';if(!this.m.cloud){await gravarJSON(path.join(this.m.base.dados,'workspace',key),dados);return dados;}const r=await this.m.db.storage.from(BUCKET).upload(key,JSON.stringify(dados),{contentType:'application/json',upsert:true,cacheControl:'0'});if(r.error)throw falha('Não foi possível salvar os dados da plataforma.',503);return dados;}
  async perfil(owner){return this.ler('perfis',owner,perfilRanking());}
  // O faturamento do dia/mês é informado pela própria pessoa e vale só na data em que foi informado.
  async salvarPerfil(owner,b,dia){
    const antes=await this.perfil(owner),novo=perfilRanking(b),hoje=dia||'';
    if(hoje){
      novo.fatDiaData=novo.fatDia?(novo.fatDia===antes.fatDia&&antes.fatDiaData?antes.fatDiaData:hoje):'';
      novo.fatMesMes=novo.fatMes?(novo.fatMes===antes.fatMes&&antes.fatMesMes?antes.fatMesMes:hoje.slice(0,7)):'';
    }
    return this.salvar('perfis',owner,novo);
  }
  async donosDePerfis(){
    await this.pronta();const owners=[];
    if(this.m.cloud){for(let offset=0;offset<5000;offset+=100){const r=await this.m.db.storage.from(BUCKET).list('perfis',{limit:100,offset});if(r.error)throw falha('Não foi possível carregar o ranking.',503);owners.push(...(r.data||[]).map(x=>x.name.replace(/\.json$/,'')));if((r.data||[]).length<100)break;}}
    else{const {readdir}=await import('node:fs/promises');owners.push(...(await readdir(path.join(this.m.base.dados,'workspace','perfis')).catch(()=>[])).map(x=>x.replace(/.json$/,'')));}
    return owners.filter(u=>/^[a-zA-Z0-9-]{1,80}$/.test(u));
  }
  async campanhas(owner){return this.ler('campanhas',owner,[]);}
  async campanha(owner,b){const run=async()=>{const lista=await this.campanhas(owner);let c=b.id?lista.find(c=>c.id===b.id):null;if(b.id&&!c)throw falha('Campanha não encontrada.',404);if(!c){if(lista.length>=200)throw falha('Limite de 200 campanhas.');const nome=String(b.nome||'').trim();if(!nome||nome.length>80)throw falha('Dê um nome de até 80 caracteres à campanha.');c={id:randomUUID(),nome,criadaEm:new Date().toISOString(),status:'rascunho',resultados:[]};lista.unshift(c);}if(b.config!==undefined){if(c.status!=='rascunho')throw falha('Esta campanha já foi iniciada. Confira o resultado antes de criar um novo envio.');c.config=configCampanha(b.config);}if(b.resultados!==undefined){if(!Array.isArray(b.resultados)||b.resultados.length>500||b.resultados.some(x=>typeof x!=='string'||x.length>1000))throw falha('Resultado de campanha inválido.');c.resultados=b.resultados;c.status=['concluida','parcial','em-andamento'].includes(b.status)?b.status:'parcial';}c.atualizadaEm=new Date().toISOString();await this.salvar('campanhas',owner,lista);return c;};const old=this.filas.get(owner)||Promise.resolve(),p=old.catch(()=>{}).then(run);this.filas.set(owner,p);try{return await p;}finally{if(this.filas.get(owner)===p)this.filas.delete(owner);}}
  async salvarMetricas(owner,contas,dia,ativas=contas.length){return this.salvar('metricas',owner,{dia,contas,ativas,atualizadoEm:new Date().toISOString()});}
  async minhasMetricas(owner){return this.ler('metricas',owner,{dia:'',contas:[],atualizadoEm:null});}
  // Lançamentos do administrador: faturamento de quem vendeu dentro da plataforma mas ainda sem pedido registrado. Fica sempre com autoria e data.
  // Enquanto o administrador nunca salvou nada, vale a lista inicial abaixo (valores de hoje e da semana de 23 a 29/11/2026).
  async rankingManual(){
    const salvo=await this.ler('ranking-manual','plataforma',null);
    if(salvo)return salvo;
    return {participantes:this.m.rankingInicial===false?[]:RANKING_INICIAL,atualizadoPor:'padrão do sistema',atualizadoEm:null,padrao:true};
  }
  async salvarRankingManual(email,b={}){
    const lista=Array.isArray(b.participantes)?b.participantes:[];if(lista.length>50)throw falha('Use até 50 participantes.');
    const participantes=lista.map((p,i)=>{
      const nick=String(p.nick||'').trim().slice(0,40),arroba=String(p.arroba||'').trim().replace(/^@/,'').toLowerCase();
      if(!nick)throw falha('Todo participante precisa de um nome.');if(arroba&&!/^[a-z0-9._]{1,30}$/.test(arroba))throw falha('@ inválido em '+nick+'.');
      const foto=String(p.foto||'');if(foto&&!/^\/img\/ranking\/[a-z0-9-]+\.(png|jpg|jpeg|webp)$/.test(foto)&&!(/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(foto)&&foto.length<=65000))throw falha('Foto inválida em '+nick+'.');
      const lancamentos=(Array.isArray(p.lancamentos)?p.lancamentos:[]).slice(0,200).map(l=>{
        const centavos=Number(l.centavos),data=String(l.data||'');
        if(!Number.isSafeInteger(centavos)||centavos<=0||centavos>100000000000)throw falha('Valor inválido em '+nick+'.');
        if(!/^\d{4}-\d{2}-\d{2}$/.test(data)||!Number.isFinite(Date.parse(data+'T12:00:00Z')))throw falha('Data inválida em '+nick+'.');
        return {data,centavos,periodo:['dia','semana','mes'].includes(l.periodo)?l.periodo:'dia',nota:String(l.nota||'').trim().slice(0,120)};
      });
      return {id:/^[a-zA-Z0-9-]{3,60}$/.test(p.id||'')?p.id:'manual-'+i+'-'+randomUUID().slice(0,8),nick,arroba,foto,lancamentos};
    });
    return this.salvar('ranking-manual','plataforma',{participantes,atualizadoPor:String(email||'').slice(0,160),atualizadoEm:new Date().toISOString()});
  }
  // Ranking de faturamento. O valor é o que a pessoa informou no perfil (dia e mês) ou o que a plataforma confirmou por pagamentos, o que for maior,
  // e cada linha diz de onde vem: "declarado" ou "confirmado". Só aparece quem ligou o perfil público.
  // Nome do ranking vindo do Gmail: primeiro nome do endereço (boris.silva92@ -> Boris). Alguns nomes e fotos são definidos pela equipe.
  async emailDe(uid){
    this.emails||=new Map();if(this.emails.has(uid))return this.emails.get(uid);
    let email='';try{if(this.m.cloud){const r=await this.m.db.auth.admin.getUserById(uid);email=String(r?.data?.user?.email||'');}}catch{}
    this.emails.set(uid,email);return email;
  }
  async rankingFaturamento(periodo,dia,owner){
    const p=['dia','semana','mes'].includes(periodo)?periodo:'dia',semanaIni=inicioSemana(dia),mesIni=dia.slice(0,8)+'01',desde=p==='mes'?mesIni:p==='semana'?semanaIni:dia,inicio=new Date(desde+'T00:00:00-03:00').toISOString();
    const soma=new Map();for(const x of await this.pagamentos.pagosDesde(inicio)){if(x.moeda&&x.moeda!=='BRL')continue;if(!Number.isSafeInteger(x.centavos)||x.centavos<=0)continue;soma.set(x.usuario_id,(soma.get(x.usuario_id)||0)+x.centavos);}
    const ids=[...new Set([...soma.keys(),...await this.donosDePerfis()])].slice(0,600),perfis=new Map();
    for(let i=0;i<ids.length;i+=20)await Promise.all(ids.slice(i,i+20).map(async(uid)=>{try{perfis.set(uid,await this.perfil(uid));}catch{perfis.set(uid,null);}}));
    const declarado=(perfil)=>{if(!perfil)return 0;const texto=p==='mes'?(perfil.fatMesMes===dia.slice(0,7)?perfil.fatMes:''):(perfil.fatDiaData===dia?perfil.fatDia:'');return centavosDeTexto(texto);};
    const rows=[];let meuValor=0;
    for(const uid of ids){
      const perfil=perfis.get(uid),confirmado=soma.get(uid)||0,decl=declarado(perfil),valor=Math.max(confirmado,decl);if(uid===owner)meuValor=valor;
      // Entra quem escolheu aparecer e quem ainda não decidiu mas já tem venda confirmada pela plataforma. Quem desligou "Aparecer no ranking" fica de fora.
      const decidiu=!!(perfil&&(perfil.decidiu===true||perfil.nick||perfil.arroba||perfil.foto)),entra=perfil?.participar===true||(!decidiu&&confirmado>0);
      if(entra&&valor>0){const ident=identidadeDoEmail(await this.emailDe(uid));rows.push({nick:(perfil?.nick||'').trim()||ident.nick||(perfil?.arroba?'@'+perfil.arroba:'Participante'),arroba:perfil?.arroba||'',foto:perfil?.foto||ident.foto||'',centavos:valor,origem:decl>=confirmado?'declarado':'confirmado',meu:uid===owner});}
    }
    const manual=await this.rankingManual().catch(()=>({participantes:this.m.rankingInicial===false?[]:RANKING_INICIAL}));
    // Lançamento do dia vale no dia; o da semana vale na semana que começa na data dele; o do mês vale no mês. Semana e mês nunca ficam abaixo da soma dos dias.
    const valorManual=(ls)=>{const por=(per,f)=>ls.filter(l=>(l.periodo||'dia')===per&&f(l)).reduce((n,l)=>n+l.centavos,0),dias=(a,b)=>por('dia',l=>l.data>=a&&l.data<=b);if(p==='dia')return por('dia',l=>l.data===dia);if(p==='semana')return Math.max(por('semana',l=>l.data===semanaIni),dias(semanaIni,dia));return Math.max(por('mes',l=>l.data.slice(0,7)===dia.slice(0,7)),dias(mesIni,dia),por('semana',l=>l.data>=mesIni&&l.data<=dia));};
    for(const x of manual.participantes||[]){const centavos=valorManual(x.lancamentos||[]);if(centavos<=0)continue;const igual=rows.find(r=>r.nick.trim().toLowerCase()===String(x.nick||'').trim().toLowerCase());if(igual){if(centavos>igual.centavos){igual.centavos=centavos;igual.origem='validado';}igual.foto||=x.foto||'';igual.arroba||=x.arroba||'';}else rows.push({nick:x.nick,arroba:x.arroba,foto:x.foto,centavos,origem:'validado',meu:false});}
    rows.sort((a,b)=>b.centavos-a.centavos||a.nick.localeCompare(b.nick));rows.forEach((r,i)=>{r.posicao=i+1;});
    const linha=rows.find(r=>r.meu);
    const eu=linha?{posicao:linha.posicao,centavos:linha.centavos}:meuValor?{posicao:rows.filter(r=>r.centavos>meuValor).length+1,centavos:meuValor,privado:true}:owner?{posicao:0,centavos:0}:null;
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

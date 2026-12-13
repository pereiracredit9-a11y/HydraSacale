import {normalizarPlano} from '../public/js/library-plans.mjs';
import {prepararPlanoEspalhado} from '../public/js/campaign-spread.mjs';
import {randomUUID} from 'node:crypto';
import {horariosRotina,validarConteudo} from '../public/js/library-model.mjs';
import {createWriteStream} from 'node:fs';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import os from 'node:os';
import path from 'node:path';
import {limparArquivo,normalizarPerfil,resolverPerfil,tipoDaMidia,ffmpegDisponivel,extensaoDe} from './video-limpeza.mjs';
const BUCKET='biblioteca-publicacoes',MAX=400*1024**2;
const fail=(s,status=400)=>Object.assign(Error(s),{status});
const id=s=>{if(!/^[a-zA-Z0-9-]{1,80}$/.test(s||''))throw fail('Identificador inválido.');return s;};
const tipos={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',mp4:'video/mp4',mov:'video/quicktime'};
// Campanhas enviadas antes de a agenda ser guardada: refaz os horários com a mesma regra usada no envio.
function agendaDaCampanha(c,colecoes){try{const col=colecoes.find(x=>x.id===c.colecao),posts=c.posts.map(p=>({...col.posts.find(x=>x.id===p.id),legenda:p.legenda||'',formato:p.formato||'auto',grupo:p.grupo||''}));
 return Object.fromEntries([...prepararPlanoEspalhado(posts,c.rotina,c.plano,c.destinos,c.preferencias,c.inicios)].map(([k,l])=>[k,l.map(p=>p.quando)]));}catch{return undefined;}}
// Só destinos da campanha e horários bem formados.
function agendaValida(a,destinos){if(!a||typeof a!=='object')return undefined;const out={};let n=0;for(const k of destinos){const l=(Array.isArray(a[k])?a[k]:[]).filter(t=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t)).slice(0,20000-n);n+=l.length;if(l.length)out[k]=l;}return n?out:undefined;}
export class ContentLibrary{
 constructor(workspace,db){this.w=workspace;this.db=db;this.filas=new Map();}
 async pronta(){if(!this.db)throw fail('Configure o armazenamento privado do Estúdio para importar seu acervo.',503);if(!this.ready)this.ready=(async()=>{const r=await this.db.storage.getBucket(BUCKET);if(r.error){const opcoes={public:false,allowedMimeTypes:Object.values(tipos)};let c=await this.db.storage.createBucket(BUCKET,{...opcoes,fileSizeLimit:MAX});
 // o plano do armazenamento pode permitir menos que 400 MB: nesse caso vale o limite do próprio projeto
 if(c.error&&/maximum allowed size/i.test(c.error.message))c=await this.db.storage.createBucket(BUCKET,opcoes);if(c.error&&!/already exists|duplicate/i.test(c.error.message))throw fail(c.error.message,503);}})().catch(e=>{this.ready=null;throw e;});await this.ready;return this.db.storage.from(BUCKET);}
 async serial(owner,fn){id(owner);const previous=this.filas.get(owner)||Promise.resolve(),next=previous.catch(()=>{}).then(fn);this.filas.set(owner,next);try{return await next;}finally{if(this.filas.get(owner)===next)this.filas.delete(owner);}}
 async listar(owner){id(owner);const colecoes=await this.w.ler('biblioteca-colecoes',owner,[]),campanhas=await this.w.ler('biblioteca-campanhas',owner,[]);const padroes=await this.w.ler('biblioteca-padroes-conta',owner,{});return {padroes,colecoes:colecoes.map(({posts,...c})=>({...c,quantidade:posts.length,midias:posts.reduce((n,p)=>n+p.midias.length,0)})),campanhas:campanhas.map(c=>['agendando','parcial'].includes(c.status)||!c.feitos?c:{...c,feitos:undefined,feitosTotal:c.feitos.length}).map(c=>c.agenda||c.status==='rascunho'||c.rotina?.proximo?c:{...c,agenda:agendaDaCampanha(c,colecoes)})};}
 async upload(owner,b){id(owner);id(b.colecao);const ext=String(b.nome||'').split('.').pop().toLowerCase();if(!tipos[ext]||b.tipo!==tipos[ext]||!Number.isSafeInteger(b.bytes)||b.bytes<1||b.bytes>MAX)throw fail('Use JPG, PNG, MP4 ou MOV de até 400 MB.');const bucket=await this.pronta(),path=owner+'/'+b.colecao+'/'+randomUUID()+'.'+ext;const r=await bucket.createSignedUploadUrl(path);if(r.error)throw fail(r.error.message,503);return {url:r.data.signedUrl,path};}
 // Limpa os metadados de uma mídia já enviada e devolve o novo tamanho (o importador usa esse valor).
 // Roda antes de a coleção ser salva; só aceita caminho da própria coleção do usuário.
 async limpar(owner,b={}){
  id(owner);id(b.colecao);
  const prefixo=owner+'/'+b.colecao+'/',caminho=String(b.path||'');
  if(!caminho.startsWith(prefixo)||!/^[a-f0-9-]{36}\.(jpg|jpeg|png|mp4|mov)$/.test(caminho.slice(prefixo.length)))throw fail('Mídia não pertence a esta coleção.');
  const tipo=tipoDaMidia(caminho);if(!tipo)throw fail('Só limpo JPG, PNG, MP4 e MOV.');
  const caminhoFfmpeg=await ffmpegDisponivel();if(!caminhoFfmpeg)return {ok:false,motivo:'sem-ffmpeg'};
  const bucket=await this.pronta(),pasta=prefixo.slice(0,-1),nome=caminho.slice(prefixo.length);
  const listagem=await bucket.list(pasta,{limit:1000,search:nome});if(listagem.error)throw fail('Não foi possível conferir a mídia para limpar.',503);
  const achado=(listagem.data||[]).find(x=>x.name===nome);if(!achado)throw fail('Mídia não encontrada para limpar.',404);
  const tamanho=Number(achado.metadata?.size)||0,limite=Number(process.env.ESTUDIO_LIMPAR_MAX_MB||250)*1024**2;
  if(tamanho>limite)return {ok:false,motivo:'grande',bytes:tamanho,limiteMb:Math.round(limite/1024**2)};
  const assinada=await bucket.createSignedUrl(caminho,120);if(assinada.error)throw fail('Não foi possível abrir a mídia para limpar.',503);
  const resposta=await fetch(assinada.data.signedUrl);if(!resposta.ok||!resposta.body)throw fail('Não foi possível baixar a mídia para limpar.',502);
  const temp=await mkdtemp(path.join(os.tmpdir(),'estudio-limpeza-'));
  const ext=extensaoDe(nome),entrada=path.join(temp,'entrada.'+ext),saida=path.join(temp,'saida.'+ext),aparelho=resolverPerfil(b.perfil);
  try{
   await pipeline(Readable.fromWeb(resposta.body),createWriteStream(entrada));
   await limparArquivo(entrada,saida,{tipo,perfil:aparelho});
   const bytes=await readFile(saida);
   const envio=await bucket.upload(caminho,bytes,{contentType:tipos[ext],upsert:true,cacheControl:'3600'});
   if(envio.error)throw fail('A mídia foi limpa, mas não foi possível guardar a versão nova. Importe de novo.',503);
   return {ok:true,bytes:bytes.length,perfil:normalizarPerfil(b.perfil),aparelho:tipo==='video'?aparelho:'foto',tipo};
  }finally{await rm(temp,{recursive:true,force:true}).catch(()=>{});}
 }
 async salvar(owner,b){return this.serial(owner,async()=>{
  id(b.id);if(!Array.isArray(b.posts)||b.posts.length>500)throw fail('Use até 500 publicações por coleção.');validarConteudo(b.posts);
  const paths=new Set(),ids=new Set();const posts=b.posts.map(p=>{id(p.id);if(ids.has(p.id))throw fail('Publicação repetida.');ids.add(p.id);return {id:p.id,tipo:p.tipo==='story'?'story':'post',formato:['auto','story','reel','post'].includes(p.formato)?p.formato:'auto',legenda:String(p.legenda||''),midias:p.midias.map(m=>{const prefix=owner+'/'+b.id+'/';if(typeof m.path!=='string'||!m.path.startsWith(prefix)||!/^[a-f0-9-]{36}\.(jpg|jpeg|png|mp4|mov)$/.test(m.path.slice(prefix.length)))throw fail('Mídia não pertence a esta coleção.');const ext=m.path.split('.').pop();if(m.tipo!==tipos[ext]||!Number.isSafeInteger(m.bytes)||m.bytes<1||m.bytes>MAX)throw fail('Mídia inválida.');paths.add(m.path);return {nome:String(m.nome||'').slice(0,240),path:m.path,tipo:m.tipo,bytes:m.bytes};})};});
  if(paths.size>1000)throw fail('Divida a coleção em até 1.000 mídias.');
  const bucket=await this.pronta();const r=await bucket.list(owner+'/'+b.id,{limit:1000});if(r.error)throw fail(r.error.message,503);const encontrados=new Map((r.data||[]).map(x=>[owner+'/'+b.id+'/'+x.name,x]));for(const p of posts)for(const m of p.midias){const x=encontrados.get(m.path);if(!x?.id||Number(x.metadata?.size)!==m.bytes)throw fail('O envio de '+m.nome+' não foi concluído.');}
  const all=await this.w.ler('biblioteca-colecoes',owner,[]);if(all.some(x=>x.id===b.id))throw fail('Esta coleção já foi importada.',409);if(all.length>=100)throw fail('Limite de 100 coleções atingido.');const c={id:b.id,nome:String(b.nome||'Nova coleção').trim().slice(0,100),criadoEm:new Date().toISOString(),posts};all.unshift(c);if(JSON.stringify(all).length>1500000)throw fail('Limite do acervo atingido.');await this.w.salvar('biblioteca-colecoes',owner,all);return {colecao:c};
 });}
 async excluir(owner,key){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-colecoes',owner,[]);if(!all.some(x=>x.id===key))throw fail('Coleção não encontrada.',404);
  const campanhas=await this.w.ler('biblioteca-campanhas',owner,[]);
  // um envio abandonado há mais de uma hora não prende a coleção
  if(campanhas.some(c=>c.colecao===key&&c.status==='agendando'&&Date.now()-Date.parse(c.atualizadoEm)<3600000))throw fail('Esta coleção está sendo agendada agora. Aguarde terminar para apagar.',409);
  const bucket=await this.pronta(),pasta=owner+'/'+key,r=await bucket.list(pasta,{limit:1000});if(r.error)throw fail('Não foi possível apagar as mídias agora.',503);
  const paths=(r.data||[]).map(x=>pasta+'/'+x.name);for(let i=0;i<paths.length;i+=100){const x=await bucket.remove(paths.slice(i,i+100));if(x.error)throw fail('Não foi possível apagar as mídias agora.',503);}
  await this.w.salvar('biblioteca-colecoes',owner,all.filter(x=>x.id!==key));
  await this.w.salvar('biblioteca-campanhas',owner,campanhas.filter(c=>c.colecao!==key||c.status!=='rascunho'));return {ok:true};});}
 // Guarda o que já foi agendado para a campanha poder continuar depois de uma pausa (aba fechada, computador desligado).
 async progresso(owner,key,b){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);
  const novos=(Array.isArray(b?.feitos)?b.feitos:[]).filter(x=>typeof x==='string'&&/^[-\w]+\/[-\w]+\|[-\w.]{1,200}$/.test(x));c.feitos=[...new Set([...(c.feitos||[]),...novos])].slice(0,20000);
  if(JSON.stringify(all).length>1500000)throw fail('Limite de campanhas atingido.');await this.w.salvar('biblioteca-campanhas',owner,all);return {feitos:c.feitos.length};});}
 async diario(owner,key,b,operar){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);
  if(!['agendada','parcial'].includes(c.status)){if(!b)return {contas:[]};throw fail('Esta campanha não está em andamento.',409);}
  const salvar=async()=>{if(JSON.stringify(all).length>2000000)throw fail('A campanha excedeu o armazenamento disponível.');await this.w.salvar('biblioteca-campanhas',owner,all);};
  if(!b){const contas=[];for(const destino of c.destinos||[]){try{contas.push({...await operar(c,destino,salvar),destino});}catch(x){contas.push({destino,erro:String(x.message||x).slice(0,300)});}}return {contas};}
  if(!c.destinos?.includes(b.destino))throw fail('Esta conta não faz parte da campanha.',404);
  if(!['agora','24h'].includes(b.modo)||!/^\d{4}-\d{2}-\d{2}$/.test(b.dia||'')||!Number.isSafeInteger(b.marco)||b.marco<1)throw fail('Decisão diária inválida.');
  const resultado=await operar(c,b.destino,salvar);return {...resultado,campanha:c};
 });}
 async renomearCampanha(owner,key,b){return this.serial(owner,async()=>{id(key);const nome=String(b?.nome||'').trim();if(!nome||nome.length>100)throw fail('Escreva um nome de até 100 caracteres.');const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);c.nome=nome;c.atualizadoEm=new Date().toISOString();await this.w.salvar('biblioteca-campanhas',owner,all);return {campanha:c};});}
 async iniciarReagendamento(owner,key,b){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);if(!['agendada','parcial'].includes(c.status))throw fail('Esta campanha não está em andamento.');const alvo=String(b?.alvo||'');if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(alvo)||!Number.isFinite(Date.parse(alvo+':00Z'))||new Date(alvo+':00Z').toISOString().slice(0,16)!==alvo)throw fail('Escolha uma data e hora válidas.');
  if(c.reagendamentoGeral?.estado==='ajustando'){
   const pendente=c.reagendamentoGeral;if(pendente.alvo===alvo)return {campanha:c,plano:pendente.plano};
   // Sem nenhuma conta iniciada nada foi movido: dá para trocar o horário sem risco. Com progresso, o ajuste em andamento precisa terminar antes.
   if((pendente.plano||[]).some(p=>c.reagendamentos?.[p.destino]))throw fail('Ajuste em andamento: parte dos posts já foi movida para '+String(pendente.alvo).replace('T',' às ')+'. Toque em Concluir ajuste para terminar; depois você pode escolher outro horário.');
   delete c.reagendamentoGeral;
  }
  const zona=c.rotina?.fuso||'America/Sao_Paulo',agora=new Intl.DateTimeFormat('sv-SE',{timeZone:zona,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()).replace(' ','T');
  const lista=Object.entries(c.agenda||{}).filter(([destino])=>c.destinos.includes(destino)).map(([destino,horas])=>({destino,de:[...horas].sort().find(t=>t>agora)})).filter(p=>p.de);const de=lista.map(p=>p.de).sort()[0];if(!de||de!==b?.de)throw fail('O próximo post mudou. Atualize o painel e escolha novamente.');
  const delta=Date.parse(alvo+':00Z')-Date.parse(de+':00Z');const plano=lista.map(p=>({...p,alvo:new Date(Date.parse(p.de+':00Z')+delta).toISOString().slice(0,16)}));for(const p of plano){const fuso=c.preferencias?.[p.destino]?.fuso||zona,minimo=new Intl.DateTimeFormat('sv-SE',{timeZone:fuso,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(Date.now()+6*60000)).replace(' ','T');if(p.alvo<=minimo)throw fail('Escolha um horário com mais de 6 minutos de antecedência para todas as contas.');}c.reagendamentos=Object.fromEntries(Object.entries(c.reagendamentos||{}).filter(([destino])=>!plano.some(p=>p.destino===destino)));c.reagendamentoGeral={id:randomUUID(),estado:'ajustando',alvo,de,plano};c.atualizadoEm=new Date().toISOString();await this.w.salvar('biblioteca-campanhas',owner,all);return {campanha:c,plano};
 });}
 async reagendar(owner,key,b,operar){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);if(!['agendada','parcial'].includes(c.status))throw fail('Esta campanha não está em andamento.');const op=c.reagendamentoGeral,plano=op?.plano?.find(x=>x.destino===b?.destino);if(op?.estado!=='ajustando'||!plano)throw fail('Inicie o ajuste pelo painel antes de reagendar.',409);const salvar=async()=>{if(JSON.stringify(all).length>2000000)throw fail('A campanha excedeu o armazenamento disponível.');await this.w.salvar('biblioteca-campanhas',owner,all);};const r=await operar(c,b.destino,{alvo:plano.alvo,de:plano.de},salvar);if(op.plano.every(x=>c.reagendamentos?.[x.destino]?.estado==='concluido')){op.estado='concluido';await salvar();}return {...r,campanha:c};});}
 async continuar(owner,key,b){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);
  if(!['agendando','parcial'].includes(c.status))throw fail('Esta campanha não precisa continuar.',409);
  c.status='agendando';c.atualizadoEm=new Date().toISOString();const agenda=agendaValida(b?.agenda,c.destinos);if(agenda)c.agenda=agenda;await this.w.salvar('biblioteca-campanhas',owner,all);return {campanha:c};});}
 // Contas novas entram numa campanha em andamento: as que já estão nela não mudam; as novas ganham a própria agenda
 // e a campanha volta para "agendando" até o painel terminar de agendar nelas (se parar no meio, "Continuar" retoma).
 async adicionarContas(owner,key,b={}){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);
  if(!['agendada','parcial'].includes(c.status))throw fail('Só dá para adicionar contas a uma campanha em andamento.',409);
  const novos=Array.isArray(b.destinos)?b.destinos:[];
  if(!novos.length||novos.length>50||new Set(novos).size!==novos.length||novos.some(x=>typeof x!=='string'||!/^[-a-zA-Z0-9_]+\/[-a-zA-Z0-9_]+$/.test(x)))throw fail('Escolha as contas novas.');
  if(novos.some(x=>(c.destinos||[]).includes(x)))throw fail('Uma das contas já faz parte desta campanha.',409);if((c.destinos||[]).length+novos.length>100)throw fail('Uma campanha aceita até 100 contas.');
  const agenda=agendaValida(b.agenda,novos);if(!agenda)throw fail('Não há publicações para agendar nessas contas.');
  const preferencias={...(c.preferencias||{})};for(const k of novos)if(b.preferencias?.[k])preferencias[k]=this.preferencia(b.preferencias[k]);
  const novas=Object.values(agenda).reduce((n,l)=>n+l.length,0),antes=c.total??c.posts.length*c.destinos.length;
  c.destinos=[...c.destinos,...novos];c.agenda={...(c.agenda||{}),...agenda};c.preferencias=preferencias;c.agendadosAntes=Math.min(Number(c.agendados)||0,antes);c.adicionando=novos;c.total=antes+novas;c.status='agendando';c.atualizadoEm=new Date().toISOString();
  c.adicoes=[...(c.adicoes||[]),{em:c.atualizadoEm,destinos:novos,publicacoes:novas}].slice(-20);
  if(JSON.stringify(all).length>1500000)throw fail('Limite de campanhas atingido.');
  await this.w.salvar('biblioteca-campanhas',owner,all);return {campanha:c};});}
 // Tirar uma conta da campanha: o painel já cancelou os agendamentos dela; aqui ela sai do relógio e da contagem.
 async removerConta(owner,key,b={}){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);
  const d=String(b.destino||'');if(['rascunho','agendando'].includes(c.status))throw fail('Espere a campanha terminar de agendar.',409);if(!c.destinos?.includes(d))throw fail('Essa conta não está na campanha.',404);if(c.destinos.length<2)throw fail('Esta é a última conta: use Parar campanha.',409);
  // O que a conta já postou continua contando em "Já postadas": guarda a agenda dela e a hora em que saiu.
  if(c.agenda?.[d]?.length){c.saidas={...(c.saidas||{}),[d]:{lista:c.agenda[d].slice(0,5000),em:new Date().toISOString()}};}
  const dela=c.agenda?.[d]?.length||0;c.destinos=c.destinos.filter(x=>x!==d);for(const m of [c.agenda,c.preferencias,c.inicios])if(m)delete m[d];
  if(Number.isFinite(c.total)){c.total=Math.max(0,c.total-dela);if(c.agendados>c.total)c.agendados=c.total;}
  c.removidas=[...(c.removidas||[]),{destino:d,em:new Date().toISOString()}].slice(-50);c.atualizadoEm=new Date().toISOString();await this.w.salvar('biblioteca-campanhas',owner,all);return {campanha:c};});}
 // Chave "Forçar postagem nos perfis que falharam": guardada na campanha (o painel já ligou em cada conta).
 async forcarFalhas(owner,key,b={}){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);
  if(typeof b.ligar!=='boolean'&&typeof b.compensar!=='boolean')throw fail('Informe se a chave fica ligada.');if(typeof b.ligar==='boolean')c.forcarFalhas=b.ligar;if(typeof b.compensar==='boolean')c.compensarPerdidos=b.compensar;c.atualizadoEm=new Date().toISOString();await this.w.salvar('biblioteca-campanhas',owner,all);return {campanha:c};});}
 // Parar: o painel já cancelou os posts futuros em cada conta; aqui a campanha sai do relógio (o que saiu fica no ar).
 async parar(owner,key,b={}){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);
  if(c.status==='rascunho')throw fail('Esta campanha ainda não foi enviada.',409);
  const n=x=>Number.isInteger(x)&&x>=0?x:0;c.status='parada';c.paradaEm=new Date().toISOString();c.cancelados=n(b.cancelados);c.publicadosAntes=n(b.publicados);c.agenda=undefined;c.atualizadoEm=c.paradaEm;
  await this.w.salvar('biblioteca-campanhas',owner,all);return {campanha:c};});}
 // Reabrir como rascunho para lançar de novo: "continuar" pula o que já saiu; "do início" começa uma rodada nova e publica tudo outra vez.
 async reabrir(owner,key,b={}){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);
  if(c.status!=='parada')throw fail('Pare a campanha antes de relançar.',409);
  if(b.doInicio===true){c.rodada=Math.max(1,Number(c.rodada)||1)+1;c.feitos=[];}
  // relançar: todas as contas no mesmo minuto (sem o atraso de 3 min por conta da versão antiga)
  if(c.plano)c.plano={...c.plano,deslocamento:0};
  c.status='rascunho';c.agendados=0;c.resultados=[];c.atualizadoEm=new Date().toISOString();await this.w.salvar('biblioteca-campanhas',owner,all);return {campanha:c};});}
  async excluirCampanha(owner,key){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);
    if(!['parada','rascunho'].includes(c.status))throw fail('Pare a campanha antes de excluí-la.',409);
    await this.w.salvar('biblioteca-campanhas',owner,all.filter(x=>x.id!==key));return {ok:true};});}
 async renomear(owner,key,b){return this.serial(owner,async()=>{id(key);const nome=String(b?.nome||'').trim().slice(0,100);if(!nome)throw fail('Escreva um nome para a coleção.');const all=await this.w.ler('biblioteca-colecoes',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Coleção não encontrada.',404);c.nome=nome;await this.w.salvar('biblioteca-colecoes',owner,all);return {nome};});}
 async detalhe(owner,key){id(owner);id(key);const all=await this.w.ler('biblioteca-colecoes',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Coleção não encontrada.',404);const bucket=await this.pronta(),paths=[...new Set(c.posts.flatMap(p=>p.midias.map(m=>m.path)))],urls=new Map();for(let i=0;i<paths.length;i+=100){const r=await bucket.createSignedUrls(paths.slice(i,i+100),3600);if(r.error||r.data?.some(x=>x.error))throw fail('Não foi possível abrir as mídias.',503);for(const x of r.data)urls.set(x.path,x.signedUrl);}return {colecao:{...c,posts:c.posts.map(p=>({...p,midias:p.midias.map(m=>({...m,url:urls.get(m.path)}))}))}};}
 async campanha(owner,b){return this.serial(owner,async()=>{id(b.id);const all=await this.w.ler('biblioteca-campanhas',owner,[]),old=all.find(x=>x.id===b.id);if(old&&['agendando','agendada','parcial'].includes(old.status))throw fail('Esta campanha já foi enviada. Consulte o resultado em Posts.',409);
  id(b.colecao);const collections=await this.w.ler('biblioteca-colecoes',owner,[]),c=collections.find(x=>x.id===b.colecao);if(!c)throw fail('Coleção não encontrada.',404);if(!Array.isArray(b.posts)||b.posts.length>500||new Set(b.posts.map(p=>p.id)).size!==b.posts.length)throw fail('Seleção de posts inválida.');validarConteudo(b.posts.map(p=>({...p,midias:c.posts.find(x=>x.id===p.id)?.midias})));horariosRotina(b.posts.length,b.rotina);if(!Array.isArray(b.destinos)||(b.status==='agendando'&&!b.destinos.length)||b.destinos.some(x=>!/^[-a-zA-Z0-9_]+\/[-a-zA-Z0-9_]+$/.test(x)))throw fail('Selecione as contas de destino.');
  const plano=normalizarPlano(b.plano),preferencias={};for(const k of b.destinos)if(b.preferencias?.[k])preferencias[k]=this.preferencia(b.preferencias[k]);const inicios={};for(const k of b.destinos){if(b.inicios?.[k]){horariosRotina(1,{...b.rotina,data:b.inicios[k]});inicios[k]=b.inicios[k];}}
  const versoes=p=>(Array.isArray(p.variacoes)?p.variacoes:[]).filter(v=>typeof v==='string'&&v.trim()&&v.length<=2200).slice(0,4);const posts=b.posts.map(p=>({...c.posts.find(x=>x.id===p.id),legenda:p.legenda||'',variacoes:versoes(p),formato:['auto','reel','post','story'].includes(p.formato)?p.formato:'auto',grupo:String(p.grupo||'').slice(0,80)}));const agendaRecebida=b.status==='agendando'?agendaValida(b.agenda,b.destinos):undefined;const previsao=prepararPlanoEspalhado(posts,b.rotina,plano,b.destinos,preferencias,inicios,new Date(),agendaRecebida),total=[...previsao.values()].reduce((n,p)=>n+p.length,0);
  const agenda=b.status==='agendando'?agendaRecebida||Object.fromEntries([...previsao].map(([k,l])=>[k,l.map(p=>p.quando)])):undefined;const item={...(agenda?{agenda}:{}),plano,preferencias,total,id:b.id,nome:String(b.nome||c.nome).slice(0,100),colecao:b.colecao,posts:b.posts.map(p=>({id:p.id,legenda:p.legenda||'',formato:p.formato||'auto',grupo:p.grupo||'',...(versoes(p).length?{variacoes:versoes(p)}:{})})),rotina:b.rotina,destinos:[...new Set(b.destinos)],inicios,variacao:['leve','media','forte'].includes(b.variacao)?b.variacao:'nenhuma',teste:['normal','teste','alternar'].includes(b.teste)?b.teste:'normal',graduacao:b.graduacao==='SS_PERFORMANCE'?'SS_PERFORMANCE':'MANUAL',status:b.status==='agendando'?'agendando':'rascunho',rodada:Math.max(1,Number(old?.rodada)||1),...(old?.paradaEm?{historico:[...(old.historico||[]),{paradaEm:old.paradaEm,rodada:Math.max(1,Number(old?.rodada)||1),feitos:old.feitos?.length||0}].slice(-20)}:{}),criadoEm:old?.criadoEm||new Date().toISOString(),atualizadoEm:new Date().toISOString()};const next=[item,...all.filter(x=>x.id!==item.id)];if(next.length>100||JSON.stringify(next).length>1500000)throw fail('Limite de campanhas atingido.');await this.w.salvar('biblioteca-campanhas',owner,next);return {campanha:item};});}
 preferencia(b={}){const formatos=(b.formatos||['post','reel','story']);if(!Array.isArray(formatos)||formatos.some(f=>!['post','reel','story'].includes(f)))throw fail('Formatos inválidos.');const rotina=b.rotina||{};return {usarModelo:b.usarModelo===true,plano:b.plano?normalizarPlano(b.plano):null,pasta:String(b.pasta||'').slice(0,80),modelo:String(b.modelo||'').slice(0,80),personalizar:b.personalizar===true,fuso:typeof b.fuso==='string'&&b.fuso.length<100?b.fuso:undefined,formatos:[...new Set(formatos)],rotina:{data:String(rotina.data||''),hora:String(rotina.hora||'08:00'),fim:String(rotina.fim||'20:00'),quantidade:Number(rotina.quantidade||12),intervalo:Number(rotina.intervalo||60),dias:Array.isArray(rotina.dias)?rotina.dias:[0,1,2,3,4,5,6]}};}
 async salvarPreferencia(owner,b){return this.serial(owner,async()=>{if(!/^[-a-zA-Z0-9_]+\/[-a-zA-Z0-9_]+$/.test(b.destino||''))throw fail('Conta inválida.');const all=await this.w.ler('biblioteca-padroes-conta',owner,{});all[b.destino]=this.preferencia(b.config);if(JSON.stringify(all).length>1500000)throw fail('As configurações excederam o armazenamento disponível.');await this.w.salvar('biblioteca-padroes-conta',owner,all);return {padrao:all[b.destino]};});}
 async resultado(owner,key,b){return this.serial(owner,async()=>{id(key);const all=await this.w.ler('biblioteca-campanhas',owner,[]),c=all.find(x=>x.id===key);if(!c)throw fail('Campanha não encontrada.',404);if(!['agendando','parcial','agendada'].includes(c.status))throw fail('Campanha ainda não foi enviada.');const total=c.total??c.posts.length*c.destinos.length,ok=Number(b.agendados);if(!Number.isInteger(ok)||ok<0||ok>total)throw fail('Resultado inválido.');c.agendados=ok;c.total=total;c.status=ok===total?'agendada':'parcial';delete c.adicionando;delete c.agendadosAntes;c.resultados=(Array.isArray(b.resultados)?b.resultados:[]).slice(0,total).map(s=>String(s).slice(0,500));c.atualizadoEm=new Date().toISOString();await this.w.salvar('biblioteca-campanhas',owner,all);return {campanha:c};});}
}

import {randomUUID} from 'node:crypto';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {validarModelo,montarSlots,modeloMaturador,modeloRaposa} from '../public/js/maturador-model.mjs';
import {KIT_ARQUIVOS} from './maturador-kit-assets.mjs';
import {conteudoKit,modeloKit,KIT_ID} from '../public/js/maturador-kit.mjs';
import {agoraNoFuso,somaMinutos,somaDias} from '../public/js/agenda.mjs';
import {conferir,temErro} from '../public/js/conferencia.mjs';

const fail=(m,status=400)=>Object.assign(Error(m),{status});
const idValido=id=>typeof id==='string'&&/^[0-9a-f-]{36}$/i.test(id);
export class Maturador {
  constructor(estudio,{checkpoint=async()=>{},cloud=process.env.VERCEL==='1'}={}){this.e=estudio;this.checkpoint=checkpoint;this.cloud=cloud;}
  async dados(){return (await this.e.config()).maturador||{fluxos:[]};}
  async gravar(d){const cfg=await this.e.config();await this.e.gravarConfig({...cfg,maturador:d});}
  async encontrar(id){const d=await this.dados(),f=d.fluxos.find(f=>f.id===id);if(!idValido(id)||!f)throw fail('Fluxo não encontrado nesta conta.',404);return{d,f};}
  async painel(){const cfg=await this.e.config(),d=await this.dados(),itens=await this.e.itens.listar(),porId=new Map(itens.map(i=>[i.id,i]));for(const f of d.fluxos)for(const s of f.slots){const it=porId.get(s.itemId);s.execucao=it?.status==='publicado'?'publicado':it?.status==='publicando'?'publicando':it?.status==='erro'||it?.status==='parcial'?'erro':s.estado==='revisar'||s.estado==='enviando'?'revisar':it?.status==='agendado'?'agendado':s.itemId?'pronto':'pendente';s.detalheErro=it?.erro||s.erro||null;}
    return {...d,modelo:modeloKit(),capacidades:{publicarStory:true,excluirStory:false,interagir:false},fuso:cfg.fuso,iaDisponivel:!!process.env.OPENAI_API_KEY,conta:cfg.contas.find(c=>c.platform==='instagram'&&c.isActive!==false)?.username||null,itens:itens.filter(i=>i.origem!=='exemplo').map(i=>({id:i.id,titulo:i.titulo,tipo:i.tipo,status:i.status,midias:i.midias.length,arquivos:i.midias.map(m=>({arquivo:m.arquivo,tipo:m.tipo})),arquivo:i.midias[0]?.arquivo,tipoMidia:i.midias[0]?.tipo,quando:i.quando,legenda:i.legenda.instagram,conferencia:conferir(i,{recursos:this.e.recursos(cfg)})}))};}
  async criarPacote(b,origin){
    const modelo=modeloKit(b.modelo),cfg=validarModelo({...modelo,...b,nome:b.nome||modelo.nome,modelo:modelo.modelo,nicho:'Rotina e inspiração',dias:modelo.modelo==='raposa'?modeloRaposa():modeloMaturador(),duracao:modelo.duracao}),slots=montarSlots(cfg),pasta=path.join(this.e.p.publico,'maturador','kit');
    const remoto=origin.startsWith('https://'),tamanhos=new Map();
    for(const s of slots){const r=conteudoKit(s);for(const nome of [...r.arquivos,r.capa]){const bytes=this.cloud&&remoto?KIT_ARQUIVOS[nome]:(await fs.stat(path.join(pasta,nome)).catch(()=>null))?.size;if(!Number.isSafeInteger(bytes)||bytes<1)throw fail('O pacote de mídias ainda não foi preparado no servidor.',503);tamanhos.set(nome,bytes);}}
    const {fluxo}=await this.criar(cfg);
    return this.e.emFila(async()=>{const {d,f}=await this.encontrar(fluxo.id);f.pacote=modelo.id;
      for(const s of f.slots){const r=conteudoKit(s),id=`mat-${f.id}-${s.id}`,midias=[];await fs.mkdir(this.e.itens.dir(id),{recursive:true});
        for(const nome of r.arquivos){const file=path.join(pasta,nome),video=s.tipo==='reels',meta={arquivo:nome,tipo:video?'video':'image',bytes:tamanhos.get(nome),w:1080,h:['carrossel','foto'].includes(s.tipo)?1350:1920,...(video?{dur:12}:{})};
          if(origin.startsWith('https://'))Object.assign(meta,{remota:true,url:new URL('/maturador/kit/'+nome,origin).href,urlDe:'zernio',urlEm:new Date().toISOString()});else await fs.copyFile(file,path.join(this.e.itens.dir(id),nome));midias.push(meta);
        }
        await this.e.itens.salvar({id,titulo:r.titulo,story:s.tipo==='story',midias,legenda:{instagram:r.legenda},redes:{instagram:true,tiktok:false},origem:'maturador',quando:s.quando});s.itemId=id;s.estado='pronto';s.previa='/maturador/kit/'+r.capa;s.historico=[{em:new Date().toISOString(),estado:'pronto',mensagem:'Conteúdo original do pacote preparado.'}];
      }await this.gravar(d);return{fluxo:f};});
  }
  async criar(b){return this.e.emFila(async()=>{const config=validarModelo(b),d=await this.dados();if(d.fluxos.length>=20)throw fail('O limite é de 20 fluxos por conta.');const f={id:randomUUID(),...config,status:'rascunho',criadoEm:new Date().toISOString(),slots:montarSlots(config),concluidas:[]};d.fluxos.push(f);await this.gravar(d);return{fluxo:f};});}
  async editar(id,b){return this.e.emFila(async()=>{const {d,f}=await this.encontrar(id);if(f.status!=='rascunho'||f.slots.some(s=>s.itemId))throw fail('Edite o roteiro antes de preparar as mídias. Crie outro fluxo para alterar a estrutura.',409);Object.assign(f,validarModelo(b));f.slots=montarSlots(f);await this.gravar(d);return{fluxo:f};});}
  async vincular(id,slotId,b){return this.e.emFila(async()=>{const {d,f}=await this.encontrar(id),s=f.slots.find(s=>s.id===slotId);if(!s)throw fail('Etapa não encontrada.',404);if(!['rascunho','pausado'].includes(f.status)||['enviando','revisar'].includes(s.estado))throw fail('Pause o fluxo antes de preparar as mídias.',409);
    const it=await this.e.itens.ler(String(b.itemId||''));if(!it)throw fail('Escolha um post desta conta.',404);
    if(it.zernio?.postId||it.tipo!==s.tipo)throw fail(`Escolha um ${s.tipo} ainda não agendado.`,409);
    if(d.fluxos.some(x=>x.slots.some(y=>y.itemId===it.id&&(x.id!==id||y.id!==slotId))))throw fail('Essa mídia já ocupa outra etapa do fluxo.',409);
    if(s.itemId){const anterior=await this.e.itens.ler(s.itemId);if(anterior?.zernio?.postId)throw fail('O post anterior ainda está no agendador. Cancele-o antes de substituir.',409);}
    const updated={...it,legenda:{...it.legenda,instagram:String(b.legenda??it.legenda.instagram).slice(0,2200)},redes:{instagram:true,tiktok:false},quando:s.quando};await this.e.itens.salvar(updated);s.itemId=it.id;s.estado='pronto';delete s.previa;delete s.erro;s.historico=[...(s.historico||[]),{em:new Date().toISOString(),estado:'pronto',mensagem:'Mídia vinculada à etapa.'}].slice(-20);await this.gravar(d);return{ok:true};});}
  async tarefa(id,b){return this.e.emFila(async()=>{const {d,f}=await this.encontrar(id);if(typeof b.chave!=='string'||!/^\d{1,2}-\d{1,2}$/.test(b.chave)||Number(b.chave.split('-')[0])>=f.duracao)throw fail('Tarefa inválida.');f.concluidas=f.concluidas.filter(k=>k!==b.chave);if(b.feita===true)f.concluidas.push(b.chave);await this.gravar(d);return{ok:true};});}
  async revisar(id,slotId,b){return this.e.emFila(async()=>{const {d,f}=await this.encontrar(id),s=f.slots.find(s=>s.id===slotId);if(f.status!=='pausado'||!s||!['enviando','revisar'].includes(s.estado)||b.semPendencia!==true)throw fail('Pause e confira no provedor se não há uma publicação pendente antes de liberar esta etapa.',409);const it=await this.e.itens.ler(s.itemId);if(it?.zernio?.postId)throw fail('Cancele ou confira o post em Posts antes de liberar outra tentativa.',409);s.estado='pronto';s.revisadoEm=new Date().toISOString();delete s.erro;await this.gravar(d);return{ok:true};});}
  async validarSlots(f,{ignorarHorario=false}={}){const cfg=await this.e.config(),limite=somaMinutos(agoraNoFuso(cfg.fuso),5),erros=[];
    for(const s of f.slots){const it=s.itemId?await this.e.itens.ler(s.itemId):null;if(it&&['publicado','publicando','agendado'].includes(it.status)&&it.zernio?.postId){if(it.quando!==s.quando||!it.redes.instagram||it.redes.tiktok||it.redes.youtube)erros.push(`Dia ${s.dia}: o agendamento foi alterado em Posts. Confira o horário e a rede.`);continue;}
      if(s.estado==='revisar'||s.estado==='enviando'){erros.push(`Dia ${s.dia}: confira a tentativa anterior no agendador.`);continue;}
      if(!ignorarHorario&&s.quando<=limite){erros.push(`Dia ${s.dia}: o horário ${s.quando} já passou ou está muito próximo.`);continue;}
      if(!it||it.tipo!==s.tipo){erros.push(`Dia ${s.dia}: falta ${s.tipo}.`);continue;}
      if(s.tipo!=='story'&&(!it.legenda.instagram.trim()||!/(^|\s)#[\p{L}\p{N}_]+/u.test(it.legenda.instagram)))erros.push(`Dia ${s.dia}: inclua legenda e pelo menos uma hashtag no ${s.tipo}.`);
      const checks=conferir({...it,redes:{instagram:true,tiktok:false}},{recursos:this.e.recursos(cfg)});if(temErro(checks))erros.push(`Dia ${s.dia}: ${checks.filter(c=>c.nivel==='erro').map(c=>c.texto).join(' ')}`);
    }return erros;
  }
  async iniciar(id){return this.e.emFila(async()=>{const {d,f}=await this.encontrar(id),cfg=await this.e.config();if(!cfg.chave||!['zernio','instagram'].includes(cfg.linha)||!cfg.contas.some(c=>c.platform==='instagram'&&c.isActive!==false))throw fail('Conecte uma conta Instagram para iniciar.',409);if(!['rascunho','pausado','preparando'].includes(f.status))throw fail('Este fluxo já está ativo.',409);const erros=await this.validarSlots(f);if(erros.length)throw fail(erros.slice(0,8).join('\n'),422);for(const s of f.slots){const it=await this.e.itens.ler(s.itemId);s.estado=it?.zernio?.postId&&['agendado','publicando','publicado'].includes(it.status)?'agendado':'pronto';}f.status='preparando';await this.gravar(d);return{pendentes:f.slots.filter(s=>s.estado!=='agendado').map(s=>s.id)};});}
  async agendar(id,slotId){return this.e.emFila(async()=>{const {d,f}=await this.encontrar(id),s=f.slots.find(s=>s.id===slotId);if(f.status!=='preparando'||!s?.itemId)throw fail('Inicie a preparação deste fluxo.',409);let it=await this.e.itens.ler(s.itemId);
    if(!it||it.tipo!==s.tipo)throw fail('O formato da mídia desta etapa foi alterado. Confira antes de continuar.',409);
    if(it?.zernio?.postId&&['agendado','publicando','publicado'].includes(it.status)){s.estado='agendado';await this.gravar(d);return{ok:true};}
    if(['enviando','revisar'].includes(s.estado))throw fail('Confira esta tentativa no agendador antes de repetir.',409);
    s.estado='enviando';s.historico=[...(s.historico||[]),{em:new Date().toISOString(),estado:'enviando',mensagem:'Enviando ao agendador da conta.'}].slice(-20);await this.gravar(d);await this.checkpoint();
    try{await this.e._agendar(s.itemId,{quando:s.quando,agora:false});s.estado='agendado';delete s.erro;}
    catch(e){s.estado='revisar';s.erro='Envio não confirmado. Confira em Posts e no provedor antes de tentar novamente.';s.historico.push({em:new Date().toISOString(),estado:'erro',mensagem:s.erro});f.status='pausado';await this.gravar(d);await this.checkpoint();throw e;}
    s.historico.push({em:new Date().toISOString(),estado:'agendado',mensagem:'Agendamento confirmado. Aguardando publicação.'});
    await this.gravar(d);await this.checkpoint();return{ok:true};});}
  async finalizar(id){return this.e.emFila(async()=>{const {d,f}=await this.encontrar(id);if(f.status!=='preparando'||f.slots.some(s=>s.estado!=='agendado'))throw fail('Ainda há publicações para enviar ao agendador.',409);f.status='ativo';f.iniciadoEm=new Date().toISOString();await this.gravar(d);return{ok:true};});}
  async pausar(id){return this.e.emFila(async()=>{const {d,f}=await this.encontrar(id);f.status='pausando';await this.gravar(d);await this.checkpoint();const erros=[];
    for(const s of f.slots){if(!s.itemId)continue;try{const it=await this.e.itens.ler(s.itemId);if(it?.zernio?.postId&&['agendado','erro','parcial'].includes(it.status)){await this.e._cancelar(s.itemId);s.estado='pronto';if(f.execucao)f.execucao.cursor=Math.min(f.execucao.cursor,s.dia);s.historico=[...(s.historico||[]),{em:new Date().toISOString(),estado:'pausado',mensagem:'Agendamento cancelado para pausar o fluxo.'}].slice(-20);}else if(['enviando','revisar'].includes(s.estado)&&!it?.zernio?.postId){erros.push('Há uma tentativa sem confirmação. Confira no provedor.');}}catch(e){erros.push(e.message);}await this.gravar(d);await this.checkpoint();}
    f.status=erros.length?'pausa-parcial':'pausado';await this.gravar(d);return{ok:!erros.length,avisos:erros};});}
  async ativarPorDia(id,b={}){return this.e.emFila(async()=>{const {d,f}=await this.encontrar(id),cfg=await this.e.config();if(!cfg.chave||!['zernio','instagram'].includes(cfg.linha)||!cfg.contas.some(c=>c.platform==='instagram'&&c.isActive!==false))throw fail('Conecte uma conta Instagram para iniciar.',409);if(!['rascunho','pausado'].includes(f.status))throw fail('Confira as pendências deste fluxo antes de continuar.',409);const hoje=agoraNoFuso(cfg.fuso).slice(0,10),retomando=!!f.execucao;if(!retomando){const erros=await this.validarSlots(f,{ignorarHorario:true});if(erros.length)throw fail(erros.slice(0,8).join('\n'),422);}f.execucao={cursor:f.execucao?.cursor||0,modo:b.modo==='manual'?'manual':'automatico',continuo:b.continuo!==false,proximoDiaEm:retomando?hoje:(f.inicio>hoje?f.inicio:hoje)};f.status='ativo';delete f.erroExecucao;await this.gravar(d);return{ok:true};});}
  async clonarUltimoDia(f,dia){const origem=f.slots.filter(s=>s.dia===Math.min(8,f.duracao-1));for(const s of origem){const antigo=await this.e.itens.ler(s.itemId);if(!antigo)throw fail('A mídia do último dia não está disponível para a repetição.',409);const slotId=s.id.replace(/^d\d+-/,'d'+dia+'-'),id=`mat-${f.id}-${slotId}`;await fs.mkdir(this.e.itens.dir(id),{recursive:true});for(const m of antigo.midias)if(!m.remota)await fs.copyFile(path.join(this.e.itens.dir(antigo.id),m.arquivo),path.join(this.e.itens.dir(id),m.arquivo));await this.e.itens.salvar({...antigo,id,status:'rascunho',zernio:null,erro:null,quando:null,criadoEm:new Date().toISOString()});f.slots.push({id:slotId,dia,tipo:s.tipo,quando:s.quando,itemId:id,estado:'pronto',...(s.previa?{previa:s.previa}:{}),historico:[{em:new Date().toISOString(),estado:'pronto',mensagem:'Conteúdo do último dia reutilizado conforme o modo contínuo.'}]});}f.duracao=dia+1;}
  async processarDia(id,{forcar=false}={}){return this.e.emFila(async()=>{
    const {d,f}=await this.encontrar(id);if(!f.execucao||!['ativo','preparando-dia'].includes(f.status))return{ignorado:true};const cfg=await this.e.config(),agora=agoraNoFuso(cfg.fuso),hoje=agora.slice(0,10),ex=f.execucao;if(!forcar&&(ex.modo==='manual'||ex.proximoDiaEm>hoje))return{aguardando:true};
    const dia=ex.cursor;if(dia>=f.duracao){if(!ex.continuo){f.status='concluido';await this.gravar(d);return{concluido:true};}await this.clonarUltimoDia(f,dia);}
    const slots=f.slots.filter(s=>s.dia===dia),base=forcar||ex.proximoDiaEm<hoje?hoje:ex.proximoDiaEm;
    for(const [i,s]of slots.entries()){const it=await this.e.itens.ler(s.itemId);if(it?.zernio?.postId&&['agendado','publicando','publicado'].includes(it.status))continue;let quando=base+'T'+s.quando.slice(11);if(quando<=somaMinutos(agora,5))quando=somaMinutos(agora,10+i*3);s.quando=quando;}
    const erros=await this.validarSlots({...f,slots});if(erros.length){f.status='pausado';f.erroExecucao=erros.join('\n');await this.gravar(d);await this.checkpoint();throw fail(f.erroExecucao,422);}
    f.status='preparando-dia';await this.gravar(d);await this.checkpoint();
    for(const s of slots){const it=await this.e.itens.ler(s.itemId);if(it?.zernio?.postId&&['agendado','publicando','publicado'].includes(it.status)){s.estado='agendado';continue;}
      if(['enviando','revisar'].includes(s.estado))throw fail('Confira a tentativa anterior antes de retomar.',409);
      s.estado='enviando';s.historico=[...(s.historico||[]),{em:new Date().toISOString(),estado:'enviando',mensagem:'Preparando a publicação deste dia.'}].slice(-20);await this.gravar(d);await this.checkpoint();
      try{await this.e._agendar(s.itemId,{quando:s.quando,agora:false});s.estado='agendado';delete s.erro;s.historico.push({em:new Date().toISOString(),estado:'agendado',mensagem:'Agendamento confirmado pelo provedor.'});}
      catch(e){s.estado='revisar';s.erro='Envio não confirmado. Confira no provedor antes de repetir.';s.historico.push({em:new Date().toISOString(),estado:'erro',mensagem:s.erro});f.status='pausado';await this.gravar(d);await this.checkpoint();throw e;}
      await this.gravar(d);await this.checkpoint();
    }
    ex.cursor=dia+1;ex.proximoDiaEm=somaDias(base,1);ex.ultimoDiaPreparado=dia;ex.ultimaExecucaoEm=new Date().toISOString();f.status=!ex.continuo&&ex.cursor>=f.duracao?'concluido':'ativo';delete f.erroExecucao;await this.gravar(d);await this.checkpoint();return{ok:true,dia,publicacoes:slots.length,proximoDia:ex.cursor};
  });}
  async cancelarFluxo(id){const r=await this.pausar(id);return this.e.emFila(async()=>{const {d,f}=await this.encontrar(id);f.status=r.ok?'cancelado':'cancelamento-parcial';await this.gravar(d);return r;});}
}

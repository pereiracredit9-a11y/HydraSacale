import * as ritmo from "../public/js/ritmo.mjs";
import {descompassoAudio,normalizarFila,filaPadrao,ordenarArquivos,copiasDaFila,LIMITE_FILA} from "../public/js/fila-plano.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFile,mkdtemp,rm} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {planoPublicacao,intervaloMinutos,resolverAgendamento,vResumoAgenda} from "../public/js/publication-schedule.mjs";
import {legendaPublicacao} from "../public/js/publication-options.mjs";
import {somaDias,diaDaSemana,quandoLegivel} from "../public/js/agenda.mjs";
import {Estudio} from "../lib/estudio.mjs";
import {pastas} from "../lib/util.mjs";
const np=()=>({modo:"agendar",fuso:"America/Sao_Paulo",comecarEm:"2028-01-01T23:30",espacamento:{valor:1,unidade:"horas"},redes:{instagram:true},itens:[0,1,2].map(i=>({nome:`video-${i}.mp4`,tipoMidia:"video",arquivo:{arrayBuffer:async()=>new ArrayBuffer(5)}}))});

test("1 hora produz 60 minutos exatos, atravessa a meia-noite e preserva slots em novas tentativas",()=>{
  const n=np(),p=planoPublicacao(n);assert.equal(p.passo,60);assert.deepEqual(p.horarios.map(h=>h.quando),["2028-01-01T23:30","2028-01-02T00:30","2028-01-02T01:30"]);
  n.itens[0].enviado=true;assert.deepEqual(planoPublicacao(n).horarios.map(h=>h.quando),["2028-01-02T00:30","2028-01-02T01:30"]);
  assert.equal(intervaloMinutos({valor:1,unidade:"minutos"}),1);assert.equal(intervaloMinutos({valor:2,unidade:"horas"}),120);
});
test("intervalo inválido não vira silenciosamente um minuto ou uma publicação imediata",()=>{
  for(const e of [{valor:"",unidade:"horas"},{valor:0,unidade:"horas"},{valor:.1,unidade:"horas"},{valor:1,unidade:"segundos"},{valor:1},{valor:Infinity,unidade:"minutos"}])assert.throws(()=>intervaloMinutos(e));
  assert.throws(()=>planoPublicacao({...np(),comecarEm:"2028-02-31T10:00"}));
});
test("servidor rejeita compressão de uma hora para um minuto, fuso alterado e modo ambíguo",()=>{
  const p=planoPublicacao(np()),b={agora:false,quandoLocal:p.horarios[1].quando,agendamento:{inicio:p.inicio,intervalo:p.intervalo,indice:1,fuso:p.fuso}};
  assert.deepEqual(resolverAgendamento(b,p.fuso,new Date("2027-01-01T00:00:00Z")),{agora:false,quando:"2028-01-02T00:30"});
  assert.throws(()=>resolverAgendamento({...b,quandoLocal:"2028-01-01T23:31"},p.fuso),/intervalo confirmado/);
  assert.throws(()=>resolverAgendamento({...b,agora:true},p.fuso),/imediata/);
  assert.throws(()=>resolverAgendamento({...b,agora:"false"},p.fuso),/explícito/);
  assert.throws(()=>resolverAgendamento(b,"Europe/Lisbon"),/plano de agendamento/);
  assert.throws(()=>resolverAgendamento({...b,quandoLocal:"2020-01-01T10:00",agendamento:null},p.fuso),/não será publicado agora/);
});
test("UTC legado é convertido uma vez; relógio do navegador não muda horários locais da conta",()=>{
  assert.deepEqual(resolverAgendamento({agora:false,quando:"2028-01-02T02:30:00.000Z"},"America/Sao_Paulo"),{agora:false,quando:"2028-01-01T23:30"});
  assert.throws(()=>resolverAgendamento({agora:false,quando:"2028-01-02T02:30"},"America/Sao_Paulo"));
  const html=vResumoAgenda(np(),String);assert.match(html,/1 hora \(60 min\)/);assert.match(html,/23:30/);assert.match(html,/00:30/);assert.match(html,/America\/Sao_Paulo/);
});
async function controlador(direto){
  const chamadas=[],context=vm.createContext({...ritmo,instalarPostarTodoDia(){},instalarRedirecionador(){return {garantir(){},sair(){}};},vRedirecionador(){return "";},document:{querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>null,addEventListener(){}},window:{addEventListener(){}},localStorage:{getItem:()=>null},location:{hash:""},ResizeObserver:class{observe(){}},setTimeout(){},setInterval(){},requestAnimationFrame:f=>f(),instalarSincronizacaoFotos(){},instalarBibliotecaConteudo(){},instalarImportadorPerfil(){},vMachine(){return "";},instalarMachine(){},carregarMachine(){},instalarEditorBio(){},instalarPainelPagamentos(){},instalarEditorStory(){},instalarLixeiraToque(){},planoPublicacao,vResumoAgenda,resolverAgendamento,descompassoAudio,normalizarFila,filaPadrao,ordenarArquivos,copiasDaFila,LIMITE_FILA,lerFilaDoDom:()=>false,legendaPublicacao,quandoLegivel,somaDias,diaDaSemana,errosPlataformas:()=>[],uploadDireto:async()=>({url:"https://example.com/video.mp4",tipo:"video"}),tipoArquivo:()=>"video/mp4",fixture:np(),fixtureDireto:direto,chamadas});
  context.instalarMaturador=()=>{};
  const source=(await readFile(new URL("../public/js/app.mjs",import.meta.url),"utf8")).replace(/^import .*;\r?\n/gm,"").replace(/\biniciar\(\);\s*$/,"");vm.runInContext(source,context);
  vm.runInContext(`render=()=>{};lerNpCampos=()=>{};aviso=()=>{};carregarFeedPublicado=()=>{};S.novaPub=fixture;S.estado={uploadDireto:fixtureDireto,contas:[{rede:'instagram',ativa:true}]};api=async(p,o)=>{chamadas.push({p,...o});return{id:'item-'+chamadas.length}};`,context);
  return{context,chamadas};
}
for(const direto of [true,false])test(`controlador real preserva 1 hora no caminho ${direto?"remoto":"arquivo"} e exige revisão`,async()=>{
  const c=await controlador(direto);await vm.runInContext("publicarEmMassa()",c.context);assert.equal(c.chamadas.length,0);
  await vm.runInContext("publicarEmMassa(true)",c.context);
  const posts=c.chamadas.filter(x=>x.p.startsWith("novo-post"));assert.equal(posts.length,3);
  assert.deepEqual(posts.map(p=>direto?p.corpo.quandoLocal:p.cabecalhos["x-np-quando-local"]),["2028-01-01T23:30","2028-01-02T00:30","2028-01-02T01:30"]);
  for(const p of posts){if(direto){assert.equal(p.corpo.agora,false);assert.equal(p.corpo.agendamento.intervalo.unidade,"horas");}else assert.equal(p.cabecalhos["x-np-agora"],"0");}
});
test("motor Zernio recebe scheduledFor a cada hora, sem publishNow",async t=>{
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-schedule-"));t.after(()=>rm(raiz,{recursive:true,force:true}));
  const e=new Estudio(pastas(raiz)),cfg=await e.config();await e.gravarConfig({...cfg,chave:"sk_fixture_nao_real_123456789",fuso:"America/Sao_Paulo",contas:[{_id:"ig-fixture",platform:"instagram",isActive:true}]});
  const enviados=[];e.cliente=()=>({criarPost:async b=>{enviados.push(b);return{post:{_id:"post-"+enviados.length,status:"scheduled",platforms:[{platform:"instagram",status:"scheduled"}]}};}});
  for(const h of planoPublicacao(np()).horarios){const base={titulo:"Video de teste",redes:{instagram:true},legenda:{instagram:"Legenda"},midias:[{arquivo:"video.mp4",tipo:"video",bytes:1000,w:1080,h:1920,dur:30,url:"https://example.com/video.mp4",remota:true}]};const it=await e.itens.criar(base);await e.itens.salvar({...it,...base});await e.agendar(it.id,{quando:h.quando,agora:false});}
  assert.deepEqual(enviados.map(b=>b.scheduledFor),["2028-01-01T23:30:00","2028-01-02T00:30:00","2028-01-02T01:30:00"]);assert.ok(enviados.every(b=>!("publishNow" in b)&&b.timezone==="America/Sao_Paulo"));
  await assert.rejects(e.agendar("qualquer",{agora:"false"}),/explícito/);
});
test("API valida o intervalo antes de criar posts e mantém três horários separados por uma hora",async t=>{
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-schedule-http-"));process.env.ESTUDIO_PASTA=raiz;process.env.ESTUDIO_SEM_SUPABASE="1";
  const {iniciar,estudio}=await import("../server.mjs");const {srv,porta}=await iniciar(0),recebidos=[];
  estudio.agendar=async(id,opcoes)=>{recebidos.push({id,...opcoes});};
  t.after(async()=>{srv.closeAllConnections();await new Promise(r=>srv.close(r));await rm(raiz,{recursive:true,force:true});delete process.env.ESTUDIO_PASTA;delete process.env.ESTUDIO_SEM_SUPABASE;});
  const p=planoPublicacao(np());
  const enviar=b=>fetch(`http://127.0.0.1:${porta}/api/novo-post-remoto`,{method:"POST",headers:{"x-estudio":"1","Content-Type":"application/json"},body:JSON.stringify({nome:"video.mp4",legenda:"Legenda",redes:{instagram:true},midia:{url:"https://example.com/video.mp4",tipo:"video",w:1080,h:1920,dur:30,bytes:1000},...b})});
  for(const h of p.horarios){const r=await enviar({agora:false,quandoLocal:h.quando,agendamento:{inicio:p.inicio,intervalo:p.intervalo,indice:h.indice,fuso:p.fuso}});assert.equal(r.status,201,await r.text());}
  assert.deepEqual(recebidos.map(r=>r.quando),p.horarios.map(h=>h.quando));assert.ok(recebidos.every(r=>r.agora===false));
  const antes=(await estudio.itens.listar()).length;
  for(const b of [{agora:"false",quandoLocal:p.inicio},{agora:false,quandoLocal:"2028-01-01T23:31",agendamento:{inicio:p.inicio,intervalo:p.intervalo,indice:1,fuso:p.fuso}},{agora:false,quandoLocal:"2020-01-01T10:00"}])assert.equal((await enviar(b)).status,400);
  assert.equal((await estudio.itens.listar()).length,antes);assert.equal(recebidos.length,3);
});

test("fila personalizada usa o planejador e o servidor aceita o agendamento personalizado",()=>{
  const base={...np(),modo:"agendar",comecarEm:"2028-01-01T10:00",espacamento:{valor:1,unidade:"horas"},itens:[{nome:"a",tipoMidia:"video"},{nome:"b",tipoMidia:"video"},{nome:"c",tipoMidia:"video"}],fila:{cadencia:{modo:"lote",quantidade:2,cadaHoras:4}}};
  const p=planoPublicacao(base);
  assert.equal(p.personalizado,true);
  assert.deepEqual(p.horarios.map(h=>h.quando),["2028-01-01T10:00","2028-01-01T12:00","2028-01-01T14:00"]);
  assert.notEqual(p.assinatura,planoPublicacao({...base,fila:{cadencia:{modo:"lote",quantidade:3,cadaHoras:4}}}).assinatura,"mudar a fila muda a assinatura da revisão");
  assert.deepEqual(resolverAgendamento({agora:false,quandoLocal:"2028-01-01T12:00",agendamento:{personalizado:true,inicio:"2028-01-01T10:00",indice:1,fuso:p.fuso}},p.fuso),{agora:false,quando:"2028-01-01T12:00"});
  assert.throws(()=>resolverAgendamento({agora:false,quandoLocal:"2028-01-01T09:00",agendamento:{personalizado:true,inicio:"2028-01-01T10:00",indice:0,fuso:p.fuso}},p.fuso),/plano de agendamento mudou/);
  assert.throws(()=>resolverAgendamento({agora:false,quandoLocal:"2028-01-01T12:00",agendamento:{personalizado:true,inicio:"2028-01-01T10:00",indice:1,fuso:"UTC"}},p.fuso),/plano de agendamento mudou/);
  const simples=planoPublicacao({...base,fila:undefined});
  assert.equal(simples.personalizado,undefined,"sem regras extras segue a grade fixa");
});
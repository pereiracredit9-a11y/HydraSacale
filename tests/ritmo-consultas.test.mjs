import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as ritmo from '../public/js/ritmo.mjs';

const MIN=60_000;
const ler=n=>fs.readFileSync(new URL('../public/js/'+n,import.meta.url),'utf8');

test('só o painel local usa a pasta postar',()=>{
  for(const h of ['127.0.0.1','localhost','[::1]'])assert.equal(ritmo.painelLocal(h),true);
  for(const h of ['seuestudio.vercel.app','hydrascale.com','localhost.exemplo.com'])assert.equal(ritmo.painelLocal(h),false);
});

test('atividade expira em 5 minutos e volta com um toque',()=>{
  let t=0;const a=ritmo.criarAtividade({agora:()=>t});
  t=5*MIN-1;assert.equal(a.ativa(),true);t=5*MIN;assert.equal(a.ativa(),false);a.marcar();assert.equal(a.ativa(),true);
});

test('recuo: 45 s, 90 s, 180 s no teto; novidade e troca de conversa voltam a 45 s',()=>{
  let t=0;const r=ritmo.criarRecuo({agora:()=>t});
  assert.equal(r.pronto('a'),false);
  const depois=(ms,esperado)=>{t+=ms;assert.equal(r.pronto('a'),esperado,'após '+ms);};
  depois(44_999,false);depois(1,true);r.iniciar();r.registrar(false);
  depois(89_999,false);depois(1,true);r.iniciar();r.registrar(false);
  depois(180_000,true);r.iniciar();r.registrar(false);depois(179_999,false);depois(1,true);
  r.iniciar();r.registrar(true);depois(45_000,true);
  assert.equal(r.pronto('b'),false);t+=45_000;assert.equal(r.pronto('b'),true);
});

// Executa o trecho real dos relógios do painel, com relógio e rede simulados.
function relogios({host='seuestudio.vercel.app'}={}){
  const fonte=ler('app.mjs'),ini=fonte.indexOf('// pasta "postar"'),fim=fonte.indexOf('async function checarExtensaoCompanion');
  assert.ok(ini>0&&fim>ini);
  const mundo={t:1_000_000,pedidos:[],timers:[],ouvintes:{}};
  const Relogio=class extends Date{static now(){return mundo.t;}};
  const document={hidden:false,activeElement:null,querySelectorAll:()=>[],addEventListener(n,f){(mundo.ouvintes[n]||=[]).push(f);}};
  const S={estado:{},restrito:false,aba:'semana',convParte:'dms',dmSel:null,dmConv:null};
  const atividade=ritmo.criarAtividade({agora:()=>mundo.t}),recuoDm=ritmo.criarRecuo({agora:()=>mundo.t});
  const ctx=vm.createContext({...ritmo,atividade,recuoDm,S,document,location:{hostname:host},Date:Relogio,structuredClone,
    setInterval:(fn,ms)=>mundo.timers.push({fn,ms,prox:mundo.t+ms}),
    api:async rota=>{mundo.pedidos.push(rota.split('?')[0]);return rota.startsWith('postar')?{agora:mundo.t,novos:[]}:rota.startsWith('direct')?{mensagens:[]}:{mudou:false};},
    aviso(){},carregar:async()=>{},render(){},item:()=>null,registrarLeituraDm(){}});
  vm.runInContext(fonte.slice(ini,fim),ctx);
  mundo.passar=async(ms,{ativo=true}={})=>{const ate=mundo.t+ms;for(;;){const x=mundo.timers.reduce((a,b)=>!a||b.prox<a.prox?b:a,null);if(!x||x.prox>ate)break;mundo.t=x.prox;x.prox+=x.ms;if(ativo)atividade.marcar();await x.fn();}mundo.t=ate;};
  mundo.contar=r=>mundo.pedidos.filter(p=>p===r).length;
  return Object.assign(mundo,{S,document});
}

test('na nuvem o painel nunca pede /api/postar; no local continua a cada 8 s',async()=>{
  const nuvem=relogios();await nuvem.passar(10*MIN);assert.equal(nuvem.contar('postar'),0);
  const local=relogios({host:'127.0.0.1'});await local.passar(80_000);assert.equal(local.contar('postar'),10);
});

test('sincroniza a cada 5 min, só com a aba visível, e ao voltar se passou o tempo',async()=>{
  const m=relogios(),voltar=async()=>{for(const f of m.ouvintes.visibilitychange)await f();};
  await m.passar(5*MIN-30_000);assert.equal(m.contar('sincronizar'),0);
  await m.passar(30_000);assert.equal(m.contar('sincronizar'),1);
  m.document.hidden=true;await m.passar(20*MIN);await voltar();assert.equal(m.contar('sincronizar'),1);
  m.document.hidden=false;await voltar();assert.equal(m.contar('sincronizar'),2);
  await voltar();assert.equal(m.contar('sincronizar'),2);
});

test('Direct: começa em 45 s, recua sem novidade e para sem atividade',async()=>{
  const m=relogios();m.S.aba='direct';m.S.dmSel={conversaId:'c',accountId:'a',rede:'instagram'};m.S.dmConv={mensagens:[]};
  await m.passar(10*MIN);
  const n=m.contar('direct-mensagens');assert.ok(n>=4&&n<=6,'pedidos em 10 min: '+n);
  await m.passar(30*MIN,{ativo:false});
  const parado=m.contar('direct-mensagens');assert.ok(parado-n<=2,'parado: '+(parado-n));
  await m.passar(30*MIN,{ativo:false});assert.equal(m.contar('direct-mensagens'),parado);
});

test('Hydra SMS consulta a cada 12 s, mas mantém 6 s com recarga Pix aberta',()=>{
  const linha=ler('hydrasms.mjs').split(/\r?\n/).find(l=>l.startsWith('function agendarPolling'));
  let tique,chamadas=0;const H={recarga:null};
  vm.runInNewContext(linha+';agendarPolling();',{H,clearInterval(){},setInterval:(f,ms)=>{assert.equal(ms,6000);tique=f;return 1;},document:{hidden:false,getElementById:()=>({})},atualizarPedidos:()=>chamadas++,agendarRelogio(){}});
  for(let i=0;i<10;i++)tique();assert.equal(chamadas,5);
  H.recarga={id:'r'};chamadas=0;for(let i=0;i<10;i++)tique();assert.equal(chamadas,10);
});

test('Machine Studio consulta a cada 6 s e a bio envia eventos a cada 10 s',()=>{
  assert.match(ler('machine-studio-view.mjs'),/\}, 6000\);\r?\n\}/);
  assert.match(ler('bio-growth-public.mjs'),/setInterval\(flush,10000\)/);
});

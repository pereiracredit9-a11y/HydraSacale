// Contra queda em massa: minutos diferentes entre contas, 1 post por horário, máximo 12/dia, selos e teto do repor.
import test from 'node:test';
import assert from 'node:assert/strict';
import {horariosRotina,rotinaPadrao} from '../public/js/library-model.mjs';
import {planoPadrao,prepararPlanoContas} from '../public/js/library-plans.mjs';
import {faixaPorDia,rotinaPorDia,rotinaNova,prepararPlanoEspalhado,replanejarEspalhado,espalharLista,vPostsPorDia} from '../public/js/campaign-spread.mjs';
import {reporPerdido} from '../lib/campaign-repor.mjs';

const posts=Array.from({length:24},(_,i)=>({id:'p'+i,legenda:'L'+i,midias:[{tipo:'video/mp4'}],selecionado:true}));
const contas=Array.from({length:18},(_,i)=>'int/conta'+i);
const nova=(n=12)=>rotinaPorDia({...rotinaNova(),data:'2026-12-07',proximo:false,hora:'08:00',fim:'20:00',fuso:'America/Sao_Paulo'},n);
const agora=new Date('2026-12-05T12:00:00Z');
const plano=(r,destinos=contas,extra={})=>prepararPlanoEspalhado(posts,r,{...planoPadrao(),duracao:0,deslocamento:7},destinos,{},{},agora,extra);
const ms=t=>Date.parse(t+'Z');

test('rotina nova sugere 5 por dia, espalhada, distribuídos na janela',()=>{
 const r=rotinaNova();assert.equal(r.espalhar,true);assert.equal(r.quantidade,5);
 assert.deepEqual(horariosRotina(5,nova(5)).map(t=>t.slice(11)),['08:00','11:00','14:00','17:00','20:00']);
 for(let n=1;n<=12;n++)assert.equal(horariosRotina(n*2,nova(n)).filter(t=>t.startsWith('2026-12-07')).length,n,'n='+n);
 assert.doesNotThrow(()=>horariosRotina(12,rotinaPorDia({...nova(),hora:'00:00',fim:'00:00'},12)));
});
test('cada conta posta num minuto diferente dentro da hora, estável e variando por dia',()=>{
 const m=plano(nova(5));
 for(const slot of [0,1,4]){const quando=contas.map(k=>m.get(k)[slot].quando);assert.equal(new Set(quando).size,18,quando.join());
  for(const q of quando){const d=ms(q)-ms(horariosRotina(5,nova(5))[slot]);assert.ok(d>=0&&d<60*60000,q);}}
 assert.deepEqual([...plano(nova(5))].map(([k,l])=>l.map(p=>p.quando)),[...m].map(([k,l])=>l.map(p=>p.quando)),'prévia e envio batem');
 const minutosPorDia=new Set(Array.from({length:4},(_,d)=>m.get(contas[0])[d*5].quando.slice(14)));assert.ok(minutosPorDia.size>1,'varia por dia');
 const comMais=plano(nova(5),[...contas,'int/extra']);assert.deepEqual(comMais.get(contas[3]),m.get(contas[3]),'conta nova não muda as antigas');
});
test('uma conta nunca tem dois posts no mesmo horário e respeita o intervalo',()=>{
 for(const r of [nova(12),nova(1),{...nova(5),intervalo:30,quantidade:12,hora:'08:00',fim:'20:00'},{...nova(5),hora:'00:00',fim:'00:00',quantidade:12,intervalo:119}]){
  for(const l of plano(r).values())for(let i=1;i<l.length;i++)assert.ok(ms(l[i].quando)-ms(l[i-1].quando)>=Math.min(Number(r.intervalo),60)*60000,l[i-1].quando+' '+l[i].quando);
 }
 assert.deepEqual(espalharLista([{quando:'2026-12-07T09:00'},{quando:'2026-12-07T09:00'}],contas[0],contas,nova(5)).map(p=>p.quando.slice(11,13)),['09','12']);
});
test('máximo de 12 por dia, também na rotina própria de uma conta',()=>{
 assert.equal(rotinaPorDia(nova(),40).quantidade,12);assert.equal(rotinaPorDia(nova(),0).quantidade,1);
 assert.throws(()=>plano({...nova(),quantidade:13,intervalo:30}),/máximo 12/);
 assert.throws(()=>prepararPlanoEspalhado(posts,nova(),planoPadrao(),['int/a'],{'int/a':{personalizar:true,rotina:{quantidade:20,intervalo:30}}},{},agora),/máximo 12/);
});
test('campanhas existentes não mudam: sem a marca, ou com agenda já guardada',()=>{
 const antiga={...rotinaPadrao(),data:'2026-12-07',proximo:false,fuso:'America/Sao_Paulo'},cfg={...planoPadrao(),deslocamento:3};
 assert.deepEqual(prepararPlanoEspalhado(posts,antiga,cfg,contas,{},{},agora),prepararPlanoContas(posts,antiga,cfg,contas,{},{},agora));
 const agenda={[contas[0]]:['2026-12-07T08:00','2026-12-07T09:00']};
 assert.deepEqual(prepararPlanoEspalhado(posts,nova(),planoPadrao(),contas.slice(0,2),{},{},agora,agenda).get(contas[0]).map(p=>p.quando),agenda[contas[0]]);
});
test('continuar um envio mantém os minutos espalhados',()=>{
 const m=plano(nova(5),contas.slice(0,3)),r=replanejarEspalhado(m,new Set(),nova(5),planoPadrao(),agora,{});
 assert.equal(new Set([...r.values()].map(l=>l[0].quando)).size,3);
});
test('selos da escolha de posts por dia',()=>{
 const t=n=>[faixaPorDia(n).tipo,faixaPorDia(n).texto];
 for(const n of [1,3])assert.deepEqual(t(n),['aquecimento','Bom para aquecimento']);
 for(const n of [4,5])assert.deepEqual(t(n),['bom','Bom']);
 for(const n of [6,7])assert.deepEqual(t(n),['recomendado','Razoável · recomendado']);
 for(const n of [8,12])assert.deepEqual(t(n),['risco','Escala rápida · risco']);
 const html=vPostsPorDia(nova(5));assert.equal((html.match(/data-lb="por-dia"/g)||[]).length,12);assert.match(html,/data-v="5" aria-pressed="true"/);assert.match(html,/lb-faixa bom[^>]*>Bom</);
});
test('repor: no máximo 3 por dia por conta',async()=>{
 const T=Date.parse('2026-12-05T15:30:00-03:00');
 const itens=[{id:'a',quando:'2026-12-05T15:00',status:'erro',legenda:{instagram:'a'},zernio:{postId:'a'},importacao:{fonte:'f'}},{id:'z',quando:'2026-12-12T08:00',status:'agendado',legenda:{instagram:'z'},zernio:{postId:'z'},importacao:{fonte:'f'}}];
 const cfg={fuso:'America/Sao_Paulo',compensarPerdidos:true,reporTentativas:[0,1,2].map(n=>({id:'q'+n,em:T-3600000+n}))};
 const e={config:async()=>structuredClone(cfg),gravarConfig:async()=>{},itens:{listar:async()=>structuredClone(itens),salvar:async()=>{}},cliente:()=>({postsPublicados:async()=>({posts:[]}),apagarPost:async()=>{}}),agendar:async()=>assert.fail('passou do teto')};
 assert.equal((await reporPerdido(e,'f',{agora:()=>T})).resultado,'limite');
});

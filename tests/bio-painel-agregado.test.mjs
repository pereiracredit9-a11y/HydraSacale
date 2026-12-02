import test from 'node:test';
import assert from 'node:assert/strict';
import {agregarEventos} from '../lib/bio-painel-agregado.mjs';
import {funilBio,funilBioAgregado,pedidosCheckout} from '../lib/bio-funnel.mjs';
import {lerTudo} from '../lib/util.mjs';

const P='11111111-1111-1111-1111-111111111111';
const v=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
let t=Date.parse('2026-12-02T15:00:00Z');
const ev=(visitante,tipo,alvo='pagina',extra={})=>({pagina_id:P,visitante:v(visitante),tipo,alvo,tela:'mobile',profundidade:0,criado_em:new Date(t+=1000).toISOString(),...extra});

test('Pix gerado e copiado não entram nos cliques; cliques e planos contam todos os eventos',()=>{
  const e=[ev(1,'visita'),ev(1,'checkout','botao-a'),ev(1,'checkout','pix-gerado-a'),ev(1,'checkout','pix-copiado-a'),ev(2,'visita'),ev(2,'clique'),ev(2,'checkout','botao-a'),ev(2,'checkout','botao-a'),ev(2,'arraste')];
  const a=agregarEventos(e,{agora:t+1000});
  assert.equal(a.visitantes,2);assert.equal(a.gerados,1);assert.equal(a.geradosUnicos,1);assert.equal(a.copiados,1);
  assert.equal(a.planos,3);assert.equal(a.planosUnicos,2);assert.equal(a.cliques,4);assert.equal(a.arrastes,1);
});

test('mais de 1000 eventos são contados por inteiro e o dia usa o horário de Brasília',()=>{
  const e=[];for(let i=1;i<=2500;i++)e.push(ev(i,'visita'));
  const a=agregarEventos(e,{agora:t+1000});
  assert.equal(a.visitantes,2500);assert.equal(Object.values(a.serie).reduce((n,x)=>n+x,0),2500);
  const madrugada=agregarEventos([ev(1,'visita',undefined,{criado_em:'2026-12-03T02:30:00Z'})]);// 23:30 do dia 2 em Brasília
  assert.deepEqual(Object.keys(madrugada.serie),['2026-12-02']);
});

test('o funil por pessoas dá o mesmo resultado do funil por eventos',()=>{
  const e=[ev(1,'visita'),ev(1,'checkout','botao-a'),ev(1,'checkout','pix-gerado-a'),ev(2,'checkout','botao-a'),ev(3,'checkout','pix-gerado-a'),ev(3,'checkout','pix-copiado-a'),ev(4,'visita')];
  const pedidos=[
    {pagina_id:P,visitante:v(3),status:'paid',ambiente:'producao',plano_id:'a'},
    {pagina_id:P,visitante:v(9),status:'waiting',ambiente:'producao',plano_id:'a'},   // comprador sem nenhum evento no navegador
    {pagina_id:P,visitante:v(8),status:'paid',ambiente:'teste',plano_id:'a'},
    {pagina_id:P,visitante:v(7),status:'error',ambiente:'producao',plano_id:'a'},
    {pagina_id:P,visitante:v(1),status:'paid',ambiente:'producao',plano_id:'mimo'}
  ];
  const agregado=agregarEventos(e,{agora:t+1000,pedVisitantes:[...new Set(pedidosCheckout(pedidos).map(p=>p.visitante))]});
  assert.deepEqual(funilBioAgregado(agregado,pedidos),funilBio(e,pedidos));
});

test('lerTudo lê todas as páginas de 1000 e respeita o máximo',async()=>{
  const linhas=Array.from({length:2500},(_,i)=>({id:i}));let chamadas=0;
  const montar=()=>({range:async(a,b)=>{chamadas++;return{data:linhas.slice(a,b+1),error:null};}});
  const r=await lerTudo(montar,20000);
  assert.equal(r.data.length,2500);assert.equal(chamadas,3);
  assert.equal((await lerTudo(montar,1500)).data.length,1500);
});

test('lerTudo devolve o erro do banco sem dados parciais',async()=>{
  let n=0;const montar=()=>({range:async()=>++n===2?{data:null,error:{message:'falhou'}}:{data:Array.from({length:1000},(_,i)=>({id:i})),error:null}});
  const r=await lerTudo(montar);assert.equal(r.data,null);assert.equal(r.error.message,'falhou');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {tempoRelativo,duracao,intervaloEsperado,selosConta,vSelos} from '../public/js/dashboard-selos.mjs';

const esc=s=>String(s);
const L=(d,h,m)=>new Date(2026,11,d,h,m).getTime();                 // horário local (como a agenda da campanha)
const agenda=(...hs)=>hs.map(([h,m])=>'2026-12-05T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0'));
const conta=(...ts)=>({usuario:'ana',posts:ts.map(t=>({publicadoEm:new Date(t).toISOString()})),totais:{posts:ts.length}});

test('texto relativo: agora, min, h no mesmo dia, ontem HH:MM e data',()=>{
  const agora=L(5,15,12);
  assert.equal(tempoRelativo(L(5,15,11)+30000,agora),'agora');
  assert.equal(tempoRelativo(L(5,15,0),agora),'há 12 min');
  assert.equal(tempoRelativo(L(5,12,10),agora),'há 3 h');
  assert.equal(tempoRelativo(L(4,15,0),agora),'ontem 15:00');
  assert.equal(tempoRelativo(L(4,23,30),L(5,0,20)),'há 50 min');                 // menos de 1 h: minutos, mesmo virando o dia
  assert.equal(tempoRelativo(L(4,22,30),L(5,0,20)),'ontem 22:30');               // passou da meia-noite: "ontem", não "há 1 h"
  assert.equal(tempoRelativo(L(3,9,5),agora),'03/12 09:05');
  assert.equal(duracao(45),'45 min');assert.equal(duracao(72),'1 h 12 min');assert.equal(duracao(180),'3 h');assert.equal(duracao(3000),'2 d');
  assert.equal(intervaloEsperado(agenda([14,0],[15,0],[16,0])),60);
});

test('selo neutro do último post; âmbar só depois do intervalo + 10 min; vermelho tem prioridade',()=>{
  const lista=agenda([14,0],[15,0],[16,0]);                                      // campanha de 1 por hora
  // 69 min sem post: ainda dentro do esperado.
  assert.deepEqual(selosConta(conta(L(5,14,0)),{agora:L(5,15,9),campanhas:[{lista,semPost:[]}]}).map(s=>s.tipo),['neutro']);
  // 72 min sem post (> 70): âmbar.
  const ambar=selosConta(conta(L(5,14,0)),{agora:L(5,15,12),campanhas:[{lista,semPost:[]}]});
  assert.deepEqual(ambar.map(s=>[s.tipo,s.texto]),[['neutro','Último post há 1 h'],['atencao','Sem post há 1 h 12 min']]);
  // Horário passou sem post real: vermelho, sem repetir o âmbar.
  const red=selosConta(conta(L(5,14,0)),{agora:L(5,15,12),campanhas:[{lista,semPost:['2026-12-05T15:00']}]});
  assert.deepEqual(red.map(s=>[s.tipo,s.texto]),[['neutro','Último post há 1 h'],['atraso','Não postou às 15:00']]);
  assert.equal(selosConta(conta(),{agora:L(5,16,30),campanhas:[{lista,semPost:['2026-12-05T15:00','2026-12-05T16:00']}]}).at(-1).texto,'Não postou às 16:00 (+1)');
  // Cores por estado.
  const html=vSelos(red.concat(ambar.slice(1)),esc);
  assert.match(html,/class="dash-selo neutro"/);assert.match(html,/class="dash-selo atraso"/);assert.match(html,/class="dash-selo atencao"/);
  // Campanha que acabou há muito tempo não gera alerta.
  assert.deepEqual(selosConta(conta(L(5,8,0)),{agora:L(5,23,0),campanhas:[{lista,semPost:['2026-12-05T15:00']}]}).map(s=>s.tipo),['neutro']);
});

test('conta sem posts: sem selo de último post; alerta só se houver campanha atrasada; erro/carregando não mostra nada',()=>{
  const lista=agenda([14,0],[15,0],[16,0]);
  assert.deepEqual(selosConta(conta(),{agora:L(5,15,12)}),[]);
  const s=selosConta(conta(),{agora:L(5,15,20),campanhas:[{lista,semPost:[]}]});
  assert.deepEqual(s.map(x=>[x.tipo,x.texto]),[['atencao','Sem post há 1 h 20 min']]);
  assert.match(s[0].titulo,/Nenhum post no período/);
  assert.deepEqual(selosConta(conta(),{agora:L(5,14,30),campanhas:[{lista,semPost:[]}]}),[]);    // começou há 30 min: ainda no prazo
  assert.deepEqual(selosConta(undefined,{agora:L(5,15,12)}),[]);
  assert.deepEqual(selosConta({erro:'falhou',posts:[]},{agora:L(5,15,12),campanhas:[{lista,semPost:['2026-12-05T15:00']}]}),[]);
});

test('painel mostra os selos no cartão e o relógio atualiza sem chamar a API',async()=>{
  const {montarDashboard,vDashboard,atualizarSelos}=await import('../public/js/dashboard.mjs');
  const agora=Date.now(),fmt=t=>{const d=new Date(t),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes());};
  const c1={integracao:'ig',conta:'1',usuario:'ana',rede:'instagram'},c2={integracao:'ig',conta:'2',usuario:'bia',rede:'instagram'};
  const atrasado=fmt(agora-125*60000);
  const campanha={id:'k1',nome:'Teste',status:'agendada',criadoEm:new Date(agora-3*3600000).toISOString(),agenda:{'ig/1':[atrasado,fmt(agora-65*60000),fmt(agora+55*60000)]}};
  let chamadas=0;
  const api=async(rota,op)=>{chamadas++;if(rota==='dashboard/contas')return {contas:[c1,c2]};if(rota==='biblioteca')return {campanhas:[campanha]};if(rota==='dashboard/conta'){const c=op.corpo.conta==='1'?c1:c2;return {...c,seguidores:1,posts:c===c1?[{publicadoEm:new Date(agora-12*60000).toISOString(),views:10}]:[],totais:{posts:c===c1?1:0,views:c===c1?10:0,curtidas:0,comentarios:0},dias:[]};}return {};};
  montarDashboard({loginUsuario:{id:'selos'}},api);for(let i=0;i<30;i++)await new Promise(r=>setImmediate(r));
  const html=vDashboard();
  const bloco=k=>html.match(new RegExp('data-dash-selos="'+k+'">(.*?)</div>'))?.[1];
  assert.match(bloco('ig/1'),/dash-selo neutro[^>]*>Último post há 12 min</);
  assert.match(bloco('ig/1'),/dash-selo atraso[^>]*>Não postou às /);
  assert.ok(bloco('ig/1').includes('Não postou às '+atrasado.slice(11,16)));
  assert.equal(bloco('ig/2'),'');                                                   // sem posts e sem campanha: nada
  const antes=chamadas,el={dataset:{dashSelos:'ig/1'},innerHTML:''};
  atualizarSelos({querySelectorAll:()=>[el]},agora+10*60000);
  assert.match(el.innerHTML,/Último post há 22 min/);
  assert.equal(chamadas,antes);
});

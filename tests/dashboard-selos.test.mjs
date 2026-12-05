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

test('agenda em linguagem do dia: hoje/amanhã/ontem; chip só com a hora quando é hoje',async()=>{
  const {quandoAgenda,horaChip}=await import('../public/js/dashboard-selos.mjs');
  const agora=L(5,15,12);
  assert.equal(quandoAgenda('2026-12-05T17:00',agora),'hoje 17:00');
  assert.equal(quandoAgenda('2026-12-06T09:00',agora),'amanhã 09:00');
  assert.equal(quandoAgenda('2026-12-04T23:00',agora),'ontem 23:00');
  assert.equal(quandoAgenda('2026-12-08T10:30',agora),'08/12 10:30');
  assert.equal(horaChip('2026-12-05T14:00',agora),'14:00');
  assert.equal(horaChip('2026-12-04T23:00',agora),'ontem 23:00');
});

test('Ver onde e quando: em dia vira um selo verde; atraso mostra só os horários que faltaram',async()=>{
  const {resumoContaCampanha,vResumoContaCampanha}=await import('../public/js/dashboard-selos.mjs');
  const {vContaCampanha}=await import('../public/js/dashboard.mjs');
  const agora=L(5,15,12),passadas=['2026-12-04T23:00','2026-12-05T13:00','2026-12-05T14:00','2026-12-05T15:00'];
  const base={key:'ig/1',usuario:'ana',total:84,horasPassadas:4,passadas,ultimos:passadas.slice().reverse(),proximo:'2026-12-05T17:00',confirmadas:10,erro:false,erroTexto:''};
  // Tudo em dia.
  const ok=resumoContaCampanha({...base,reais:4,postadas:4},{situacao:'postado',semPost:[]},agora);
  assert.deepEqual([ok.estado,ok.tipo,ok.texto],['ok','ok','✓ Em dia']);
  assert.match(ok.titulo,/^Todos os 4 horários em dia..*hoje 15:00.*ontem 23:00/);                                   // lista completa só no title
  const htmlOk=vContaCampanha({id:'k'},{...base,reais:4,postadas:4},{situacao:'postado',semPost:[]},new Date(agora),true);
  assert.match(htmlOk,/class="dash-selo ok"[^>]*>✓ Em dia</);
  assert.match(htmlOk,/>Próximo · hoje 17:00</);
  assert.doesNotMatch(htmlOk,/>[^<]*Horários que já passaram/);                    // texto corrido saiu do visual (fica no title)
  assert.doesNotMatch(htmlOk,/>[^<]*a consulta ao Instagram lista/i);               // frase técnica fora do visual…
  assert.match(htmlOk,/title="A consulta ao Instagram lista 10 publicação\(ões\)/);  // …mas no title
  assert.doesNotMatch(htmlOk,/Forçar só esta conta|dash-camp-hora|dash-camp-erro/);
  assert.match(htmlOk,/data-dash-remover=/);                                         // remover continua disponível
  assert.equal(resumoContaCampanha({...base,horasPassadas:1,passadas:['2026-12-05T15:00'],reais:1},null,agora).titulo.split('.')[0],'1 horário em dia');
  // Atraso: selo vermelho + chips só com os horários que faltaram (outro dia leva o dia).
  const r={situacao:'atrasado',ultimo:'2026-12-05T15:00',semPost:['2026-12-05T15:00','2026-12-04T23:00']};
  const at=resumoContaCampanha({...base,reais:2,postadas:2},r,agora);
  assert.deepEqual([at.estado,at.tipo,at.texto],['atraso','atraso','2 horários sem post']);
  const htmlAt=vContaCampanha({id:'k'},{...base,reais:2,postadas:2},r,new Date(agora),true);
  assert.deepEqual([...htmlAt.matchAll(/class="dash-camp-hora">([^<]+)</g)].map(m=>m[1]),['ontem 23:00','15:00']);
  assert.match(htmlAt,/class="dash-selo atraso"[^>]*>2 horários sem post</);
  assert.match(htmlAt,/Forçar só esta conta/);assert.match(htmlAt,/Remover conta da campanha/);
  // Muitos atrasos: 6 chips + "+N".
  const muitos=Array.from({length:9},(_,i)=>'2026-12-05T0'+i+':00');
  const v=vResumoContaCampanha(resumoContaCampanha({...base,horasPassadas:9,reais:0},{situacao:'atrasado',semPost:muitos},agora),esc,agora);
  assert.equal((v.match(/class="dash-camp-hora"/g)||[]).length,6);assert.match(v,/>\+3</);
  // Erro de leitura guardado: uma linha com o erro, sem chips.
  const htmlErro=vContaCampanha({id:'k'},{...base,reais:null,postadas:4,erro:true,erroTexto:'Token vencido: reconecte a conta'},null,new Date(agora),false);
  assert.match(htmlErro,/class="dash-selo atencao"[^>]*>Leitura do Instagram pendente</);
  assert.match(htmlErro,/class="dash-camp-erro"[^>]*>Token vencido: reconecte a conta</);
  assert.doesNotMatch(htmlErro,/dash-camp-remover/);                                 // única conta: sem remover
  // Postando (dentro dos 10 min): neutro, sem alarme.
  assert.deepEqual(Object.values(resumoContaCampanha({...base,reais:3},{situacao:'postando',ultimo:'2026-12-05T15:00',semPost:[]},agora)).slice(0,3),['andamento','neutro','Postando o horário das 15:00…']);
  // Nenhum horário passou ainda.
  assert.equal(resumoContaCampanha({...base,horasPassadas:0,passadas:[],reais:0},null,agora).texto,'Nenhum horário passou ainda');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {cancelarFonteImportada} from '../lib/profile-import.mjs';
import {ContentLibrary} from '../lib/content-library.mjs';
import {fonteCampanha,pararCampanha,reabrirCampanha,resumoParada} from '../public/js/campaign-control.mjs';
import {planoPadrao} from '../public/js/library-plans.mjs';
import {porContaCampanha,precisaAtualizar} from '../public/js/dashboard.mjs';
import {cronAutorizado} from '../server.mjs';

const ID='11111111-1111-4111-8111-111111111111',OWNER='22222222-2222-4222-8222-222222222222';

function estudioFalso(itens){
  const lixeira=[];
  return {lixeira,itens:{listar:async()=>itens.filter(i=>!lixeira.includes(i.id))},
    async descartarPost(id){const it=itens.find(i=>i.id===id);if(it.status==='travado')throw Object.assign(Error('Falha na linha'),{status:502});lixeira.push(id);}};
}
const item=(id,status,fonte='campanha_'+ID)=>({id,status,importacao:{fonte}});

test('cancelar fonte: tira da agenda só a campanha certa, conta o que já saiu e não mexe no que está saindo',async()=>{
  const e=estudioFalso([item('a','agendado'),item('b','publicado'),item('c','publicando'),item('d','pronto'),item('e','agendado','outra'),item('f','travado')]);
  let gravou=0;
  const r=await cancelarFonteImportada(e,{fonte:'CAMPANHA_'+ID},{salvarParcial:async()=>{gravou++;}});
  assert.deepEqual({c:r.cancelados,p:r.publicados,s:r.publicando,pend:r.pendentes},{c:2,p:1,s:1,pend:0});
  assert.deepEqual(e.lixeira,['a','d']);assert.equal(gravou,2);
  assert.equal(r.erros.length,1);assert.equal(r.erros[0].id,'f');
});

test('cancelar fonte respeita o prazo e devolve o resto como pendente',async()=>{
  const e=estudioFalso([item('a','agendado'),item('b','agendado'),item('c','agendado')]);let t=0;
  const r=await cancelarFonteImportada(e,{fonte:'campanha_'+ID},{prazoMs:10,agora:()=>{const v=t;t+=6;return v;}});
  assert.equal(r.cancelados,1);assert.equal(r.pendentes,2);
  await assert.rejects(cancelarFonteImportada(e,{}),/Informe a campanha/);
});

function biblioteca(campanhas){
  const dados={'biblioteca-campanhas':campanhas};
  return new ContentLibrary({ler:async(k,_o,pad)=>structuredClone(dados[k]??pad),salvar:async(k,_o,v)=>{dados[k]=structuredClone(v);}},null);
}

test('parar tira a campanha do relógio; reabrir volta a rascunho, zera o atraso entre contas e "do início" abre rodada nova',async()=>{
  const lib=biblioteca([{id:ID,status:'agendada',agenda:{'i/c':['2026-12-03T05:00']},feitos:['i/c|p1'],plano:{...planoPadrao(),deslocamento:3},destinos:['i/c']}]);
  await assert.rejects(lib.reabrir(OWNER,ID,{}),/Pare a campanha/);
  const p=(await lib.parar(OWNER,ID,{cancelados:5,publicados:2})).campanha;
  assert.equal(p.status,'parada');assert.equal(p.agenda,undefined);assert.equal(p.publicadosAntes,2);assert.ok(p.paradaEm);
  const r=(await lib.reabrir(OWNER,ID,{})).campanha;
  assert.equal(r.status,'rascunho');assert.equal(r.plano.deslocamento,0);assert.deepEqual(r.feitos,['i/c|p1']);assert.equal(r.rodada,undefined);
  const outra=biblioteca([{id:ID,status:'parcial',agenda:{},feitos:['i/c|p1'],destinos:['i/c']}]);
  await outra.parar(OWNER,ID,{});
  const d=(await outra.reabrir(OWNER,ID,{doInicio:true})).campanha;
  assert.equal(d.rodada,2);assert.deepEqual(d.feitos,[]);
  await assert.rejects(biblioteca([{id:ID,status:'rascunho'}]).parar(OWNER,ID,{}),/ainda não foi enviada/);
});

test('excluir campanha remove só rascunho ou campanha parada do dono',async()=>{
  const lib=biblioteca([{id:ID,status:'agendada'},{id:'rascunho',status:'rascunho'},{id:'parada',status:'parada'}]);
  await assert.rejects(lib.excluirCampanha(OWNER,ID),/Pare a campanha/);
  await assert.rejects(lib.excluirCampanha(OWNER,'desconhecida'),/não encontrada/);
  assert.deepEqual(await lib.excluirCampanha(OWNER,'parada'),{ok:true});
  assert.deepEqual(await lib.excluirCampanha(OWNER,'rascunho'),{ok:true});
  await assert.rejects(lib.excluirCampanha(OWNER,'parada'),/não encontrada/);
  await assert.rejects(lib.excluirCampanha(OWNER,ID),/Pare a campanha/);
});

test('fonte da campanha muda a cada rodada (relançar do início não é confundido com o que já saiu)',()=>{
  assert.equal(fonteCampanha({id:ID}),'campanha_'+ID);
  assert.equal(fonteCampanha({id:ID,rodada:1}),'campanha_'+ID);
  assert.equal(fonteCampanha({id:ID,rodada:3}),'campanha_'+ID+'_r3');
  assert.ok(fonteCampanha({id:ID,rodada:99}).length<=80);
});

test('parar no painel: todas as contas ao mesmo tempo, repete enquanto houver pendentes e marca a campanha',async()=>{
  const chamadas=[];let emAndamento=0,max=0;const restante={c1:3,c2:1};
  const api=async(path,o)=>{chamadas.push([path,o.cabecalhos?.['x-estudio-conta']]);emAndamento++;max=Math.max(max,emAndamento);await new Promise(r=>setTimeout(r,2));emAndamento--;
    if(path==='importacao-perfil/cancelar-fonte'){assert.equal(o.corpo.fonte,'campanha_'+ID+'_r2');const k=o.cabecalhos['x-estudio-conta'];const n=Math.min(2,restante[k]);restante[k]-=n;return {cancelados:n,publicados:1,publicando:0,erros:[],pendentes:restante[k]};}
    if(path.endsWith('/parar'))return {campanha:{id:ID,status:'parada'}};throw Error(path);};
  const r=await pararCampanha({id:ID,rodada:2,destinos:['i/c1','i/c2']},api);
  assert.equal(r.cancelados,4);assert.equal(r.publicados,2,'publicados contados uma vez por conta');
  assert.equal(chamadas.filter(c=>c[1]==='c1').length,2);assert.ok(max>=2,'contas em paralelo');
  assert.equal(chamadas.at(-1)[0],'biblioteca/campanhas/'+ID+'/parar');
  assert.match(resumoParada(r),/4 post\(s\) cancelados · 2 já tinham saído/);
  assert.equal((await reabrirCampanha({id:ID},async(p,o)=>({campanha:{p,o}}))).o.corpo.doInicio,false);
});

test('conta com erro não impede de parar as outras',async()=>{
  const api=async(path,o)=>{if(path.endsWith('/parar'))return {campanha:{}};if(o.cabecalhos['x-estudio-conta']==='ruim')throw Error('Reconecte');return {cancelados:1,publicados:0,erros:[],pendentes:0};};
  const r=await pararCampanha({id:ID,destinos:['i/ok','i/ruim']},api);
  assert.equal(r.cancelados,1);assert.equal(r.erros.length,1);assert.match(r.erros[0],/i\/ruim: Reconecte/);
});

test('padrão novo: todas as contas no mesmo minuto',()=>{assert.equal(planoPadrao().deslocamento,0);});

test('dashboard: onde e quando por conta, e quando atualizar sozinho',()=>{
  const agora=new Date('2026-12-03T05:10:00Z');
  const c={agenda:{'i/a':['2026-12-03T05:00:00Z','2026-12-03T06:00:00Z'],'i/b':['2026-12-03T05:03:00Z','2026-12-03T06:03:00Z','2026-12-03T07:03:00Z']}};
  const l=porContaCampanha(c,agora,[{integracao:'i',conta:'a',usuario:'ana'}],[{integracao:'i',conta:'b',usuario:'bia',totais:{posts:1}}]);
  assert.deepEqual(l.map(x=>[x.usuario,x.postadas,x.total,x.proximo,x.confirmadas]),[['ana',1,2,'2026-12-03T06:00:00Z',null],['bia',1,3,'2026-12-03T06:03:00Z',1]]);
  const ultima=Date.parse('2026-12-03T05:01:00Z');
  assert.equal(precisaAtualizar([c],ultima,Date.parse('2026-12-03T05:02:30Z')),true,'2 min depois de um horário');
  assert.equal(precisaAtualizar([c],Date.parse('2026-12-03T05:06:00Z'),Date.parse('2026-12-03T05:08:00Z')),false);
  assert.equal(precisaAtualizar([c],Date.parse('2026-12-03T05:06:00Z'),Date.parse('2026-12-03T05:11:30Z')),true,'5 min com campanha ativa');
  assert.equal(precisaAtualizar([{status:'rascunho',agenda:c.agenda}],0,+agora),false);
});

test('relógio: aceita CRON_SECRET ou PGCRON_SECRET, nada mais',()=>{
  const r=a=>({headers:{authorization:a}}),env={CRON_SECRET:'um',PGCRON_SECRET:'dois'};
  assert.equal(cronAutorizado(r('Bearer um'),env),true);assert.equal(cronAutorizado(r('Bearer dois'),env),true);
  assert.equal(cronAutorizado(r('Bearer tres'),env),false);assert.equal(cronAutorizado(r('Bearer '),{}),false);assert.equal(cronAutorizado({headers:{}},{}),false);
});

test('destaques: o mesmo conteúdo em várias contas vira um cartão, com atraso de rede no mesmo grupo',async()=>{
  const {agruparConteudos}=await import('../public/js/dashboard.mjs');
  const p=(usuario,hora,formato,titulo,views=0)=>({usuario,selo:1,publicadoEm:'2026-12-03T'+hora+':00-03:00',formato,titulo,views,curtidas:0,link:'https://ig/'+usuario+hora});
  const g=agruparConteudos([p('s4','01:40','post','(sem legenda)',3),p('s09','02:07','post','(sem legenda)'),p('ss','02:07','post','(sem legenda)'),p('008','02:07','post','(sem legenda)'),
    p('s4','02:40','reel','Aff #viral'),p('008','02:45','reel','Aff #viral'),p('ss','02:45','reel','Aff #viral'),p('s09','02:48','reel','Aff #viral'),p('s4','03:40','post','(sem legenda)')]);
  assert.equal(g.length,3);
  assert.deepEqual(g.map(x=>x.contas.length),[4,4,1]);
  assert.equal(g[0].views,3);
  assert.deepEqual(g[1].contas.map(c=>c.usuario),['s4','008','ss','s09']);
  assert.equal(agruparConteudos([p('a','01:00','post','x'),p('a','01:05','post','x')]).length,2,'a mesma conta não entra duas vezes no mesmo grupo');
});

test('já postadas conta o que o Instagram mostra, não só o relógio',async()=>{
  const {progressoReal,postadasReais}=await import('../public/js/dashboard.mjs');
  const {progressoCampanha}=await import('../public/js/library-plans.mjs');
  const agora=new Date('2026-12-03T06:50:00Z');
  const c={status:'agendada',agenda:{'i/a':['2026-12-03T05:40:00Z','2026-12-03T06:40:00Z','2026-12-03T07:40:00Z'],'i/b':['2026-12-03T05:40:00Z','2026-12-03T06:40:00Z','2026-12-03T07:40:00Z']}};
  const post=h=>({publicadoEm:'2026-12-03T'+h+':00Z'});
  const dados=[{integracao:'i',conta:'a',posts:[post('05:40'),post('06:41'),post('04:00')]},{integracao:'i',conta:'b',posts:[post('05:45')]}];
  const p=progressoReal(c,progressoCampanha(c,agora),dados,agora);
  assert.equal(p.postadas,3,'a: 2 reais; b: 1 real (o das 06:40 não saiu)');assert.equal(p.restantes,3);assert.equal(p.real,true);
  const semB=progressoReal(c,progressoCampanha(c,agora),[dados[0]],agora);
  assert.equal(semB.postadas,4,'conta sem leitura usa o horário');assert.equal(semB.real,false);
  assert.equal(postadasReais(c.agenda['i/a'],{erro:'x'},agora),null);
});

test('já postadas: agenda refeita depois de pausa não esconde o que já saiu; rodada nova conta só depois da parada',async()=>{
  const {progressoReal,inicioCampanha}=await import('../public/js/dashboard.mjs');
  const {progressoCampanha}=await import('../public/js/library-plans.mjs');
  const agora=new Date('2026-12-03T06:45:00Z'),post=h=>({publicadoEm:'2026-12-03T'+h+':00Z'});
  // a agenda guardada começa às 06:40 (refeita ao continuar), mas a campanha saiu também às 05:40 em cada conta
  const agenda={'i/a':['2026-12-03T06:40:00Z','2026-12-03T07:40:00Z','2026-12-03T08:40:00Z'],'i/b':['2026-12-03T06:40:00Z','2026-12-03T07:40:00Z','2026-12-03T08:40:00Z']};
  const c={status:'agendada',criadoEm:'2026-12-03T05:20:00Z',agenda};
  const dados=[{integracao:'i',conta:'a',posts:[post('05:40'),post('06:40'),post('04:00')]},{integracao:'i',conta:'b',posts:[post('05:45'),post('06:41')]}];
  assert.equal(progressoReal(c,progressoCampanha(c,agora),dados,agora).postadas,4,'2 em cada conta');
  const r2={...c,rodada:2,historico:[{rodada:1,paradaEm:'2026-12-03T06:00:00Z'}]};
  assert.equal(inicioCampanha(r2),Date.parse('2026-12-03T06:00:00Z'));
  assert.equal(progressoReal(r2,progressoCampanha(r2,agora),dados,agora).postadas,2,'rodada nova: só o que saiu depois da parada');
  assert.equal(inicioCampanha({...c,historico:[{rodada:1,paradaEm:'2026-12-03T06:00:00Z'}]}),Date.parse(c.criadoEm),'retomar de onde parou conta desde a criação');
});

test("o que não deu ao forçar diz o @ da conta, sem códigos internos nem ponto duplicado", async () => {
  const { resumoForcar } = await import("../public/js/campaign-control.mjs");
  const msg = "Esta publicação pode ter chegado ao Instagram. Confira o perfil antes de tentar de novo.";
  const base = { forcados: 6, atrasados: 0, comErro: 0, publicando: 0, perdidos: 0, jaSaiu: 0 };
  const nomes = { "5e2a-uuid/17841415259737247": "@valdirsamucapty" };
  const um = resumoForcar({ ...base, erros: ["5e2a-uuid/17841415259737247: " + msg] }, (k) => nomes[k]);
  assert.equal(um, "6 post(s) enviados agora · 1 não deu: @valdirsamucapty (Esta publicação pode ter chegado ao Instagram. Confira o perfil antes de tentar de novo).");
  // duas contas com o mesmo motivo ficam juntas; conta que o painel não conhece aparece pelo final do número.
  const dois = resumoForcar({ ...base, erros: ["5e2a-uuid/17841415259737247: " + msg, "5e2a-uuid/1784000009999: " + msg, "5e2a-uuid/17841415259737247: Token vencido."] }, (k) => nomes[k]);
  assert.match(dois, /3 não deu: @valdirsamucapty, conta final 9999 \(Esta publicação[^)]+\); @valdirsamucapty \(Token vencido\)/);
  assert.doesNotMatch(dois, /5e2a-uuid|\.\./);
});

test("o painel passa o @ das contas para os avisos da campanha", async () => {
  const d = await (await import("node:fs/promises")).readFile(new URL("../public/js/dashboard.mjs", import.meta.url), "utf8");
  assert.match(d, /resumoForcar\(r,nomeConta\)/);
  assert.match(d, /resumoParada\(r,nomeConta\)/);
  assert.match(d, /errosPorConta\(r\.erros,nomeConta\)/);
});

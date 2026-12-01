import test from 'node:test';
import assert from 'node:assert/strict';
import {registrosDoJob,agruparContas,planoRefazer,aplicarPlano,temFalha} from '../public/js/maturador-historico.mjs';
import {vHistoricoInstagram} from '../public/js/maturador-historico-view.mjs';
import {vConsoleInstagram} from '../public/js/maturador-rotina.mjs';
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const et=(id,status,resultado)=>({id,nome:id,status,resultado});
const job=(o={})=>({id:'j1',username:'ana',email:'',status:'concluido-com-erros',atualizadoEm:1000,minutos:5,etapas:[et('bio','concluido'),et('dm','erro','falhou')],eventos:[{em:1,nivel:'info',mensagem:'oi'}],curtidas:2,salvos:1,posts:[],tempoSegundos:300,roladas:9,...o});
test('registro do histórico guarda só dados seguros e limita tamanhos, mesmo se o job trouxer segredos',()=>{
  const [r]=registrosDoJob(job({senha:'segredo-xyz',config:{foto:'data:image/png;base64,AAAA'},eventos:Array.from({length:200},(_,i)=>({em:i,nivel:'info',mensagem:'m'+i+'x'.repeat(500)}))}));
  const json=JSON.stringify(r);assert.doesNotMatch(json,/segredo-xyz|data:image/);assert.equal(r.eventos.length,60);assert.ok(r.eventos[0].mensagem.length<=240);assert.equal(r.chave,'j1');assert.equal(registrosDoJob(null).length,0);
});
test('lista de cadastros vira um registro por conta, sem as pendentes, usando os dados vivos da conta atual',()=>{
  const lote={indice:1,total:3,contas:[{email:'a@gmail.com',username:'a1',status:'concluido',curtidas:3,salvos:1,etapas:[et('cadastro','concluido'),et('bio','concluido')],eventos:[],posts:[]},{email:'b@gmail.com',username:'b2',status:'ativo'},{email:'c@gmail.com',username:'c3',status:'pendente'}]};
  const regs=registrosDoJob(job({status:'ativo',username:'b2',etapas:[et('cadastro','concluido'),et('bio','executando')],lote}));
  assert.deepEqual(regs.map(r=>[r.chave,r.username,r.email,r.status,r.etapas.length]),[['j1:0','a1','a@gmail.com','concluido',2],['j1:1','b2','b@gmail.com','ativo',2]]);assert.equal(regs[0].curtidas,3);
});
test('contas agrupadas por @: dia de aquecimento, totais e execuções em ordem',()=>{
  const dia=86400000,base=1_000_000_000_000,mk=(chave,atualizadoEm,inicio,c)=>({chave,username:'ana',email:'ana@gmail.com',status:'concluido',atualizadoEm,inicio,etapas:[],curtidas:c,salvos:1,eventos:[],posts:[]});
  const [g]=agruparContas([mk('r2',base+3*dia,base+3*dia,2),mk('r1',base+dia,base,1)],base+3.5*dia);
  assert.equal(g.dia,4);assert.equal(g.execucoes.length,2);assert.equal(g.curtidas,3);assert.equal(g.salvos,2);assert.equal(g.ultima.chave,'r2');
});
test('refazer o que falhou: cadastro incompleto volta como nova conta; conta existente só liga as etapas que falharam',()=>{
  const nova=registrosDoJob(job({email:'x@gmail.com',username:'x1',etapas:[et('cadastro','erro'),et('bio','pendente')]}));
  const p1=planoRefazer(nova);assert.equal(p1.modo,'nova');assert.deepEqual(p1.contas,[{email:'x@gmail.com',username:'x1'}]);
  const a=aplicarPlano({modo:'existente',bio:'Minha bio',navegar:true,curtir:true,contas:[]},p1);assert.equal(a.config.modo,'nova');assert.equal(a.config.username,'x1');assert.ok(!('senha' in a.config));
  const existente=registrosDoJob(job({etapas:[et('foto','concluido'),et('bio','concluido'),et('navegacao','erro'),et('story','pendente')]}));
  const p2=planoRefazer(existente);assert.equal(p2.modo,'existente');assert.equal(p2.username,'ana');
  const b=aplicarPlano({modo:'nova',bio:'Minha bio',navegar:false,curtir:true,salvarPosts:true,dm:true,profissional:true},p2,'data:image/png;base64,AAA');
  assert.equal(b.config.modo,'existente');assert.equal(b.config.navegar,true);assert.equal(b.config.publicarStory,true);assert.equal(b.config.dm,false);assert.equal(b.config.profissional,false);assert.equal(b.config.bio,'');assert.equal(b.foto,'');
  assert.equal(planoRefazer(registrosDoJob(job({status:'concluido',etapas:[et('bio','concluido')]}))),null);assert.equal(temFalha({status:'ativo',etapas:[et('bio','erro')]}),false);
});
test('painel de contas escapa textos, mostra o dia e só oferece "refazer" para quem falhou e não está ocupado',()=>{
  const reg={chave:'j1',username:'<img src=x>',email:'a"b@gmail.com',status:'concluido-com-erros',atualizadoEm:Date.now(),inicio:Date.now(),etapas:[et('dm','erro')],curtidas:1,salvos:0,eventos:[],posts:[]};
  let html=vHistoricoInstagram({historico:[reg],job:null},esc);assert.match(html,/Dia 1/);assert.match(html,/&lt;img src=x&gt;/);assert.doesNotMatch(html,/<img src=x>/);assert.match(html,/data-mat-auto="hist-refazer"/);assert.match(html,/data-mat-auto="hist-relatorio"/);
  html=vHistoricoInstagram({historico:[reg],job:{status:'ativo'}},esc);assert.match(html,/data-mat-auto="hist-refazer"[^>]*disabled/);
  assert.match(vHistoricoInstagram({historico:[]},esc),/Ainda não há execuções/);
});
test('console mostra o aviso vermelho de bloqueio e o botão de refazer quando há falha',()=>{
  const j={id:'j',username:'ana',status:'aguardando',nota:'x',tabId:1,etapa:'navegacao',segundoPlano:true,tempoSegundos:5,minutos:1,roladas:1,curtidas:0,salvos:0,atualizadoEm:1,etapas:[et('navegacao','executando')],eventos:[],posts:[],bloqueioInstagram:true};
  const html=vConsoleInstagram({job:j},esc);assert.match(html,/mat-console-alert/);assert.match(html,/O Instagram limitou esta atividade/);assert.doesNotMatch(html,/refazer-falhas/);
  const fim=vConsoleInstagram({job:{...j,status:'concluido-com-erros',etapas:[et('dm','erro')],bloqueioInstagram:false}},esc);assert.match(fim,/data-mat-auto="refazer-falhas"/);assert.doesNotMatch(fim,/mat-console-alert/);
});
import {configParaMaisUma} from '../public/js/maturador-previa.mjs';
test('criar mais uma reaproveita identidade e rotina, mantém e-mail e escolhe usuário novo',()=>{
 const config={modo:'nova',nome:'Carol',bio:'Minha bio',usuarioBase:'carol',inicioSequencia:8,profissional:true,navegar:true,publicarStory:true,storyId:'story',fotosFeed:['imagem'],quantas:5,contas:[{email:'a@gmail.com',username:'carol08',hydra:true,pulaLogin:true}]};
 const next=configParaMaisUma(config,'a@gmail.com',{provedor:'sirius'},new Set(['carol08','carol09']));
 assert.equal(next.contas[0].username,'carol10');assert.equal(next.contas[0].email,'a@gmail.com');assert.equal(next.bio,config.bio);assert.equal(next.storyId,config.storyId);assert.equal(next.fotosFeed,config.fotosFeed);assert.equal(next.quantas,1);assert.equal(next.dominioCompra,'sirius-gmail');assert.equal(config.usuarioBase,'carol');
 const reg={chave:'r',email:'a@gmail.com',username:'carol09',status:'concluido',atualizadoEm:Date.now(),etapas:[et('cadastro','concluido')],curtidas:0,salvos:0};
 assert.match(vHistoricoInstagram({historico:[reg]},esc),/data-mat-auto="hist-mais-uma"/);assert.match(vHistoricoInstagram({historico:[reg],job:{status:'ativo'}},esc),/data-mat-auto="hist-mais-uma"[^>]*disabled/);
});

import {contasParaEnvio} from '../public/js/maturador-previa.mjs';import {configPublicaMaturador} from '../public/js/maturador-autosave.mjs';
test('criar mais uma repetidas vezes preserva a base digitada e a numeração após salvar',()=>{let c={modo:'nova',nome:'Carol',usuarioBase:'carol_paiva.s0',inicioSequencia:8,contas:[{email:'prince@gmail.com',username:'carol_paiva.s0',hydra:true}]};const used=new Set(['carol_paiva.s0']);for(const expected of ['carol_paiva.s008','carol_paiva.s009','carol_paiva.s010','carol_paiva.s011']){c=configPublicaMaturador(configParaMaisUma(c,'prince@gmail.com',{provedor:'sirius'},used));assert.equal(c.usuarioBase,'carol_paiva.s0');assert.equal(c.username,expected);assert.equal(contasParaEnvio(c)[0].username,expected);used.add(expected);}});

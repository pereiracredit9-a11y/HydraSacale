import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {UserWorkspace,configCampanha,perfilRanking} from '../lib/user-workspace.mjs';
import {variarLegenda} from '../public/js/caption-variations.mjs';
import {novoProgressoClonagem,atualizarProgressoClonagem} from '../public/js/profile-clone-progress.mjs';
import {vRanking} from '../public/js/growth-tools.mjs';

test('spintax e sinônimos mantêm escolha estável e preservam links e menções',()=>{
  const op={spintax:true,sinonimos:true,seed:'conta/post',dicionarioTexto:'dia = momento|instante'};
  const text='{Olá|Oi} {pessoal|{turma|galera}}! Confira o dia https://site.test/confira @confira #confira';
  const a=variarLegenda(text,op);assert.equal(a,variarLegenda(text,op));assert.doesNotMatch(a,/[{}|]/);assert.match(a,/https:\/\/site.test\/confira @confira #confira/);
  assert.equal(variarLegenda(text),text);
  assert.ok(new Set(Array.from({length:15},(_,i)=>variarLegenda('{a|b|c|d}',{spintax:true,seed:i}))).size>1);
});
test('perfil público e campanha rejeitam configurações inválidas',()=>{
  assert.throws(()=>perfilRanking({foto:'https://site/avatar.png'}));assert.throws(()=>perfilRanking({arroba:'<script>'}));
  assert.throws(()=>configCampanha({videos:['../segredo.mp4'],destinos:['a/b'],modo:'agora'}));
  assert.throws(()=>configCampanha({videos:['a.mp4'],destinos:['a/b'],modo:'agendar',inicio:'2026-02-31T10:00'}));
  assert.deepEqual(configCampanha({videos:['a.mp4','a.mp4'],destinos:['a/b'],modo:'agora'}).videos,['a.mp4']);
});
test('ranking Top 10 ordena três critérios, omite ausentes e respeita privacidade',async t=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'growth-test-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const w=new UserWorkspace({cloud:false,base:{dados:root}}),dia='2026-11-19';
  for(let i=0;i<12;i++){await w.salvarPerfil('user-'+i,{nick:'Pessoa '+i,participar:true});await w.salvarMetricas('user-'+i,[{viewsHoje:i,posts:20-i}],dia,i);}
  await w.salvarPerfil('private',{nick:'Privado',participar:false});await w.salvarMetricas('private',[{viewsHoje:9999,posts:9999}],dia,9999);
  await w.salvarPerfil('unknown',{nick:'Sem dados',participar:true});await w.salvarMetricas('unknown',[{viewsHoje:null,posts:null}],dia,15);
  const views=await w.ranking(dia,'user-11');assert.equal(views.length,10);assert.equal(views[0].valor,11);assert.equal(views[0].meu,true);assert.equal(views.at(-1).posicao,10);assert.ok(!views.some(r=>r.nick==='Privado'||r.nick==='Sem dados'));assert.ok(!('owner' in views[0]));
  assert.equal((await w.ranking(dia,'user-0','posts'))[0].valor,20);assert.equal((await w.ranking(dia,'user-0','contas'))[0].valor,15);
  assert.deepEqual(await w.ranking('2026-11-20','user-0'),[]);await assert.rejects(w.ranking(dia,'user-0','evil'));
});
test('campanhas são isoladas por dono e não permitem alterar envio iniciado',async t=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'campaign-test-'));t.after(()=>rm(root,{recursive:true,force:true}));const w=new UserWorkspace({cloud:false,base:{dados:root}});
  const c=await w.campanha('a',{nome:'Minha campanha',config:{videos:['a.mp4'],destinos:['i/a'],modo:'agora'}});
  assert.deepEqual(await w.campanhas('b'),[]);await assert.rejects(w.campanha('b',{id:c.id}),e=>e.status===404);
  await w.campanha('a',{id:c.id,status:'em-andamento',resultados:[]});await assert.rejects(w.campanha('a',{id:c.id,config:c.config}));
});
test('progresso não duplica conclusão e distingue origens e contas',()=>{
  const p=novoProgressoClonagem(3),e={chave:'i/a/fonte1/post',postId:'1',resultado:'enviado'};atualizarProgressoClonagem(p,e);atualizarProgressoClonagem(p,e);assert.equal(p.concluidos,1);
  atualizarProgressoClonagem(p,{...e,chave:'i/a/fonte2/post',resultado:'erro'});atualizarProgressoClonagem(p,{...e,chave:'i/b/fonte1/post',resultado:'existente'});assert.equal(p.concluidos,3);assert.equal(p.falhas,1);assert.equal(p.existentes,1);
  assert.match(vRanking(),/Placar ao vivo/);assert.match(vRanking(),/data-periodo="semana"/);assert.match(vRanking(),/data-growth="salvarPerfil"/);
});

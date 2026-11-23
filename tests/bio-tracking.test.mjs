import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {BioGrowth} from '../lib/bio-growth.mjs';
import {vClientesBio} from '../public/js/bio-clients-v2.mjs';
import {vBioPriv} from '../public/js/bio-editor.mjs';
import {validarBio} from '../lib/bio-priv.mjs';
import {vMetadadosVideo} from '../public/js/video-metadata-options.mjs';
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
test('Pix gerado e copiado têm eventos e funil separados dos cliques e do mapa',async t=>{
  const dados=await mkdtemp(path.join(os.tmpdir(),'foxpriv-calor-'));t.after(()=>rm(dados,{recursive:true,force:true}));
  const g=new BioGrowth({cloud:false,base:{dados}}),row={id:randomUUID(),usuario_id:'dono',config:{botoes:[{id:'plano1'}],rastreamento:{ativo:true,mapaCalor:true}}},visitante=randomUUID();
  const event=(tipo,alvo,x=40,y=50)=>({id:randomUUID(),tipo,alvo,tela:'mobile',x,y,x2:45,y2:30,profundidade:75});
  const eventos=[event('visita','pagina'),event('checkout','botao-plano1'),event('checkout','pix-gerado-plano1'),event('checkout','pix-copiado-plano1'),event('arraste','pagina'),event('rolagem','pagina')];
  await g.eventos(row,{visitante,eventos});await g.eventos(row,{visitante,eventos}); // retry não duplica eventos
  const d=await g.painel('dono',row.id,'mobile');assert.equal(d.resumo.visitantes,1);assert.equal(d.resumo.planos,1);assert.equal(d.resumo.pixGerados,1);assert.equal(d.resumo.pixCopiados,1);assert.equal(d.resumo.cliques,1);assert.equal(d.calor.length,2);assert.equal(d.calor[0].x,40);assert.equal(d.funil.pixGerados,1);
  assert.equal((await g.painel('outro',row.id)).resumo.visitantes,0);
  const html=vClientesBio({clientes:{...d,pagina:{botoes:[{id:'plano1',titulo:'Plano teste'}]}}},esc);assert.ok(html.includes('Pix gerados'));assert.ok(html.includes('clientesHeatType'));assert.ok(html.includes('não confirma pagamento'));assert.ok(!html.includes('copia e cola do banco'));
});
test('sem mapa de calor não grava coordenadas; contagem de etapas continua funcionando',async t=>{
  const dados=await mkdtemp(path.join(os.tmpdir(),'foxpriv-calor-off-'));t.after(()=>rm(dados,{recursive:true,force:true}));const g=new BioGrowth({cloud:false,base:{dados}}),row={id:randomUUID(),usuario_id:'dono',config:{botoes:[],rastreamento:{ativo:true,mapaCalor:false}}};await g.eventos(row,{visitante:randomUUID(),eventos:[{tipo:'clique',alvo:'pagina',tela:'mobile',x:33,y:66}]});const d=await g.painel('dono',row.id);assert.equal(d.resumo.cliques,1);assert.equal(d.calor[0].x,0);assert.equal(d.calor[0].y,0);
});
test('editor concentra a prévia e agrupa ajustes; seletor de aparelho é um controle nativo visível',()=>{
  const c=validarBio({nome:'Ana',slug:'perfil-teste',usuario:'ana',botoes:[]}),html=vBioPriv({bioPriv:{rascunho:c}},esc);assert.ok(html.includes('data-bio-tab="pagina"'));assert.ok(html.includes('data-bio-panel="ajustes" hidden'));assert.ok(html.includes('Prévia editável'));assert.ok(html.includes('bio-design-canvas'));assert.ok(!html.includes('bio-editor-grade'));
  const meta=vMetadadosVideo({},'Campanha');assert.match(meta,/<select[^>]*data-np-meta-aparelho="Campanha"/);assert.doesNotMatch(meta,/<select[^>]*hidden/);assert.ok(meta.includes('iPhone 17'));assert.ok(!meta.includes('meta-picker'));
});
test('trilha por visitante: toques, arraste e rolagem em ordem, só do dispositivo escolhido',async t=>{
  const dados=await mkdtemp(path.join(os.tmpdir(),'foxpriv-trilha-'));t.after(()=>rm(dados,{recursive:true,force:true}));
  const g=new BioGrowth({cloud:false,base:{dados}}),row={id:randomUUID(),usuario_id:'dono',config:{botoes:[{id:'plano1'}],rastreamento:{ativo:true,mapaCalor:true}}},a=randomUUID(),b=randomUUID();
  const ev=(tipo,alvo,tela='mobile',x=10,y=20,p=0)=>({id:randomUUID(),tipo,alvo,tela,x,y,x2:60,y2:70,profundidade:p});
  await g.eventos(row,{visitante:a,eventos:[ev('visita','pagina'),ev('clique','pagina','mobile',30,40),ev('arraste','pagina','mobile',20,30),ev('rolagem','pagina','mobile',0,0,75),ev('clique','pagina','desktop',5,5)]});
  await g.eventos(row,{visitante:b,eventos:[ev('clique','pagina','mobile',50,50)]});
  const d=await g.painel('dono',row.id,'mobile');
  assert.deepEqual(d.trilhas[a].map(e=>e.tipo),['visita','clique','arraste','rolagem']);
  assert.equal(d.trilhas[a][3].p,75);assert.equal(d.trilhas[b].length,1);
  const html=vClientesBio({clientesFoco:a,clientes:{...d,pagina:{botoes:[]}}},esc);assert.ok(html.includes('clienteMapaSair'));assert.ok(html.includes('movimentos neste dispositivo'));
});

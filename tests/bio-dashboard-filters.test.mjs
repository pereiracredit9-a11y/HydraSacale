import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {janelaPainel,BioGrowth} from '../lib/bio-growth.mjs';
import {funilBio} from '../lib/bio-funnel.mjs';
import {regiaoRequisicao,BioRegions} from '../lib/bio-regions.mjs';
import {normalizarBoasVindas,vPresentePix} from '../public/js/bio-welcome.mjs';
import {validarMimo} from '../lib/bio-mimo.mjs';
test('ontem e dia escolhido respeitam a meia-noite de Brasília e datas inválidas não quebram a consulta',()=>{
 const agora=Date.parse('2026-11-27T02:00:00Z');
 assert.deepEqual(janelaPainel('ontem',agora),{periodo:'ontem',rotulo:'Ontem',desde:'2026-11-25T03:00:00.000Z',ate:'2026-11-26T03:00:00.000Z'});
 assert.equal(janelaPainel('2026-11-20',agora).ate,'2026-11-21T03:00:00.000Z');
 assert.equal(janelaPainel('2026-02-31',agora).periodo,'30d');
});
test('funil aceita pagamento por QR sem cópia e não mistura pessoas de outra página',()=>{
 const ev=[{pagina_id:'p',visitante:'a',tipo:'visita',alvo:'pagina'}];
 const pedidos=[{pagina_id:'p',visitante:'a',status:'paid'},{pagina_id:'p',visitante:'b',status:'waiting'}];
 const f=funilBio(ev,pedidos);assert.deepEqual([f.visitas,f.planos,f.pixGerados,f.pixCopiados,f.pagos],[2,2,2,0,1]);
});
test('dashboard exclui pedidos de teste e avulsos e aplica o limite superior de ontem',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'priv-filtros-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 await fs.writeFile(path.join(dir,'bio-paginas.json'),JSON.stringify([{id:'p',usuario_id:'u',ativa:true,config:{}}]));
 const jan=janelaPainel('ontem'),ped=(extra={})=>({pagina_id:'p',visitante:'a',status:'paid',centavos:1000,criado_em:jan.desde,...extra});
 const d=await new BioGrowth({cloud:false,base:{dados:dir}}).dashboard('u','ontem',[ped(),ped({pagina_id:null}),ped({ambiente:'teste'}),ped({criado_em:jan.ate}),ped({pagina_id:'outra'})]);
 assert.equal(d.pagamentos.pagos,1);assert.equal(d.pagamentos.receitaCentavos,1000);assert.equal(d.funil.pagos,1);assert.equal(d.serie.length,1);
});
test('região vem do proxy confiável e o resumo não expõe identificadores do visitante',async t=>{
 const headers={'x-vercel-ip-country':'BR','x-vercel-ip-country-region':'SP','x-vercel-ip-city':'S%C3%A3o%20Paulo','x-vercel-ip-latitude':'-23.55','x-vercel-ip-longitude':'-46.63'};
 assert.equal(regiaoRequisicao(headers,false),null);const geo=regiaoRequisicao(headers,true);assert.equal(geo.cidade,'São Paulo');assert.equal(geo.latitude,-24);
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'priv-geo-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));const g=new BioRegions({cloud:false,base:{dados:dir}});
 await g.registrar({id:'p',usuario_id:'u'},'visitante-secreto',geo);await g.registrar({id:'p',usuario_id:'u'},'visitante-secreto',geo);
 const d=await g.resumo('u',janelaPainel('24h'),[{pagina_id:'p',visitante:'visitante-secreto',status:'paid',centavos:1700},{pagina_id:'p',visitante:'outro',status:'paid'}]);
 assert.equal(d.lista[0].visitantes,1);assert.equal(d.lista[0].pagos,1);assert.equal(d.semRegiao,1);assert.ok(!JSON.stringify(d).includes('visitante-secreto'));
 assert.equal((await g.resumo('outro',janelaPainel('24h'))).lista.length,0);
});
test('WhatsApp ativo sem número completo mostra mensagem e preserva prefixo sem link inválido',()=>{
 assert.equal(normalizarBoasVindas().numero,'551193');const html=vPresentePix({});assert.match(html,/bio-pix-presente/);assert.match(html,/Finalize o pagamento/);assert.doesNotMatch(html,/wa.me/);
 const pronto=vPresentePix({boasVindas:{numero:'5511999999999',pixTexto:'Meu texto'}});assert.match(pronto,/Meu texto/);assert.match(pronto,/data-bio-presente-contato hidden/);assert.equal(vPresentePix({boasVindas:{pixAtivo:false}}),'');
});
test('um código Pix não é aceito como recado',()=>{assert.throws(()=>validarMimo({mimo:{ativo:true}},{centavos:499,mensagem:'00020101021226990014br.gov.bcb.pix'}),/não aceita código Pix/);});
test('período vai da meia-noite do primeiro dia até o fim do último, em Brasília',async t=>{
 assert.deepEqual(janelaPainel('2026-11-06..2026-11-20'),{periodo:'2026-11-06..2026-11-20',rotulo:'De 06/11/2026 a 20/11/2026',desde:'2026-11-06T03:00:00.000Z',ate:'2026-11-21T03:00:00.000Z'});
 for(const ruim of ['2026-11-20..2026-11-06','2026-02-31..2026-03-02','2024-01-01..2026-11-20','2026-11-06..'])assert.equal(janelaPainel(ruim).periodo,'30d',ruim);
 const dados=await fs.mkdtemp(path.join(os.tmpdir(),'priv-periodo-'));t.after(()=>fs.rm(dados,{recursive:true,force:true}));
 const ev=(visitante,criado_em)=>({usuario_id:'u',pagina_id:'p',visitante,tipo:'visita',alvo:'pagina',tela:'mobile',criado_em});
 await fs.writeFile(path.join(dados,'bio-clientes.json'),JSON.stringify({leads:[],eventos:[ev('antes','2026-11-06T02:59:59.000Z'),ev('inicio','2026-11-06T03:00:00.000Z'),ev('fim','2026-11-21T02:59:59.000Z'),ev('depois','2026-11-21T03:00:00.000Z')]}));
 const d=await new BioGrowth({cloud:false,base:{dados}}).dashboard('u','2026-11-06..2026-11-20');
 assert.equal(d.periodo,'2026-11-06..2026-11-20');assert.equal(d.clientes.visitantes,2);assert.equal(d.serie.length,15);assert.equal(d.serie[0].dia,'2026-11-06');assert.equal(d.serie.at(-1).dia,'2026-11-20');
});

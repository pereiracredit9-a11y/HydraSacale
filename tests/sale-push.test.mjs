import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createECDH,randomBytes} from 'node:crypto';
import {SalePush} from '../lib/sale-push.mjs';
import {SalePushStore} from '../lib/sale-push-store.mjs';
import {gravarJSON} from '../lib/util.mjs';
import {configVendaPush,textoVendaPush,MODELOS_VENDA,diaResumoVenda} from '../lib/sale-push-models.mjs';
const owner='owner-a';
const sub=(suffix='a')=>{const ec=createECDH('prime256v1');ec.generateKeys();return{endpoint:'https://web.push.apple.com/'+suffix,keys:{p256dh:ec.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')}};};
async function fixture(t){const dados=await mkdtemp(path.join(os.tmpdir(),'venda-push-'));t.after(()=>rm(dados,{recursive:true,force:true}));const m={base:{dados},cloud:false,env:{SITE_URL:'https://example.com'},segredo:async()=> 'segredo-de-fixture-com-32-caracteres'};let clock=Date.parse('2026-11-25T19:00:00-03:00'),erro=null;const enviados=[],s=new SalePush(m,{agora:()=>clock,identidade:async()=>({publicKey:'B'+'a'.repeat(86)}),enviar:async(subscription,payload)=>{if(erro)throw Object.assign(Error('falha'),{status:erro});enviados.push({subscription,payload});}});const escrever=async(pedidos=[],tg=[])=>{await gravarJSON(path.join(dados,'pagamentos-nxgate.json'),{integracoes:[{id:'nx-a',usuario_id:owner,provedor:'nxgate'},{id:'nx-b',usuario_id:'owner-b',provedor:'nxgate'}],pedidos,eventos:[]});await gravarJSON(path.join(dados,'telegram-bots.json'),{pedidos:tg});};await escrever();const venda=(id,centavos=1990,extra={})=>({id,usuario_id:owner,integracao_id:'nx-a',transaction_id:'tx-'+id,status:'paid',ambiente:'producao',centavos,titulo:'1 mês',pago_em:'2026-11-25T18:00:00-03:00',criado_em:'2026-11-25T17:00:00-03:00',...extra});return{s,m,enviados,escrever,venda,agora:v=>clock=Date.parse(v),erro:v=>erro=v};}
test('padrão desligado; ao ligar recupera vendas antigas, externas e Telegram, com valor e sem duplicar transações',async t=>{
 const f=await fixture(t);assert.equal((await f.s.status(owner)).ativo,false);await f.s.assinar(owner,sub());
 const antiga=f.venda('antiga',990,{pago_em:'2020-01-01T10:00:00Z'}),hoje=f.venda('hoje',1990);
 await f.escrever([antiga,hoje,f.venda('sandbox',999,{ambiente:'sandbox'}),f.venda('pendente',888,{status:'waiting'}),f.venda('outro',777,{usuario_id:'owner-b',integracao_id:'nx-b'})],[{...hoje,id:'tg-duplicado'},f.venda('tg',499)]);
 await f.s.registrar(hoje);assert.equal(f.enviados.length,0);
 const r=await f.s.salvar(owner,{ativo:true,instagram:'@renato'});assert.equal(r.fila.enviadas,3);assert.equal(f.enviados.length,3);
 assert.match(f.enviados[0].payload.title,/9,90/);assert.match(f.enviados[1].payload.body,/@renato/);
 await f.s.recuperar(owner);await f.s.entregar(owner);assert.equal(f.enviados.length,3);
});
test('cinco textos alternam, mantêm valor real e continuam após o quinto; um webhook concorrente avisa uma vez',async t=>{
 const f=await fixture(t);await f.s.assinar(owner,sub());await f.s.salvar(owner,{ativo:true});
 for(let i=0;i<6;i++)await f.s.registrar(f.venda('venda-'+i,1234));
 await Promise.all([f.s.entregar(owner),f.s.entregar(owner)]);assert.equal(f.enviados.length,6);
 for(let i=0;i<6;i++)assert.equal(f.enviados[i].payload.title,textoVendaPush(MODELOS_VENDA[i%5],{centavos:1234}).title);
 await Promise.all([f.s.registrar(f.venda('duplicada')),f.s.registrar(f.venda('duplicada'))]);await Promise.all([f.s.entregar(owner),f.s.entregar(owner)]);assert.equal(f.enviados.length,7);
});
test('preferência desligada pausa a fila; ao religar os avisos pendentes voltam sem repetir os enviados',async t=>{
 const f=await fixture(t);await f.s.assinar(owner,sub());await f.s.salvar(owner,{ativo:true});await f.s.registrar(f.venda('aguardando'));await f.s.salvar(owner,{ativo:false});await f.s.entregar(owner);assert.equal(f.enviados.length,0);
 await f.s.salvar(owner,{ativo:true});assert.equal(f.enviados.length,1);await f.s.salvar(owner,{ativo:true});assert.equal(f.enviados.length,1);
});
test('falha transitória permanece na fila; assinatura expirada é removida; assinatura pertence ao último usuário conectado',async t=>{
 const f=await fixture(t),aparelho=sub();await f.s.assinar(owner,aparelho);await f.s.salvar(owner,{ativo:true});await f.s.registrar(f.venda('retry'));f.erro(503);await f.s.entregar(owner);assert.equal((await f.s.status(owner)).fila.pendentes,1);
 f.erro(null);f.agora('2026-11-25T19:02:00-03:00');await f.s.entregar(owner);assert.equal(f.enviados.length,1);
 await f.s.registrar(f.venda('expirada'));f.erro(410);await f.s.entregar(owner);assert.equal((await f.s.status(owner)).dispositivos,0);
 f.erro(null);await f.s.assinar(owner,aparelho);await f.s.registrar(f.venda('troca'));await f.s.assinar('owner-b',aparelho);await f.s.entregar(owner);assert.equal(f.enviados.length,1);
});
test('resumo só depois das 20h em Brasília, soma até 20h e não duplica no mesmo dia',async t=>{
 const f=await fixture(t);await f.s.assinar(owner,sub());await f.escrever([f.venda('ate20',1000,{pago_em:'2026-11-25T19:59:00-03:00'}),f.venda('depois20',2000,{pago_em:'2026-11-25T20:01:00-03:00'})]);await f.s.salvar(owner,{ativo:true});assert.equal(f.enviados.filter(x=>x.payload.tag.startsWith('resumo:')).length,0);
 f.agora('2026-11-25T20:02:00-03:00');await f.s.resumo(owner);await f.s.entregar(owner);let res=f.enviados.filter(x=>x.payload.tag.startsWith('resumo:'));assert.equal(res.length,1);assert.match(res[0].payload.title,/10,00/);assert.match(res[0].payload.body,/1 vendas/);
 await f.s.resumo(owner);await f.s.entregar(owner);assert.equal(f.enviados.filter(x=>x.payload.tag.startsWith('resumo:')).length,1);
 assert.deepEqual(diaResumoVenda(Date.parse('2026-11-25T23:00:00Z')),{dia:'2026-11-25',hora:20});
});
test('textos personalizados escapam para texto simples e não inventam @ ou faturamento',()=>{
 const c=configVendaPush({instagram:'@minha_conta',modelos:[{titulo:'Chegou {valor}!',corpo:'{instagram} vendeu.'}]});assert.equal(c.modelos.length,5);assert.deepEqual(textoVendaPush(c.modelos[0],{centavos:1500,instagram:c.instagram}),{title:'Chegou R$ 15,00!',body:'@minha_conta vendeu.'});assert.equal(configVendaPush().ativo,false);
});
test('consulta de histórico na nuvem percorre mais de 1000 vendas e isola o proprietário',async()=>{
 const total=1505,ownerId='owner-a',consultas=[];const m={cloud:true,base:{dados:'unused'},db:{from:table=>{let de=0,ate=999;const q={select(){return q;},eq(k,v){consultas.push([table,k,v]);return q;},order(){return q;},range(a,b){de=a;ate=b;return q;},then(resolve){const data=table==='estudio_pagamento_integracoes'?[{id:'nx-a',usuario_id:ownerId}]:table==='estudio_telegram_pedidos'?[]:Array.from({length:total},(_,i)=>({id:String(i),usuario_id:ownerId,integracao_id:'nx-a',status:'paid',ambiente:'producao',centavos:100,pago_em:'2026-01-01'})).slice(de,ate+1);return Promise.resolve({data,error:null}).then(resolve);}};return q;}}};
 const rows=await new SalePushStore(m).historico(ownerId);assert.equal(rows.length,total);assert.ok(consultas.filter(x=>x[0]==='estudio_pagamento_pedidos'&&x[1]==='usuario_id').every(x=>x[2]===ownerId));
});
test('reenviar avisa de novo as vendas já notificadas, uma vez por venda, e diz quantas achou',async t=>{
 const f=await fixture(t);await f.s.assinar(owner,sub());
 await f.escrever([f.venda('a',1000,{pago_em:'2020-01-01T10:00:00Z'}),f.venda('b',2000)],[]);
 await f.s.salvar(owner,{ativo:true});assert.equal(f.enviados.length,2);
 await f.s.recuperar(owner);await f.s.entregar(owner);assert.equal(f.enviados.length,2);
 const r=await f.s.reenviar(owner);assert.equal(r.vendas,2);assert.equal(f.enviados.length,4);
 const r2=await f.s.reenviar(owner);assert.equal(r2.vendas,2);assert.equal(f.enviados.length,6);
});
test('reenviar sem aparelho conectado explica o que fazer',async t=>{
 const f=await fixture(t);await assert.rejects(f.s.reenviar(owner),/Ative as notificações/);
});

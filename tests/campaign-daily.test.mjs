import test from 'node:test';
import assert from 'node:assert/strict';
import {resumoLimiteDiario,ajustarLimiteDiario} from '../lib/campaign-daily.mjs';
import {ContentLibrary} from '../lib/content-library.mjs';
import {vLimitesDiarios,decidirLimiteDiario} from '../public/js/campaign-daily-view.mjs';
const AGORA=Date.parse('2026-12-03T23:30:00Z'),DESTINO='i/ana';
function fixture({quantidade=12,publicados=12,futuros=5}={}){
 const c={id:'camp',status:'agendada',rodada:1,rotina:{quantidade,intervalo:60},destinos:[DESTINO,'i/bia'],agenda:{[DESTINO]:[],'i/bia':['2026-12-04T08:00']}};
 const items=new Map(),chamadas=[];
 for(let n=0;n<publicados;n++)items.set('p'+n,{id:'p'+n,status:'publicado',quando:'2026-12-03T'+String(8+n%12).padStart(2,'0')+':00',zernio:{postId:'original-p'+n},importacao:{fonte:'campanha_camp'}});
 for(let n=0;n<futuros;n++){const quando='2026-12-04T'+String(8+n).padStart(2,'0')+':00';c.agenda[DESTINO].push(quando);items.set('f'+n,{id:'f'+n,status:'agendado',quando,zernio:{postId:'original-f'+n},importacao:{fonte:'campanha_camp'}});}
 const e={config:async()=>({fuso:'America/Sao_Paulo'}),itens:{listar:async()=>structuredClone([...items.values()]),ler:async id=>structuredClone(items.get(id)),salvar:async it=>items.set(it.id,structuredClone(it))},agendar:async(id,o)=>{assert.equal(o.somenteAtualizar,true);assert.equal(o.agora,false);chamadas.push([id,o.quando,items.get(id).zernio.postId]);items.get(id).quando=o.quando;}};
 const b={destino:DESTINO,modo:'agora',dia:'2026-12-03',marco:publicados},options={agora:()=>AGORA};
 return {c,e,items,chamadas,b,options};
}
test('limite confirmado por conta, respeita sua quantidade e não usa só o relógio',async()=>{
 const f=fixture({publicados:11});assert.equal(resumoLimiteDiario(f.c,DESTINO,[...f.items.values()],{agora:AGORA}).atingido,false);
 f.items.set('p11',{id:'p11',status:'publicado',quando:'2026-12-03T19:00',importacao:{fonte:'campanha_camp'}});
 assert.equal(resumoLimiteDiario(f.c,DESTINO,[...f.items.values()],{agora:AGORA}).atingido,true);
 f.c.preferencias={[DESTINO]:{personalizar:true,rotina:{quantidade:15}}};assert.equal(resumoLimiteDiario(f.c,DESTINO,[...f.items.values()],{agora:AGORA}).limite,15);
 assert.equal(resumoLimiteDiario(f.c,DESTINO,[...f.items.values()],{agora:AGORA}).atingido,false);
 f.c.rodada=2;assert.equal(resumoLimiteDiario(f.c,DESTINO,[...f.items.values()],{agora:AGORA}).publicadas,0);
});
test('fuso e dia: ontem não conta; campanha concluída não oferece outro ciclo',()=>{
 const f=fixture();assert.equal(resumoLimiteDiario(f.c,DESTINO,[...f.items.values()],{agora:Date.parse('2026-12-04T03:01Z')}).publicadas,0);
 assert.equal(resumoLimiteDiario(f.c,DESTINO,[...f.items.values()].filter(i=>i.status==='publicado'),{agora:AGORA}).atingido,false);
});
test('continuar agora atualiza os mesmos IDs, preserva intervalo e não altera outra conta ou fonte',async()=>{
 const f=fixture();f.items.set('fora',{id:'fora',status:'agendado',quando:'2026-12-04T08:00',zernio:{postId:'fora'},importacao:{fonte:'outra'}});const bia=structuredClone(f.c.agenda['i/bia']);
 const r=await ajustarLimiteDiario(f.e,f.c,DESTINO,f.b,f.options);
 assert.equal(r.pendentes,0);assert.deepEqual(f.chamadas.map(c=>c[1]),['2026-12-03T20:36','2026-12-03T21:36','2026-12-03T22:36','2026-12-03T23:36','2026-12-04T00:36']);
 assert.ok(f.chamadas.every(([id,,pid])=>pid==='original-'+id));assert.deepEqual(f.c.agenda[DESTINO],f.chamadas.map(c=>c[1]));assert.deepEqual(f.c.agenda['i/bia'],bia);assert.equal(f.items.get('fora').quando,'2026-12-04T08:00');
 await ajustarLimiteDiario(f.e,f.c,DESTINO,f.b,f.options);assert.equal(f.chamadas.length,5,'resposta repetida não reagenda de novo');
 assert.equal(resumoLimiteDiario(f.c,DESTINO,[...f.items.values()],{agora:AGORA}).atingido,false);
});
test('continuar em 24 horas: 24h reais no fuso da conta e espaçamento mantido',async()=>{
 const f=fixture();await ajustarLimiteDiario(f.e,f.c,DESTINO,{...f.b,modo:'24h'},f.options);
 assert.equal(f.chamadas[0][1],'2026-12-04T20:30');assert.equal(f.chamadas[1][1],'2026-12-04T21:30');assert.equal(f.c.limitesDiarios[DESTINO].estado,'concluido');
});
test('lotes retomam sem deslocar duas vezes nem perder a agenda original',async()=>{
 const f=fixture({futuros:5});let saves=0;const options={...f.options,maxItens:2,salvar:async()=>saves++};
 assert.equal((await ajustarLimiteDiario(f.e,f.c,DESTINO,f.b,options)).pendentes,3);
 assert.equal((await ajustarLimiteDiario(f.e,f.c,DESTINO,f.b,options)).pendentes,1);
 assert.equal((await ajustarLimiteDiario(f.e,f.c,DESTINO,f.b,options)).pendentes,0);
 assert.equal(f.chamadas.length,5);assert.equal(new Set(f.chamadas.map(c=>c[0])).size,5);assert.ok(saves>=4);assert.deepEqual(f.c.agenda[DESTINO],f.chamadas.map(c=>c[1]));
});
test('erro do provedor permite tentar o mesmo ID; decisão conflitante não sobrescreve operação',async()=>{
 const f=fixture(),real=f.e.agendar;let n=0;
 f.e.agendar=async(id,o)=>{if(++n===2)throw Error('Falha temporária');return real(id,o);};
 const r=await ajustarLimiteDiario(f.e,f.c,DESTINO,f.b,f.options);assert.match(r.erro,/temporária/);assert.equal(r.pendentes,4);
 await assert.rejects(ajustarLimiteDiario(f.e,f.c,DESTINO,{...f.b,modo:'24h'},f.options),/andamento/);
 f.e.agendar=real;assert.equal((await ajustarLimiteDiario(f.e,f.c,DESTINO,f.b,f.options)).pendentes,0);assert.equal(f.chamadas.length,5);
});
test('checkpoint falha antes de qualquer mudança externa; não confirma uma decisão incompleta',async()=>{
 const f=fixture();await assert.rejects(ajustarLimiteDiario(f.e,f.c,DESTINO,f.b,{...f.options,checkpoint:async()=>{throw Error('Revisão mudou');}}),/Revisão/);assert.equal(f.chamadas.length,0);assert.equal(f.c.limitesDiarios[DESTINO].estado,'ajustando');
});
test('retomada após horas recoloca somente os pendentes no futuro, conservando os IDs',async()=>{
 const f=fixture();await ajustarLimiteDiario(f.e,f.c,DESTINO,f.b,{...f.options,maxItens:1});
 const r=await ajustarLimiteDiario(f.e,f.c,DESTINO,f.b,{...f.options,agora:()=>AGORA+5*3600000});assert.equal(r.pendentes,0);assert.equal(f.chamadas.length,5);assert.equal(f.chamadas[1][1],'2026-12-04T01:36');
});
test('não aceita um marco forjado, ciclo incompleto ou publicação em andamento',async()=>{
 const f=fixture();await assert.rejects(ajustarLimiteDiario(f.e,f.c,DESTINO,{...f.b,marco:24},f.options),/confirmado/);
 f.items.get('f0').status='publicando';await assert.rejects(ajustarLimiteDiario(f.e,f.c,DESTINO,f.b,f.options),/andamento/);assert.equal(f.chamadas.length,0);
});
test('API de campanha isola dono, conta de destino, estado e dados da decisão',async()=>{
 const f=fixture(),dados=new Map([['alice',[f.c]]]),lib=new ContentLibrary({ler:async(_k,o,d)=>structuredClone(dados.get(o)||d),salvar:async(_k,o,d)=>dados.set(o,structuredClone(d))},null);let calls=0;const operar=async()=>{calls++;return {};};
 await assert.rejects(lib.diario('bob','camp',f.b,operar),/não encontrada/);
 await assert.rejects(lib.diario('alice','camp',{...f.b,destino:'i/terceiro'},operar),/parte da campanha/);
 await assert.rejects(lib.diario('alice','camp',{...f.b,marco:-1},operar),/inválida/);assert.equal(calls,0);
 await lib.diario('alice','camp',f.b,async(c,key,salvar)=>ajustarLimiteDiario(f.e,c,key,f.b,{...f.options,salvar}));
 assert.equal(dados.get('alice')[0].limitesDiarios[DESTINO].estado,'concluido');
 const l=await lib.diario('alice','camp',null,async(_c,k)=>{if(k==='i/bia')throw Error('Reconecte');return {atingido:true};});assert.equal(l.contas.length,2);assert.equal(l.contas[1].erro,'Reconecte');
 dados.get('alice')[0].status='parada';await assert.rejects(lib.diario('alice','camp',f.b,operar),/andamento/);
});
test('painel exibe as duas escolhas por conta, bloqueia cliques durante envio e escapa nomes',()=>{
 const f=fixture(),r=resumoLimiteDiario(f.c,DESTINO,[...f.items.values()],{agora:AGORA}),html=vLimitesDiarios(f.c,{contas:[r]},[{integracao:'i',conta:'ana',usuario:'<script>'}],true);
 assert.match(html,/Limite diário alcançado/);assert.match(html,/Continuar agora/);assert.match(html,/Continuar em 24 horas/);assert.match(html,/&lt;script&gt;/);assert.equal(html.includes('<script>'),false);assert.equal((html.match(/ disabled/g)||[]).length,2);
});
test('painel conclui lotes e para ao trocar sessão ou receber erro, sem repetir indefinidamente',async()=>{
 let n=0;await decidirLimiteDiario({id:'camp'},{},async()=>({pendentes:++n<3?1:0}));assert.equal(n,3);
 await assert.rejects(decidirLimiteDiario({id:'camp'},{},async()=>{throw Error('Não deve chamar');},{vigente:()=>false}),/sessão mudou/);
 n=0;await assert.rejects(decidirLimiteDiario({id:'camp'},{},async()=>{n++;return {pendentes:2,erro:'Falha no provedor'};}),/Falha no provedor/);assert.equal(n,1);
});
test('conta nova: limite diário efetivo segue a rampa de aquecimento',()=>{
 const f=fixture({publicados:0,quantidade:12});
 const nova=resumoLimiteDiario(f.c,DESTINO,[...f.items.values()],{agora:AGORA,idadeMs:0});
 assert.equal(nova.limite,1);assert.equal(nova.limiteConfigurado,12);assert.equal(nova.aquecimento,1);
 const veteran=resumoLimiteDiario(f.c,DESTINO,[...f.items.values()],{agora:AGORA,idadeMs:30*86400000});
 assert.equal(veteran.limite,12);assert.equal(veteran.aquecimento,undefined);
 f.c.preferencias={[DESTINO]:{personalizar:true,rotina:{quantidade:1}}};
 assert.equal(resumoLimiteDiario(f.c,DESTINO,[...f.items.values()],{agora:AGORA,idadeMs:6*86400000}).limite,1);
});

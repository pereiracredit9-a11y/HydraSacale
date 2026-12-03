import test from 'node:test';
import assert from 'node:assert/strict';
import {criarRascunhoImportado,finalizarImportacao,agendarLoteImportado} from '../lib/profile-import.mjs';
import {montarPlano,executarPlano} from '../public/js/profile-batch.mjs';

// DOM mínimo: a medição da mídia falha rápido e segue sem medidas (como num arquivo que o navegador não lê).
globalThis.document??={createElement:()=>{const el={removeAttribute(){},load(){}};Object.defineProperty(el,'src',{set(){queueMicrotask(()=>el.onerror?.());}});return el;}};
globalThis.fetch=async()=>({ok:true,status:200});

function estudioFalso({falharAgendar=()=>false}={}){
  const itens=new Map();let seq=0,fila=Promise.resolve();
  const e={agendados:[],
    emFila(fn){const r=fila.then(fn,fn);fila=r.catch(()=>{});return r;},
    config:async()=>({linha:'zernio'}),
    itens:{listar:async()=>[...itens.values()],criar:async v=>{const it={id:'it'+(++seq),status:'rascunho',midias:[],...v};itens.set(it.id,it);return it;},ler:async id=>itens.get(id),salvar:async v=>{itens.set(v.id,v);}},
    async agendar(id,{quando}){const it=itens.get(id);if(falharAgendar(it))throw Object.assign(Error('Falha temporária na agenda'),{status:502});it.status='agendado';it.quando=quando;this.agendados.push(id);}};
  return e;
}
const post=(id,extra={})=>({fonte:'campanha_x',origemId:id,tipo:'post',titulo:id,legenda:'Legenda '+id,quantidade:1,quando:'2026-12-20T10:00',midias:[{url:'https://cdn.exemplo/'+id+'.jpg',tipo:'image',bytes:10}],...extra});

test('lote agenda vários posts numa chamada, confirma mídia e grava a cada post',async()=>{
  const e=estudioFalso();let gravacoes=0;
  const r=await agendarLoteImportado(e,{posts:[post('a'),post('b',{midias:[{mediaPath:'dono/c/b.jpg',tipo:'image',bytes:10}]})]},{confirmar:async m=>m.mediaPath?'https://assinado/'+m.mediaPath:m.url,salvarParcial:async()=>{gravacoes++;}});
  assert.deepEqual(r.resultados.map(x=>x.resultado),['enviado','enviado']);
  assert.equal(e.agendados.length,2);assert.equal(gravacoes,2);
  const b=(await e.itens.listar()).find(x=>x.importacao.origemId==='b');
  assert.equal(b.midias[0].url,'https://assinado/dono/c/b.jpg');assert.equal(b.importacao.completo,true);
});

test('lote não duplica o que já foi agendado e devolve erro por post sem derrubar os outros',async()=>{
  const e=estudioFalso({falharAgendar:it=>it.importacao.origemId==='ruim'});
  await agendarLoteImportado(e,{posts:[post('a')]});
  const r=await agendarLoteImportado(e,{posts:[post('a'),post('ruim'),post('c')]});
  assert.deepEqual(r.resultados.map(x=>x.resultado),['existente','erro','enviado']);
  assert.equal(r.resultados[1].status,502);assert.equal(e.agendados.length,2);
});

test('lote respeita o prazo da função e devolve o resto como pendente',async()=>{
  const e=estudioFalso();let t=0;
  const r=await agendarLoteImportado(e,{posts:[post('a'),post('b'),post('c')]},{prazoMs:10,agora:()=>{const v=t;t+=6;return v;}});
  assert.deepEqual(r.resultados.map(x=>x.resultado),['enviado','pendente','pendente']);
});

test('lote recusa lista vazia, grande demais e horário inválido',async()=>{
  const e=estudioFalso();
  await assert.rejects(agendarLoteImportado(e,{posts:[]}),/1 a 12/);
  await assert.rejects(agendarLoteImportado(e,{posts:Array.from({length:13},(_,i)=>post('p'+i))}),/1 a 12/);
  assert.equal((await agendarLoteImportado(e,{posts:[post('a',{quando:'amanhã'})]})).resultados[0].resultado,'erro');
});

// Fila do painel: contas em paralelo, blocos de até 6 posts; o que o lote não confirmar refaz pelo caminho de um post.
function cenario(nContas,nPosts,{falharLote=null,falharSlots=null}={}){
  const estudios=new Map(),chamadas={lote:0,slots:0,arquivos:0,abertos:0,rascunho:0,agendarUm:0},emAndamento={agora:0,max:0};
  const contas=Array.from({length:nContas},(_,i)=>({integracao:'i',conta:'c'+i,usuario:'conta'+i,rede:'instagram'}));
  const estudioDe=o=>{const k=o.cabecalhos['x-estudio-conta'];if(!estudios.has(k))estudios.set(k,estudioFalso());return estudios.get(k);};
  const api=async(path,o)=>{
    const e=estudioDe(o);emAndamento.agora++;emAndamento.max=Math.max(emAndamento.max,emAndamento.agora);await new Promise(r=>setTimeout(r,2));emAndamento.agora--;
    if(path==='publicacao-upload-lote'){chamadas.slots++;chamadas.arquivos+=o.corpo.arquivos.length;if(falharSlots?.(o))throw Object.assign(Error('Falha temporária'),{status:503});return {linha:'zernio',slots:o.corpo.arquivos.map((a,i)=>({uploadUrl:'https://up/'+i,publicUrl:'https://cdn/'+a.nome}))};}
    if(path==='importacao-perfil/lote'){chamadas.lote++;if(falharLote)return falharLote(e,o);return agendarLoteImportado(e,o.corpo);}
    if(path==='importacao-perfil/rascunho'){chamadas.rascunho++;return criarRascunhoImportado(e,o.corpo);}
    if(path==='publicacao-upload')return {uploadUrl:'https://up/x',publicUrl:'https://cdn/x.jpg'};
    const m=path.match(/^importacao-perfil\/(\w+)\/finalizar$/);if(m)return finalizarImportacao(e,m[1],o.corpo);
    const a=path.match(/^itens\/(\w+)\/agendar$/);if(a){chamadas.agendarUm++;await e.agendar(a[1],o.corpo);return {ok:true};}
    throw Error('rota inesperada '+path);
  };
  const origem={perfil:{usuario:'campanha_x'},posts:Array.from({length:nPosts},(_,i)=>({id:'p-ocorrencia-'+i,tipo:'post',selecionado:true,legenda:'Post '+i,midias:['m'+i+'.jpg']})),abrir:async n=>{chamadas.abertos++;return new File(['x'],n,{type:'image/jpeg'});}};
  const mapa={0:contas.map(c=>c.integracao+'/'+c.conta)};
  const plano=montarPlano([origem],contas,mapa,{modo:'agendar',inicio:'2026-12-20T10:00',intervalo:60,limpar:false}).map(x=>({...x,config:{uploadDireto:true,linha:'zernio'}}));
  return {api,plano,chamadas,estudios,emAndamento};
}

test('campanha em lote: todas as contas andam juntas e cada bloco é uma chamada',async()=>{
  const c=cenario(4,13);
  const r=await executarPlano(c.plano,c.api,{paralelo:4,lote:6});
  assert.equal(r.filter(x=>/programado/.test(x)).length,52);
  assert.equal(c.chamadas.lote,4*3);assert.ok(c.chamadas.slots<4*3,'conta que só reaproveita mídia nem pede endereço');assert.equal(c.chamadas.arquivos,13);
  assert.equal(c.chamadas.rascunho,0);assert.equal(c.chamadas.agendarUm,0);
  assert.ok(c.emAndamento.max>=3,'contas deveriam rodar em paralelo');
  for(const e of c.estudios.values())assert.equal(e.agendados.length,13);
});

test('servidor sem a rota de lote: tudo refaz pelo caminho antigo, sem duplicar',async()=>{
  const c=cenario(2,3,{falharLote:()=>{throw Object.assign(Error('Rota não encontrada.'),{status:404});}});
  const r=await executarPlano(c.plano,c.api,{paralelo:2,lote:6});
  assert.equal(r.filter(x=>/programado/.test(x)).length,6);
  assert.equal(c.chamadas.agendarUm,6);
  for(const e of c.estudios.values())assert.equal(e.agendados.length,3);
});

test('resposta do lote perdida depois de agendar: refazer não duplica',async()=>{
  const c=cenario(1,4,{falharLote:async(e,o)=>{await agendarLoteImportado(e,o.corpo);throw Object.assign(Error('Tempo esgotado'),{status:504});}});
  const r=await executarPlano(c.plano,c.api,{paralelo:1,lote:6});
  assert.equal(r.filter(x=>/já existente/.test(x)).length,4);
  assert.equal([...c.estudios.values()][0].agendados.length,4);
});

test('restrição de armazenamento no lote interrompe a fila',async()=>{
  const c=cenario(1,8,{falharLote:()=>{throw Object.assign(Error('Não foi possível preparar o armazenamento de mídia.'),{status:503,code:'media_storage_unavailable'});}});
  const r=await executarPlano(c.plano,c.api,{paralelo:1,lote:6});
  assert.equal(c.chamadas.lote,1);assert.equal(c.chamadas.agendarUm,0);assert.equal(r.length,6);
});

test('servidor HTTP: rota de lote agenda pela linha da conta e a de endereços responde',async t=>{
  const os=await import('node:os'),path=await import('node:path'),{promises:fs}=await import('node:fs');
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lote-http-'));
  process.env.ESTUDIO_SEM_SUPABASE='1';process.env.ESTUDIO_PASTA=base;delete process.env.ZERNIO_BASE;
  const mod=await import(`../server.mjs?lote=${Date.now()}`);await mod.estudio.primeiraVez();
  const {srv,porta}=await mod.iniciar(0);
  t.after(async()=>{srv.close();delete process.env.ESTUDIO_PASTA;await fs.rm(base,{recursive:true,force:true});});
  const http=await import('node:http');
  const chamar=(caminho,corpo)=>new Promise((ok,falha)=>{const dados=JSON.stringify(corpo);const r=http.request({host:'127.0.0.1',port:porta,path:caminho,method:'POST',headers:{'x-estudio':'1','Content-Type':'application/json','Content-Length':Buffer.byteLength(dados)}},res=>{let b='';res.on('data',c=>b+=c);res.on('end',()=>ok({status:res.statusCode,json:JSON.parse(b||'{}')}));});r.on('error',falha);r.end(dados);});
  const quando=new Date(Date.now()+3*86400000).toISOString().slice(0,16);
  const r=await chamar('/api/importacao-perfil/lote',{posts:[post('h1',{quando}),post('h2',{quando})]});
  assert.equal(r.status,200,JSON.stringify(r.json));
  // Demonstração não tem Instagram conectado: a rota chega até a agenda e devolve o motivo por post, sem derrubar o lote.
  assert.equal(r.json.resultados.length,2);
  for(const x of r.json.resultados)assert.match(x.erro||'',/Conecte o Instagram/);
  const itens=(await mod.estudio.itens.listar()).filter(i=>i.importacao?.fonte==='campanha_x');
  assert.equal(itens.length,2);assert.ok(itens.every(i=>i.importacao.completo&&i.midias[0].url.startsWith('https://')));
  await chamar('/api/importacao-perfil/lote',{posts:[post('h1',{quando})]});
  assert.equal((await mod.estudio.itens.listar()).filter(i=>i.importacao?.fonte==='campanha_x').length,2,'repetir não cria cópia');
  const slots=await chamar('/api/publicacao-upload-lote',{arquivos:[{nome:'a.jpg',tipo:'image/jpeg',bytes:10}]});
  assert.ok([200,409].includes(slots.status),JSON.stringify(slots.json));
  assert.equal((await chamar('/api/publicacao-upload-lote',{arquivos:[{nome:'a.exe',tipo:'application/x-msdownload',bytes:10}]})).status,400);
});

test('mídia sobe uma vez e serve todas as contas (4 contas × 13 posts = 13 envios, não 52)',async()=>{
  const c=cenario(4,13);
  const r=await executarPlano(c.plano,c.api,{paralelo:4,lote:6});
  assert.equal(r.filter(x=>/programado/.test(x)).length,52);
  assert.equal(c.chamadas.arquivos,13,'cada mídia enviada uma única vez');
  assert.equal(c.chamadas.abertos,13,'cada mídia aberta uma única vez');
  for(const e of c.estudios.values()){assert.equal(e.agendados.length,13);
    for(const it of await e.itens.listar())assert.match(it.midias[0].url,/^https:\/\/cdn\/m\d+\.jpg$/);}
});

test('se a subida compartilhada falha, as outras contas sobem a delas e nada se perde',async()=>{
  let primeira=true;
  const c=cenario(3,4,{falharSlots:()=>{if(primeira){primeira=false;return true;}return false;}});
  const r=await executarPlano(c.plano,c.api,{paralelo:3,lote:6});
  assert.equal(r.filter(x=>/programado/.test(x)).length,12);
  for(const e of c.estudios.values())assert.equal(e.agendados.length,4);
});

test('contas com ordens diferentes não travam esperando umas às outras',async()=>{
  const c=cenario(2,6);
  const contas=[...new Set(c.plano.map(x=>x.conta.conta))];
  const plano=[...c.plano.filter(x=>x.conta.conta===contas[0]),...c.plano.filter(x=>x.conta.conta===contas[1]).reverse()];
  const r=await Promise.race([executarPlano(plano,c.api,{paralelo:2,lote:3}),new Promise((_,f)=>setTimeout(()=>f(Error('travou')),5000))]);
  assert.equal(r.filter(x=>/programado/.test(x)).length,12);
  assert.ok(c.chamadas.arquivos<12,'reaproveitou parte das mídias: '+c.chamadas.arquivos);
});

test('API oficial: confirmar aceita mídia de outra conta do mesmo dono e recusa a de outro dono',async()=>{
  const {InstagramProvider}=await import('../lib/instagram-provider.mjs').catch(()=>({}));
  const mod=await import('../lib/instagram-provider.mjs');const Cls=InstagramProvider||Object.values(mod).find(v=>typeof v==='function'&&v.prototype?.confirmarUpload);
  const p=Object.create(Cls.prototype);p.owner='dono1';p.connectionId='conexA';
  p.bucket=async()=>({createSignedUrl:async path=>({data:{signedUrl:'https://assinado/'+path}})});
  assert.equal((await p.confirmarUpload('dono1/conexB/x.jpg')).publicUrl,'https://assinado/dono1/conexB/x.jpg');
  assert.equal((await p.confirmarUpload('dono1/conexA/x.jpg')).publicUrl,'https://assinado/dono1/conexA/x.jpg');
  for(const ruim of ['dono2/conexA/x.jpg','dono1/../dono2/x.jpg','dono1/conexA/sub/x.jpg','dono1/x.jpg','dono1/conexA/..',null])
    await assert.rejects(p.confirmarUpload(ruim),/não pertence/,String(ruim));
});

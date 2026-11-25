import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proximoFinal,usuarioComFinal,aplicarGeradorUsuarios,maeDaConta,vLotePerfil,novoLotePerfil} from '../public/js/profile-batch.mjs';

test('final numérico cresce de conta em conta mantendo os zeros: 01, 02, 03…',()=>{
  assert.deepEqual([0,1,2,3].map(n=>proximoFinal('01',n)),['01','02','03','04']);
  assert.equal(proximoFinal('x09',1),'x10');assert.equal(proximoFinal('007',2),'009');
});

test('final em letras cresce como pj, pk, pl… e passa de z com vai-um',()=>{
  assert.deepEqual([0,1,2].map(n=>proximoFinal('pj',n)),['pj','pk','pl']);
  assert.equal(proximoFinal('pz',1),'qa');assert.equal(proximoFinal('zz',1),'aaa');
});

test('final vazio vira 01, 02… e caracteres inválidos são ignorados',()=>{
  assert.equal(proximoFinal('',0),'01');assert.equal(proximoFinal('',2),'03');assert.equal(proximoFinal(' P J ',1),'pk');
});

test('o @ novo é a base do perfil importado + final, e respeita o limite de 30 caracteres',()=>{
  assert.equal(usuarioComFinal('kauanaruanindio','01',2),'kauanaruanindio03');
  const longo='a'.repeat(40),u=usuarioComFinal(longo,'01',0);
  assert.equal(u.length,30);assert.ok(u.endsWith('01'));
  assert.equal(usuarioComFinal('Meu.Perfil..','pj',1),'meu.perfilpk');
});

const perfis=[{perfil:{usuario:'Origem.User'},posts:[]}];
test('o gerador preenche cada conta marcada, na ordem, e nunca sobrescreve linha editada à mão',()=>{
  const b={autorizado:true,mapa:{0:['i/a','i/b','i/c']},finalUsuario:'01',manuais:{'i/b':true},usernames:{'i/b':'meuuser'}};
  aplicarGeradorUsuarios(b,perfis);
  assert.deepEqual(b.usernames,{'i/a':'origem.user01','i/b':'meuuser','i/c':'origem.user03'});
});

test('sem a confirmação de que o perfil é seu ou autorizado, nenhum @ é gerado',()=>{
  const b={autorizado:false,mapa:{0:['i/a']},finalUsuario:'01'};
  aplicarGeradorUsuarios(b,perfis);assert.equal(b.usernames,undefined);
  assert.equal(novoLotePerfil().autorizado,false);
});

test('trocar o final recalcula todas as contas que não foram editadas à mão',()=>{
  const b={autorizado:true,mapa:{0:['i/a','i/b']},finalUsuario:'pj',manuais:{},usernames:{}};
  aplicarGeradorUsuarios(b,perfis);assert.deepEqual(Object.values(b.usernames),['origem.userpj','origem.userpk']);
});

const contas=[
  {integracao:'i',conta:'mae',usuario:'janice',integracaoNome:'Int',rede:'instagram'},
  {integracao:'i',conta:'f1',usuario:'filha1',integracaoNome:'Int',rede:'instagram'},
  {integracao:'i',conta:'f2',usuario:'filha2',integracaoNome:'Int',rede:'instagram'},
];
const maes=[{rotulo:'Mãe 01',usuario:'janice',integracao:'i',conta:'mae',destinos:[{integracao:'i',conta:'f1'}]}];

test('cada filha mostra a etiqueta da sua mãe; conta sem mãe fica sem etiqueta',()=>{
  assert.equal(maeDaConta(maes,contas[1]).rotulo,'Mãe 01');
  assert.equal(maeDaConta(maes,contas[2]),null);assert.equal(maeDaConta(maes,contas[0]),null);assert.equal(maeDaConta(null,contas[1]),null);
  const s={busy:false,perfis,dados:perfis[0],lote:{...novoLotePerfil(),contas,mapa:{0:['i/f1']},maes}};
  const html=vLotePerfil(s);
  const cartoes=html.split('perfil-destino-card').slice(1);
  assert.equal(cartoes.length,3);
  assert.match(cartoes.find(c=>c.includes('@filha1')),/perfil-mae-tag[^>]*>Mãe 01 · @janice</);
  assert.ok(!/perfil-mae-tag/.test(cartoes.find(c=>c.includes('@filha2'))));
  assert.ok(!/perfil-mae-tag/.test(cartoes.find(c=>c.includes('@janice'))));
});

test('a tela avisa que os posts daqui não são repetidos pelo Clonador, e o servidor respeita clonar:false',async()=>{
  const s={busy:false,perfis,dados:perfis[0],lote:{...novoLotePerfil(),contas,mapa:{0:['i/f1']},maes}};
  assert.match(vLotePerfil(s),/não<\/b> são repetidos pelo Clonador/);
  const batch=await readFile(new URL('../public/js/profile-batch.mjs',import.meta.url),'utf8');
  assert.match(batch,/\{agora:true,clonar:false\}:\{quando:x\.quando,agora:false,clonar:false\}/);
  const server=await readFile(new URL('../server.mjs',import.meta.url),'utf8');
  assert.match(server,/cc\.destinos\.length && b\.clonar !== false && !it\.cloneDe/);
});

test('a barra de progresso do rodapé some ao terminar a leitura do acervo (não fica parada)',async()=>{
  const view=await readFile(new URL('../public/js/profile-import-view.mjs',import.meta.url),'utf8');
  const linha=view.split(String.fromCharCode(10)).find(l=>l.includes('data-perfil-zip')&&l.includes('Lendo e organizando o acervo'));
  assert.ok(linha);assert.match(linha,/finally\{s\.busy=false;barraProgresso\(s\.status\|\|'',false\);/);
});

test('a tela usa chaves de ligar e carrega as mães para as etiquetas',async()=>{
  const css=await readFile(new URL('../public/css/profile-switches.css',import.meta.url),'utf8');
  assert.match(css,/appearance:none/);assert.match(css,/:checked::after\{transform:translateX/);
  const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');assert.match(html,/profile-switches\.css/);
  const view=await readFile(new URL('../public/js/profile-import-view.mjs',import.meta.url),'utf8');
  assert.match(view,/carregarMaesDoLote/);assert.match(view,/\[data-perfil-base\],\[data-perfil-final\]/);
});

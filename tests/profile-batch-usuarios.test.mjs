import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proximoFinal,usuarioComFinal,aplicarGeradorUsuarios,maeDaConta,vLotePerfil,novoLotePerfil,classificarPost,aplicarEscopoPosts,contarEscopo} from '../public/js/profile-batch.mjs';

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

// ---- O que copiar: perfil, fotos e Reels como chaves independentes ----
const post=(id,midias,extra={})=>({id,tipo:'post',midias,selecionado:true,...extra});
const acervo=()=>[{perfil:{usuario:'o'},posts:[
  post('1',['a.jpg']),post('2',['a.jpg','b.jpg']),post('3',['r.mp4']),post('4',['a.jpg','c.mp4']),
  post('5',['s.jpg'],{tipo:'destaque'}),post('6',['x.jpg'],{incompleto:true,selecionado:false}),
]}];
const marcados=a=>a[0].posts.filter(p=>p.selecionado).map(p=>p.id);

test('classifica cada post: foto, Reel (qualquer vídeo, mesmo em carrossel) ou destaque',()=>{
  const [d]=acervo();assert.deepEqual(d.posts.map(classificarPost),['foto','foto','reel','reel','destaque','foto']);
});

test('desligar Reels tira só os vídeos; religar só os vídeos volta; fotos e destaques ficam como estão',()=>{
  const a=acervo();aplicarEscopoPosts(a,'reel',false);assert.deepEqual(marcados(a),['1','2','5']);
  aplicarEscopoPosts(a,'reel',true);assert.deepEqual(marcados(a),['1','2','3','4','5']);
});

test('desligar Fotos e Reels deixa nenhum post (só perfil); posts incompletos nunca são marcados',()=>{
  const a=acervo();aplicarEscopoPosts(a,'foto',false);aplicarEscopoPosts(a,'reel',false);
  assert.deepEqual(marcados(a),['5']);
  aplicarEscopoPosts(a,'foto',true);assert.ok(!marcados(a).includes('6'));
});

test('a escolha manual de cada post é respeitada: só mexe no tipo da chave tocada',()=>{
  const a=acervo();a[0].posts[2].selecionado=false;            // desmarquei o Reel 3 à mão
  aplicarEscopoPosts(a,'foto',false);assert.deepEqual(marcados(a),['4','5']);  // Reel 4 e destaque continuam
});

test('a contagem mostra quantos de cada tipo existem e quantos estão marcados',()=>{
  const a=acervo();aplicarEscopoPosts(a,'reel',false);
  assert.deepEqual(contarEscopo(a),{fotos:2,reels:2,destaques:1,tudo:5,selFotos:2,selReels:0,selTotal:3});
});

const contasEscopo=[{integracao:'i',conta:'c',usuario:'destino',integracaoNome:'Int',rede:'instagram'}];
const telaEscopo=a=>vLotePerfil({busy:false,perfis:a,dados:a[0],lote:{...novoLotePerfil(),contas:contasEscopo,mapa:{0:['i/c']},maes:[]}});

test('a tela mostra as três chaves com a contagem e o botão de postar quando há posts marcados',()=>{
  const html=telaEscopo(acervo());
  assert.match(html,/data-perfil-lote="identidades"/);assert.match(html,/data-perfil-lote="copiarFotos"[^>]*checked/);assert.match(html,/data-perfil-lote="copiarReels"[^>]*checked/);
  assert.match(html,/Fotos · 2 de 2/);assert.match(html,/Reels · 2 de 2/);assert.match(html,/data-perfil-acao="iniciarLote"/);
  assert.ok(!html.includes('escopo-perfil'));
});

test('sem nenhum post marcado, o botão principal só aplica @, foto e bio e a tela esconde o que é de postagem',()=>{
  const a=acervo();aplicarEscopoPosts(a,'foto',false);aplicarEscopoPosts(a,'reel',false);a[0].posts[4].selecionado=false;
  const html=telaEscopo(a);
  assert.match(html,/escopo-perfil/);assert.match(html,/Aplicar @, foto e bio nas contas \(sem postar\)/);assert.ok(!html.includes('data-perfil-acao="iniciarLote"'));
  assert.doesNotMatch(html,/data-perfil-lote="copiarFotos"[^>]*checked/);
});

test('sem posts e com a chave Perfil desligada, não há o que fazer: o botão pede para escolher',()=>{
  const a=acervo();for(const p of a[0].posts)p.selecionado=false;
  const html=vLotePerfil({busy:false,perfis:a,dados:a[0],lote:{...novoLotePerfil(),identidades:false,contas:contasEscopo,mapa:{0:['i/c']},maes:[]}});
  assert.match(html,/Escolha o que copiar/);assert.match(html,/data-perfil-acao="aplicarIdentidadeLote"[^>]*disabled/);
});

test('dock de andamento: setinha expande etapa, rumo e histórico; termina avisando no aparelho com resumo',async()=>{
  const fonte=await readFile(new URL('../public/js/profile-import-view.mjs',import.meta.url),'utf8');
  assert.match(fonte,/class="pbp-seta"[^>]*aria-expanded="false"/);                       // botão de expandir, acessível
  assert.match(fonte,/class="pbp-detalhes" hidden/);assert.match(fonte,/class="pbp-roteiro"/);assert.match(fonte,/class="pbp-log"/);
  assert.match(fonte,/if\(!ocupado&&!barraAberta\)barraTimer/);                           // aberta, a dock não some sozinha
  assert.match(fonte,/textContent=l\.t/);assert.doesNotMatch(fonte,/pbp-log[^;]*innerHTML/);  // histórico entra como texto, nunca como HTML
  assert.match(fonte,/avisarFim\(b\.progresso\.falhas\?'Clonagem finalizada com falhas':'Clonagem finalizada'/);
  assert.match(fonte,/avisarFim\(falhou\?'Identidade aplicada com falhas':'Identidade aplicada'/);
  assert.match(fonte,/mostrarNotificacaoSistema\(titulo,\{body:corpo,tag:'foxpriv-clonagem',url:'\/painel#clonador'\}\)/);
  for(const id of ['upload','validarContas','identidadeSim','iniciarLote'])assert.match(fonte,new RegExp(id+":'"));
});

test('ativaPrimeiro: põe a conta logada na frente, mantém a ordem dos outros e ignora @ e maiúsculas', async () => {
  const { ativaPrimeiro } = await import('../public/js/profile-batch.mjs');
  const l = ['a', 'b', 'c', 'd'].map(u => ({ conta: { usuario: u } }));
  assert.deepEqual(ativaPrimeiro(l, '@C').map(x => x.conta.usuario), ['c', 'a', 'b', 'd']);
  assert.equal(ativaPrimeiro(l, ''), l);                                                  // sem conta logada: a mesma lista
  assert.deepEqual(ativaPrimeiro(l, 'inexistente').map(x => x.conta.usuario), ['a', 'b', 'c', 'd']);
  assert.deepEqual(l.map(x => x.conta.usuario), ['a', 'b', 'c', 'd']);                    // não altera a lista original
});

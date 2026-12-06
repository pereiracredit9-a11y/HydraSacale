import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {previaPerfil,contasParaEnvio,novoSorteio,configParaMaisUma} from '../public/js/maturador-previa.mjs';
import {linhasResumo} from '../public/js/maturador-resumo.mjs';
import {vWizardInstagram} from '../public/js/maturador-instagram-wizard.mjs';

const nova={modo:'nova',nome:'Kauan Aruã 🏹',usuarioBase:'kauanaruanindio',quantas:1,contas:[{email:'',username:''}],username:'',bio:''};
const lista=n=>Array.from({length:n},(_,i)=>({email:'c'+i+'@gmail.com',username:'vgonimexahyzynan6'+i+'q'}));
const sorteio=novoSorteio();
const ler=f=>readFile(new URL('../public/'+f,import.meta.url),'utf8');

test('uma conta com base: o @ enviado é exatamente a base, com e-mail comprado ou lista própria',()=>{
  for(const c of [nova,{...nova,contas:lista(1)}]){
    assert.deepEqual(contasParaEnvio(c,sorteio).map(x=>x.username),['kauanaruanindio']);
    const p=previaPerfil(c,null,sorteio);
    assert.equal(p.usuario,'kauanaruanindio');assert.equal(p.nome,'Kauan Aruã 🏹');
    assert.doesNotMatch(p.nota,/não é usado/);
  }
});

test('a base é limpa sem perder ponto nem sublinhado válidos',()=>{
  const u=b=>contasParaEnvio({...nova,usuarioBase:b},sorteio)[0].username;
  assert.equal(u(' @Kauan.Aruã_01 '),'kauan.arua_01');assert.equal(u('..ana..souza..'),'ana.souza');
  assert.equal(u('abcdefghijklmnopqrs.tuv'),'abcdefghijklmnopqrs');
});

test('várias contas: base com sequência padrão 08, 09, 10, e a prévia mostra os mesmos que serão enviados',()=>{
  for(const c of [{...nova,quantas:3},{...nova,contas:lista(3)}]){
    const enviados=contasParaEnvio(c,sorteio).map(x=>x.username);
    assert.deepEqual(enviados,['kauanaruanindio08','kauanaruanindio09','kauanaruanindio10']);
    assert.deepEqual(contasParaEnvio(c,sorteio).map(x=>x.username),enviados);
    const p=previaPerfil(c,null,sorteio);
    assert.equal(p.usuario,enviados[0]);for(const u of enviados.slice(1))assert.ok(p.nota.includes('@'+u),u);
  }
});

test('sem base: lista mantém o @ da lista; compra usa o nome com números, iguais aos da prévia',()=>{
  assert.deepEqual(contasParaEnvio({...nova,usuarioBase:'',contas:lista(2)},sorteio).map(x=>x.username),['vgonimexahyzynan60q','vgonimexahyzynan61q']);
  const c={...nova,usuarioBase:''},u=contasParaEnvio(c,sorteio)[0].username;
  assert.match(u,/^kauanarua\d{3}$/);assert.equal(previaPerfil(c,null,sorteio).usuario,u);
});

test('o envio mantém e-mail e marcas da lista e não altera a configuração',()=>{
  const c={...nova,contas:[{email:'x@gmail.com',username:'velho',pulaLogin:true,hydra:true}]};
  assert.deepEqual(contasParaEnvio(c,sorteio),[{email:'x@gmail.com',username:'kauanaruanindio',pulaLogin:true,hydra:true}]);
  assert.equal(c.contas[0].username,'velho');
});

test('campos vazios na conta nova não herdam @ antigo',()=>{
  const p=previaPerfil({...nova,nome:'',usuarioBase:'',username:'velho'},null,sorteio);
  assert.equal(p.nome,'');assert.equal(p.usuario,'seuusuario');
});

test('o resumo antes de iniciar mostra os mesmos @ do envio',()=>{
  const contas=linhasResumo({...nova,contas:lista(1)},{sorteio}).find(l=>l[0]==='Contas')[1];
  assert.match(contas,/@kauanaruanindio$/);assert.doesNotMatch(contas,/vgonimex/);
});

test('conta existente: campo vazio mantém o atual; preenchido mostra o novo',()=>{
  const verificado={username:'dona',nome:'Dona Atual'},base={modo:'existente',username:'@Dona',nomePerfil:'',novoUsuario:''};
  assert.deepEqual(previaPerfil(base,verificado),{nome:'Dona Atual',usuario:'dona',nota:''});
  const p=previaPerfil({...base,nomePerfil:'  Ana Nova ',novoUsuario:'@Ana.Nova'},verificado);
  assert.equal(p.nome,'Ana Nova');assert.equal(p.usuario,'ana.nova');assert.match(p.nota,/ocupado/);
  assert.equal(previaPerfil({...base,username:'outra'},verificado).nome,'');
});

test('a tela envia o que a prévia mostra e não troca o nome digitado',async()=>{
  const wizard=await ler('js/maturador-instagram-wizard.mjs'),tela=await ler('js/maturador-instagram.mjs');
  for(const alvo of ['data-preview-nome','data-preview-username','data-preview-nota'])assert.ok(wizard.includes(alvo)&&tela.includes(alvo),alvo);
  assert.match(tela,/contasParaEnvio\(c,sorteioDe\(a\(\)\)[,)]/);
  assert.doesNotMatch(tela,/config\.nome=usuarioAutomatico/);
});

test('bio na prévia sai inteira, com quebras, espaços e emojis, alinhada à esquerda como no Instagram',async()=>{
  const bio='🏹 Indígena\n\n  📍 Brasil   ✨\n👇 link';
  const html=vWizardInstagram({},{config:{...nova,bio},passo:1,abas:[]},String);
  assert.ok(html.includes('<p data-preview-bio>'+bio+'</p>'));
  const css=await ler('css/maturador-instagram.css');
  const regra=css.match(/\.mat-ig-profile-preview>p\{[^}]*\}/)[0];
  for(const r of ['white-space:pre-wrap','overflow-wrap:anywhere','align-self:stretch','text-align:left'])assert.ok(regra.includes(r),r);
  assert.doesNotMatch(regra,/line-clamp|max-height|overflow:hidden/);
});

test('Criar conta avisa, antes de iniciar, que a conta aberta será desconectada',()=>{
  const tela=modo=>vWizardInstagram({},{config:{...nova,modo},passo:2,abas:[]},String);
  const aviso=/conta do Instagram aberta neste Chrome será desconectada/;
  const rotulo=tela('nova').match(/<label[^>]*data-lista-confirm>.*?<\/label>/s)[0];
  assert.match(rotulo,aviso);assert.match(rotulo,/name="confirmarLista"[^>]*required/);
  assert.doesNotMatch(tela('existente'),aviso);
});

test('sequência livre: a pessoa escolhe o início e só o final muda',()=>{
  const nomes=inicio=>contasParaEnvio({...nova,usuarioBase:'valdirsamuca',inicioSequencia:inicio,contas:lista(4)},sorteio).map(x=>x.username.slice('valdirsamuca'.length));
  assert.deepEqual(nomes('7'),['7','8','9','10']);
  assert.deepEqual(nomes('08'),['08','09','10','11']);
  assert.deepEqual(nomes('pvd'),['pvd','pve','pvf','pvg']);
  assert.deepEqual(nomes('pvz'),['pvz','pwa','pwb','pwc']);
  assert.deepEqual(nomes(''),['08','09','10','11']);
  assert.deepEqual(nomes(' PV D!'),['pvd','pve','pvf','pvg']);   // só caracteres aceitos pelo Instagram
  const prox=configParaMaisUma({...nova,usuarioBase:'ana',inicioSequencia:'pvd'},'a@gmail.com',null,new Set(['anapvd','anapve']));
  assert.equal(prox.username,'anapvf');assert.equal(prox.inicioSequencia,'pvf');
  assert.match(vWizardInstagram({},{config:{...nova,inicioSequencia:'pvd'},passo:0,abas:[]},String),/name="inicioSequencia"[^>]*value="pvd"|value="pvd"[^>]*name="inicioSequencia"/);
});

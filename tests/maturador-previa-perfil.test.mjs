import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {previaPerfil} from '../public/js/maturador-previa.mjs';
import {contasParaComprar} from '../public/js/maturador-hydra.mjs';

const nova={modo:'nova',nome:'Kauan Aruã 🏹',usuarioBase:'kauanaruanindiopkx',quantas:1,contas:[{email:'',username:''}],username:''};

test('conta nova com e-mail comprado mostra nome digitado e o @ base com os 3 números por sortear',()=>{
  const p=previaPerfil(nova);
  assert.equal(p.nome,'Kauan Aruã 🏹');assert.equal(p.usuario,'kauanaruanindiopkx###');
  assert.match(p.nota,/3 números/);
});

test('a prévia aplica a mesma limpeza do envio (acento, ponto, limite, nome como base)',()=>{
  for(const [nome,usuarioBase] of [['Kauan Aruã 🏹',''],['x','@Ana.Souza'],['x','abcdefghij.klmnopqrstuvwxyz'],['🏹','']]){
    const real=contasParaComprar(1,usuarioBase||nome,()=>0)[0].username;
    assert.equal(previaPerfil({...nova,nome,usuarioBase}).usuario,real.replace(/100$/,'###'));
  }
});

test('várias contas: mesmo nome e números diferentes',()=>{
  const p=previaPerfil({...nova,quantas:3});
  assert.match(p.nota,/3 contas/);assert.match(p.nota,/mesmo nome/);
});

test('lista própria: o @ é o da lista e a prévia avisa que o @ base é ignorado',()=>{
  const p=previaPerfil({...nova,username:'velho',contas:[{email:'c@gmail.com',username:'christina.yates.19990595s'},{email:'d@gmail.com',username:'dora'}]});
  assert.equal(p.usuario,'christina.yates.19990595s');assert.equal(p.nome,'Kauan Aruã 🏹');
  assert.match(p.nota,/base .*não é usado/);assert.match(p.nota,/1ª de 2 contas/);
});

test('campos vazios na conta nova não herdam @ antigo',()=>{
  const p=previaPerfil({...nova,nome:'',usuarioBase:'',username:'velho'});
  assert.equal(p.nome,'');assert.equal(p.usuario,'seuusuario');
});

test('conta existente: campo vazio mantém o atual; preenchido mostra o novo',()=>{
  const verificado={username:'dona',nome:'Dona Atual'},base={modo:'existente',username:'@Dona',nomePerfil:'',novoUsuario:''};
  assert.deepEqual(previaPerfil(base,verificado),{nome:'Dona Atual',usuario:'dona',nota:''});
  const p=previaPerfil({...base,nomePerfil:'  Ana Nova ',novoUsuario:'@Ana.Nova'},verificado);
  assert.equal(p.nome,'Ana Nova');assert.equal(p.usuario,'ana.nova');assert.match(p.nota,/ocupado/);
  // perfil conferido de outra conta não empresta o nome
  assert.equal(previaPerfil({...base,username:'outra'},verificado).nome,'');
});

test('a tela usa a regra na montagem e enquanto digita',async()=>{
  const ler=f=>readFile(new URL('../public/js/'+f,import.meta.url),'utf8');
  const wizard=await ler('maturador-instagram-wizard.mjs'),tela=await ler('maturador-instagram.mjs');
  for(const alvo of ['data-preview-nome','data-preview-username','data-preview-nota'])assert.ok(wizard.includes(alvo)&&tela.includes(alvo),alvo);
  assert.match(wizard,/previaPerfil\(c,a\.perfilVerificado\)/);assert.match(tela,/previaPerfil\(c,state\.perfilVerificado\)/);
});

test('Criar conta avisa, antes de iniciar, que a conta aberta será desconectada',async()=>{
  const {vWizardInstagram}=await import('../public/js/maturador-instagram-wizard.mjs');
  const tela=modo=>vWizardInstagram({},{config:{...nova,modo,bio:''},passo:2,abas:[]},String);
  const aviso=/conta do Instagram aberta neste Chrome será desconectada/;
  const rotulo=tela('nova').match(/<label[^>]*data-lista-confirm>.*?<\/label>/s)[0];
  assert.match(rotulo,aviso);assert.match(rotulo,/name="confirmarLista"[^>]*required/);
  assert.doesNotMatch(tela('existente'),aviso);
});

// Contratos entre a tela e quem executa: o @ da prévia chega igual à extensão; o preço do servidor é o que a tela mostra.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {previaPerfil,contasParaEnvio,novoSorteio} from '../public/js/maturador-previa.mjs';
import {vEscolhaEmail} from '../public/js/maturador-hydra.mjs';
import {HydraCarteira} from '../lib/hydra-carteira.mjs';

async function extensao(){
  const ctx=vm.createContext({URL,Date,chrome:{}});
  for(const f of ['maturador-core.js','maturador-cadastro.js'])vm.runInContext(await readFile(new URL('../extensao-story/'+f,import.meta.url),'utf8'),ctx);
  return ctx.EstudioCadastro;
}

test('a extensão aceita e mantém exatamente o @ mostrado na prévia',async()=>{
  const cadastro=await extensao(),sorteio=novoSorteio(),base={modo:'nova',nome:'Kauan Aruã 🏹',contas:[]};
  const casos=[{usuarioBase:'kauanaruanindio'},{usuarioBase:'@Kauan.Aruã_01'},{usuarioBase:'_kauan_'},{usuarioBase:'abcdefghijklmnopqrs.tuv',quantas:5},{usuarioBase:'',quantas:3},
    {usuarioBase:'kauan',contas:[{email:'a@gmail.com',username:'x1',pulaLogin:true,hydra:true},{email:'b@mail.com',username:'x2'}]}];
  for(const caso of casos){
    const c={...base,quantas:1,...caso},envio=contasParaEnvio(c,sorteio);
    const aceitas=cadastro.validar(envio,'senha-forte');
    assert.deepEqual(Array.from(aceitas,x=>x.username),envio.map(x=>x.username));
    assert.equal(aceitas[0].username,previaPerfil(c,null,sorteio).usuario);
  }
});

test('o preço do Gmail enviado pelo servidor é o mostrado na tela (usuário, admin e indisponível)',async()=>{
  const resumo=(admin,oferta)=>HydraCarteira.prototype.resumo.call({reconciliar:async()=>{},analisarGmail:async()=>({oferta,falta:oferta?'':'sem-estoque'}),store:{saldo:async()=>0,recargasPendentes:async()=>[]}},'u',admin);
  const opcao=h=>h.match(/<input[^>]*value="gmail\.com"[^>]*>/)[0];
  const usuario=await resumo(false,{centavos:80});
  // Sem margem: o usuário paga o custo da Sirius (carteira pública).
  assert.equal(usuario.precoCadastroGmail,80);assert.match(vEscolhaEmail({},usuario),/R\$\s0,80/);assert.match(vEscolhaEmail({},usuario),/R\$ 0,50/);
  const admin=await resumo(true,{centavos:80});
  assert.equal(admin.precoCadastroGmail,0);assert.doesNotMatch(opcao(vEscolhaEmail({},admin)),/disabled/);
  const sem=await resumo(false,null);
  assert.equal(sem.precoCadastroGmail,null);assert.match(opcao(vEscolhaEmail({},sem)),/disabled/);
});

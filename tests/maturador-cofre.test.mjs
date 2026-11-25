import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {contasCriadasDoJob,registroCriado} from '../public/js/maturador-historico.mjs';
import {vHistoricoInstagram} from '../public/js/maturador-historico-view.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const etapaCadastro=status=>[{id:'cadastro',nome:'Criar conta',status}];

test('rotina ainda em andamento: contas com cadastro confirmado já vão para o Cofre (1, 3 ou 4 de 5)',()=>{
  const job={status:'ativo',lote:{indice:3,contas:[
    {username:'a1',email:'x@outlook.com',status:'concluido',etapas:etapaCadastro('concluido')},
    {username:'a2',email:'x@outlook.com',status:'concluido-com-erros',etapas:etapaCadastro('concluido')},
    {username:'a3',email:'x@outlook.com',status:'concluido',etapas:etapaCadastro('concluido')},
    {username:'a4',email:'x@outlook.com',status:'ativo'},          // em andamento, cadastro já confirmado
    {username:'a5',email:'x@outlook.com',status:'pendente'},         // ainda não criada
  ]},etapas:etapaCadastro('concluido')};
  assert.deepEqual(contasCriadasDoJob(job).map(c=>c.username),['a1','a2','a3','a4']);
});

test('conta em andamento sem cadastro confirmado e contas pendentes não vão para o Cofre',()=>{
  const job={status:'ativo',lote:{indice:0,contas:[{username:'a1',status:'ativo'},{username:'a2',status:'pendente'}]},etapas:etapaCadastro('executando')};
  assert.deepEqual(contasCriadasDoJob(job),[]);
  assert.deepEqual(contasCriadasDoJob({status:'ativo'}),[]);
});

test('histórico: reconhece conta criada pelo cadastro concluído ou pelo evento "já confirmou esta conta"',()=>{
  assert.equal(registroCriado({etapas:etapaCadastro('concluido'),status:'cancelado'}),true);
  assert.equal(registroCriado({etapas:[],status:'ativo',eventos:[{mensagem:'O Instagram já confirmou esta conta. Continuando a próxima etapa…'}]}),true);
  assert.equal(registroCriado({etapas:etapaCadastro('executando'),status:'pausado',eventos:[]}),false);
});

test('painel de histórico mostra o botão "Mover contas criadas para o Cofre"',()=>{
  const reg={chave:'j:0',jobId:'j',username:'ana',email:'ana@outlook.com',status:'concluido',atualizadoEm:Date.now(),etapas:etapaCadastro('concluido'),eventos:[],curtidas:1,salvos:1,comentarios:0,seguidos:0,solicitacoes:0,seguimentos:[],posts:[],tempoSegundos:0,minutos:1,roladas:0};
  const html=vHistoricoInstagram({historico:[reg]},esc);
  assert.match(html,/data-mat-auto="hist-cofre"/);assert.match(html,/Mover contas criadas para o Cofre/);
  const vazio=vHistoricoInstagram({historico:[]},esc);
  assert.match(vazio,/data-mat-auto="hist-cofre"/);assert.ok(!vazio.includes('hist-limpar'));
});

test('o envio ao Cofre não espera a rotina terminar e usa o usuário como id (sem duplicar)',async()=>{
  const src=await readFile(new URL('../public/js/maturador-instagram.mjs',import.meta.url),'utf8');
  const fn=src.slice(src.indexOf('function guardarNoCofre'),src.indexOf('export function vPreparacaoInstagram'));
  assert.ok(!fn.includes("'concluido','concluido-com-erros'"),'não deve exigir a rotina terminada');
  assert.match(fn,/contasCriadasDoJob\(j\)/);assert.match(src,/const idCofre=usuario=>'ig:'\+usuario/);
});

test('o botão do Cofre também usa as contas da rotina atual (os @ vêm da extensão)',async()=>{
  const src=await readFile(new URL('../public/js/maturador-instagram.mjs',import.meta.url),'utf8');
  assert.match(src,/\.\.\.contasCriadasDoJob\(state\.job\)/);
});

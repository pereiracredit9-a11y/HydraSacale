import test from 'node:test';
import assert from 'node:assert/strict';
import {vEscolhaEmail,resumoCompra,comprarEmailDaVez,adicionarContaHydra,emailsExpirados,conferirEmailHydra} from '../public/js/maturador-hydra.mjs';
import {conferencia,buscarFinanceiro} from '../public/js/maturador-resumo.mjs';
import {contasPublicas,validarLote} from '../public/js/maturador-lote.mjs';
import {vWizardInstagram} from '../public/js/maturador-instagram-wizard.mjs';
import {configPublicaMaturador} from '../public/js/maturador-autosave.mjs';

const precos={precoCadastro:50,precoCadastroGmail:180};
const memoria=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
const opcaoGmail=h=>h.match(/<input[^>]*value="gmail\.com"[^>]*>/)[0];

test('a escolha mostra os dois preços antes de comprar',()=>{
  const h=vEscolhaEmail({dominioCompra:''},precos);
  assert.match(h,/mail\.com ou email\.com[\s\S]*R\$ 0,50/);assert.match(h,/Gmail[\s\S]*R\$ 1,80/);
  assert.match(h,/value=""[^>]*checked/);assert.doesNotMatch(opcaoGmail(h),/disabled|checked/);
  assert.match(opcaoGmail(vEscolhaEmail({dominioCompra:'gmail.com'},precos)),/checked/);
});

test('admin (preço 0) tem Gmail disponível; sem preço fica desabilitado',()=>{
  assert.doesNotMatch(opcaoGmail(vEscolhaEmail({},{precoCadastroGmail:0})),/disabled/);
  for(const p of [{precoCadastroGmail:null},{},undefined]){const h=vEscolhaEmail({dominioCompra:'gmail.com'},p);assert.match(opcaoGmail(h),/disabled/);assert.match(h,/indisponível/);}
});

test('a escolha aparece no assistente de Criar conta, fora da lista própria, e fica salva',()=>{
  const config={modo:'nova',contas:[],bio:'',username:'',quantas:2,dominioCompra:'gmail.com'};
  const h=vWizardInstagram({},{config,passo:0,abas:[],financeiro:precos},String);
  assert.ok(h.indexOf('data-escolha-email')>-1&&h.indexOf('data-escolha-email')<h.indexOf('usar meus próprios e-mails'));
  assert.equal(configPublicaMaturador(config).dominioCompra,'gmail.com');
});

test('resumo e conferência usam o preço escolhido',()=>{
  assert.match(resumoCompra(2,'gmail.com',precos),/2 e-mail\(s\) × R\$ 1,80 = R\$ 3,60/);
  assert.match(resumoCompra(2),/R\$ 0,50 = R\$ 1,00/);
  const itens=financeiro=>conferencia({conectado:true,config:{modo:'nova',nome:'Ana',quantas:2,contas:[],dominioCompra:'gmail.com'},financeiro});
  assert.match(itens({configurado:true,centavos:100,...precos}).find(x=>x.estado==='falta').texto,/R\$ 3,60/);
  assert.ok(!itens({configurado:true,centavos:0,precoCadastroGmail:0}).some(x=>x.estado==='falta'));
  assert.match(itens({configurado:true,centavos:999}).find(x=>x.estado==='falta').texto,/Gmail indisponível/);
});

test('o saldo conferido traz os preços, também para o admin',async()=>{
  const api=admin=>async r=>r==='hydrasms/estado'?{configurado:true,admin}:r==='hydrasms/saldo'?{centavos:900}:{saldo:200,precoCadastro:50,precoCadastroGmail:admin?0:180};
  assert.deepEqual(await buscarFinanceiro(api(false)),{configurado:true,centavos:200,precoCadastro:50,precoCadastroGmail:180});
  assert.deepEqual(await buscarFinanceiro(api(true)),{configurado:true,centavos:900,precoCadastro:50,precoCadastroGmail:0});
});

test('compra por conta envia domain só para Gmail e não troca de domínio ao repetir',async()=>{
  const corpos=[],api=async(_,o)=>{corpos.push(o.corpo);return {status:'comprando'};},job={id:'j',status:'aguardando',precisaEmail:{indice:0}};
  const storage=memoria();
  await comprarEmailDaVez({job,api,enviar:async()=>{},storage,dominio:'gmail.com'});
  await comprarEmailDaVez({job,api,enviar:async()=>{},storage,dominio:''});
  assert.deepEqual(corpos.map(c=>c.domain),['gmail.com','gmail.com']);assert.equal(corpos[0].chave,corpos[1].chave);assert.equal(corpos[0].uso,'cadastro');
  await comprarEmailDaVez({job:{...job,id:'k'},api,enviar:async()=>{},storage:memoria(),dominio:''});
  assert.ok(!('domain' in corpos[2]));
});

test('Gmail comprado entra na lista sem senha, guarda a marca e é conferido como Hydra',async()=>{
  const config={modo:'nova',contas:[]};adicionarContaHydra(config,'novo@gmail.com','ana1');
  assert.deepEqual(config.contas,[{email:'novo@gmail.com',username:'ana1',pulaLogin:true,hydra:true}]);
  assert.equal(contasPublicas(config.contas)[0].hydra,true);
  assert.deepEqual(validarLote(config.contas,{senhaPadrao:'senha-forte'}),[]);
  const pedidos={pedidos:[{id:'1',email:'novo@gmail.com',status:'refund',criadoEm:'1'},{id:'2',email:'meu@gmail.com',status:'refund',criadoEm:'1'}]};
  assert.deepEqual(await emailsExpirados([...config.contas,{email:'meu@gmail.com',pulaLogin:true}],async()=>pedidos),['novo@gmail.com']);
  const h=vWizardInstagram({},{config:{...config,bio:'',username:''},passo:0,abas:[]},String);
  assert.match(h,/data-hydra/);assert.doesNotMatch(h,/name="conta-senha"/);
  const storage=memoria();storage.setItem('hydrasms-dominio-j','gmail.com');let pausou=false;
  await conferirEmailHydra({job:{id:'j',status:'ativo',lote:{indice:0,contas:[{email:'novo@gmail.com'}]}},api:async()=>pedidos,pausar:async()=>{pausou=true;},storage});
  assert.ok(pausou);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {vEscolhaEmail,resumoCompra,comprarEmailDaVez,adicionarContaHydra,emailsExpirados,conferirEmailHydra,comprarEmailAgora} from '../public/js/maturador-hydra.mjs';
import {conferencia,buscarFinanceiro} from '../public/js/maturador-resumo.mjs';
import {contasPublicas,validarLote} from '../public/js/maturador-lote.mjs';
import {vWizardInstagram} from '../public/js/maturador-instagram-wizard.mjs';
import {configPublicaMaturador} from '../public/js/maturador-autosave.mjs';
import {contasParaEnvio,novoSorteio} from '../public/js/maturador-previa.mjs';

const precos={precoCadastro:50,precoCadastroGmail:180};
const memoria=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
const opcaoGmail=h=>h.match(/<input[^>]*value="gmail\.com"[^>]*>/)[0];

test('mail.com, email.com e Gmail são opções separadas, cada uma com preço antes de comprar',()=>{
  const h=vEscolhaEmail({dominioCompra:'email.com'},precos);
  assert.deepEqual([...h.matchAll(/name="dominioCompra" value="([^"]*)"/g)].map(m=>m[1]),['yandex.com','icloud.com','mail.com','email.com','gmail.com','sirius-gmail','temp.tf']);
  assert.match(h,/<b>mail\.com<\/b><small>R\$ 0,50/);assert.match(h,/<b>email\.com<\/b><small>R\$ 0,50/);assert.match(h,/<b>Gmail<\/b><small>R\$ 1,80/);
  assert.match(h,/value="email\.com" checked/);assert.equal(h.match(/ checked/g).length,1);
  for(const antigo of [{},{dominioCompra:''}])assert.match(vEscolhaEmail(antigo,precos),/value="mail\.com" checked/);
});

test('o domínio escolhido vai explícito na compra por conta, e o resumo diz qual é',async()=>{
  for(const dominio of ['mail.com','email.com','gmail.com']){
    const corpos=[];await comprarEmailDaVez({job:{id:'j',status:'aguardando',precisaEmail:{indice:0}},api:async(_,o)=>{corpos.push(o.corpo);return {status:'comprando'};},enviar:async()=>{},storage:memoria(),dominio});
    assert.equal(corpos[0].domain,dominio);
    assert.ok(resumoCompra(1,dominio,precos).startsWith((dominio==='gmail.com'?'Gmail':dominio)+': '));
  }
});

test('sem estoque do domínio escolhido: avisa e não tenta outro',async()=>{
  const corpos=[],storage=memoria(),job={id:'j',status:'aguardando',precisaEmail:{indice:0}};
  const api=async(_,o)=>{corpos.push(o.corpo);throw Error('Sem email.com disponível agora. Seu saldo não foi descontado.');};
  for(const dominio of ['email.com','mail.com'])assert.match(await comprarEmailDaVez({job,api,enviar:async()=>{},storage,dominio}),/Sem email\.com disponível/);
  assert.deepEqual(corpos.map(c=>c.domain),['email.com','email.com']);
});

test('o botão manual envia o domínio escolhido',async()=>{
  const {readFile}=await import('node:fs/promises');
  const tela=await readFile(new URL('../public/js/maturador-instagram.mjs',import.meta.url),'utf8');
  assert.ok(tela.includes('comprarEmailAgora({api,dominio:dominioDe(state.config),dono:key,servidor:'));
});

test('admin (preço 0) tem Gmail disponível; sem preço fica desabilitado',()=>{
  assert.doesNotMatch(opcaoGmail(vEscolhaEmail({},{precoCadastroGmail:0})),/disabled/);
  for(const p of [{precoCadastroGmail:null},{},undefined]){const h=vEscolhaEmail({dominioCompra:'gmail.com'},p);assert.match(opcaoGmail(h),/disabled/);assert.match(h,/indisponível|consultando preço/);}
});

test('a escolha aparece no assistente de Criar conta, fora da lista própria, e fica salva',()=>{
  const config={modo:'nova',contas:[],bio:'',username:'',quantas:2,dominioCompra:'gmail.com'};
  const h=vWizardInstagram({},{config,passo:0,abas:[],financeiro:precos},String);
  assert.ok(h.indexOf('data-escolha-email')>-1&&h.indexOf('data-escolha-email')<h.indexOf('mt-manual-email'));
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

test('compra por conta envia o domain e não troca de domínio ao repetir',async()=>{
  const corpos=[],api=async(_,o)=>{corpos.push(o.corpo);return {status:'comprando'};},job={id:'j',status:'aguardando',precisaEmail:{indice:0}};
  const storage=memoria();
  await comprarEmailDaVez({job,api,enviar:async()=>{},storage,dominio:'gmail.com'});
  await comprarEmailDaVez({job,api,enviar:async()=>{},storage,dominio:''});
  assert.deepEqual(corpos.map(c=>c.domain),['gmail.com','gmail.com']);assert.equal(corpos[0].chave,corpos[1].chave);assert.equal(corpos[0].uso,'cadastro');
  await comprarEmailDaVez({job:{...job,id:'k'},api,enviar:async()=>{},storage:memoria(),dominio:''});
  assert.equal(corpos[2].domain,'mail.com');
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

const assistente=(config,financeiro=precos)=>vWizardInstagram({},{config:{modo:'nova',contas:[],bio:'',username:'',quantas:1,...config},passo:0,abas:[],financeiro},String);

test('o cartão de comprar antes fica visível junto das 3 opções, fora de "Mais opções"',()=>{
  for(const config of [{},{contas:[{email:'a@mail.com',username:'ana',pulaLogin:true}]}]){
    const h=assistente(config),cartao=h.indexOf('data-mat-auto="hydra-comprar"');
    assert.equal(h.match(/data-mat-auto="hydra-comprar"/g).length,1);
    assert.ok(h.indexOf('data-escolha-email')<cartao&&cartao<h.indexOf('class="mt-manual-email'));
    assert.match(h,/Não tem e-mail\?/);
  }
});

test('texto e preço do cartão acompanham a opção escolhida',()=>{
  const cartao=d=>assistente({dominioCompra:d}).match(/<section[^>]*data-compra-email[\s\S]*?<\/section>/)[0];
  assert.match(cartao('email.com'),/um email\.com[\s\S]*Comprar e-mail via Hydra SMS \(R\$ 0,50\)/);
  assert.match(cartao('gmail.com'),/um Gmail[\s\S]*Comprar e-mail via Hydra SMS \(R\$ 1,80\)/);
});

test('com e-mail já comprado nada é comprado de novo sozinho, e o aviso diz isso',async()=>{
  const contas=[{email:'a@mail.com',username:'ana',pulaLogin:true}],config={modo:'nova',nome:'Ana',quantas:3,contas};
  assert.deepEqual(contasParaEnvio(config,novoSorteio()).map(x=>x.email),['a@mail.com']);
  assert.match(assistente(config),/nada é comprado automaticamente/);
  assert.match(assistente({}),/quando cada conta começa/);
});

test('compra antecipada repetida usa a mesma chave até o e-mail chegar (não cobra em dobro)',async()=>{
  const corpos=[],storage=memoria();let resposta=()=>{throw Error('sem resposta');};
  const comprar=(dominio='email.com')=>comprarEmailAgora({api:async(_,o)=>{corpos.push(o.corpo);return resposta();},dominio,storage,dono:'u'});
  await assert.rejects(comprar());resposta=()=>({status:'comprando'});await comprar();
  resposta=()=>({status:'waiting',email:'x@email.com'});assert.equal((await comprar()).email,'x@email.com');
  assert.equal(new Set(corpos.map(c=>c.chave)).size,1);assert.deepEqual([...new Set(corpos.map(c=>c.domain))],['email.com']);
  await comprar();assert.notEqual(corpos[3].chave,corpos[0].chave,'compra seguinte é outra');
  resposta=()=>({status:'recusado'});await comprar('mail.com');await comprar('mail.com');assert.notEqual(corpos[4].chave,corpos[5].chave,'recusado libera nova tentativa');
});

test('Gmail indisponível mostra o motivo',async()=>{
  const gmail=p=>vEscolhaEmail({},p).match(/<b>Gmail<\/b><small>([^<]*)/)[1];
  assert.match(gmail(undefined),/consultando/);
  assert.match(gmail(null),/não consegui consultar/);
  assert.match(gmail({configurado:true,centavos:0}),/servidor não informou/);
  assert.match(gmail({precoCadastroGmail:null,motivoGmail:'sem estoque no fornecedor'}),/indisponível: sem estoque no fornecedor/);
  const api=async r=>{if(r==='hydrasms/estado')return {configurado:true,admin:true};if(r==='hydrasms/saldo')return {centavos:1};throw Error('falhou a carteira');};
  assert.match((await buscarFinanceiro(api)).motivoGmail,/falhou a carteira/);
  const ok=async r=>r==='hydrasms/estado'?{configurado:true,admin:false}:{saldo:1,precoCadastro:50,precoCadastroGmail:null,motivoGmail:'sem estoque no fornecedor'};
  assert.equal((await buscarFinanceiro(ok)).motivoGmail,'sem estoque no fornecedor');
});

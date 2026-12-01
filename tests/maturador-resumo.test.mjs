import test from 'node:test';import assert from 'node:assert/strict';
import {linhasResumo,conferencia,vConferencia,buscarFinanceiro,impedimento} from '../public/js/maturador-resumo.mjs';
import {estadoInstagram} from '../public/js/maturador-instagram.mjs';
import {PRESETS} from '../public/js/maturador-padroes.mjs';
const base={modo:'nova',quantas:3,nome:'Ana',contas:[{email:''}],publicarStory:false,navegar:false,dm:false,seguir:false,profissional:false,conectarZernio:false,bio:''};
const nomes=l=>l.map(x=>x[0]);
test('resumo mostra só o que vai acontecer',()=>{
  assert.deepEqual(nomes(linhasResumo(base,{})),['Contas']);
  const cheio=linhasResumo({...base,bio:'oi',navegar:true,minutos:2,destino:'feed',intervalo:3,curtir:true,limiteCurtidas:3,comentar:false,dm:true,publicarStory:true},{foto:'x',story:'Padrão'});
  assert.deepEqual(nomes(cheio),['Contas','Foto de perfil','Biografia','Story','Direct','Interações','Navegação']);
  assert.ok(!JSON.stringify(cheio).includes('Preservar'));
});
test('conferência bloqueia sem extensão, sem nome ou sem saldo; foto e saldo desconhecido só avisam',()=>{
  const ok=conferencia({conectado:true,config:base,foto:'x',financeiro:{configurado:true,centavos:150}});assert.equal(impedimento(ok),'');
  assert.match(impedimento(conferencia({conectado:false,config:base,financeiro:{configurado:true,centavos:150}})),/extensão/i);
  assert.match(impedimento(conferencia({conectado:true,config:{...base,nome:' '},financeiro:{configurado:true,centavos:150}})),/nome/i);
  assert.match(impedimento(conferencia({conectado:true,config:base,financeiro:{configurado:true,centavos:149}})),/R\$ 1,50.*R\$ 1,49/);
  assert.match(impedimento(conferencia({conectado:true,config:base,financeiro:{configurado:false}})),/Hydra SMS/);
  assert.match(vConferencia(conferencia({conectado:true,config:base}),String),/Conferindo o saldo/);const aviso=conferencia({conectado:true,config:base,financeiro:null});assert.equal(impedimento(aviso),'');assert.match(vConferencia(aviso,String),/Não consegui conferir o saldo/);assert.match(vConferencia(aviso,String),/sem foto/i);
});
test('lista própria confere a permissão do e-mail e não exige saldo; maturar exige conta verificada',()=>{
  const own={...base,contas:[{email:'a@gmail.com'}]},r=conferencia({conectado:true,config:own,permissoes:{gmail:false,outlook:true},financeiro:{configurado:true,centavos:0}});
  assert.match(impedimento(r),/Gmail/);assert.ok(!r.some(x=>/saldo/i.test(x.texto)));
  assert.match(impedimento(conferencia({conectado:true,config:{...base,modo:'existente',username:'ana'},perfil:null})),/Instagram/);
});
test('o saldo conferido é o da SMSBear para o administrador e o da carteira para os demais',async()=>{
  const api=admin=>async r=>r==='hydrasms/estado'?{configurado:true,admin}:r==='hydrasms/saldo'?{centavos:900}:{saldo:40};
  assert.equal((await buscarFinanceiro(api(true))).centavos,900);assert.equal((await buscarFinanceiro(api(false))).centavos,40);
  assert.equal((await buscarFinanceiro(async()=>{throw Error('x');})).sirius.erro,'x');
});
test('auto-comentário vem desligado por padrão e no preset Padrão',()=>{
  assert.equal(estadoInstagram({maturador:{},estado:{},integracoes:[]}).config.comentar,false);
  assert.ok(PRESETS.every(p=>p.valores.comentar===false));
});

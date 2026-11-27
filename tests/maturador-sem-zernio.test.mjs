import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {vWizardInstagram} from '../public/js/maturador-instagram-wizard.mjs';
import {vConsoleInstagram} from '../public/js/maturador-rotina.mjs';
import {linhasResumo} from '../public/js/maturador-resumo.mjs';
import {configPublicaMaturador} from '../public/js/maturador-autosave.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const contas=[{email:'a@outlook.com',username:'ana'},{email:'b@outlook.com',username:'bia'}];
const config={modo:'nova',conectarZernio:true,contas,bio:'',username:'',quantas:1,profissional:false};

test('o assistente do Maturador não oferece nem cita a Zernio, mesmo com rascunho antigo',()=>{
  const html=vWizardInstagram({},{config,passo:2,abas:[]},esc);
  assert.doesNotMatch(html,/zernio/i);
  assert.ok(!linhasResumo(config).some(([n,v])=>/zernio/i.test(n+v)));
});

test('rascunho salvo nunca volta com a Zernio ligada',()=>{
  assert.equal(configPublicaMaturador(config).conectarZernio,false);
  assert.equal(configPublicaMaturador({modo:'nova'}).conectarZernio,false);
});

test('execução antiga parada na Zernio não mostra botão de conexão',()=>{
  const html=vConsoleInstagram({job:{id:'j',status:'aguardando',etapa:'zernio',etapas:[],eventos:[],username:'ana'}},esc);
  assert.doesNotMatch(html,/data-mat-auto="zernio"/);
});

test('o painel não pede plano à Zernio e envia conectarZernio sempre falso',async()=>{
  const src=await readFile(new URL('../public/js/maturador-instagram.mjs',import.meta.url),'utf8');
  assert.doesNotMatch(src,/maturador-zernio|zernioPlan|ESTUDIO_MAT_ZERNIO/);
  assert.match(src,/conectarZernio:false/);
});

test('a autorização descreve o fluxo de trocar/adicionar conta, sem prometer encerrar a sessão',()=>{
  const html=vWizardInstagram({},{config,passo:2,abas:[]},esc);
  assert.doesNotMatch(html,/encerrar? a sessão|sessão atual do Instagram é encerrada/i);
  assert.match(html,/Autorizo a extensão a criar as contas pelo fluxo de trocar\/adicionar conta do Instagram/);
});

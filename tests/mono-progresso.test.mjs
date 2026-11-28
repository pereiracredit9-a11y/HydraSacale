import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PERSONAGENS_PROGRESSO,visualProgresso} from '../public/js/mono-progresso.mjs';

test('a cena acompanha a etapa atual sem confundir espera, pausa, erro e sucesso',()=>{
  const job={status:'ativo',etapa:'foto',etapas:[{id:'cadastro',status:'concluido'},{id:'foto',status:'executando'},{id:'bio',status:'pendente'}]};
  assert.deepEqual(visualProgresso(job),{etapa:'foto',estado:'ativo'});
  for(const [status,estado] of [['aguardando','espera'],['pausado','pausado'],['cancelado','pausado'],['concluido','concluido'],['concluido-com-erros','erro'],['bloqueado','erro']])assert.equal(visualProgresso({...job,status}).estado,estado);
  assert.equal(visualProgresso({...job,bloqueioInstagram:true}).estado,'erro');
  assert.equal(visualProgresso({...job,etapas:[{id:'foto',status:'aguardando'}]}).estado,'espera');
  assert.deepEqual(visualProgresso(null),{etapa:'cadastro',estado:'ocioso'});
  assert.equal(visualProgresso({status:'ativo',etapa:'<script>',etapas:[]}).etapa,'cadastro');
});

test('todas as etapas reais têm um personagem e um objeto',async()=>{
  const core=await readFile(new URL('../extensao-story/maturador-core.js',import.meta.url),'utf8');
  const ids=[...core.match(/const etapas = \{([^}]+)\}/)[1].matchAll(/(?:^|,)(\w+):/g)].map(m=>m[1]);
  for(const id of ids){assert.ok(PERSONAGENS_PROGRESSO[id],id);assert.ok(PERSONAGENS_PROGRESSO[id][3].includes('<'),id);}
});

test('a extensão e o painel usam exatamente a mesma descrição das cenas',async()=>{
  const fonte=await readFile(new URL('../public/js/mono-progresso.mjs',import.meta.url),'utf8');
  const ext=await readFile(new URL('../extensao-story/mono-progresso.js',import.meta.url),'utf8');
  assert.ok(ext.includes(fonte.replace(/^export /gm,'')),'regenere mono-progresso.js');
  const manifest=JSON.parse(await readFile(new URL('../extensao-story/manifest.json',import.meta.url),'utf8'));
  const scripts=manifest.content_scripts.find(s=>s.js.includes('companion-dock.js')).js;
  for(const dep of ['mono-desenho.js','mono-progresso.js'])assert.ok(scripts.indexOf(dep)>=0&&scripts.indexOf(dep)<scripts.indexOf('companion-dock.js'));
});

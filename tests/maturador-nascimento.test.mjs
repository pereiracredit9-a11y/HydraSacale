import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {vWizardInstagram} from '../public/js/maturador-instagram-wizard.mjs';
const ctx=vm.createContext({URL,Date,Math,Number});
vm.runInContext(await readFile(new URL('../extensao-story/maturador-core.js',import.meta.url),'utf8'),ctx);
const idade=(data,hoje)=>{const d=new Date(data+'T00:00:00Z'),h=new Date(hoje);return h.getUTCFullYear()-d.getUTCFullYear()-Number(h.getUTCMonth()<d.getUTCMonth()||h.getUTCMonth()===d.getUTCMonth()&&h.getUTCDate()<d.getUTCDate());};

test('datas aleatórias válidas sempre têm 19 a 45 anos, inclusive em bissextos e virada de ano',()=>{
  for(const hoje of ['2026-11-28','2028-02-29','2027-01-01','2026-12-31']){
    const tempo=Date.parse(hoje+'T12:00:00Z'),vistos=new Set();
    for(let n=0;n<=1000;n++){
      const data=ctx.EstudioMaturadorCore.nascimentoAdulto(tempo,()=>n/1000);
      assert.match(data,/^\d{4}-\d{2}-\d{2}$/);assert.equal(new Date(data+'T12:00:00Z').toISOString().slice(0,10),data);
      assert.ok(idade(data,tempo)>=19&&idade(data,tempo)<=45,data+' em '+hoje);vistos.add(data);
    }
    assert.ok(vistos.size>900);
  }
});

test('assistente informa nascimento automático e não exige campo de data manual',()=>{
  const html=vWizardInstagram({},{config:{modo:'nova',contas:[],bio:'',username:'',quantas:1},passo:0,abas:[]},String);
  assert.match(html,/Nascimento automático/);assert.match(html,/19 e 45 anos/);assert.doesNotMatch(html,/name="nascimento"/);
});

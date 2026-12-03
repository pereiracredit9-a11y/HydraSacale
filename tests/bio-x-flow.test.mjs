import test from 'node:test';
import assert from 'node:assert/strict';
import {traduzirTextoBio} from '../public/js/bio-language-public.mjs';
import {textoPadraoX} from '../public/js/bio-x-texts.mjs';
import {instalarBioInline} from '../public/js/bio-inline-editor.mjs';
import {validarBio} from '../lib/bio-priv.mjs';
import {renderBio} from '../public/js/bio-template.mjs';

test('aviso X usa português, migra padrões antigos e traduz para ES/EN',()=>{
  const c=validarBio({nome:'Teste',slug:'perfil-teste',modelo:'x',x:{titulo:'Caution: This profile may include potentially sensitive content',botao:'Yes, view profile'}});
  assert.equal(c.x.botao,'Sim, ver perfil');
  assert.match(c.x.titulo,/Atenção/);
  assert.match(renderBio(c,{preview:true}),/CONTEÚDO SENSÍVEL/);
  assert.equal(traduzirTextoBio(c.x.botao,'es'),'Sí, ver perfil');
  assert.equal(traduzirTextoBio(c.x.botao,'en'),'Yes, view profile');
  assert.equal(traduzirTextoBio(c.x.titulo,'en'),'Caution: This profile may include potentially sensitive content');
  assert.equal(textoPadraoX('Meu aviso personalizado'),'Meu aviso personalizado');
});

test('editor deixa o clique de confirmar X chegar ao controlador público',()=>{
  const savedDoc=globalThis.document,savedObserver=globalThis.MutationObserver;
  const listeners=[];
  const doc={body:{dataset:{}},head:{append(){}},createElement:()=>({}),querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(type,fn,capture)=>{if(type==='click')listeners.push({fn,capture});}};
  const frame={dataset:{},contentDocument:{...doc,readyState:'complete'},addEventListener(){}};
  globalThis.document={addEventListener(){},getElementById:()=>frame,body:{}};
  globalThis.MutationObserver=class{observe(){}};
  try{
    instalarBioInline(()=>({rascunho:{botoes:[]}}));
    let stopped=false,prevented=false;
    const event={target:{closest:sel=>sel.includes('[data-bio-x-enter]')?{}:null},stopImmediatePropagation(){stopped=true;},preventDefault(){prevented=true;}};
    listeners.find(x=>x.capture).fn(event);
    assert.equal(stopped,false);
    assert.equal(prevented,false);
  }finally{globalThis.document=savedDoc;globalThis.MutationObserver=savedObserver;}
});

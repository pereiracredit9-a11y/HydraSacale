import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../extensao-story/maturador-content.js',import.meta.url),'utf8');
const core=await readFile(new URL('../extensao-story/maturador-core.js',import.meta.url),'utf8');

function montar({tomados=[],atual='ana'}={}){
  class Campo{set value(v){this._v=v;}get value(){return this._v;}}
  const estado={salvo:atual,erro:false,tentativas:[]};
  const campo=Object.assign(Object.create(Campo.prototype),{tagName:'INPUT',name:'username',placeholder:'',getBoundingClientRect:()=>({width:10,height:10}),getAttribute:()=>'',dispatchEvent(){},closest:()=>({get innerText(){return estado.erro?'Este nome de usuário não está disponível':'Editar perfil';}})});
  Object.defineProperty(estado,'digitado',{get:()=>campo._v||''}); // o setter de HTMLInputElement.prototype grava em _v
  const salvar={disabled:false,innerText:'Enviar',getAttribute:()=>'',value:'',getBoundingClientRect:()=>({width:10,height:10}),click(){estado.tentativas.push(estado.digitado);if(tomados.includes(estado.digitado))estado.erro=true;else{estado.erro=false;estado.salvo=estado.digitado;}}};
  const doc={visibilityState:'visible',hidden:false,querySelectorAll:q=>q.includes('dialog')?[]:q.includes('button')?[salvar]:q==='input'?[campo]:[],querySelector:()=>null};
  const chrome={runtime:{id:'t',onMessage:{addListener(){}},sendMessage:async m=>m.tipo==='ESTUDIO_MAT_ACCOUNT'?{ok:true,identity:{username:estado.salvo,userId:'1',checkedAt:Date.now()}}:{ok:true}}};
  const ctx=vm.createContext({chrome,document:doc,location:{origin:'https://www.instagram.com',pathname:'/accounts/edit/'},URL,Date,Set,Promise,Number,Error,Math,String,Array,Object,Event:class{},HTMLInputElement:Campo,HTMLTextAreaElement:class{},HTMLSelectElement:class{},getComputedStyle:()=>({visibility:'visible'}),setTimeout:f=>setTimeout(f,0),clearTimeout});
  vm.runInContext(source.replace('  chrome.runtime.onMessage.addListener','  aviso=()=>{}; globalThis.api={state,usuarioNovo,variantesUsuario};\n  chrome.runtime.onMessage.addListener'),ctx);
  const api=ctx.api;api.state.jobId='job';api.state.identity={username:atual,userId:'1',checkedAt:Date.now()};
  return {api,estado};
}

test('variantes: o nome escolhido primeiro, depois última letra, número e sufixos, sem repetir nem terminar em ponto',()=>{
  const {api}=montar();const v=Array.from(api.variantesUsuario('Maria.Silva'));
  assert.equal(v[0],'maria.silva'); assert.equal(v[1],'maria.silvb');
  assert.ok(v.includes('maria.silva1')); assert.equal(new Set(v).size,v.length);
  assert.ok(v.every(n=>/^[a-z0-9._]{3,30}$/.test(n)&&!n.endsWith('.')&&!n.startsWith('.')));
  assert.ok(Array.from(api.variantesUsuario('a'.repeat(30))).every(n=>n.length<=30));
});

test('troca o @ e, se estiver indisponível, tenta variações até o Instagram aceitar',async()=>{
  const {api,estado}=montar({tomados:['luana.lima','luana.limb','luana.limc']});
  const r=await api.usuarioNovo({jobId:'job',etapa:'usuario',config:{username:'ana',novoUsuario:'luana.lima'}});
  assert.equal(r.concluido,true); assert.equal(r.usuarioFinal,'luana.limd');
  assert.deepEqual(Array.from(estado.tentativas),['luana.lima','luana.limb','luana.limc','luana.limd']);
  assert.match(r.nota,/indisponível/);
});

test('aceita o nome escolhido na primeira tentativa e não mexe se a conta já tem o nome',async()=>{
  const a=montar();const r=await a.api.usuarioNovo({jobId:'job',config:{username:'ana',novoUsuario:'novo_nome'}});
  assert.equal(r.usuarioFinal,'novo_nome'); assert.equal(a.estado.tentativas.length,1);
  const b=montar({atual:'igual'});const s=await b.api.usuarioNovo({jobId:'job',config:{username:'igual',novoUsuario:'igual'}});
  assert.equal(s.concluido,true); assert.equal(b.estado.tentativas.length,0);
});

test('núcleo do Maturador: novo @ vira a última etapa e é validado',()=>{
  const ctx=vm.createContext({globalThis:{},Date,Error,Number,String,Array,Object,Math,Set,JSON,RegExp});ctx.globalThis=ctx;vm.runInContext(core,ctx);
  const {validar}=ctx.EstudioMaturadorCore;
  const ok=validar({username:'ana',foto:'',bio:'Oi',novoUsuario:'@Novo.Nome'});
  assert.equal(ok.config.novoUsuario,'novo.nome'); assert.deepEqual(Array.from(ok.etapas,e=>e.id),['bio','usuario']);
  assert.throws(()=>validar({username:'ana',bio:'Oi',novoUsuario:'ab'}),/3 a 30/);
  assert.throws(()=>validar({username:'ana',bio:'Oi',novoUsuario:'.ruim'}),/3 a 30/);
});
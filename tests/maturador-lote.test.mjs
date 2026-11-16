import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {analisarLista,validarLote,sugerirUsuario,canonicoGmail,contasPublicas} from '../public/js/maturador-lote.mjs';
import {configPublicaMaturador} from '../public/js/maturador-autosave.mjs';
import {vMaturador} from '../public/js/maturador-view.mjs';
import {relatorioInstagram} from '../public/js/maturador-rotina.mjs';

test('lista colada aceita separadores comuns, mantém a senha inteira e recusa linhas inválidas',()=>{
  const r=analisarLista('ana@gmail.com senha com espaço\r\nbia@gmail.com:abc:def\n\n  caio@googlemail.com;x1y2z3\nruim@outlook.com 12345678\nsemsenha@gmail.com');
  assert.deepEqual(r.itens.map(i=>[i.email,i.senha]),[['ana@gmail.com','senha com espaço'],['bia@gmail.com','abc:def'],['caio@googlemail.com','x1y2z3']]);
  assert.equal(r.erros.length,2);assert.match(r.erros[0],/Linha 4/);
  assert.equal(analisarLista(Array.from({length:21},(_,i)=>`u${i}@gmail.com senha`).join('\n')).erros.some(e=>/20/.test(e)),true);
});
test('validação rejeita Gmail repetido por pontos/+, @usuário repetido, senha curta e linha sem senha',()=>{
  const ok=[{email:'a.na@gmail.com',username:'ana'},{email:'bia@gmail.com',username:'bia'}];
  assert.deepEqual(validarLote(ok,{senhaPadrao:'12345678',senhas:['x','y']}),[]);
  assert.equal(canonicoGmail('A.na+teste@gmail.com'),'ana');
  const dup=validarLote([...ok,{email:'ana+2@gmail.com',username:'ana'}],{senhaPadrao:'12345678',senhas:['x','y','z']});
  assert.ok(dup.some(e=>/Gmail já está/.test(e))&&dup.some(e=>/@usuário já está/.test(e)));
  assert.ok(validarLote(ok,{senhaPadrao:'curta',senhas:['x','y']}).some(e=>/8 a 200/.test(e)));
  assert.ok(validarLote(ok,{senhaPadrao:'12345678',senhas:['x','']}).some(e=>/senha do Gmail/.test(e)));
  assert.ok(validarLote([{email:'x@yahoo.com',username:'ok'}],{senhaPadrao:'12345678',senhas:['x']}).some(e=>/Gmail válido/.test(e)));
  assert.ok(validarLote([{email:'x@gmail.com',username:'a..b'}],{senhaPadrao:'12345678',senhas:['x']}).some(e=>/@usuário/.test(e)));
});
test('sugestão de @usuário vem do Gmail, evita colisão e fica dentro do formato do Instagram',()=>{
  assert.equal(sugerirUsuario('Ana.Lima+x@gmail.com'),'ana.lima');
  assert.equal(sugerirUsuario('ana@gmail.com',new Set(['ana'])),'ana2');
  assert.match(sugerirUsuario('a-b#c@gmail.com'),/^[a-z0-9._]+$/);
});
test('autosave guarda só e-mail e @usuário da lista: nenhuma senha, mesmo que o item a traga',()=>{
  const pub=configPublicaMaturador({modo:'nova',nome:'Ana',contas:[{email:'A@Gmail.com',username:'@Ana',senha:'segredo-do-gmail'}],senhaPadrao:'segredo-ig',senha:'segredo-ig'});
  assert.deepEqual(pub.contas,[{email:'a@gmail.com',username:'ana'}]);
  assert.doesNotMatch(JSON.stringify(pub),/segredo/);assert.ok(!('senha' in pub)&&!('senhaPadrao' in pub));
  assert.deepEqual(contasPublicas(null),[]);
});
test('assistente mostra a lista Gmail/senha lado a lado e nunca renderiza senha no HTML',()=>{
  const S={loginUsuario:{id:'u'},estado:{},integracoes:[]};const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  vMaturador(S,esc);const a=S.maturador.instagram;a.aberto=true;a.config.modo='nova';a.config.contas=[{email:'ana@gmail.com',username:'ana'},{email:'<b>x</b>',username:'"y'}];a.gmailPermitido=false;
  const html=vMaturador(S,esc);
  assert.match(html,/data-conta-row="0"/);assert.match(html,/name="conta-senha"/);assert.match(html,/name="senhaPadrao"/);assert.match(html,/Senha padrão do Instagram/);
  assert.match(html,/Permitir Gmail e login Google/);assert.match(html,/name="confirmarLista"/);
  assert.doesNotMatch(html,/<b>x<\/b>/);
  for(const m of html.matchAll(/<input[^>]*type="password"[^>]*>/g))assert.doesNotMatch(m[0],/value=/);
});
test('console e relatório da lista mostram o resultado por conta e não contêm senhas',()=>{
  const j={status:'ativo',atualizadoEm:1,etapas:[{nome:'Criar conta',status:'concluido'}],eventos:[],lote:{indice:1,total:2,contas:[{email:'a@gmail.com',username:'a',status:'concluido',curtidas:2,salvos:1,etapas:[{nome:'Criar conta',status:'concluido',resultado:'ok'}],eventos:[{em:1,nivel:'info',mensagem:'feito'}]},{email:'b@gmail.com',username:'b',status:'ativo'}]}};
  const t=relatorioInstagram(j);assert.match(t,/CONTA 1\/2: @a/);assert.match(t,/CONTA 2\/2: @b/);assert.match(t,/Curtidas confirmadas: 2/);assert.match(t,/não contém senhas/);
});
test('ponte do site sanitiza a lista: só strings, no máximo 20 itens, sem encaminhar campos extras',async()=>{
  const script=await readFile(new URL('../extensao-story/content-bridge.js',import.meta.url),'utf8');const enviados=[],listeners={},window={dispatchEvent(){},postMessage(){},addEventListener(t,cb){listeners[t]=cb;}};
  vm.runInNewContext(script,{window,document:{documentElement:{dataset:{}}},location:{origin:'https://seuestudio.vercel.app',protocol:'https:',hostname:'seuestudio.vercel.app'},CustomEvent:class{},chrome:{runtime:{sendMessage:async m=>{enviados.push(m);return {ok:true};}}}});
  const send=data=>listeners.message({source:window,origin:'https://seuestudio.vercel.app',data});
  send({tipo:'ESTUDIO_MAT_START',requestId:'r',ownerKey:'k',config:{},senha:'x',confirmarLista:true,contas:[{email:'a@gmail.com',username:'a',senha:'s',extra:'x',__proto__:{z:1}},{email:{toString(){return 'x';}},username:5,senha:null}]});
  assert.deepEqual(JSON.parse(JSON.stringify(enviados[0].contas)),[{email:'a@gmail.com',username:'a',senha:'s'},{email:'',username:'',senha:''}]);assert.equal(enviados[0].confirmarLista,true);
  send({tipo:'ESTUDIO_MAT_START',requestId:'r2',ownerKey:'k',contas:Array.from({length:21},()=>({email:'a@gmail.com'})),confirmarLista:'sim'});assert.equal(enviados[1].contas,undefined);assert.equal(enviados[1].confirmarLista,false);
  send({tipo:'ESTUDIO_MAT_GMAIL_OPEN',requestId:'r3',ownerKey:'k',jobId:'j'});assert.equal(enviados[2].tipo,'ESTUDIO_MAT_GMAIL_OPEN');
  send({tipo:'ESTUDIO_MAT_QUALQUER',requestId:'r4'});assert.equal(enviados.length,3);
});

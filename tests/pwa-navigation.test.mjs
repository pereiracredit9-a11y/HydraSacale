import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {Notificacoes} from '../lib/notificacoes.mjs';
test('notificação abre o painel na integração e conta corretas',()=>{
  const n=new Notificacoes({p:{dados:'.'},scopeContext:{integracao:'integracao-a',accountId:'conta-b'}},{env:{SITE_URL:'https://estudio.test'}});
  assert.equal(n.urlEvento({url:'/#posts'}),'/painel?integracao=integracao-a&conta=conta-b#posts');assert.match(n.urlEvento({url:'https://externo.test'}),/^\/painel\?/);
});
test('clique do push prioriza painel, trata URL inválida e bloqueia origem externa',async()=>{
  const listeners={},calls=[],self={location:{origin:'https://estudio.test'},addEventListener:(k,v)=>listeners[k]=v,clients:{matchAll:async()=>[{url:'https://estudio.test/',navigate:async()=>calls.push('landing'),focus:async()=>{}},{url:'https://estudio.test/painel',navigate:async u=>calls.push(u),focus:async()=>calls.push('focus')}],openWindow:async u=>calls.push(u)}};
  vm.runInNewContext(await readFile(new URL('../public/sw.js',import.meta.url),'utf8'),{self,URL});
  const click=async url=>{let p;listeners.notificationclick({notification:{data:{url},close(){}},waitUntil:x=>p=x});await p;};
  await click('/?integracao=a&conta=b#posts');assert.deepEqual(calls,['https://estudio.test/painel?integracao=a&conta=b#posts','focus']);calls.length=0;
  await click('https://externo.test');assert.deepEqual(calls,[]);await click('http://[');assert.match(calls[0],/\/painel#semana$/);
  calls.length=0;self.clients.matchAll=async()=>[];await click('/painel#ajustes');assert.equal(calls[0],'https://estudio.test/painel#ajustes');
});
